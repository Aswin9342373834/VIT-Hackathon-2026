import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { environment } from '../../../../environments/environment';
import type { UserRole } from '../../../core/models/auth.models';
import { ApiService } from '../../../core/services/api.service';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './login.component.html',
})
export class LoginComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly appName = environment.appName;
  readonly tagline = environment.tagline;
  readonly sessionNotice = this.authService.sessionNotice;

  readonly selectedRole = signal<UserRole>('citizen');
  readonly showPassword = signal(false);
  readonly isSubmitting = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly successMessage = signal<string | null>(null);

  readonly roleCards: ReadonlyArray<{
    role: UserRole;
    title: string;
    description: string;
    badge: string;
  }> = [
    {
      role: 'citizen',
      title: 'Citizen',
      description: 'Submit grievances, attach evidence, and track AI-assisted resolution.',
      badge: 'Public Portal',
    },
    {
      role: 'officer',
      title: 'Officer',
      description: 'Review department queues, AI triage insights, and update progress.',
      badge: 'Admin Provisioned',
    },
    {
      role: 'admin',
      title: 'Admin',
      description: 'Manage departments, provision officers, and audit platform analytics.',
      badge: 'Restricted',
    },
  ];

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(1)]],
    rememberMe: [false],
  });

  ngOnInit(): void {
    const qpRole = this.route.snapshot.queryParamMap.get('role');
    if (qpRole === 'citizen' || qpRole === 'officer' || qpRole === 'admin') {
      this.selectedRole.set(qpRole);
    }
  }

  selectRole(role: UserRole): void {
    this.selectedRole.set(role);
    this.errorMessage.set(null);
  }

  togglePasswordVisibility(): void {
    this.showPassword.update((v) => !v);
  }

  onSubmit(): void {
    this.errorMessage.set(null);
    this.successMessage.set(null);
    this.authService.clearSessionNotice();

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { email, password, rememberMe } = this.form.getRawValue();
    this.isSubmitting.set(true);

    this.authService.login({ email: email.trim(), password }, rememberMe).subscribe({
      next: (data) => {
        this.isSubmitting.set(false);
        this.successMessage.set('Signed in successfully. Redirecting...');
        const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
        const target =
          returnUrl && returnUrl.startsWith('/') && !returnUrl.startsWith('/auth')
            ? returnUrl
            : this.authService.getDashboardRouteForRole(data.user.role);
        void this.router.navigateByUrl(target);
      },
      error: (err: unknown) => {
        this.isSubmitting.set(false);
        this.errorMessage.set(ApiService.extractErrorMessage(err));
      },
    });
  }
}
