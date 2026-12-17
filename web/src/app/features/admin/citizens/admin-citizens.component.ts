import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { StatusBadgeComponent } from '../../citizen/components/status-badge.component';
import type { AdminUserItem, ComplaintItem } from '../models/admin.models';
import { AdminService } from '../services/admin.service';

@Component({
  selector: 'app-admin-citizens',
  standalone: true,
  imports: [DatePipe, FormsModule, StatusBadgeComponent],
  templateUrl: './admin-citizens.component.html',
})
export class AdminCitizensComponent implements OnInit {
  private readonly adminService = inject(AdminService);

  readonly citizens = signal<AdminUserItem[]>([]);
  readonly complaints = signal<ComplaintItem[]>([]);
  readonly selectedCitizen = signal<AdminUserItem | null>(null);
  readonly searchQuery = signal('');
  readonly isLoading = signal(true);
  readonly errorMessage = signal<string | null>(null);

  readonly filteredCitizens = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    return this.citizens().filter(
      (c) => !q || c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q),
    );
  });

  readonly selectedCitizenComplaints = computed(() => {
    const sel = this.selectedCitizen();
    if (!sel) return [];
    return this.complaints().filter((c) => c.citizenId === sel.id);
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    forkJoin({
      users: this.adminService.getUsers(),
      complaints: this.adminService.getAllComplaints(),
    }).subscribe({
      next: ({ users, complaints }) => {
        this.citizens.set(users.filter((u) => u.role === 'citizen'));
        this.complaints.set(complaints);
        this.isLoading.set(false);
      },
      error: (err: unknown) => {
        this.errorMessage.set(ApiService.extractErrorMessage(err));
        this.isLoading.set(false);
      },
    });
  }

  selectCitizen(citizen: AdminUserItem): void {
    this.selectedCitizen.set(citizen);
  }
}
