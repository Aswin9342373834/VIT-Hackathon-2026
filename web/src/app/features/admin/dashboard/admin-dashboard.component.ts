import { DatePipe } from '@angular/common';
import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Subscription, forkJoin } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { RealtimeService } from '../../../core/services/realtime.service';
import { StatusBadgeComponent } from '../../citizen/components/status-badge.component';
import type {
  AdminUserItem,
  AnalyticsOverview,
  AuditLogItem,
  ComplaintItem,
} from '../models/admin.models';
import { AdminService } from '../services/admin.service';

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [RouterLink, DatePipe, StatusBadgeComponent],
  templateUrl: './admin-dashboard.component.html',
})
export class AdminDashboardComponent implements OnInit, OnDestroy {
  private readonly adminService = inject(AdminService);
  private readonly realtimeService = inject(RealtimeService);
  private realtimeSub?: Subscription;

  readonly complaints = signal<ComplaintItem[]>([]);
  readonly users = signal<AdminUserItem[]>([]);
  readonly analytics = signal<AnalyticsOverview | null>(null);
  readonly auditLogs = signal<AuditLogItem[]>([]);
  readonly isLoading = signal(true);
  readonly errorMessage = signal<string | null>(null);

  readonly totalComplaints = computed(() => this.analytics()?.totalComplaints ?? this.complaints().length);
  readonly pendingCount = computed(
    () =>
      (this.analytics()?.byStatus['Submitted'] ?? 0) +
      (this.analytics()?.byStatus['In Review'] ?? 0) +
      (this.analytics()?.byStatus['Assigned'] ?? 0),
  );
  readonly inProgressCount = computed(() => this.analytics()?.byStatus['In Progress'] ?? 0);
  readonly resolvedCount = computed(
    () =>
      (this.analytics()?.byStatus['Resolved'] ?? 0) +
      (this.analytics()?.byStatus['Closed'] ?? 0),
  );
  readonly highCriticalCount = computed(
    () =>
      (this.analytics()?.byUrgency['High'] ?? 0) +
      (this.analytics()?.byUrgency['Critical'] ?? 0),
  );
  readonly totalCitizens = computed(
    () => this.users().filter((u) => u.role === 'citizen').length,
  );
  readonly totalOfficers = computed(
    () => this.analytics()?.usersByRole?.['officer'] ?? this.users().filter((u) => u.role === 'officer').length,
  );
  readonly totalAdmins = computed(
    () => this.analytics()?.usersByRole?.['admin'] ?? this.users().filter((u) => u.role === 'admin').length,
  );
  readonly officerWorkload = computed(() => this.analytics()?.officerWorkload ?? []);

  readonly departmentDistribution = computed(() => {
    const byDept = this.analytics()?.byDepartment ?? {};
    const total = this.totalComplaints();
    return Object.entries(byDept)
      .map(([department, count]) => ({
        department,
        count,
        percent: total > 0 ? Math.round((count / total) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count);
  });

  readonly recentComplaints = computed(() => this.complaints().slice(0, 5));
  readonly recentActivity = computed(() => this.auditLogs().slice(0, 6));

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
      complaints: this.adminService.getAllComplaints(),
      users: this.adminService.getUsers(),
      analytics: this.adminService.getAnalyticsOverview(),
      auditLogs: this.adminService.getAuditLogs(),
    }).subscribe({
      next: ({ complaints, users, analytics, auditLogs }) => {
        this.complaints.set(complaints);
        this.users.set(users);
        this.analytics.set(analytics);
        this.auditLogs.set(auditLogs);
        this.isLoading.set(false);
      },
      error: (err: unknown) => {
        this.errorMessage.set(ApiService.extractErrorMessage(err));
        this.isLoading.set(false);
      },
    });
  }
}
