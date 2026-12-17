import { DatePipe, PercentPipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService } from '../../../core/services/api.service';
import { StatusBadgeComponent } from '../../citizen/components/status-badge.component';
import {
  COMPLAINT_STATUSES,
  DEFAULT_CATEGORIES,
  URGENCY_LEVELS,
  type ComplaintDetailResponse,
} from '../models/admin.models';
import { AdminService } from '../services/admin.service';

@Component({
  selector: 'app-admin-complaint-detail',
  standalone: true,
  imports: [RouterLink, DatePipe, PercentPipe, ReactiveFormsModule, StatusBadgeComponent],
  templateUrl: './admin-complaint-detail.component.html',
})
export class AdminComplaintDetailComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly adminService = inject(AdminService);

  readonly detail = signal<ComplaintDetailResponse | null>(null);
  readonly departments = signal<string[]>([...DEFAULT_CATEGORIES]);
  readonly statuses = COMPLAINT_STATUSES;
  readonly urgencies = URGENCY_LEVELS;

  readonly isLoading = signal(true);
  readonly isSaving = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly successMessage = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    status: ['Submitted', [Validators.required]],
    department: ['Water', [Validators.required]],
    urgency: ['Medium', [Validators.required]],
    note: ['', [Validators.maxLength(1000)]],
  });

  ngOnInit(): void {
    this.adminService.getDepartments().subscribe({
      next: (depts) => {
        if (depts.length > 0) this.departments.set(depts.map((d) => d.name));
      },
      error: () => undefined,
    });

    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.load(id);
    } else {
      this.errorMessage.set('Missing complaint ID.');
      this.isLoading.set(false);
    }
  }

  load(id: string): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    this.adminService.getComplaintDetails(id).subscribe({
      next: (data) => {
        this.detail.set(data);
        this.form.patchValue({
          status: data.complaint.status,
          department: data.complaint.department,
          urgency: data.complaint.urgency,
          note: '',
        });
        this.isLoading.set(false);
      },
      error: (err: unknown) => {
        this.errorMessage.set(ApiService.extractErrorMessage(err));
        this.isLoading.set(false);
      },
    });
  }

  onSubmit(): void {
    const current = this.detail();
    if (!current || this.form.invalid) return;

    this.isSaving.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);

    const raw = this.form.getRawValue();
    this.adminService
      .updateComplaint(current.complaint.id, {
        status: raw.status,
        department: raw.department,
        urgency: raw.urgency,
        ...(raw.note.trim() ? { note: raw.note.trim() } : {}),
      })
      .subscribe({
        next: () => {
          this.isSaving.set(false);
          this.successMessage.set('Complaint updated successfully.');
          this.load(current.complaint.id);
        },
        error: (err: unknown) => {
          this.isSaving.set(false);
          this.errorMessage.set(ApiService.extractErrorMessage(err));
        },
      });
  }
}
