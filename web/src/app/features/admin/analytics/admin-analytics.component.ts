import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ApiService } from '../../../core/services/api.service';
import {
  COMPLAINT_STATUSES,
  URGENCY_LEVELS,
  type AnalyticsOverview,
} from '../models/admin.models';
import { AdminService } from '../services/admin.service';

@Component({
  selector: 'app-admin-analytics',
  standalone: true,
  templateUrl: './admin-analytics.component.html',
})
export class AdminAnalyticsComponent implements OnInit {
  private readonly adminService = inject(AdminService);

  readonly overview = signal<AnalyticsOverview | null>(null);
  readonly isLoading = signal(true);
  readonly errorMessage = signal<string | null>(null);

  readonly statusRows = computed(() => {
    const data = this.overview();
    const total = data?.totalComplaints ?? 0;
    return COMPLAINT_STATUSES.map((label) => {
      const count = data?.byStatus[label] ?? 0;
      const percent = total > 0 ? Math.round((count / total) * 100) : 0;
      return { label, count, percent };
    });
  });

  readonly urgencyRows = computed(() => {
    const data = this.overview();
    const total = data?.totalComplaints ?? 0;
    return URGENCY_LEVELS.map((label) => {
      const count = data?.byUrgency[label] ?? 0;
      const percent = total > 0 ? Math.round((count / total) * 100) : 0;
      return { label, count, percent };
    });
  });

  readonly departmentRows = computed(() => {
    const data = this.overview();
    const total = data?.totalComplaints ?? 0;
    return Object.entries(data?.byDepartment ?? {})
      .map(([label, count]) => ({
        label,
        count,
        percent: total > 0 ? Math.round((count / total) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count);
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    this.adminService.getAnalyticsOverview().subscribe({
      next: (data) => {
        this.overview.set(data);
        this.isLoading.set(false);
      },
      error: (err: unknown) => {
        this.errorMessage.set(ApiService.extractErrorMessage(err));
        this.isLoading.set(false);
      },
    });
  }
}
