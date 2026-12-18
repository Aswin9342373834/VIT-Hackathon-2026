import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { environment } from '../../../../environments/environment';
import type { UserRole } from '../../../core/models/auth.models';
import { ApiService } from '../../../core/services/api.service';
import { AuthService } from '../../../core/services/auth.service';
import { LanguageService, type UiLang } from '../../../core/services/language.service';
import { GovernanceBackdropComponent } from '../../../shared/components/governance-backdrop/governance-backdrop.component';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, GovernanceBackdropComponent],
  templateUrl: './login.component.html',
})
export class LoginComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  readonly languageService = inject(LanguageService);

  readonly appName = environment.appName;
  readonly tagline = environment.tagline;
  readonly sessionNotice = this.authService.sessionNotice;
  readonly registrationSuccess = this.authService.registrationSuccess;
  readonly hideSignUpForSession = this.authService.hideSignUpForSession;

  readonly selectedRole = signal<UserRole>('citizen');
  readonly showPassword = signal(false);
  readonly isSubmitting = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly successMessage = signal<string | null>(null);

  readonly loginHeading = computed(() => {
    switch (this.selectedRole()) {
      case 'officer':
        return 'Officer Sign In';
      case 'admin':
        return 'Admin Sign In';
      default:
        return 'Citizen Sign In';
    }
  });

  readonly roleCards: ReadonlyArray<{
    role: UserRole;
    title: string;
    subtitle: string;
  }> = [
    {
      role: 'citizen',
      title: 'Citizen',
      subtitle: 'Submit & track grievances',
    },
    {
      role: 'officer',
      title: 'Officer',
      subtitle: 'Department triage & resolution',
    },
    {
      role: 'admin',
      title: 'Admin',
      subtitle: 'System & governance oversight',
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

  setLanguage(lang: UiLang): void {
    this.languageService.setLang(lang);
  }

  togglePasswordVisibility(): void {
    this.showPassword.update((v) => !v);
  }

  onSubmit(): void {
    this.errorMessage.set(null);
    this.successMessage.set(null);
    this.authService.clearSessionNotice();
    this.authService.clearRegistrationSuccess();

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
