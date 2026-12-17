import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../environments/environment';
import type { ApiResponse } from '../../../core/models/auth.models';
import { ApiService } from '../../../core/services/api.service';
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
}
