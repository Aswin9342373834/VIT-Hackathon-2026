import { DatePipe } from '@angular/common';
import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Subscription, forkJoin } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { AuthService } from '../../../core/services/auth.service';
import { RealtimeService } from '../../../core/services/realtime.service';
import { StatusBadgeComponent } from '../../citizen/components/status-badge.component';
import {
  COMPLAINT_STATUSES,
  URGENCY_LEVELS,
  type AnalyticsOverview,
  type ComplaintItem,
} from '../models/officer.models';
import { OfficerService } from '../services/officer.service';

@Component({
  selector: 'app-officer-dashboard',
  standalone: true,
  imports: [RouterLink, DatePipe, StatusBadgeComponent],
  templateUrl: './officer-dashboard.component.html',
})
export class OfficerDashboardComponent implements OnInit, OnDestroy {
  private readonly authService = inject(AuthService);
  private readonly officerService = inject(OfficerService);
  private readonly realtimeService = inject(RealtimeService);
  private realtimeSub?: Subscription;

  readonly user = this.authService.currentUser;
  readonly complaints = signal<ComplaintItem[]>([]);
  readonly analytics = signal<AnalyticsOverview | null>(null);
  readonly isLoading = signal(true);
  readonly errorMessage = signal<string | null>(null);

  readonly totalAssigned = computed(() => this.complaints().length);
  readonly pendingCount = computed(
    () =>
      this.complaints().filter((c) =>
        c.status === 'Submitted' || c.status === 'In Review' || c.status === 'Assigned',
      ).length,
  );
  readonly inProgressCount = computed(
    () => this.complaints().filter((c) => c.status === 'In Progress').length,
  );
  readonly highCriticalCount = computed(
    () =>
      this.complaints().filter((c) => c.urgency === 'High' || c.urgency === 'Critical').length,
  );
  readonly resolvedCount = computed(
    () =>
      this.complaints().filter((c) => c.status === 'Resolved' || c.status === 'Closed').length,
  );

  readonly recentAssignments = computed(() => this.complaints().slice(0, 6));

  readonly statusBreakdown = computed(() => {
    const overview = this.analytics();
    const total = overview?.totalComplaints ?? 0;
    return COMPLAINT_STATUSES.map((status) => {
      const count = overview?.byStatus[status] ?? 0;
      const percent = total > 0 ? Math.round((count / total) * 100) : 0;
      return { status, count, percent };
    });
  });

  readonly urgencyBreakdown = computed(() => {
    const overview = this.analytics();
    return URGENCY_LEVELS.map((urgency) => ({
      urgency,
      count: overview?.byUrgency[urgency] ?? 0,
    }));
  });

  ngOnInit(): void {
    this.loadDashboard();
    this.realtimeService.connect();
    this.realtimeSub = this.realtimeService.events$.subscribe(() => {
      this.loadDashboard();
    });
  }

  ngOnDestroy(): void {
    this.realtimeSub?.unsubscribe();
  }

  loadDashboard(): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    forkJoin({
      complaints: this.officerService.getAssignedComplaints(),
      analytics: this.officerService.getAnalyticsOverview(),
    }).subscribe({
      next: ({ complaints, analytics }) => {
        this.complaints.set(complaints);
        this.analytics.set(analytics);
        this.isLoading.set(false);
      },
      error: (err: unknown) => {
        this.errorMessage.set(ApiService.extractErrorMessage(err));
        this.isLoading.set(false);
      },
    });
  }
}
