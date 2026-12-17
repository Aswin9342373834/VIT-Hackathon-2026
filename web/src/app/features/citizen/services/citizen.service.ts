import { HttpClient, HttpEvent, HttpParams } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, map, tap } from 'rxjs';
import { environment } from '../../../../environments/environment';
import type { ApiResponse, AuthUser } from '../../../core/models/auth.models';
import { ApiService } from '../../../core/services/api.service';
import type {
  AttachmentMetadata,
  CitizenResolutionFeedback,
  ComplaintDetailResponse,
  ComplaintItem,
  ComplaintResolutionReport,
  CreateComplaintPayload,
  DepartmentItem,
  NotificationItem,
  TrackComplaintResponse,
  UpdateProfilePayload,
} from '../models/citizen.models';

@Injectable({ providedIn: 'root' })
export class CitizenService {
  private readonly api = inject(ApiService);
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiBaseUrl;

  private readonly notificationsSignal = signal<NotificationItem[]>([]);
  readonly notifications = this.notificationsSignal.asReadonly();
  readonly unreadCount = computed(
    () => this.notificationsSignal().filter((n) => !n.isRead).length,
  );

  getDepartments(): Observable<DepartmentItem[]> {
    return this.api.get<DepartmentItem[]>('/departments').pipe(map((res) => res.data));
  }

  getComplaints(filters?: { status?: string; urgency?: string }): Observable<ComplaintItem[]> {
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

  createComplaint(payload: CreateComplaintPayload): Observable<ComplaintItem> {
    return this.api.post<ComplaintItem>('/complaints', payload).pipe(map((res) => res.data));
  }

  uploadAttachments(
    complaintId: string,
    files: File[],
  ): Observable<HttpEvent<ApiResponse<{ complaintId: string; attachments: AttachmentMetadata[] }>>> {
    const formData = new FormData();
    for (const file of files) {
      formData.append('files', file, file.name);
    }

    return this.http.post<ApiResponse<{ complaintId: string; attachments: AttachmentMetadata[] }>>(
      `${this.baseUrl}/complaints/${encodeURIComponent(complaintId)}/attachments`,
      formData,
      {
        reportProgress: true,
        observe: 'events',
      },
    );
  }

  getComplaintDetails(id: string): Observable<ComplaintDetailResponse> {
    return this.api
      .get<ComplaintDetailResponse>(`/complaints/${encodeURIComponent(id)}`)
      .pipe(map((res) => res.data));
  }

  getResolutionReport(id: string): Observable<ComplaintResolutionReport | null> {
    return this.api
      .get<ComplaintResolutionReport | null>(`/complaints/${encodeURIComponent(id)}/resolution-report`)
      .pipe(map((res) => res.data));
  }

  submitResolutionFeedback(
    id: string,
    payload: { solved: boolean; comment?: string },
  ): Observable<CitizenResolutionFeedback> {
    return this.api
      .post<CitizenResolutionFeedback>(`/complaints/${encodeURIComponent(id)}/citizen-feedback`, payload)
      .pipe(map((res) => res.data));
  }

  fetchAttachmentBlob(id: string, filename: string): Observable<Blob> {
    return this.http.get(
      `${this.baseUrl}/complaints/${encodeURIComponent(id)}/attachments/${encodeURIComponent(filename)}`,
      { responseType: 'blob' },
    );
  }

  trackComplaint(referenceId: string): Observable<TrackComplaintResponse> {
    return this.api
      .get<TrackComplaintResponse>(`/complaints/track/${encodeURIComponent(referenceId.trim())}`)
      .pipe(map((res) => res.data));
  }

  loadNotifications(): Observable<NotificationItem[]> {
    return this.api.get<NotificationItem[]>('/notifications').pipe(
      map((res) => res.data),
      tap((items) => this.notificationsSignal.set(items)),
    );
  }

  markNotificationRead(id: string): Observable<{ id: string; isRead: boolean }> {
    return this.api
      .patch<{ id: string; isRead: boolean }>(`/notifications/${encodeURIComponent(id)}/read`, {})
      .pipe(
        map((res) => res.data),
        tap(() => {
          this.notificationsSignal.update((items) =>
            items.map((item) => (item.id === id ? { ...item, isRead: true } : item)),
          );
        }),
      );
  }

  updateProfile(payload: UpdateProfilePayload): Observable<AuthUser> {
    return this.api.patch<AuthUser>('/users/profile', payload).pipe(map((res) => res.data));
  }
}
