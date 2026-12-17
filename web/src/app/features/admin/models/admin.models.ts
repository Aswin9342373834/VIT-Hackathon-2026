import type { UserRole } from '../../../core/models/auth.models';

export type {
  AiAnalysisResult,
  ComplaintDetailResponse,
  ComplaintHistoryItem,
  ComplaintItem,
  ComplaintStatus,
  DepartmentItem,
  NotificationItem,
  UrgencyLevel,
} from '../../citizen/models/citizen.models';
export {
  COMPLAINT_STATUSES,
  DEFAULT_CATEGORIES,
  URGENCY_LEVELS,
} from '../../citizen/models/citizen.models';
export type {
  AnalyticsOverview,
  AssignComplaintPayload,
  AssignComplaintResponse,
  UpdateComplaintPayload,
} from '../../officer/models/officer.models';

export interface AdminUserItem {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  department: string | null;
  phone: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface CreateOfficerPayload {
  name: string;
  email: string;
  password: string;
  department: string;
  phone?: string;
}

export interface CreatedOfficerResponse {
  id: string;
  name: string;
  email: string;
  role: 'officer';
  department: string;
}

export interface CreateDepartmentPayload {
  name: string;
  code: string;
  description: string;
}

export interface AssignOfficerDepartmentPayload {
  officerId: string;
  department: string;
}

export interface AuditLogItem {
  id: string;
  actorId: string | null;
  actorRole: UserRole | null;
  action: string;
  resourceType: string;
  resourceId: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}
