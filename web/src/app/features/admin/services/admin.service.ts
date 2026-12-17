import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../environments/environment';
import type { ApiResponse } from '../../../core/models/auth.models';
import { ApiService } from '../../../core/services/api.service';
import type { ComplaintResolutionReport } from '../../citizen/models/citizen.models';
import type {
  AdminUserItem,
  AnalyticsOverview,
  AssignComplaintPayload,
  AssignComplaintResponse,
  AssignOfficerDepartmentPayload,
  AuditLogItem,
  ComplaintDetailResponse,
  ComplaintItem,
  CreateDepartmentPayload,
  CreateOfficerPayload,
  CreatedOfficerResponse,
  DepartmentItem,
  NotificationItem,
  UpdateComplaintPayload,
} from '../models/admin.models';

@Injectable({ providedIn: 'root' })
export class AdminService {
  private readonly api = inject(ApiService);
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiBaseUrl;

  getUsers(): Observable<AdminUserItem[]> {
    return this.api.get<AdminUserItem[]>('/users').pipe(map((res) => res.data));
  }

  createOfficer(payload: CreateOfficerPayload): Observable<CreatedOfficerResponse> {
    return this.api
      .post<CreatedOfficerResponse>('/users/officers', payload)
      .pipe(map((res) => res.data));
  }

  getDepartments(): Observable<DepartmentItem[]> {
    return this.api.get<DepartmentItem[]>('/departments').pipe(map((res) => res.data));
  }

  createDepartment(payload: CreateDepartmentPayload): Observable<DepartmentItem> {
    return this.api.post<DepartmentItem>('/departments', payload).pipe(map((res) => res.data));
  }

  assignOfficerToDepartment(
    payload: AssignOfficerDepartmentPayload,
  ): Observable<AssignOfficerDepartmentPayload> {
    return this.api
      .post<AssignOfficerDepartmentPayload>('/departments/assign-officer', payload)
      .pipe(map((res) => res.data));
  }

  getAllComplaints(filters?: {
    department?: string;
    status?: string;
    urgency?: string;
  }): Observable<ComplaintItem[]> {
    let params = new HttpParams();
    if (filters?.department) params = params.set('department', filters.department);
    if (filters?.status) params = params.set('status', filters.status);
    if (filters?.urgency) params = params.set('urgency', filters.urgency);

    return this.http
      .get<ApiResponse<ComplaintItem[]>>(`${this.baseUrl}/complaints`, { params })
      .pipe(map((res) => res.data));
  }

  getComplaintDetails(id: string): Observable<ComplaintDetailResponse> {
    return this.api
      .get<ComplaintDetailResponse>(`/complaints/${encodeURIComponent(id)}`)
      .pipe(map((res) => res.data));
  }

  updateComplaint(id: string, payload: UpdateComplaintPayload): Observable<ComplaintItem> {
    return this.api
      .patch<ComplaintItem>(`/complaints/${encodeURIComponent(id)}`, payload)
      .pipe(map((res) => res.data));
  }

  getResolutionReport(id: string): Observable<ComplaintResolutionReport | null> {
    return this.api
      .get<ComplaintResolutionReport | null>(`/complaints/${encodeURIComponent(id)}/resolution-report`)
      .pipe(map((res) => res.data));
  }

  getResolutionReportsDashboard(): Observable<{
    counts: {
      awaitingVerification: number;
      approvedResolutions: number;
      rejectedResolutions: number;
      additionalEvidenceRequested: number;
      reopenedComplaints: number;
    };
    reports: Array<{
      id: string;
      complaintId: string;
      referenceId: string;
      title: string;
      department: string;
      complaintStatus: string;
      officerId: string;
      officerName: string;
      verificationStatus: string;
      beforeCount: number;
      afterCount: number;
      apparentImprovement: string | null;
      submittedAt: string;
    }>;
  }> {
    return this.api
      .get<{
        counts: {
          awaitingVerification: number;
          approvedResolutions: number;
          rejectedResolutions: number;
          additionalEvidenceRequested: number;
          reopenedComplaints: number;
        };
        reports: Array<{
          id: string;
          complaintId: string;
          referenceId: string;
          title: string;
          department: string;
          complaintStatus: string;
          officerId: string;
          officerName: string;
          verificationStatus: string;
          beforeCount: number;
          afterCount: number;
          apparentImprovement: string | null;
          submittedAt: string;
        }>;
      }>('/complaints/resolution-reports')
      .pipe(map((res) => res.data));
  }

  verifyResolution(
    id: string,
    payload: {
      action:
        | 'VERIFY_COMPLETION'
        | 'REQUEST_ADDITIONAL_EVIDENCE'
        | 'REJECT_REPORT'
        | 'REOPEN_COMPLAINT';
      reason: string;
    },
  ): Observable<ComplaintResolutionReport> {
    return this.api
      .post<ComplaintResolutionReport>(
        `/complaints/${encodeURIComponent(id)}/admin-verification`,
        payload,
      )
      .pipe(map((res) => res.data));
  }

  fetchAttachmentBlob(id: string, filename: string): Observable<Blob> {
    return this.http.get(
      `${this.baseUrl}/complaints/${encodeURIComponent(id)}/attachments/${encodeURIComponent(filename)}`,
      { responseType: 'blob' },
    );
  }

  assignComplaint(id: string, payload: AssignComplaintPayload): Observable<AssignComplaintResponse> {
    return this.api
      .post<AssignComplaintResponse>(`/complaints/${encodeURIComponent(id)}/assign`, payload)
      .pipe(map((res) => res.data));
  }

  getAnalyticsOverview(): Observable<AnalyticsOverview> {
    return this.api.get<AnalyticsOverview>('/analytics/overview').pipe(map((res) => res.data));
  }

  getAuditLogs(): Observable<AuditLogItem[]> {
    return this.api.get<AuditLogItem[]>('/analytics/audit-logs').pipe(map((res) => res.data));
  }

  getNotifications(): Observable<NotificationItem[]> {
    return this.api.get<NotificationItem[]>('/notifications').pipe(map((res) => res.data));
  }
}
