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
} from '../models/officer.models';
import { OfficerService } from '../services/officer.service';

@Component({
  selector: 'app-assigned-complaints',
  standalone: true,
  imports: [RouterLink, DatePipe, FormsModule, StatusBadgeComponent],
  templateUrl: './assigned-complaints.component.html',
})
export class AssignedComplaintsComponent implements OnInit {
  private readonly officerService = inject(OfficerService);

  readonly complaints = signal<ComplaintItem[]>([]);
  readonly isLoading = signal(true);
  readonly errorMessage = signal<string | null>(null);

  readonly searchQuery = signal('');
  readonly selectedCategory = signal('');
  readonly selectedStatus = signal('');
  readonly selectedUrgency = signal('');
  readonly currentPage = signal(1);
  readonly pageSize = 10;

  readonly categories = DEFAULT_CATEGORIES;
  readonly statuses = COMPLAINT_STATUSES;
  readonly urgencies = URGENCY_LEVELS;

  readonly filteredComplaints = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const cat = this.selectedCategory();
    const st = this.selectedStatus();
    const urg = this.selectedUrgency();

    return this.complaints().filter((c) => {
      if (q && !c.title.toLowerCase().includes(q) && !c.referenceId.toLowerCase().includes(q)) {
        return false;
      }
      if (cat && c.department !== cat) return false;
      if (st && c.status !== st) return false;
      if (urg && c.urgency !== urg) return false;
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
    this.loadComplaints();
  }

  loadComplaints(): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    this.officerService.getAssignedComplaints().subscribe({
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
