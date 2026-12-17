export const COMPLAINT_STATUSES = [
  'Submitted',
  'In Review',
  'Assigned',
  'In Progress',
  'Work Reported Completed',
  'Pending Admin Verification',
  'Verified Completed',
  'Reopened',
  'Resolved',
  'Closed',
] as const;

export type ComplaintStatus = (typeof COMPLAINT_STATUSES)[number];

export const URGENCY_LEVELS = ['Low', 'Medium', 'High', 'Critical'] as const;
export type UrgencyLevel = (typeof URGENCY_LEVELS)[number];

export const DEFAULT_CATEGORIES = [
  'Water',
  'Roads',
  'Electricity',
  'Sanitation',
  'Health',
  'Police',
] as const;

export const ALLOWED_ATTACHMENT_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
] as const;

export const ALLOWED_ATTACHMENT_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.pdf'] as const;
export const MAX_ATTACHMENT_SIZE_BYTES = 5 * 1024 * 1024;
export const MAX_ATTACHMENTS_PER_UPLOAD = 3;

export interface AttachmentMetadata {
  filename: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
}

export interface GeoPoint {
  type: 'Point';
  coordinates: [number, number]; // [longitude, latitude]
}

export interface LocationDetails {
  area?: string;
  district?: string;
  state?: string;
  pinCode?: string;
  accuracyMeters?: number;
}

export interface ComplaintItem {
  id: string;
  referenceId: string;
  citizenId: string;
  title: string;
  description: string;
  department: string;
  urgency: UrgencyLevel;
  status: ComplaintStatus;
  assignedOfficerId: string | null;
  aiAnalysisId: string | null;
  address: string | null;
  locationDetails?: LocationDetails | null;
  location: GeoPoint | null;
  attachments: AttachmentMetadata[];
  createdAt: string;
  updatedAt: string;
}

export interface ComplaintHistoryItem {
  id: string;
  fromStatus: ComplaintStatus | null;
  toStatus: ComplaintStatus;
  changedByRole: 'citizen' | 'officer' | 'admin';
  note: string | null;
  createdAt: string;
}

export interface SimilarComplaint {
  referenceId: string;
  similarityScore: number;
  summary: string;
}

export interface AiAnalysisResult {
  predictedDepartment: string;
  departmentConfidence: number;
  departmentExplanation: string;
  predictedUrgency: UrgencyLevel;
  urgencyExplanation: string;
  summary: string;
  similarComplaints?: SimilarComplaint[];
}

export interface ComplaintDetailResponse {
  complaint: ComplaintItem;
  aiAnalysis: AiAnalysisResult | null;
  history: ComplaintHistoryItem[];
}

export interface TrackComplaintResponse {
  complaint: ComplaintItem;
  history: ComplaintHistoryItem[];
}

export interface CreateComplaintPayload {
  title: string;
  description: string;
  department?: string;
  urgency?: UrgencyLevel;
  address?: string;
  locationDetails?: LocationDetails;
  location?: GeoPoint;
}

export interface DepartmentItem {
  id: string;
  name: string;
  code: string;
  description: string;
  isActive: boolean;
}

export interface NotificationItem {
  id: string;
  complaintId: string | null;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface ResolutionEvidenceItem {
  filename: string;
  originalName: string;
  mimeType: string;
  sizeBytes?: number;
  evidenceType: 'CITIZEN' | 'BEFORE' | 'AFTER';
  uploadedAt: string;
  gps?: {
    latitude: number;
    longitude: number;
    accuracyMeters?: number;
  };
}

export interface AiVisualAnalysisRecord {
  visual_summary: string;
  observed_issues: string[];
  possible_cause: string;
  suggested_actions: string[];
  visible_safety_concerns: string[];
  evidence_quality: 'HIGH' | 'MEDIUM' | 'LOW' | 'INSUFFICIENT';
  confidence: number;
  requires_human_review: boolean;
  limitations: string;
  provider: string;
  analyzedAt?: string;
}

export interface AiComparisonRecord {
  before_observations: string[];
  after_observations: string[];
  visible_changes: string[];
  apparent_improvement:
    | 'VISIBLE_IMPROVEMENT'
    | 'PARTIAL_IMPROVEMENT'
    | 'NO_CLEAR_IMPROVEMENT'
    | 'INSUFFICIENT_EVIDENCE'
    | 'HUMAN_REVIEW_REQUIRED';
  remaining_visible_issues: string[];
  evidence_sufficiency: 'SUFFICIENT' | 'PARTIAL' | 'INSUFFICIENT';
  confidence: number;
  requires_admin_verification: boolean;
  limitations: string;
  provider: string;
  comparedAt?: string;
}

export interface CitizenResolutionFeedback {
  solved: boolean;
  comment?: string;
  submittedAt: string;
}

export interface ComplaintResolutionReport {
  id?: string;
  complaintId: string;
  officerId?: string;
  beforeEvidence: ResolutionEvidenceItem[];
  afterEvidence: ResolutionEvidenceItem[];
  inspectionLocation?: {
    latitude?: number;
    longitude?: number;
    accuracyMeters?: number;
    address?: string;
    manualCorrectionNote?: string;
    capturedAt?: string;
  };
  inspectionTimestamp?: string;
  workDescription?: string | null;
  materialsUsed?: string;
  actionsTaken?: string;
  remainingIssues?: string;
  followUpRequired?: boolean;
  photoExceptionReason?: string;
  aiVisualAnalysis?: AiVisualAnalysisRecord;
  aiComparisonResult?: AiComparisonRecord;
  officerRemarks?: string;
  verificationStatus:
    | 'DRAFT'
    | 'PENDING_ADMIN_VERIFICATION'
    | 'VERIFIED_COMPLETED'
    | 'ADDITIONAL_EVIDENCE_REQUESTED'
    | 'REJECTED'
    | 'REOPENED';
  adminId?: string | null;
  adminRemarks?: string;
  adminVerifiedAt?: string;
  citizenFeedback?: CitizenResolutionFeedback | null;
  updatedAt: string;
}

export interface UpdateProfilePayload {
  name?: string;
  phone?: string;
}
