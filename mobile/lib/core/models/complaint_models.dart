const List<String> defaultCategories = [
  'Water',
  'Roads',
  'Electricity',
  'Sanitation',
  'Health',
  'Police',
];

const List<String> complaintStatuses = [
  'Submitted',
  'In Review',
  'Assigned',
  'In Progress',
  'Resolved',
  'Closed',
];

const List<String> urgencyLevels = ['Low', 'Medium', 'High', 'Critical'];

const List<String> allowedAttachmentExtensions = ['.jpg', '.jpeg', '.png', '.webp', '.pdf'];
const int maxAttachmentSizeBytes = 5 * 1024 * 1024;
const int maxAttachmentsPerUpload = 3;

class AttachmentMetadata {
  const AttachmentMetadata({
    required this.filename,
    required this.originalName,
    required this.mimeType,
    required this.sizeBytes,
    required this.uploadedAt,
  });

  final String filename;
  final String originalName;
  final String mimeType;
  final int sizeBytes;
  final String uploadedAt;

  factory AttachmentMetadata.fromJson(Map<String, dynamic> json) {
    return AttachmentMetadata(
      filename: (json['filename'] ?? '').toString(),
      originalName: (json['originalName'] ?? '').toString(),
      mimeType: (json['mimeType'] ?? '').toString(),
      sizeBytes: (json['sizeBytes'] as num?)?.toInt() ?? 0,
      uploadedAt: (json['uploadedAt'] ?? '').toString(),
    );
  }
}

class ComplaintItem {
  const ComplaintItem({
    required this.id,
    required this.referenceId,
    required this.citizenId,
    required this.title,
    required this.description,
    required this.department,
    required this.urgency,
    required this.status,
    required this.attachments,
    required this.createdAt,
    required this.updatedAt,
    this.address,
    this.aiAnalysisId,
  });

  final String id;
  final String referenceId;
  final String citizenId;
  final String title;
  final String description;
  final String department;
  final String urgency;
  final String status;
  final List<AttachmentMetadata> attachments;
  final String createdAt;
  final String updatedAt;
  final String? address;
  final String? aiAnalysisId;

  factory ComplaintItem.fromJson(Map<String, dynamic> json) {
    final rawAttachments = (json['attachments'] as List<dynamic>?) ?? const [];
    return ComplaintItem(
      id: (json['id'] ?? '').toString(),
      referenceId: (json['referenceId'] ?? '').toString(),
      citizenId: (json['citizenId'] ?? '').toString(),
      title: (json['title'] ?? '').toString(),
      description: (json['description'] ?? '').toString(),
      department: (json['department'] ?? 'General').toString(),
      urgency: (json['urgency'] ?? 'Medium').toString(),
      status: (json['status'] ?? 'Submitted').toString(),
      address: json['address']?.toString(),
      aiAnalysisId: json['aiAnalysisId']?.toString(),
      attachments: rawAttachments
          .map((e) => AttachmentMetadata.fromJson(e as Map<String, dynamic>))
          .toList(),
      createdAt: (json['createdAt'] ?? '').toString(),
      updatedAt: (json['updatedAt'] ?? '').toString(),
    );
  }
}

class ComplaintHistoryItem {
  const ComplaintHistoryItem({
    required this.id,
    required this.toStatus,
    required this.changedByRole,
    required this.createdAt,
    this.fromStatus,
    this.note,
  });

  final String id;
  final String? fromStatus;
  final String toStatus;
  final String changedByRole;
  final String? note;
  final String createdAt;

  factory ComplaintHistoryItem.fromJson(Map<String, dynamic> json) {
    return ComplaintHistoryItem(
      id: (json['id'] ?? '').toString(),
      fromStatus: json['fromStatus']?.toString(),
      toStatus: (json['toStatus'] ?? '').toString(),
      changedByRole: (json['changedByRole'] ?? '').toString(),
      note: json['note']?.toString(),
      createdAt: (json['createdAt'] ?? '').toString(),
    );
  }
}

class SimilarComplaint {
  const SimilarComplaint({
    required this.referenceId,
    required this.similarityScore,
    required this.summary,
  });

  final String referenceId;
  final double similarityScore;
  final String summary;

