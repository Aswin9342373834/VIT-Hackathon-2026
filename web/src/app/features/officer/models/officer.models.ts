export type {
  AiAnalysisResult,
  ComplaintDetailResponse,
  ComplaintHistoryItem,
  ComplaintItem,
  ComplaintStatus,
  DepartmentItem,
  UrgencyLevel,
} from '../../citizen/models/citizen.models';
export {
  COMPLAINT_STATUSES,
  DEFAULT_CATEGORIES,
  URGENCY_LEVELS,
} from '../../citizen/models/citizen.models';

export interface AnalyticsOverview {
  totalComplaints: number;
  byStatus: Record<string, number>;
  byUrgency: Record<string, number>;
  byDepartment: Record<string, number>;
}

export interface UpdateComplaintPayload {
  status?: string;
  department?: string;
  urgency?: string;
  note?: string;
}

export interface AssignComplaintPayload {
  officerId: string;
  department?: string;
  notes?: string;
}

export interface AssignComplaintResponse {
  complaintId: string;
  assignedOfficerId: string;
  department: string;
  status: string;
}
