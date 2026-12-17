import 'dart:io';
import 'package:flutter/material.dart';
import 'package:geolocator/geolocator.dart';
import 'package:image_picker/image_picker.dart';
import 'package:provider/provider.dart';
import '../../core/models/complaint_models.dart';
import '../../core/providers/citizen_provider.dart';
import '../../core/theme/app_theme.dart';
import '../../shared/widgets/status_badge.dart';

class OfficerComplaintFieldScreen extends StatefulWidget {
  const OfficerComplaintFieldScreen({super.key, required this.complaintId});

  final String complaintId;

  @override
  State<OfficerComplaintFieldScreen> createState() => _OfficerComplaintFieldScreenState();
}

class _OfficerComplaintFieldScreenState extends State<OfficerComplaintFieldScreen> {
  final _imagePicker = ImagePicker();
  final _addressCtrl = TextEditingController();
  final _correctionCtrl = TextEditingController();
  final _workDescCtrl = TextEditingController();
  final _materialsCtrl = TextEditingController();
  final _remainingCtrl = TextEditingController();
  final _remarksCtrl = TextEditingController();
  final _exceptionCtrl = TextEditingController();

  ComplaintDetailResponse? _detail;
  Map<String, dynamic>? _report;
  bool _loading = true;
  bool _busy = false;
  bool _locating = false;
  double? _lat;
  double? _lng;
  double? _accuracy;
  String? _statusMessage;
  String? _errorMessage;

  @override
  void initState() {
    super.initState();
    _loadAll();
  }

  @override
  void dispose() {
    _addressCtrl.dispose();
    _correctionCtrl.dispose();
    _workDescCtrl.dispose();
    _materialsCtrl.dispose();
    _remainingCtrl.dispose();
    _remarksCtrl.dispose();
    _exceptionCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadAll() async {
    setState(() {
      _loading = true;
      _errorMessage = null;
    });
    try {
      final api = context.read<CitizenProvider>().apiClient;
      final detail = await context.read<CitizenProvider>().fetchComplaintDetails(widget.complaintId);
      final repRes = await api.get('/complaints/${widget.complaintId}/resolution-report');
      final rep = repRes['data'] as Map<String, dynamic>?;
      if (rep != null) {
        final loc = rep['inspectionLocation'] as Map<String, dynamic>?;
        if (loc != null) {
          _lat = (loc['latitude'] as num?)?.toDouble();
          _lng = (loc['longitude'] as num?)?.toDouble();
          _accuracy = (loc['accuracyMeters'] as num?)?.toDouble();
          _addressCtrl.text = (loc['address'] ?? '').toString();
          _correctionCtrl.text = (loc['manualCorrectionNote'] ?? '').toString();
        }
        _workDescCtrl.text = (rep['workDescription'] ?? '').toString();
        _materialsCtrl.text = (rep['materialsUsed'] ?? '').toString();
        _remainingCtrl.text = (rep['remainingIssues'] ?? '').toString();
        _remarksCtrl.text = (rep['officerRemarks'] ?? '').toString();
        _exceptionCtrl.text = (rep['photoExceptionReason'] ?? '').toString();
      }
      if (mounted) {
        setState(() {
          _detail = detail;
          _report = rep;
          _loading = false;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _errorMessage = e.toString();
          _loading = false;
        });
      }
    }
  }

  Future<void> _captureGps() async {
    setState(() {
      _locating = true;
      _errorMessage = null;
    });
    try {
      final enabled = await Geolocator.isLocationServiceEnabled();
      if (!enabled) {
        setState(() => _errorMessage = 'Location services disabled. Enter address manually.');
        return;
      }
      var perm = await Geolocator.checkPermission();
      if (perm == LocationPermission.denied) {
        perm = await Geolocator.requestPermission();
      }
      if (perm == LocationPermission.denied || perm == LocationPermission.deniedForever) {
        setState(() => _errorMessage = 'GPS permission denied. Enter field address manually.');
        return;
      }
      final pos = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(accuracy: LocationAccuracy.high),
      );
      setState(() {
        _lat = pos.latitude;
        _lng = pos.longitude;
        _accuracy = pos.accuracy;
        _statusMessage =
            'GPS captured (${pos.latitude.toStringAsFixed(5)}, ${pos.longitude.toStringAsFixed(5)}, ±${pos.accuracy.round()}m)';
      });
    } catch (e) {
      setState(() => _errorMessage = 'GPS unavailable: $e');
    } finally {
      if (mounted) setState(() => _locating = false);
    }
  }

