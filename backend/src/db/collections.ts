import type { Collection, Db } from 'mongodb';
import type {
  AiAnalysisResultDocument,
  AuditLogDocument,
  ComplaintAssignmentDocument,
  ComplaintDocument,
  ComplaintResolutionReportDocument,
  ComplaintStatusHistoryDocument,
  DepartmentDocument,
  NotificationDocument,
  UserDocument,
} from '../models/schemas.js';

export interface Collections {
  users: Collection<UserDocument>;
  departments: Collection<DepartmentDocument>;
  complaints: Collection<ComplaintDocument>;
  complaintAssignments: Collection<ComplaintAssignmentDocument>;
  complaintStatusHistory: Collection<ComplaintStatusHistoryDocument>;
  complaintResolutionReports: Collection<ComplaintResolutionReportDocument>;
  aiAnalysisResults: Collection<AiAnalysisResultDocument>;
  notifications: Collection<NotificationDocument>;
  auditLogs: Collection<AuditLogDocument>;
}

export function getCollections(db: Db): Collections {
  return {
    users: db.collection<UserDocument>('users'),
    departments: db.collection<DepartmentDocument>('departments'),
    complaints: db.collection<ComplaintDocument>('complaints'),
    complaintAssignments: db.collection<ComplaintAssignmentDocument>('complaint_assignments'),
    complaintStatusHistory: db.collection<ComplaintStatusHistoryDocument>('complaint_status_history'),
    complaintResolutionReports: db.collection<ComplaintResolutionReportDocument>(
      'complaint_resolution_reports',
    ),
    aiAnalysisResults: db.collection<AiAnalysisResultDocument>('ai_analysis_results'),
    notifications: db.collection<NotificationDocument>('notifications'),
    auditLogs: db.collection<AuditLogDocument>('audit_logs'),
  };
}

export async function ensureDatabaseIndexes(db: Db): Promise<void> {
  const c = getCollections(db);

  await Promise.all([
    c.users.createIndex({ email: 1 }, { unique: true }),
    c.users.createIndex({ role: 1, department: 1 }),

    c.departments.createIndex({ code: 1 }, { unique: true }),
    c.departments.createIndex({ name: 1 }, { unique: true }),

    c.complaints.createIndex({ referenceId: 1 }, { unique: true }),
    c.complaints.createIndex({ citizenId: 1, createdAt: -1 }),
    c.complaints.createIndex({ department: 1, urgency: 1, status: 1 }),
    c.complaints.createIndex({ assignedOfficerId: 1, status: 1 }),
    c.complaints.createIndex({ location: '2dsphere' }),

    c.complaintAssignments.createIndex({ complaintId: 1, createdAt: -1 }),
    c.complaintAssignments.createIndex({ officerId: 1 }),

    c.complaintStatusHistory.createIndex({ complaintId: 1, createdAt: 1 }),
    c.complaintResolutionReports.createIndex({ complaintId: 1 }, { unique: true }),
    c.complaintResolutionReports.createIndex({ officerId: 1, verificationStatus: 1 }),
    c.aiAnalysisResults.createIndex({ complaintId: 1 }, { unique: true }),

    c.notifications.createIndex({ userId: 1, isRead: 1, createdAt: -1 }),
    c.auditLogs.createIndex({ actorId: 1, createdAt: -1 }),
    c.auditLogs.createIndex({ action: 1, createdAt: -1 }),
  ]);
}
