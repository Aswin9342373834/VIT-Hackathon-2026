import { DatePipe, JsonPipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../../core/services/api.service';
import type { AuditLogItem } from '../models/admin.models';
import { AdminService } from '../services/admin.service';

@Component({
  selector: 'app-admin-audit-logs',
  standalone: true,
  imports: [DatePipe, JsonPipe, FormsModule],
  templateUrl: './admin-audit-logs.component.html',
})
export class AdminAuditLogsComponent implements OnInit {
  private readonly adminService = inject(AdminService);

  readonly logs = signal<AuditLogItem[]>([]);
  readonly searchQuery = signal('');
  readonly currentPage = signal(1);
  readonly pageSize = 15;
  readonly isLoading = signal(true);
  readonly errorMessage = signal<string | null>(null);

  readonly filteredLogs = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    return this.logs().filter(
      (l) =>
        !q ||
        l.action.toLowerCase().includes(q) ||
        l.resourceType.toLowerCase().includes(q) ||
        (l.actorRole ?? '').toLowerCase().includes(q),
    );
  });

  readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(this.filteredLogs().length / this.pageSize)),
  );

  readonly pagedLogs = computed(() => {
    const page = Math.min(this.currentPage(), this.totalPages());
    const start = (page - 1) * this.pageSize;
    return this.filteredLogs().slice(start, start + this.pageSize);
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    this.adminService.getAuditLogs().subscribe({
      next: (items) => {
        this.logs.set(items);
        this.isLoading.set(false);
      },
      error: (err: unknown) => {
        this.errorMessage.set(ApiService.extractErrorMessage(err));
        this.isLoading.set(false);
      },
    });
  }

  setPage(page: number): void {
    if (page >= 1 && page <= this.totalPages()) {
      this.currentPage.set(page);
    }
  }
}