  Future<void> _saveInspection() async {
    setState(() {
      _busy = true;
      _errorMessage = null;
    });
    try {
      final api = context.read<CitizenProvider>().apiClient;
      await api.patch('/complaints/${widget.complaintId}/field-inspection', {
        if (_lat != null) 'latitude': _lat,
        if (_lng != null) 'longitude': _lng,
        if (_accuracy != null) 'accuracyMeters': _accuracy,
        if (_addressCtrl.text.trim().isNotEmpty) 'address': _addressCtrl.text.trim(),
        if (_correctionCtrl.text.trim().isNotEmpty)
          'manualCorrectionNote': _correctionCtrl.text.trim(),
        'inspectionTimestamp': DateTime.now().toUtc().toIso8601String(),
      });
      setState(() => _statusMessage = 'Field inspection saved.');
      await _loadAll();
    } catch (e) {
      setState(() => _errorMessage = e.toString());
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _captureAndUpload(String evidenceType, ImageSource source) async {
    try {
      final picked = await _imagePicker.pickImage(source: source, imageQuality: 85);
      if (picked == null || !mounted) return;
      setState(() {
        _busy = true;
        _errorMessage = null;
      });
      final api = context.read<CitizenProvider>().apiClient;
      await api.uploadFiles(
        '/complaints/${widget.complaintId}/evidence',
        [File(picked.path)],
        fields: {
          'evidenceType': evidenceType,
          if (_lat != null) 'latitude': _lat!.toString(),
          if (_lng != null) 'longitude': _lng!.toString(),
          if (_accuracy != null) 'accuracyMeters': _accuracy!.toString(),
        },
      );
      setState(() => _statusMessage = '$evidenceType evidence uploaded.');
      await _loadAll();
    } catch (e) {
      setState(() => _errorMessage = 'Camera/Upload error: $e');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _runAi(String endpoint, String label) async {
    setState(() {
      _busy = true;
      _errorMessage = null;
    });
    try {
      final api = context.read<CitizenProvider>().apiClient;
      await api.post('/complaints/${widget.complaintId}/$endpoint', {});
      setState(() => _statusMessage = '$label completed (advisory).');
      await _loadAll();
    } catch (e) {
      setState(() => _errorMessage = e.toString());
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _submitResolutionReport() async {
    if (_workDescCtrl.text.trim().length < 10 || _remarksCtrl.text.trim().length < 3) {
      setState(() => _errorMessage = 'Enter work performed (10+ chars) and officer remarks.');
      return;
    }
    setState(() {
      _busy = true;
      _errorMessage = null;
    });
    try {
      final api = context.read<CitizenProvider>().apiClient;
      await api.post('/complaints/${widget.complaintId}/resolution-report', {
        'workDescription': _workDescCtrl.text.trim(),
        if (_materialsCtrl.text.trim().isNotEmpty) 'materialsUsed': _materialsCtrl.text.trim(),
        if (_remainingCtrl.text.trim().isNotEmpty) 'remainingIssues': _remainingCtrl.text.trim(),
        'officerRemarks': _remarksCtrl.text.trim(),
        if (_exceptionCtrl.text.trim().isNotEmpty)
          'photoExceptionReason': _exceptionCtrl.text.trim(),
      });
      setState(() => _statusMessage = 'Resolution report submitted for Admin verification.');
      await _loadAll();
    } catch (e) {
      setState(() => _errorMessage = e.toString());
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = _detail?.complaint;
    final beforeList = (_report?['beforeEvidence'] as List<dynamic>?) ?? const [];
    final afterList = (_report?['afterEvidence'] as List<dynamic>?) ?? const [];
    final visual = _report?['aiVisualAnalysis'] as Map<String, dynamic>?;
    final comparison = _report?['aiComparisonResult'] as Map<String, dynamic>?;

    return Scaffold(
      appBar: AppBar(title: Text(c?.referenceId ?? 'Field Inspection')),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : c == null
              ? Center(child: Text(_errorMessage ?? 'Unable to load complaint'))
              : ListView(
                  padding: const EdgeInsets.all(16),
                  children: [
                    if (_statusMessage != null)
                      Card(
                        color: const Color(0xFFECFDF5),
                        child: Padding(
                          padding: const EdgeInsets.all(12),
                          child: Text(_statusMessage!, style: const TextStyle(color: Color(0xFF065F46))),
                        ),
                      ),
                    if (_errorMessage != null)
                      Card(
                        color: const Color(0xFFFEF2F2),
                        child: Padding(
                          padding: const EdgeInsets.all(12),
                          child: Text(_errorMessage!, style: const TextStyle(color: Color(0xFFB91C1C))),
                        ),
                      ),
                    Card(
                      child: Padding(
                        padding: const EdgeInsets.all(14),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                StatusBadge(label: c.urgency, isUrgency: true),
                                const SizedBox(width: 8),
                                StatusBadge(label: c.status),
                              ],
                            ),
                            const SizedBox(height: 8),
                            Text(c.title, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold, color: AppTheme.navy)),
                            const SizedBox(height: 6),
                            Text(c.description, style: const TextStyle(fontSize: 13)),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: 12),
                    Card(
                      child: Padding(
                        padding: const EdgeInsets.all(14),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            const Text('1. Field Inspection & GPS', style: TextStyle(fontWeight: FontWeight.bold, color: AppTheme.navy)),
                            const SizedBox(height: 8),
                            OutlinedButton.icon(
                              onPressed: _locating || _busy ? null : _captureGps,
                              icon: const Icon(Icons.my_location, size: 18),
                              label: Text(_locating ? 'Capturing GPS...' : 'Capture Current GPS'),
                            ),
                            if (_lat != null && _lng != null)
                              Padding(
                                padding: const EdgeInsets.only(top: 6),
                                child: Text('Coords: ${_lat!.toStringAsFixed(5)}, ${_lng!.toStringAsFixed(5)} (±${_accuracy?.round() ?? 0}m)', style: const TextStyle(fontSize: 12)),
                              ),
                            const SizedBox(height: 8),
                            TextField(controller: _addressCtrl, decoration: const InputDecoration(labelText: 'Field Address')),
                            const SizedBox(height: 8),
                            TextField(controller: _correctionCtrl, decoration: const InputDecoration(labelText: 'Location Correction Note (Optional)')),
                            const SizedBox(height: 8),
                            FilledButton(onPressed: _busy ? null : _saveInspection, child: const Text('Save Field Inspection')),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: 12),
                    Card(
                      child: Padding(
                        padding: const EdgeInsets.all(14),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            Text('2. Before-Work Photos (${beforeList.length})', style: const TextStyle(fontWeight: FontWeight.bold, color: AppTheme.navy)),
                            const SizedBox(height: 8),
                            Wrap(
                              spacing: 8,
                              children: [
                                OutlinedButton.icon(
                                  onPressed: _busy ? null : () => _captureAndUpload('BEFORE', ImageSource.camera),
                                  icon: const Icon(Icons.camera_alt_outlined, size: 18),
                                  label: const Text('Take Before Photo'),
                                ),
                                OutlinedButton.icon(
                                  onPressed: _busy ? null : () => _captureAndUpload('BEFORE', ImageSource.gallery),
                                  icon: const Icon(Icons.photo_library_outlined, size: 18),
                                  label: const Text('Gallery'),
                                ),
                              ],
                            ),
                            const SizedBox(height: 8),
                            OutlinedButton(
                              onPressed: _busy ? null : () => _runAi('ai-visual-analysis', 'GPT Visual Analysis'),
                              child: const Text('Request GPT Visual Analysis'),
                            ),
                            if (visual != null) ...[
                              const SizedBox(height: 8),
                              Text('Summary: ${visual['visual_summary'] ?? ''}', style: const TextStyle(fontSize: 12)),
                              Text('Quality: ${visual['evidence_quality'] ?? ''}', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600)),
                            ],
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: 12),
                    Card(
                      child: Padding(
                        padding: const EdgeInsets.all(14),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            Text('3. After-Work Photos (${afterList.length})', style: const TextStyle(fontWeight: FontWeight.bold, color: AppTheme.navy)),
                            const SizedBox(height: 8),
                            Wrap(
                              spacing: 8,
                              children: [
                                OutlinedButton.icon(
                                  onPressed: _busy ? null : () => _captureAndUpload('AFTER', ImageSource.camera),
                                  icon: const Icon(Icons.camera_alt_outlined, size: 18),
                                  label: const Text('Take After Photo'),
                                ),
                                OutlinedButton.icon(
                                  onPressed: _busy ? null : () => _captureAndUpload('AFTER', ImageSource.gallery),
                                  icon: const Icon(Icons.photo_library_outlined, size: 18),
                                  label: const Text('Gallery'),
                                ),
                              ],
                            ),
                            const SizedBox(height: 8),
                            OutlinedButton(
                              onPressed: _busy ? null : () => _runAi('ai-comparison', 'Before/After Comparison'),
                              child: const Text('Request GPT Before/After Comparison'),
                            ),
                            if (comparison != null) ...[
                              const SizedBox(height: 8),
                              Text('Assessment: ${comparison['apparent_improvement'] ?? ''}', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600)),
                            ],
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: 12),
                    Card(
                      child: Padding(
                        padding: const EdgeInsets.all(14),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            const Text('4. Work Execution & Resolution Report', style: TextStyle(fontWeight: FontWeight.bold, color: AppTheme.navy)),
                            const SizedBox(height: 8),
                            TextField(controller: _workDescCtrl, maxLines: 3, decoration: const InputDecoration(labelText: 'Work Performed (min 10 chars)')),
                            const SizedBox(height: 8),
                            TextField(controller: _materialsCtrl, decoration: const InputDecoration(labelText: 'Materials Used (Optional)')),
                            const SizedBox(height: 8),
                            TextField(controller: _remainingCtrl, decoration: const InputDecoration(labelText: 'Remaining Issues (Optional)')),
                            const SizedBox(height: 8),
                            TextField(controller: _remarksCtrl, decoration: const InputDecoration(labelText: 'Officer Remarks (Required)')),
                            const SizedBox(height: 8),
                            TextField(controller: _exceptionCtrl, decoration: const InputDecoration(labelText: 'Photo Exception Reason (if no photos)')),
                            const SizedBox(height: 12),
                            FilledButton(
                              onPressed: _busy ? null : _submitResolutionReport,
                              child: const Text('Submit for Admin Verification'),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
    );
  }
}
