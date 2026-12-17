import { DatePipe, PercentPipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService } from '../../../core/services/api.service';
import { StatusBadgeComponent } from '../components/status-badge.component';
import type {
  ComplaintDetailResponse,
  ComplaintResolutionReport,
} from '../models/citizen.models';
import { CitizenService } from '../services/citizen.service';

@Component({
  selector: 'app-complaint-details',
  standalone: true,
  imports: [RouterLink, DatePipe, PercentPipe, ReactiveFormsModule, StatusBadgeComponent],
  templateUrl: './complaint-details.component.html',
})
export class ComplaintDetailsComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly citizenService = inject(CitizenService);

  readonly detail = signal<ComplaintDetailResponse | null>(null);
  readonly resolutionReport = signal<ComplaintResolutionReport | null>(null);
  readonly previewUrls = signal<Record<string, string>>({});
  readonly isLoading = signal(true);
  readonly isSubmittingFeedback = signal(false);
  readonly feedbackSuccess = signal<string | null>(null);
  readonly errorMessage = signal<string | null>(null);

  readonly feedbackForm = this.fb.nonNullable.group({
    solved: [true, [Validators.required]],
    comment: ['', [Validators.maxLength(1000)]],
  });

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.loadDetails(id);
    } else {
      this.errorMessage.set('Missing complaint ID.');
      this.isLoading.set(false);
    }
  }

  loadDetails(id: string): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    this.citizenService.getComplaintDetails(id).subscribe({
      next: (data) => {
        this.detail.set(data);
        this.isLoading.set(false);
        this.citizenService.getResolutionReport(id).subscribe({
          next: (rep) => {
            this.resolutionReport.set(rep);
            if (rep) {
              for (const item of [...rep.beforeEvidence, ...rep.afterEvidence]) {
                if (!item.mimeType.startsWith('image/') || this.previewUrls()[item.filename]) continue;
                this.citizenService.fetchAttachmentBlob(id, item.filename).subscribe({
                  next: (blob) => {
                    const url = URL.createObjectURL(blob);
                    this.previewUrls.update((curr) => ({ ...curr, [item.filename]: url }));
                  },
                  error: () => undefined,
                });
              }
            }
          },
          error: () => undefined,
        });
      },
      error: (err: unknown) => {
        this.errorMessage.set(ApiService.extractErrorMessage(err));
        this.isLoading.set(false);
      },
    });
  }

  submitCitizenFeedback(solved: boolean): void {
    const current = this.detail();
    if (!current) return;
    this.isSubmittingFeedback.set(true);
    this.feedbackSuccess.set(null);
    this.errorMessage.set(null);
    const comment = this.feedbackForm.getRawValue().comment.trim();
    this.citizenService
      .submitResolutionFeedback(current.complaint.id, {
        solved,
        ...(comment ? { comment } : {}),
      })
      .subscribe({
        next: (fb) => {
          this.isSubmittingFeedback.set(false);
          this.feedbackSuccess.set(
            solved
              ? 'Thank you for confirming that your problem is solved.'
              : 'Your feedback has been sent to the Administrator for review.',
          );
          this.resolutionReport.update((curr) => (curr ? { ...curr, citizenFeedback: fb } : curr));
        },
        error: (err: unknown) => {
          this.isSubmittingFeedback.set(false);
          this.errorMessage.set(ApiService.extractErrorMessage(err));
        },
      });
  }
}