  factory SimilarComplaint.fromJson(Map<String, dynamic> json) {
    return SimilarComplaint(
      referenceId: (json['referenceId'] ?? '').toString(),
      similarityScore: (json['similarityScore'] as num?)?.toDouble() ?? 0.0,
      summary: (json['summary'] ?? '').toString(),
    );
  }
}

class AiAnalysisResult {
  const AiAnalysisResult({
    required this.predictedDepartment,
    required this.departmentConfidence,
    required this.departmentExplanation,
    required this.predictedUrgency,
    required this.urgencyExplanation,
    required this.summary,
    required this.similarComplaints,
    this.requiresHumanReview = true,
  });

  final String predictedDepartment;
  final double departmentConfidence;
  final String departmentExplanation;
  final String predictedUrgency;
  final String urgencyExplanation;
  final String summary;
  final List<SimilarComplaint> similarComplaints;
  final bool requiresHumanReview;

  factory AiAnalysisResult.fromJson(Map<String, dynamic> json) {
    final rawSimilar = (json['similarComplaints'] as List<dynamic>?) ?? const [];
    return AiAnalysisResult(
      predictedDepartment: (json['predictedDepartment'] ?? '').toString(),
      departmentConfidence: (json['departmentConfidence'] as num?)?.toDouble() ?? 0.0,
      departmentExplanation: (json['departmentExplanation'] ?? '').toString(),
      predictedUrgency: (json['predictedUrgency'] ?? 'Medium').toString(),
      urgencyExplanation: (json['urgencyExplanation'] ?? '').toString(),
      summary: (json['summary'] ?? '').toString(),
      requiresHumanReview: (json['requiresHumanReview'] as bool?) ?? true,
      similarComplaints: rawSimilar
          .map((e) => SimilarComplaint.fromJson(e as Map<String, dynamic>))
          .toList(),
    );
  }
}

class ComplaintDetailResponse {
  const ComplaintDetailResponse({
    required this.complaint,
    required this.history,
    this.aiAnalysis,
  });

  final ComplaintItem complaint;
  final AiAnalysisResult? aiAnalysis;
  final List<ComplaintHistoryItem> history;

  factory ComplaintDetailResponse.fromJson(Map<String, dynamic> json) {
    final rawHistory = (json['history'] as List<dynamic>?) ?? const [];
    final rawAi = json['aiAnalysis'] as Map<String, dynamic>?;
    return ComplaintDetailResponse(
      complaint: ComplaintItem.fromJson(json['complaint'] as Map<String, dynamic>),
      aiAnalysis: rawAi != null ? AiAnalysisResult.fromJson(rawAi) : null,
      history: rawHistory
          .map((e) => ComplaintHistoryItem.fromJson(e as Map<String, dynamic>))
          .toList(),
    );
  }
}

class TrackComplaintResponse {
  const TrackComplaintResponse({required this.complaint, required this.history});

  final ComplaintItem complaint;
  final List<ComplaintHistoryItem> history;

  factory TrackComplaintResponse.fromJson(Map<String, dynamic> json) {
    final rawHistory = (json['history'] as List<dynamic>?) ?? const [];
    return TrackComplaintResponse(
      complaint: ComplaintItem.fromJson(json['complaint'] as Map<String, dynamic>),
      history: rawHistory
          .map((e) => ComplaintHistoryItem.fromJson(e as Map<String, dynamic>))
          .toList(),
    );
  }
}

class NotificationItem {
  const NotificationItem({
    required this.id,
    required this.title,
    required this.message,
    required this.isRead,
    required this.createdAt,
    this.complaintId,
  });

  final String id;
  final String? complaintId;
  final String title;
  final String message;
  final bool isRead;
  final String createdAt;

  NotificationItem copyWith({bool? isRead}) {
    return NotificationItem(
      id: id,
      complaintId: complaintId,
      title: title,
      message: message,
      isRead: isRead ?? this.isRead,
      createdAt: createdAt,
    );
  }

  factory NotificationItem.fromJson(Map<String, dynamic> json) {
    return NotificationItem(
      id: (json['id'] ?? '').toString(),
      complaintId: json['complaintId']?.toString(),
      title: (json['title'] ?? '').toString(),
      message: (json['message'] ?? '').toString(),
      isRead: (json['isRead'] as bool?) ?? false,
      createdAt: (json['createdAt'] ?? '').toString(),
    );
  }
}
