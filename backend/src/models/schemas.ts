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
  'Resolved',
  'Closed',
] as const;
export type ComplaintStatus = (typeof COMPLAINT_STATUSES)[number];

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
  uploadedAt: Date;
}

export interface GeoPoint {
  type: 'Point';
  coordinates: [number, number]; // [longitude, latitude]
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
