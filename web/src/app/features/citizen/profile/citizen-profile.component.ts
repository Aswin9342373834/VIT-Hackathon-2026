import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ApiService } from '../../../core/services/api.service';
import { AuthService } from '../../../core/services/auth.service';
import { CitizenService } from '../services/citizen.service';

@Component({
  selector: 'app-citizen-profile',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './citizen-profile.component.html',
})
export class CitizenProfileComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly citizenService = inject(CitizenService);

  readonly user = this.authService.currentUser;
  readonly isSaving = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly successMessage = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
    phone: ['', [Validators.pattern(/^([0-9+\-\s]{7,20})?$/)]],
  });

  ngOnInit(): void {
    const u = this.user();
    if (u) {
      this.form.patchValue({
        name: u.name,
        phone: u.phone ?? '',
      });
    }
  }

  onSubmit(): void {
    this.errorMessage.set(null);
    this.successMessage.set(null);

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { name, phone } = this.form.getRawValue();
    this.isSaving.set(true);

    this.citizenService
      .updateProfile({
        name: name.trim(),
        ...(phone.trim() ? { phone: phone.trim() } : {}),
      })
      .subscribe({
        next: () => {
          this.isSaving.set(false);
          this.successMessage.set('Profile updated successfully.');
        },
        error: (err: unknown) => {
          this.isSaving.set(false);
          this.errorMessage.set(ApiService.extractErrorMessage(err));
        },
      });
  }
}
