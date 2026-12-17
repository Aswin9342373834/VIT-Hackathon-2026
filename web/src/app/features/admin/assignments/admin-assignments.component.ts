import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import type { AdminUserItem, ComplaintItem } from '../models/admin.models';
import { AdminService } from '../services/admin.service';

@Component({
  selector: 'app-admin-assignments',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './admin-assignments.component.html',
})
export class AdminAssignmentsComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly adminService = inject(AdminService);

  readonly complaints = signal<ComplaintItem[]>([]);
  readonly officers = signal<AdminUserItem[]>([]);
  readonly isLoading = signal(true);
  readonly isSubmitting = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly successMessage = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    complaintId: ['', [Validators.required]],
    officerId: ['', [Validators.required]],
    notes: ['', [Validators.maxLength(500)]],
  });

  readonly selectedComplaint = computed(() => {
    const id = this.form.controls.complaintId.value;
    return this.complaints().find((c) => c.id === id) ?? null;
  });

  readonly selectedOfficer = computed(() => {
    const id = this.form.controls.officerId.value;
    return this.officers().find((o) => o.id === id) ?? null;
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    forkJoin({
      complaints: this.adminService.getAllComplaints(),
      users: this.adminService.getUsers(),
    }).subscribe({
      next: ({ complaints, users }) => {
        this.complaints.set(complaints);
        const officerList = users.filter((u) => u.role === 'officer' && u.isActive);
        this.officers.set(officerList);
        if (complaints.length > 0 && !this.form.controls.complaintId.value) {
          this.form.patchValue({ complaintId: complaints[0].id });
        }
        if (officerList.length > 0 && !this.form.controls.officerId.value) {
          this.form.patchValue({ officerId: officerList[0].id });
        }
        this.isLoading.set(false);
      },
      error: (err: unknown) => {
        this.errorMessage.set(ApiService.extractErrorMessage(err));
        this.isLoading.set(false);
      },
    });
  }

  onAssign(): void {
    this.errorMessage.set(null);
    this.successMessage.set(null);

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    const dept = this.selectedOfficer()?.department ?? this.selectedComplaint()?.department;
    this.isSubmitting.set(true);

    this.adminService
      .assignComplaint(raw.complaintId, {
        officerId: raw.officerId,
        ...(dept ? { department: dept } : {}),
        ...(raw.notes.trim() ? { notes: raw.notes.trim() } : {}),
      })
      .subscribe({
        next: (res) => {
          this.isSubmitting.set(false);
          this.successMessage.set(`Complaint assigned to ${res.department} department officer.`);
          this.form.patchValue({ notes: '' });
          this.load();
        },
        error: (err: unknown) => {
          this.isSubmitting.set(false);
          this.errorMessage.set(ApiService.extractErrorMessage(err));
        },
      });
  }
}
