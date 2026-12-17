import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../environments/environment';
import type { ApiResponse } from '../../../core/models/auth.models';
import { ApiService } from '../../../core/services/api.service';
import type {
  AiComparisonRecord,
  AiVisualAnalysisRecord,
  ComplaintResolutionReport,
} from '../../citizen/models/citizen.models';
import type {
  AnalyticsOverview,
  AssignComplaintPayload,
  AssignComplaintResponse,
  ComplaintDetailResponse,
  ComplaintItem,
  DepartmentItem,
  UpdateComplaintPayload,
} from '../models/officer.models';

@Injectable({ providedIn: 'root' })
export class OfficerService {
  private readonly api = inject(ApiService);
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiBaseUrl;

  getAssignedComplaints(filters?: { status?: string; urgency?: string }): Observable<ComplaintItem[]> {
    let params = new HttpParams();
    if (filters?.status) {
      params = params.set('status', filters.status);
    }
    if (filters?.urgency) {
      params = params.set('urgency', filters.urgency);
    }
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

  assignComplaint(id: string, payload: AssignComplaintPayload): Observable<AssignComplaintResponse> {
    return this.api
      .post<AssignComplaintResponse>(`/complaints/${encodeURIComponent(id)}/assign`, payload)
      .pipe(map((res) => res.data));
  }

  getAnalyticsOverview(): Observable<AnalyticsOverview> {
    return this.api.get<AnalyticsOverview>('/analytics/overview').pipe(map((res) => res.data));
  }

  getDepartments(): Observable<DepartmentItem[]> {
    return this.api.get<DepartmentItem[]>('/departments').pipe(map((res) => res.data));
  }

  getResolutionReport(id: string): Observable<ComplaintResolutionReport | null> {
    return this.api
      .get<ComplaintResolutionReport | null>(`/complaints/${encodeURIComponent(id)}/resolution-report`)
      .pipe(map((res) => res.data));
  }

  recordFieldInspection(
    id: string,
    payload: {
      latitude?: number;
      longitude?: number;
      accuracyMeters?: number;
      address?: string;
      manualCorrectionNote?: string;
      inspectionTimestamp?: string;
    },
  ): Observable<ComplaintResolutionReport> {
    return this.api
      .patch<ComplaintResolutionReport>(
        `/complaints/${encodeURIComponent(id)}/field-inspection`,
        payload,
      )
      .pipe(map((res) => res.data));
  }

  uploadResolutionEvidence(
    id: string,
    evidenceType: 'BEFORE' | 'AFTER',
    files: File[],
    gps?: { latitude: number; longitude: number; accuracyMeters?: number },
  ): Observable<unknown> {
    const formData = new FormData();
    formData.append('evidenceType', evidenceType);
    if (gps) {
      formData.append('latitude', String(gps.latitude));
      formData.append('longitude', String(gps.longitude));
      if (gps.accuracyMeters !== undefined) {
        formData.append('accuracyMeters', String(gps.accuracyMeters));
      }
    }
    for (const file of files) {
      formData.append('files', file, file.name);
    }
    return this.http
      .post<ApiResponse<unknown>>(
        `${this.baseUrl}/complaints/${encodeURIComponent(id)}/evidence`,
        formData,
      )
      .pipe(map((res) => res.data));
  }

  removeResolutionEvidence(
    id: string,
    evidenceType: 'BEFORE' | 'AFTER',
    filename: string,
  ): Observable<unknown> {
    return this.http
      .delete<ApiResponse<unknown>>(
        `${this.baseUrl}/complaints/${encodeURIComponent(id)}/evidence/${evidenceType}/${encodeURIComponent(filename)}`,
      )
      .pipe(map((res) => res.data));
  }

  requestAiVisualAnalysis(id: string): Observable<AiVisualAnalysisRecord> {
    return this.api
      .post<AiVisualAnalysisRecord>(
        `/complaints/${encodeURIComponent(id)}/ai-visual-analysis`,
        {},
      )
      .pipe(map((res) => res.data));
  }

  updateWorkProgress(
    id: string,
    payload: {
      status?: 'In Progress' | 'Work Reported Completed';
      workDescription: string;
      materialsUsed?: string;
      actionsTaken?: string;
      remainingIssues?: string;
      followUpRequired?: boolean;
      officerRemarks?: string;
    },
  ): Observable<ComplaintResolutionReport> {
    return this.api
      .patch<ComplaintResolutionReport>(
        `/complaints/${encodeURIComponent(id)}/work-progress`,
        payload,
      )
      .pipe(map((res) => res.data));
  }

  requestAiComparison(id: string): Observable<AiComparisonRecord> {
    return this.api
      .post<AiComparisonRecord>(`/complaints/${encodeURIComponent(id)}/ai-comparison`, {})
      .pipe(map((res) => res.data));
  }

  submitResolutionReport(
    id: string,
    payload: {
      workDescription: string;
      materialsUsed?: string;
      actionsTaken?: string;
      remainingIssues?: string;
      followUpRequired?: boolean;
      officerRemarks: string;
      photoExceptionReason?: string;
    },
  ): Observable<ComplaintResolutionReport> {
    return this.api
      .post<ComplaintResolutionReport>(
        `/complaints/${encodeURIComponent(id)}/resolution-report`,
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
}
