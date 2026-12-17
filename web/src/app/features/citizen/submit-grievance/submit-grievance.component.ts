import { HttpEventType } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { switchMap, of } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import {
  ALLOWED_ATTACHMENT_EXTENSIONS,
  ALLOWED_ATTACHMENT_MIME_TYPES,
  DEFAULT_CATEGORIES,
  MAX_ATTACHMENTS_PER_UPLOAD,
  MAX_ATTACHMENT_SIZE_BYTES,
  type ComplaintItem,
} from '../models/citizen.models';
import { CitizenService } from '../services/citizen.service';

@Component({
  selector: 'app-submit-grievance',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './submit-grievance.component.html',
})
export class SubmitGrievanceComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly citizenService = inject(CitizenService);

  readonly categories = signal<string[]>([...DEFAULT_CATEGORIES]);
  readonly selectedFiles = signal<File[]>([]);
  readonly fileError = signal<string | null>(null);
  readonly isSubmitting = signal(false);
  readonly uploadProgress = signal<number | null>(null);
  readonly errorMessage = signal<string | null>(null);
  readonly submittedComplaint = signal<ComplaintItem | null>(null);

  readonly form = this.fb.nonNullable.group({
    title: ['', [Validators.required, Validators.minLength(5), Validators.maxLength(200)]],
    description: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(5000)]],
    department: ['Water', [Validators.required]],
    address: ['', [Validators.maxLength(300)]],
    latitude: [''],
    longitude: [''],
  });

  ngOnInit(): void {
    this.citizenService.getDepartments().subscribe({
      next: (depts) => {
        if (depts.length > 0) {
          this.categories.set(depts.map((d) => d.name));
        }
      },
      error: () => undefined,
    });
  }

  onFilesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    this.fileError.set(null);

    if (files.length > MAX_ATTACHMENTS_PER_UPLOAD) {
      this.fileError.set(`You can attach up to ${MAX_ATTACHMENTS_PER_UPLOAD} files per upload.`);
      this.selectedFiles.set([]);
      return;
    }

    for (const file of files) {
      const ext = `.${(file.name.split('.').pop() ?? '').toLowerCase()}`;
      const validMime = (ALLOWED_ATTACHMENT_MIME_TYPES as readonly string[]).includes(file.type);
      const validExt = (ALLOWED_ATTACHMENT_EXTENSIONS as readonly string[]).includes(ext);

      if (!validMime || !validExt) {
        this.fileError.set(`Unsupported file "${file.name}". Allowed: JPG, PNG, WEBP, PDF.`);
        this.selectedFiles.set([]);
        return;
      }

      if (file.size > MAX_ATTACHMENT_SIZE_BYTES) {
        this.fileError.set(`File "${file.name}" exceeds the 5 MB size limit.`);
        this.selectedFiles.set([]);
        return;
      }
    }

    this.selectedFiles.set(files);
  }

  removeFile(index: number): void {
    this.selectedFiles.update((list) => list.filter((_, i) => i !== index));
  }

  onSubmit(): void {
    this.errorMessage.set(null);
    this.submittedComplaint.set(null);
    this.uploadProgress.set(null);

    if (this.form.invalid || this.fileError()) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    const lat = raw.latitude.trim() ? Number(raw.latitude) : null;
    const lng = raw.longitude.trim() ? Number(raw.longitude) : null;

    if ((lat !== null && (Number.isNaN(lat) || lat < -90 || lat > 90)) ||
        (lng !== null && (Number.isNaN(lng) || lng < -180 || lng > 180)) ||
        ((lat !== null) !== (lng !== null))) {
      this.errorMessage.set('Provide both valid latitude (-90 to 90) and longitude (-180 to 180), or leave both blank.');
      return;
    }

    this.isSubmitting.set(true);
    const files = this.selectedFiles();

    this.citizenService
      .createComplaint({
        title: raw.title.trim(),
        description: raw.description.trim(),
        department: raw.department,
        ...(raw.address.trim() ? { address: raw.address.trim() } : {}),
        ...(lat !== null && lng !== null
          ? { location: { type: 'Point' as const, coordinates: [lng, lat] as [number, number] } }
          : {}),
      })
      .pipe(
        switchMap((complaint) => {
          if (files.length === 0) {
            return of({ complaint, done: true });
          }
          return this.citizenService.uploadAttachments(complaint.id, files).pipe(
            switchMap((event) => {
              if (event.type === HttpEventType.UploadProgress && event.total) {
                this.uploadProgress.set(Math.round((event.loaded / event.total) * 100));
                return of(null);
              }
              if (event.type === HttpEventType.Response) {
                const updated: ComplaintItem = {
                  ...complaint,
                  attachments: event.body?.data.attachments ?? complaint.attachments,
                };
                return of({ complaint: updated, done: true });
              }
              return of(null);
            }),
          );
        }),
      )
      .subscribe({
        next: (result) => {
          if (!result) return;
          this.isSubmitting.set(false);
          this.uploadProgress.set(null);
          this.submittedComplaint.set(result.complaint);
          this.selectedFiles.set([]);
          this.form.reset({ department: 'Water' });
        },
        error: (err: unknown) => {
          this.isSubmitting.set(false);
          this.uploadProgress.set(null);
          this.errorMessage.set(ApiService.extractErrorMessage(err));
        },
      });
  }
}
