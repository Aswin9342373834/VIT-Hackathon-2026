import { DatePipe, PercentPipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService } from '../../../core/services/api.service';
import { AuthService } from '../../../core/services/auth.service';
import { StatusBadgeComponent } from '../../citizen/components/status-badge.component';
import type { ComplaintResolutionReport } from '../../citizen/models/citizen.models';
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
  readonly resolutionReport = signal<ComplaintResolutionReport | null>(null);
  readonly departments = signal<string[]>([...DEFAULT_CATEGORIES]);
  readonly statuses = COMPLAINT_STATUSES;
  readonly urgencies = URGENCY_LEVELS;

  readonly isLoading = signal(true);
  readonly isUpdating = signal(false);
  readonly isAssigning = signal(false);
  readonly isSavingInspection = signal(false);
  readonly isUploadingBefore = signal(false);
  readonly isUploadingAfter = signal(false);
  readonly isAnalyzingVisual = signal(false);
  readonly isSavingWork = signal(false);
  readonly isComparing = signal(false);
  readonly isSubmittingReport = signal(false);
  readonly isCapturingGps = signal(false);
  readonly gpsMessage = signal<string | null>(null);
  readonly previewUrls = signal<Record<string, string>>({});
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

  readonly inspectionForm = this.fb.nonNullable.group({
    latitude: [''],
    longitude: [''],
    accuracyMeters: [''],
    address: ['', [Validators.maxLength(300)]],
    manualCorrectionNote: ['', [Validators.maxLength(500)]],
  });

  readonly workForm = this.fb.nonNullable.group({
    workDescription: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(3000)]],
    materialsUsed: ['', [Validators.maxLength(1000)]],
    actionsTaken: ['', [Validators.maxLength(2000)]],
    remainingIssues: ['', [Validators.maxLength(1500)]],
    followUpRequired: [false],
    officerRemarks: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(1500)]],
    photoExceptionReason: ['', [Validators.maxLength(500)]],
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
        this.loadResolutionReport(id);
        this.preloadComplaintImages(id, data.complaint.attachments);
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

  loadResolutionReport(id: string): void {
    this.officerService.getResolutionReport(id).subscribe({
      next: (report) => {
        this.resolutionReport.set(report);
        if (report) {
          this.inspectionForm.patchValue({
            latitude:
              report.inspectionLocation?.latitude !== undefined
                ? String(report.inspectionLocation.latitude)
                : '',
            longitude:
              report.inspectionLocation?.longitude !== undefined
                ? String(report.inspectionLocation.longitude)
                : '',
            accuracyMeters:
              report.inspectionLocation?.accuracyMeters !== undefined
                ? String(report.inspectionLocation.accuracyMeters)
                : '',
            address: report.inspectionLocation?.address ?? '',
            manualCorrectionNote: report.inspectionLocation?.manualCorrectionNote ?? '',
          });
          this.workForm.patchValue({
            workDescription: report.workDescription ?? '',
            materialsUsed: report.materialsUsed ?? '',
            actionsTaken: report.actionsTaken ?? '',
            remainingIssues: report.remainingIssues ?? '',
            followUpRequired: Boolean(report.followUpRequired),
            officerRemarks: report.officerRemarks ?? '',
            photoExceptionReason: report.photoExceptionReason ?? '',
          });
          this.preloadComplaintImages(id, [
            ...report.beforeEvidence,
            ...report.afterEvidence,
          ]);
        }
      },
      error: () => undefined,
    });
  }

  private preloadComplaintImages(
    id: string,
    items: Array<{ filename: string; mimeType: string }>,
  ): void {
    for (const item of items) {
      if (!item.mimeType.startsWith('image/') || this.previewUrls()[item.filename]) continue;
      this.officerService.fetchAttachmentBlob(id, item.filename).subscribe({
        next: (blob) => {
          const url = URL.createObjectURL(blob);
          this.previewUrls.update((curr) => ({ ...curr, [item.filename]: url }));
        },
        error: () => undefined,
      });
    }
  }

  citizenMapUrl(): string | null {
    const coords = this.detail()?.complaint.location?.coordinates;
    if (!coords || coords.length !== 2) return null;
    const [lng, lat] = coords;
    return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=16/${lat}/${lng}`;
  }

  captureOfficerGps(): void {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      this.gpsMessage.set('Geolocation is not supported in this browser.');
      return;
    }
    this.isCapturingGps.set(true);
    this.gpsMessage.set(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        this.inspectionForm.patchValue({
          latitude: pos.coords.latitude.toFixed(6),
          longitude: pos.coords.longitude.toFixed(6),
          accuracyMeters: String(Math.round(pos.coords.accuracy)),
        });
        this.gpsMessage.set(
          `Captured GPS (${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}, ±${Math.round(pos.coords.accuracy)}m)`,
        );
        this.isCapturingGps.set(false);
      },
      (err) => {
        this.gpsMessage.set(
          err.message || 'Location permission denied. Enter address manually.',
        );
        this.isCapturingGps.set(false);
      },
      { enableHighAccuracy: true, timeout: 12000 },
    );
  }

  saveFieldInspection(): void {
    const current = this.detail();
    if (!current) return;
    this.isSavingInspection.set(true);
    this.errorMessage.set(null);
    this.actionSuccess.set(null);

    const raw = this.inspectionForm.getRawValue();
    const lat = raw.latitude.trim() ? Number(raw.latitude) : undefined;
    const lng = raw.longitude.trim() ? Number(raw.longitude) : undefined;
    const acc = raw.accuracyMeters.trim() ? Number(raw.accuracyMeters) : undefined;

    this.officerService
      .recordFieldInspection(current.complaint.id, {
        ...(lat !== undefined && !Number.isNaN(lat) ? { latitude: lat } : {}),
        ...(lng !== undefined && !Number.isNaN(lng) ? { longitude: lng } : {}),
        ...(acc !== undefined && !Number.isNaN(acc) ? { accuracyMeters: acc } : {}),
        ...(raw.address.trim() ? { address: raw.address.trim() } : {}),
        ...(raw.manualCorrectionNote.trim()
          ? { manualCorrectionNote: raw.manualCorrectionNote.trim() }
          : {}),
        inspectionTimestamp: new Date().toISOString(),
      })
      .subscribe({
        next: (report) => {
          this.resolutionReport.set(report);
          this.isSavingInspection.set(false);
          this.actionSuccess.set('Field inspection details saved.');
        },
        error: (err: unknown) => {
          this.isSavingInspection.set(false);
          this.errorMessage.set(ApiService.extractErrorMessage(err));
        },
      });
  }

  onEvidenceSelected(evidenceType: 'BEFORE' | 'AFTER', event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = input.files ? Array.from(input.files) : [];
    input.value = '';
    const current = this.detail();
    if (!current || files.length === 0) return;

    const rawGps = this.inspectionForm.getRawValue();
    const lat = rawGps.latitude.trim() ? Number(rawGps.latitude) : undefined;
    const lng = rawGps.longitude.trim() ? Number(rawGps.longitude) : undefined;
    const acc = rawGps.accuracyMeters.trim() ? Number(rawGps.accuracyMeters) : undefined;
    const gps =
      lat !== undefined && lng !== undefined && !Number.isNaN(lat) && !Number.isNaN(lng)
        ? { latitude: lat, longitude: lng, ...(acc !== undefined ? { accuracyMeters: acc } : {}) }
        : undefined;

    if (evidenceType === 'BEFORE') this.isUploadingBefore.set(true);
    else this.isUploadingAfter.set(true);
    this.errorMessage.set(null);

    this.officerService
      .uploadResolutionEvidence(current.complaint.id, evidenceType, files, gps)
      .subscribe({
        next: () => {
          if (evidenceType === 'BEFORE') this.isUploadingBefore.set(false);
          else this.isUploadingAfter.set(false);
          this.actionSuccess.set(`${evidenceType} evidence uploaded securely.`);
          this.loadResolutionReport(current.complaint.id);
        },
        error: (err: unknown) => {
          if (evidenceType === 'BEFORE') this.isUploadingBefore.set(false);
          else this.isUploadingAfter.set(false);
          this.errorMessage.set(ApiService.extractErrorMessage(err));
        },
      });
  }

  removeEvidence(evidenceType: 'BEFORE' | 'AFTER', filename: string): void {
    const current = this.detail();
    if (!current) return;
    this.officerService
      .removeResolutionEvidence(current.complaint.id, evidenceType, filename)
      .subscribe({
        next: () => {
          this.actionSuccess.set(`${evidenceType} evidence removed.`);
          this.loadResolutionReport(current.complaint.id);
        },
        error: (err: unknown) => {
          this.errorMessage.set(ApiService.extractErrorMessage(err));
        },
      });
  }

  runAiVisualAnalysis(): void {
    const current = this.detail();
    if (!current) return;
    this.isAnalyzingVisual.set(true);
    this.errorMessage.set(null);
    this.officerService.requestAiVisualAnalysis(current.complaint.id).subscribe({
      next: () => {
        this.isAnalyzingVisual.set(false);
        this.actionSuccess.set('Advisory AI visual analysis completed.');
        this.loadResolutionReport(current.complaint.id);
      },
      error: (err: unknown) => {
        this.isAnalyzingVisual.set(false);
        this.errorMessage.set(ApiService.extractErrorMessage(err));
      },
    });
  }

  saveWorkProgress(): void {
    const current = this.detail();
    if (!current) return;
    const raw = this.workForm.getRawValue();
    if (raw.workDescription.trim().length < 5) {
      this.errorMessage.set('Enter at least 5 characters for work performed.');
      return;
    }
    this.isSavingWork.set(true);
    this.errorMessage.set(null);
    this.officerService
      .updateWorkProgress(current.complaint.id, {
        status: 'In Progress',
        workDescription: raw.workDescription.trim(),
        ...(raw.materialsUsed.trim() ? { materialsUsed: raw.materialsUsed.trim() } : {}),
        ...(raw.actionsTaken.trim() ? { actionsTaken: raw.actionsTaken.trim() } : {}),
        ...(raw.remainingIssues.trim() ? { remainingIssues: raw.remainingIssues.trim() } : {}),
        followUpRequired: raw.followUpRequired,
        ...(raw.officerRemarks.trim() ? { officerRemarks: raw.officerRemarks.trim() } : {}),
      })
      .subscribe({
        next: (report) => {
          this.resolutionReport.set(report);
          this.isSavingWork.set(false);
          this.actionSuccess.set('Work progress saved.');
          this.loadComplaint(current.complaint.id);
        },
        error: (err: unknown) => {
          this.isSavingWork.set(false);
          this.errorMessage.set(ApiService.extractErrorMessage(err));
        },
      });
  }

  runBeforeAfterComparison(): void {
    const current = this.detail();
    if (!current) return;
    this.isComparing.set(true);
    this.errorMessage.set(null);
    this.officerService.requestAiComparison(current.complaint.id).subscribe({
      next: () => {
        this.isComparing.set(false);
        this.actionSuccess.set('Before-and-After AI comparison completed.');
        this.loadResolutionReport(current.complaint.id);
      },
      error: (err: unknown) => {
        this.isComparing.set(false);
        this.errorMessage.set(ApiService.extractErrorMessage(err));
      },
    });
  }

  submitResolutionReport(): void {
    const current = this.detail();
    if (!current || this.workForm.invalid) {
      this.workForm.markAllAsTouched();
      this.errorMessage.set('Complete work description and officer remarks before submitting.');
      return;
    }
    this.isSubmittingReport.set(true);
    this.errorMessage.set(null);
    this.actionSuccess.set(null);

    const raw = this.workForm.getRawValue();
    this.officerService
      .submitResolutionReport(current.complaint.id, {
        workDescription: raw.workDescription.trim(),
        ...(raw.materialsUsed.trim() ? { materialsUsed: raw.materialsUsed.trim() } : {}),
        ...(raw.actionsTaken.trim() ? { actionsTaken: raw.actionsTaken.trim() } : {}),
        ...(raw.remainingIssues.trim() ? { remainingIssues: raw.remainingIssues.trim() } : {}),
        followUpRequired: raw.followUpRequired,
        officerRemarks: raw.officerRemarks.trim(),
        ...(raw.photoExceptionReason.trim()
          ? { photoExceptionReason: raw.photoExceptionReason.trim() }
          : {}),
      })
      .subscribe({
        next: (report) => {
          this.resolutionReport.set(report);
          this.isSubmittingReport.set(false);
          this.actionSuccess.set('Resolution report submitted for Admin verification.');
          this.loadComplaint(current.complaint.id);
        },
        error: (err: unknown) => {
          this.isSubmittingReport.set(false);
          this.errorMessage.set(ApiService.extractErrorMessage(err));
        },
      });
  }
}
