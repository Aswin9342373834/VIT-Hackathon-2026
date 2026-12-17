import { DatePipe } from '@angular/common';
import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Subscription, forkJoin } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { AuthService } from '../../../core/services/auth.service';
import { RealtimeService } from '../../../core/services/realtime.service';
import { StatusBadgeComponent } from '../components/status-badge.component';
import { COMPLAINT_STATUSES, type ComplaintItem } from '../models/citizen.models';
import { CitizenService } from '../services/citizen.service';

@Component({
  selector: 'app-citizen-dashboard',
  standalone: true,
  imports: [RouterLink, DatePipe, StatusBadgeComponent],
  templateUrl: './citizen-dashboard.component.html',
})
export class CitizenDashboardComponent implements OnInit, OnDestroy {
  private readonly authService = inject(AuthService);
  private readonly citizenService = inject(CitizenService);
  private readonly realtimeService = inject(RealtimeService);
  private realtimeSub?: Subscription;

  readonly user = this.authService.currentUser;
  readonly complaints = signal<ComplaintItem[]>([]);
  readonly notifications = this.citizenService.notifications;
  readonly isLoading = signal(true);
  readonly errorMessage = signal<string | null>(null);

  readonly totalCount = computed(() => this.complaints().length);
  readonly pendingCount = computed(
    () =>
      this.complaints().filter((c) =>
        c.status === 'Submitted' || c.status === 'In Review' || c.status === 'Assigned',
      ).length,
  );
  readonly inProgressCount = computed(
    () => this.complaints().filter((c) => c.status === 'In Progress').length,
  );
  readonly resolvedCount = computed(
    () =>
      this.complaints().filter((c) => c.status === 'Resolved' || c.status === 'Closed').length,
  );

  readonly recentComplaints = computed(() => this.complaints().slice(0, 5));
  readonly latestNotifications = computed(() => this.notifications().slice(0, 4));

  readonly statusDistribution = computed(() => {
    const total = this.complaints().length;
    return COMPLAINT_STATUSES.map((status) => {
      const count = this.complaints().filter((c) => c.status === status).length;
      const percent = total > 0 ? Math.round((count / total) * 100) : 0;
      return { status, count, percent };
    });
  });

  ngOnInit(): void {
    this.loadDashboardData();
    this.realtimeService.connect();
    this.realtimeSub = this.realtimeService.events$.subscribe(() => {
      this.loadDashboardData();
    });
  }

  ngOnDestroy(): void {
    this.realtimeSub?.unsubscribe();
  }

  loadDashboardData(): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    forkJoin({
      complaints: this.citizenService.getComplaints(),
      notifications: this.citizenService.loadNotifications(),
    }).subscribe({
      next: ({ complaints }) => {
        this.complaints.set(complaints);
        this.isLoading.set(false);
      },
      error: (err: unknown) => {
        this.errorMessage.set(ApiService.extractErrorMessage(err));
        this.isLoading.set(false);
      },
    });
  }
}
