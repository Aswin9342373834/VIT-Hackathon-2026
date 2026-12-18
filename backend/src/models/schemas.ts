import type { ObjectId } from 'mongodb';
import { z } from 'zod';

export const USER_ROLES = ['citizen', 'officer', 'admin'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const URGENCY_LEVELS = ['Low', 'Medium', 'High', 'Critical'] as const;
export type UrgencyLevel = (typeof URGENCY_LEVELS)[number];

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

export const EVIDENCE_TYPES = ['CITIZEN', 'BEFORE', 'AFTER'] as const;
export type EvidenceType = (typeof EVIDENCE_TYPES)[number];

export const VERIFICATION_STATUSES = [
  'DRAFT',
  'PENDING_ADMIN_VERIFICATION',
  'VERIFIED_COMPLETED',
  'ADDITIONAL_EVIDENCE_REQUESTED',
  'REJECTED',
  'REOPENED',
] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

export const DEFAULT_DEPARTMENTS = [
  { name: 'Water', code: 'WATER', description: 'Water supply, pipelines, and contamination' },
  { name: 'Roads', code: 'ROADS', description: 'Roads, potholes, bridges, and drainage' },
  { name: 'Electricity', code: 'ELECTRICITY', description: 'Power outages, transformers, and streetlights' },
  { name: 'Sanitation', code: 'SANITATION', description: 'Waste collection, sewage, and public hygiene' },
  { name: 'Health', code: 'HEALTH', description: 'Public health centres, sanitation hazards, and medical aid' },
  { name: 'Police', code: 'POLICE', description: 'Public safety, traffic hazards, and law enforcement' },
] as const;

export interface UserDocument {
  _id?: ObjectId;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  phone?: string;
  department?: string;
  isActive: boolean;
  passwordResetTokenHash?: string;
  passwordResetExpiresAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface DepartmentDocument {
  _id?: ObjectId;
  name: string;
  code: string;
  description: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface AttachmentMetadata {
  filename: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  gridfsFileId?: ObjectId;
  uploadedAt: Date;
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

export interface ComplaintDocument {
  _id?: ObjectId;
  referenceId: string;
  citizenId: ObjectId;
  title: string;
  description: string;
  department: string;
  urgency: UrgencyLevel;
  status: ComplaintStatus;
  assignedOfficerId?: ObjectId;
  aiAnalysisId?: ObjectId;
  location?: GeoPoint;
  address?: string;
  locationDetails?: LocationDetails;
  attachments: AttachmentMetadata[];
  createdAt: Date;
  updatedAt: Date;
}

export interface ComplaintAssignmentDocument {
  _id?: ObjectId;
  complaintId: ObjectId;
  department: string;
  officerId: ObjectId;
  assignedById: ObjectId;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ComplaintStatusHistoryDocument {
  _id?: ObjectId;
  complaintId: ObjectId;
  fromStatus?: ComplaintStatus;
  toStatus: ComplaintStatus;
  changedById: ObjectId;
  changedByRole: UserRole;
  note?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface AiAnalysisResultDocument {
  _id?: ObjectId;
  complaintId: ObjectId;
  predictedDepartment: string;
  departmentConfidence: number;
  departmentExplanation: string;
  predictedUrgency: UrgencyLevel;
  urgencyExplanation: string;
  summary: string;
  similarComplaints: Array<{
    referenceId: string;
    similarityScore: number;
    summary: string;
  }>;
  urgencyConfidence?: number;
  requiresHumanReview?: boolean;
  humanReviewReasons?: string[];
  modelVersion?: string;
  processingTimeMs?: number;
  officerReviewed?: boolean;
  correctedDepartment?: string;
  correctedUrgency?: UrgencyLevel;
  reviewedById?: ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

export interface NotificationDocument {
  _id?: ObjectId;
  userId: ObjectId;
  complaintId?: ObjectId;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface AuditLogDocument {
  _id?: ObjectId;
  actorId?: ObjectId;
  actorRole?: UserRole;
  action: string;
  resourceType: string;
  resourceId?: string;
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

export interface ResolutionEvidenceItem {
  filename: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  gridfsFileId?: ObjectId;
  evidenceType: EvidenceType;
  uploadedById: ObjectId;
  uploadedAt: Date;
  gps?: {
    latitude: number;
    longitude: number;
    accuracyMeters?: number;
  };
}

export interface InspectionLocationRecord {
  latitude?: number;
  longitude?: number;
  accuracyMeters?: number;
  address?: string;
  inspectionNotes?: string;
  manualCorrectionNote?: string;
  capturedAt?: Date;
}

export interface AiVisualAnalysisRecord {
  visual_summary: string;
  problem_summary?: string;
  visible_observations?: string[];
  observed_issues: string[];
  possible_cause: string;
  possible_causes?: string[];
  suggested_actions: string[];
  suggested_solutions?: string[];
  recommended_actions?: string[];
  required_materials_if_identifiable?: string[];
  visible_safety_concerns: string[];
  potential_safety_risks?: string[];
  further_inspection_required?: boolean;
  evidence_quality: 'HIGH' | 'MEDIUM' | 'LOW' | 'INSUFFICIENT';
  confidence: number;
  requires_human_review: boolean;
  limitations: string;
  provider: string;
  analyzedAt: Date;
}

export interface AiComparisonRecord {
  before_observations: string[];
  after_observations: string[];
  visible_changes: string[];
  visible_improvements?: string[];
  remaining_issues?: string[];
  comparison_summary?: string;
  apparent_improvement:
    | 'VISIBLE_IMPROVEMENT'
    | 'PARTIAL_IMPROVEMENT'
    | 'NO_CLEAR_IMPROVEMENT'
    | 'INSUFFICIENT_EVIDENCE'
    | 'HUMAN_REVIEW_REQUIRED';
  remaining_visible_issues: string[];
  evidence_quality?: 'HIGH' | 'MEDIUM' | 'LOW' | 'INSUFFICIENT';
  evidence_sufficiency: 'SUFFICIENT' | 'PARTIAL' | 'INSUFFICIENT';
  confidence: number;
  requires_admin_verification: boolean;
  limitations: string;
  provider: string;
  comparedAt: Date;
}

export interface CitizenResolutionFeedback {
  solved: boolean;
  comment?: string;
  submittedAt: Date;
}

export interface ComplaintResolutionReportDocument {
  _id?: ObjectId;
  complaintId: ObjectId;
  officerId: ObjectId;
  beforeEvidence: ResolutionEvidenceItem[];
  afterEvidence: ResolutionEvidenceItem[];
  inspectionLocation?: InspectionLocationRecord;
  inspectionTimestamp?: Date;
  workDescription?: string;
  materialsUsed?: string;
  actionsTaken?: string;
  workStartedAt?: Date;
  workCompletedAt?: Date;
  remainingIssues?: string;
  followUpRequired?: boolean;
  photoExceptionReason?: string;
  aiVisualAnalysis?: AiVisualAnalysisRecord;
  aiComparisonResult?: AiComparisonRecord;
  officerRemarks?: string;
  verificationStatus: VerificationStatus;
  adminId?: ObjectId;
  adminRemarks?: string;
  adminVerifiedAt?: Date;
  citizenFeedback?: CitizenResolutionFeedback;
  createdAt: Date;
  updatedAt: Date;
}

// ============================================================================
// Zod Request Validation Schemas
// ============================================================================

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(8).max(128),
  phone: z.string().trim().min(7).max(20).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().min(7).max(20).optional(),
});

export const createComplaintSchema = z.object({
  title: z.string().trim().min(5).max(200),
  description: z.string().trim().min(10).max(5000),
  department: z.string().trim().min(2).max(60).optional(),
  urgency: z.enum(URGENCY_LEVELS).optional(),
  address: z.string().trim().max(300).optional(),
  locationDetails: z
    .object({
      area: z.string().trim().max(120).optional(),
      district: z.string().trim().max(120).optional(),
      state: z.string().trim().max(120).optional(),
      pinCode: z.string().trim().max(20).optional(),
      accuracyMeters: z.number().min(0).max(100000).optional(),
    })
    .optional(),
  location: z
    .object({
      type: z.literal('Point'),
      coordinates: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]),
    })
    .optional(),
});

export const updateComplaintSchema = z.object({
  status: z.enum(COMPLAINT_STATUSES).optional(),
  department: z.string().trim().min(2).max(60).optional(),
  urgency: z.enum(URGENCY_LEVELS).optional(),
  note: z.string().trim().max(1000).optional(),
});

export const assignComplaintSchema = z.object({
  officerId: z.string().trim().min(1),
  department: z.string().trim().min(2).max(60).optional(),
  notes: z.string().trim().max(500).optional(),
});

export const createDepartmentSchema = z.object({
  name: z.string().trim().min(2).max(60),
  code: z.string().trim().min(2).max(20).toUpperCase(),
  description: z.string().trim().min(4).max(300),
});

export const assignOfficerDepartmentSchema = z.object({
  officerId: z.string().trim().min(1),
  department: z.string().trim().min(2).max(60),
});

export const createOfficerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(8).max(128),
  department: z.string().trim().min(2).max(60),
  phone: z.string().trim().min(7).max(20).optional(),
});

export const fieldInspectionSchema = z.object({
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  accuracyMeters: z.number().min(0).max(100000).optional(),
  address: z.string().trim().max(300).optional(),
  inspectionNotes: z.string().trim().max(1500).optional(),
  manualCorrectionNote: z.string().trim().max(500).optional(),
  inspectionTimestamp: z.string().datetime().optional(),
});

export const workProgressSchema = z.object({
  status: z.enum(['In Progress', 'Work Reported Completed']).optional(),
  workDescription: z.string().trim().min(5).max(3000),
  materialsUsed: z.string().trim().max(1000).optional(),
  actionsTaken: z.string().trim().max(2000).optional(),
  workStartedAt: z.string().datetime().optional(),
  workCompletedAt: z.string().datetime().optional(),
  remainingIssues: z.string().trim().max(1500).optional(),
  followUpRequired: z.boolean().optional(),
  officerRemarks: z.string().trim().max(1500).optional(),
});

export const resolutionReportSchema = z.object({
  workDescription: z.string().trim().min(10).max(3000),
  materialsUsed: z.string().trim().max(1000).optional(),
  actionsTaken: z.string().trim().max(2000).optional(),
  remainingIssues: z.string().trim().max(1500).optional(),
  followUpRequired: z.boolean().optional(),
  officerRemarks: z.string().trim().min(3).max(1500),
  photoExceptionReason: z.string().trim().max(500).optional(),
});

export const adminVerificationSchema = z.object({
  action: z.enum([
    'VERIFY_COMPLETION',
    'REQUEST_ADDITIONAL_EVIDENCE',
    'REJECT_REPORT',
    'REOPEN_COMPLAINT',
  ]),
  reason: z.string().trim().min(3).max(1500),
});

export const citizenFeedbackSchema = z.object({
  solved: z.boolean(),
  comment: z.string().trim().max(1000).optional(),
});
