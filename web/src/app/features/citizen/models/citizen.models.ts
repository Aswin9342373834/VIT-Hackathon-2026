export const COMPLAINT_STATUSES = [
  'Submitted',
  'In Review',
  'Assigned',
  'In Progress',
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

export interface UpdateProfilePayload {
  name?: string;
  phone?: string;
}
