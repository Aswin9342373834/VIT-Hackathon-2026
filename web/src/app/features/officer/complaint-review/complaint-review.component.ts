import { DatePipe, PercentPipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService } from '../../../core/services/api.service';
import { AuthService } from '../../../core/services/auth.service';
import { StatusBadgeComponent } from '../../citizen/components/status-badge.component';
import {
  COMPLAINT_STATUSES,
  DEFAULT_CATEGORIES,
  URGENCY_LEVELS,
  type ComplaintDetailResponse,
} from '../models/officer.models';
import { OfficerService } from '../services/officer.service';

@Component({
  selector: 'app-complaint-review',
  standalone: true,
  imports: [RouterLink, DatePipe, PercentPipe, ReactiveFormsModule, StatusBadgeComponent],
  templateUrl: './complaint-review.component.html',
})
export class ComplaintReviewComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly authService = inject(AuthService);
  private readonly officerService = inject(OfficerService);

  readonly user = this.authService.currentUser;
  readonly detail = signal<ComplaintDetailResponse | null>(null);
  readonly departments = signal<string[]>([...DEFAULT_CATEGORIES]);
  readonly statuses = COMPLAINT_STATUSES;
  readonly urgencies = URGENCY_LEVELS;

  readonly isLoading = signal(true);
  readonly isUpdating = signal(false);
  readonly isAssigning = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly actionSuccess = signal<string | null>(null);

  readonly updateForm = this.fb.nonNullable.group({
    status: ['Submitted', [Validators.required]],
    department: ['Water', [Validators.required]],
    urgency: ['Medium', [Validators.required]],
    note: ['', [Validators.maxLength(1000)]],
  });

  readonly assignForm = this.fb.nonNullable.group({
    officerId: ['', [Validators.required]],
    notes: ['', [Validators.maxLength(500)]],
  });

  ngOnInit(): void {
    this.officerService.getDepartments().subscribe({
      next: (depts) => {
        if (depts.length > 0) {
          this.departments.set(depts.map((d) => d.name));
        }
      },
      error: () => undefined,
    });

    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.loadComplaint(id);
    } else {
      this.errorMessage.set('Missing complaint ID.');
      this.isLoading.set(false);
    }
  }

  loadComplaint(id: string): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    this.officerService.getComplaintDetails(id).subscribe({
      next: (data) => {
        this.detail.set(data);
        this.updateForm.patchValue({
          status: data.complaint.status,
          department: data.complaint.department,
          urgency: data.complaint.urgency,
          note: '',
        });
        this.assignForm.patchValue({
          officerId: data.complaint.assignedOfficerId ?? this.user()?.id ?? '',
          notes: '',
        });
        this.isLoading.set(false);
      },
      error: (err: unknown) => {
        this.errorMessage.set(ApiService.extractErrorMessage(err));
        this.isLoading.set(false);
      },
    });
  }

  applyAiSuggestions(): void {
    const ai = this.detail()?.aiAnalysis;
    if (!ai) return;

    this.updateForm.patchValue({
      department: ai.predictedDepartment,
      urgency: ai.predictedUrgency,
    });
  }

  onUpdateSubmit(): void {
    const current = this.detail();
    if (!current || this.updateForm.invalid) {
      this.updateForm.markAllAsTouched();
      return;
    }

    this.errorMessage.set(null);
    this.actionSuccess.set(null);
    this.isUpdating.set(true);

    const raw = this.updateForm.getRawValue();
    this.officerService
      .updateComplaint(current.complaint.id, {
        status: raw.status,
        department: raw.department,
        urgency: raw.urgency,
        ...(raw.note.trim() ? { note: raw.note.trim() } : {}),
      })
      .subscribe({
        next: () => {
          this.isUpdating.set(false);
          this.actionSuccess.set('Complaint status and triage fields updated.');
          this.loadComplaint(current.complaint.id);
        },
        error: (err: unknown) => {
          this.isUpdating.set(false);
          this.errorMessage.set(ApiService.extractErrorMessage(err));
        },
      });
  }

  assignToSelf(): void {
    const selfId = this.user()?.id;
    if (!selfId) return;
    this.assignForm.patchValue({ officerId: selfId });
  }

  onAssignSubmit(): void {
    const current = this.detail();
    if (!current || this.assignForm.invalid) {
      this.assignForm.markAllAsTouched();
      return;
    }

    this.errorMessage.set(null);
    this.actionSuccess.set(null);
    this.isAssigning.set(true);

    const raw = this.assignForm.getRawValue();
    this.officerService
      .assignComplaint(current.complaint.id, {
        officerId: raw.officerId.trim(),
        department: current.complaint.department,
        ...(raw.notes.trim() ? { notes: raw.notes.trim() } : {}),
      })
      .subscribe({
        next: () => {
          this.isAssigning.set(false);
          this.actionSuccess.set('Complaint assigned successfully.');
          this.loadComplaint(current.complaint.id);
        },
        error: (err: unknown) => {
          this.isAssigning.set(false);
          this.errorMessage.set(ApiService.extractErrorMessage(err));
        },
      });
  }
}
