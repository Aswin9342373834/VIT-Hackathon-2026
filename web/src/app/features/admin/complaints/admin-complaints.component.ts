import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../../core/services/api.service';
import { StatusBadgeComponent } from '../../citizen/components/status-badge.component';
import {
  COMPLAINT_STATUSES,
  DEFAULT_CATEGORIES,
  URGENCY_LEVELS,
  type ComplaintItem,
} from '../models/admin.models';
import { AdminService } from '../services/admin.service';

@Component({
  selector: 'app-admin-complaints',
  standalone: true,
  imports: [RouterLink, DatePipe, FormsModule, StatusBadgeComponent],
  templateUrl: './admin-complaints.component.html',
})
export class AdminComplaintsComponent implements OnInit {
  private readonly adminService = inject(AdminService);

  readonly complaints = signal<ComplaintItem[]>([]);
  readonly departments = signal<string[]>([...DEFAULT_CATEGORIES]);
  readonly statuses = COMPLAINT_STATUSES;
  readonly urgencies = URGENCY_LEVELS;

  readonly searchQuery = signal('');
  readonly selectedDepartment = signal('');
  readonly selectedStatus = signal('');
  readonly selectedUrgency = signal('');
  readonly currentPage = signal(1);
  readonly pageSize = 10;

  readonly isLoading = signal(true);
  readonly errorMessage = signal<string | null>(null);

  readonly filteredComplaints = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const dept = this.selectedDepartment();
    const status = this.selectedStatus();
    const urgency = this.selectedUrgency();

    return this.complaints().filter((c) => {
      if (q && !c.title.toLowerCase().includes(q) && !c.referenceId.toLowerCase().includes(q)) {
        return false;
      }
      if (dept && c.department !== dept) return false;
      if (status && c.status !== status) return false;
      if (urgency && c.urgency !== urgency) return false;
      return true;
    });
  });

  readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(this.filteredComplaints().length / this.pageSize)),
  );

  readonly pagedComplaints = computed(() => {
    const page = Math.min(this.currentPage(), this.totalPages());
    const start = (page - 1) * this.pageSize;
    return this.filteredComplaints().slice(start, start + this.pageSize);
  });

  ngOnInit(): void {
    this.adminService.getDepartments().subscribe({
      next: (depts) => {
        if (depts.length > 0) this.departments.set(depts.map((d) => d.name));
      },
      error: () => undefined,
    });
    this.loadComplaints();
  }

  loadComplaints(): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    this.adminService.getAllComplaints().subscribe({
      next: (items) => {
        this.complaints.set(items);
        this.isLoading.set(false);
      },
      error: (err: unknown) => {
        this.errorMessage.set(ApiService.extractErrorMessage(err));
        this.isLoading.set(false);
      },
    });
  }

  onFilterChange(): void {
    this.currentPage.set(1);
  }

  setPage(page: number): void {
    if (page >= 1 && page <= this.totalPages()) {
      this.currentPage.set(page);
    }
  }
}
