import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ApiService } from '../../../core/services/api.service';
import { StatusBadgeComponent } from '../components/status-badge.component';
import type { TrackComplaintResponse } from '../models/citizen.models';
import { CitizenService } from '../services/citizen.service';

@Component({
  selector: 'app-track-complaint',
  standalone: true,
  imports: [ReactiveFormsModule, DatePipe, StatusBadgeComponent],
  templateUrl: './track-complaint.component.html',
})
export class TrackComplaintComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly citizenService = inject(CitizenService);

  readonly result = signal<TrackComplaintResponse | null>(null);
  readonly isSearching = signal(false);
  readonly errorMessage = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    referenceId: ['', [Validators.required, Validators.pattern(/^JS-\d{4}-[A-Za-z0-9]{6}$/)]],
  });

  ngOnInit(): void {
    const ref = this.route.snapshot.queryParamMap.get('ref');
    if (ref) {
      this.form.patchValue({ referenceId: ref });
      this.search(ref);
    }
  }

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.search(this.form.getRawValue().referenceId);
  }

  private search(referenceId: string): void {
    this.isSearching.set(true);
    this.errorMessage.set(null);
    this.result.set(null);

    this.citizenService.trackComplaint(referenceId.trim().toUpperCase()).subscribe({
      next: (data) => {
        this.result.set(data);
        this.isSearching.set(false);
      },
      error: (err: unknown) => {
        this.errorMessage.set(ApiService.extractErrorMessage(err));
        this.isSearching.set(false);
      },
    });
  }
}
