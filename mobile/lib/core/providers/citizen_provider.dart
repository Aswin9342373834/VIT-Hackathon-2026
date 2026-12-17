import 'dart:async';
import 'dart:io';
import 'package:flutter/foundation.dart';
import '../models/complaint_models.dart';
import '../services/api_client.dart';

class CitizenProvider extends ChangeNotifier {
  CitizenProvider({required this.apiClient});

  final ApiClient apiClient;

  List<ComplaintItem> _complaints = [];
  List<NotificationItem> _notifications = [];
  List<String> _departments = List<String>.from(defaultCategories);

  bool _isLoading = false;
  bool _isSubmitting = false;
  String? _errorMessage;
  Timer? _realtimeTimer;

  void startRealtimeSync({Duration interval = const Duration(seconds: 20)}) {
    _realtimeTimer?.cancel();
    _realtimeTimer = Timer.periodic(interval, (_) {
      if (!_isLoading && !_isSubmitting) {
        loadDashboard();
      }
    });
  }

  void stopRealtimeSync() {
    _realtimeTimer?.cancel();
    _realtimeTimer = null;
  }

  @override
  void dispose() {
    stopRealtimeSync();
    super.dispose();
  }

  List<ComplaintItem> get complaints => _complaints;
  List<NotificationItem> get notifications => _notifications;
  List<String> get departments => _departments;
  bool get isLoading => _isLoading;
  bool get isSubmitting => _isSubmitting;
  String? get errorMessage => _errorMessage;

  int get totalCount => _complaints.length;
  int get pendingCount => _complaints
      .where((c) => c.status == 'Submitted' || c.status == 'In Review' || c.status == 'Assigned')
      .length;
  int get inProgressCount => _complaints.where((c) => c.status == 'In Progress').length;
  int get resolvedCount =>
      _complaints.where((c) => c.status == 'Resolved' || c.status == 'Closed').length;
  int get unreadNotificationsCount => _notifications.where((n) => !n.isRead).length;

  Future<void> loadDashboard() async {
    _isLoading = true;
    _errorMessage = null;
    notifyListeners();

    try {
      final results = await Future.wait([
        apiClient.get('/complaints'),
        apiClient.get('/notifications'),
      ]);
      final rawComplaints = (results[0]['data'] as List<dynamic>?) ?? const [];
      final rawNotifs = (results[1]['data'] as List<dynamic>?) ?? const [];

      _complaints = rawComplaints
          .map((e) => ComplaintItem.fromJson(e as Map<String, dynamic>))
          .toList();
      _notifications = rawNotifs
          .map((e) => NotificationItem.fromJson(e as Map<String, dynamic>))
          .toList();
    } catch (e) {
      _errorMessage = e.toString();
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> loadDepartments() async {
    try {
      final res = await apiClient.get('/departments');
      final raw = (res['data'] as List<dynamic>?) ?? const [];
      final names = raw
          .map((e) => (e as Map<String, dynamic>)['name']?.toString() ?? '')
          .where((n) => n.isNotEmpty)
          .toList();
      if (names.isNotEmpty) {
        _departments = names;
        notifyListeners();
      }
    } catch (_) {
      // Keep default categories if offline
    }
  }

  Future<ComplaintItem?> submitComplaint({
    required String title,
    required String description,
    required String department,
    String? address,
    Map<String, dynamic>? locationDetails,
    double? latitude,
    double? longitude,
    List<File> attachments = const [],
  }) async {
    if (_isSubmitting) return null;
    _isSubmitting = true;
    _errorMessage = null;
    notifyListeners();

    try {
      final cleanDetails = <String, dynamic>{};
      if (locationDetails != null) {
        locationDetails.forEach((key, value) {
          if (value is String) {
            if (value.trim().isNotEmpty) cleanDetails[key] = value.trim();
          } else if (value != null) {
            cleanDetails[key] = value;
          }
        });
      }

      final body = <String, dynamic>{
        'title': title.trim(),
        'description': description.trim(),
        'department': department,
        if (address != null && address.trim().isNotEmpty) 'address': address.trim(),
        if (cleanDetails.isNotEmpty) 'locationDetails': cleanDetails,
        if (latitude != null && longitude != null)
          'location': {
            'type': 'Point',
            'coordinates': [longitude, latitude],
          },
      };

      final res = await apiClient.post('/complaints', body);
      var created = ComplaintItem.fromJson(res['data'] as Map<String, dynamic>);

      if (attachments.isNotEmpty) {
        final uploadRes = await apiClient.uploadFiles(
          '/complaints/${created.id}/attachments',
          attachments,
        );
        final uploadData = uploadRes['data'] as Map<String, dynamic>;
        final rawAtts = (uploadData['attachments'] as List<dynamic>?) ?? const [];
        created = ComplaintItem(
          id: created.id,
          referenceId: created.referenceId,
          citizenId: created.citizenId,
          title: created.title,
          description: created.description,
          department: created.department,
          urgency: created.urgency,
          status: created.status,
          address: created.address,
          aiAnalysisId: created.aiAnalysisId,
          attachments: rawAtts
              .map((e) => AttachmentMetadata.fromJson(e as Map<String, dynamic>))
              .toList(),
          createdAt: created.createdAt,
          updatedAt: created.updatedAt,
        );
      }

      _complaints = [created, ..._complaints];
      return created;
    } catch (e) {
      _errorMessage = e.toString();
      return null;
    } finally {
      _isSubmitting = false;
      notifyListeners();
    }
  }

  Future<ComplaintDetailResponse> fetchComplaintDetails(String id) async {
    final res = await apiClient.get('/complaints/$id');
    return ComplaintDetailResponse.fromJson(res['data'] as Map<String, dynamic>);
  }

  Future<TrackComplaintResponse> trackComplaint(String referenceId) async {
    final res = await apiClient.get('/complaints/track/${referenceId.trim().toUpperCase()}');
    return TrackComplaintResponse.fromJson(res['data'] as Map<String, dynamic>);
  }

  Future<void> markNotificationRead(String id) async {
    await apiClient.patch('/notifications/$id/read', {});
    _notifications = _notifications
        .map((n) => n.id == id ? n.copyWith(isRead: true) : n)
        .toList();
    notifyListeners();
  }
}
