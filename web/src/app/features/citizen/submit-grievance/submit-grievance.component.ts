import { HttpEventType } from '@angular/common/http';
import {
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  ViewChild,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { DomSanitizer, type SafeResourceUrl } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { of, switchMap } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import {
  ALLOWED_ATTACHMENT_EXTENSIONS,
  ALLOWED_ATTACHMENT_MIME_TYPES,
  DEFAULT_CATEGORIES,
  MAX_ATTACHMENTS_PER_UPLOAD,
  MAX_ATTACHMENT_SIZE_BYTES,
  type ComplaintItem,
  type LocationDetails,
} from '../models/citizen.models';
import { CitizenService } from '../services/citizen.service';

export interface SelectedAttachmentPreview {
  file: File;
  previewUrl: string | null;
}

@Component({
  selector: 'app-submit-grievance',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './submit-grievance.component.html',
})
export class SubmitGrievanceComponent implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly citizenService = inject(CitizenService);
  private readonly sanitizer = inject(DomSanitizer);

  @ViewChild('cameraVideo') cameraVideoRef?: ElementRef<HTMLVideoElement>;

  readonly currentStep = signal<1 | 2 | 3 | 4>(1);
  readonly categories = signal<string[]>([...DEFAULT_CATEGORIES]);
  readonly attachments = signal<SelectedAttachmentPreview[]>([]);
  readonly selectedFiles = computed(() => this.attachments().map((a) => a.file));
  readonly fileError = signal<string | null>(null);

  readonly cameraOpen = signal(false);
  readonly cameraError = signal<string | null>(null);
  private cameraStream: MediaStream | null = null;

  readonly isLocating = signal(false);
  readonly locationMessage = signal<string | null>(null);
  readonly locationError = signal<string | null>(null);
  readonly gpsAccuracy = signal<number | null>(null);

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

  readonly locationForm = this.fb.nonNullable.group({
    area: ['', [Validators.maxLength(120)]],
    district: ['', [Validators.maxLength(120)]],
    state: ['', [Validators.maxLength(120)]],
    pinCode: ['', [Validators.maxLength(20)]],
  });

  readonly mapPreviewUrl = computed<SafeResourceUrl | null>(() => {
    const lat = Number(this.form.controls.latitude.value);
    const lng = Number(this.form.controls.longitude.value);
    if (
      !this.form.controls.latitude.value.trim() ||
      !this.form.controls.longitude.value.trim() ||
      Number.isNaN(lat) ||
      Number.isNaN(lng)
    ) {
      return null;
    }
    const delta = 0.005;
    const bbox = `${lng - delta},${lat - delta},${lng + delta},${lat + delta}`;
    const rawUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(bbox)}&layer=mapnik&marker=${encodeURIComponent(`${lat},${lng}`)}`;
    return this.sanitizer.bypassSecurityTrustResourceUrl(rawUrl);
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

  ngOnDestroy(): void {
    this.stopCamera();
    for (const item of this.attachments()) {
      if (item.previewUrl) {
        URL.revokeObjectURL(item.previewUrl);
      }
    }
  }

  goToStep(step: 1 | 2 | 3 | 4): void {
    if (step > 1 && !this.isStep1Valid()) {
      this.form.controls.title.markAsTouched();
      this.form.controls.description.markAsTouched();
      this.form.controls.department.markAsTouched();
      this.currentStep.set(1);
      return;
    }
    if (step !== 2) {
      this.stopCamera();
    }
    this.currentStep.set(step);
  }

  nextStep(): void {
    const step = this.currentStep();
    if (step === 1) {
      if (!this.isStep1Valid()) {
        this.form.controls.title.markAsTouched();
        this.form.controls.description.markAsTouched();
        return;
      }
      this.currentStep.set(2);
    } else if (step === 2) {
      this.stopCamera();
      this.currentStep.set(3);
    } else if (step === 3) {
      this.currentStep.set(4);
    }
  }

  prevStep(): void {
    const step = this.currentStep();
    if (step === 2) {
      this.stopCamera();
      this.currentStep.set(1);
    } else if (step === 3) {
      this.currentStep.set(2);
    } else if (step === 4) {
      this.currentStep.set(3);
    }
  }

  private isStep1Valid(): boolean {
    return (
      this.form.controls.title.valid &&
      this.form.controls.description.valid &&
      this.form.controls.department.valid
    );
  }

  onFilesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    this.addValidatedFiles(files);
    input.value = '';
  }

  private addValidatedFiles(files: File[]): void {
    this.fileError.set(null);
    const current = [...this.attachments()];

    if (current.length + files.length > MAX_ATTACHMENTS_PER_UPLOAD) {
      this.fileError.set(`You can attach up to ${MAX_ATTACHMENTS_PER_UPLOAD} files total.`);
      return;
    }

    for (const file of files) {
      const ext = `.${(file.name.split('.').pop() ?? '').toLowerCase()}`;
      const validMime = (ALLOWED_ATTACHMENT_MIME_TYPES as readonly string[]).includes(file.type);
      const validExt = (ALLOWED_ATTACHMENT_EXTENSIONS as readonly string[]).includes(ext);

      if (!validMime || !validExt) {
        this.fileError.set(`Unsupported file "${file.name}". Allowed: JPG, PNG, WEBP, PDF.`);
        return;
      }

      if (file.size > MAX_ATTACHMENT_SIZE_BYTES) {
        this.fileError.set(`File "${file.name}" exceeds the 5 MB size limit.`);
        return;
      }

      const previewUrl = file.type.startsWith('image/') ? URL.createObjectURL(file) : null;
      current.push({ file, previewUrl });
    }

    this.attachments.set(current);
  }

  removeFile(index: number): void {
    this.removeAttachment(index);
  }

  removeAttachment(index: number): void {
    const current = [...this.attachments()];
    const [removed] = current.splice(index, 1);
    if (removed?.previewUrl) {
      URL.revokeObjectURL(removed.previewUrl);
    }
    this.attachments.set(current);
    this.fileError.set(null);
  }

  async openCamera(): Promise<void> {
    this.cameraError.set(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      this.cameraError.set('Browser camera is unavailable here. Use "Upload from Gallery / Files" instead.');
      return;
    }

    try {
      this.cameraStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      this.cameraOpen.set(true);
      setTimeout(() => {
        if (this.cameraVideoRef?.nativeElement && this.cameraStream) {
          this.cameraVideoRef.nativeElement.srcObject = this.cameraStream;
        }
      }, 50);
    } catch {
      this.cameraError.set('Camera permission was denied or no camera device was found. You can still upload files or submit without a photo.');
      this.stopCamera();
    }
  }

  captureCameraPhoto(): void {
    const video = this.cameraVideoRef?.nativeElement;
    if (!video || video.videoWidth === 0) {
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return;
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const photoFile = new File([blob], `camera-${Date.now()}.jpg`, { type: 'image/jpeg' });
        this.addValidatedFiles([photoFile]);
        this.stopCamera();
      },
      'image/jpeg',
      0.88,
    );
  }

  stopCamera(): void {
    if (this.cameraStream) {
      for (const track of this.cameraStream.getTracks()) {
        track.stop();
      }
      this.cameraStream = null;
    }
    this.cameraOpen.set(false);
  }

  useCurrentLocation(): void {
    this.locationError.set(null);
    this.locationMessage.set(null);
    if (!navigator.geolocation) {
      this.locationError.set('Browser geolocation is not supported. Please enter your address manually.');
      return;
    }

    this.isLocating.set(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        this.isLocating.set(false);
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        const acc = Math.round(pos.coords.accuracy);
        this.form.patchValue({
          latitude: String(lat),
          longitude: String(lng),
        });
        this.gpsAccuracy.set(acc);
        this.locationMessage.set(`GPS captured (${lat}, ${lng}, accuracy ~${acc} m).`);
      },
      (err) => {
        this.isLocating.set(false);
        if (err.code === err.PERMISSION_DENIED) {
          this.locationError.set('Location permission was denied. You may enter address details manually or submit without GPS.');
        } else {
          this.locationError.set('Unable to retrieve GPS coordinates. Please enter address details manually.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    );
  }

  clearGps(): void {
    this.form.patchValue({ latitude: '', longitude: '' });
    this.gpsAccuracy.set(null);
    this.locationMessage.set(null);
    this.locationError.set(null);
  }

  onSubmit(): void {
    if (this.isSubmitting()) {
      return;
    }
    this.errorMessage.set(null);
    this.submittedComplaint.set(null);

    if (!this.isStep1Valid()) {
      this.form.markAllAsTouched();
      this.currentStep.set(1);
      return;
    }

    const raw = this.form.getRawValue();
    const locRaw = this.locationForm.getRawValue();
    const latNum = raw.latitude.trim() ? Number(raw.latitude.trim()) : null;
    const lngNum = raw.longitude.trim() ? Number(raw.longitude.trim()) : null;

    if (
      (latNum !== null && (Number.isNaN(latNum) || latNum < -90 || latNum > 90)) ||
      (lngNum !== null && (Number.isNaN(lngNum) || lngNum < -180 || lngNum > 180))
    ) {
      this.errorMessage.set('Latitude must be between -90 and 90, and Longitude between -180 and 180.');
      this.currentStep.set(3);
      return;
    }

    const locationDetails: LocationDetails = {
      ...(locRaw.area.trim() ? { area: locRaw.area.trim() } : {}),
      ...(locRaw.district.trim() ? { district: locRaw.district.trim() } : {}),
      ...(locRaw.state.trim() ? { state: locRaw.state.trim() } : {}),
      ...(locRaw.pinCode.trim() ? { pinCode: locRaw.pinCode.trim() } : {}),
      ...(this.gpsAccuracy() !== null ? { accuracyMeters: this.gpsAccuracy()! } : {}),
    };

    const addressParts = [
      raw.address.trim(),
      locRaw.area.trim(),
      locRaw.district.trim(),
      locRaw.state.trim(),
      locRaw.pinCode.trim(),
    ].filter(Boolean);

    this.isSubmitting.set(true);
    this.uploadProgress.set(null);

    this.citizenService
      .createComplaint({
        title: raw.title.trim(),
        description: raw.description.trim(),
        department: raw.department,
        ...(addressParts.length > 0 ? { address: addressParts.join(', ') } : {}),
        ...(Object.keys(locationDetails).length > 0 ? { locationDetails } : {}),
        ...(latNum !== null && lngNum !== null
          ? { location: { type: 'Point', coordinates: [lngNum, latNum] } }
          : {}),
      })
      .pipe(
        switchMap((complaint) => {
          const files = this.selectedFiles();
          if (files.length === 0) {
            return of({ complaint, done: true });
          }
          return this.citizenService.uploadAttachments(complaint.id, files).pipe(
            switchMap((event) => {
              if (event.type === HttpEventType.UploadProgress && event.total) {
                this.uploadProgress.set(Math.round((100 * event.loaded) / event.total));
                return of(null);
              }
              if (event.type === HttpEventType.Response) {
                return of({ complaint, done: true });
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
          for (const item of this.attachments()) {
            if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
          }
          this.attachments.set([]);
          this.gpsAccuracy.set(null);
          this.locationMessage.set(null);
          this.form.reset({
            title: '',
            description: '',
            department: 'Water',
            address: '',
            latitude: '',
            longitude: '',
          });
          this.locationForm.reset({
            area: '',
            district: '',
            state: '',
            pinCode: '',
          });
          this.currentStep.set(1);
        },
        error: (err: unknown) => {
          this.isSubmitting.set(false);
          this.uploadProgress.set(null);
          this.errorMessage.set(ApiService.extractErrorMessage(err));
        },
      });
  }
}
