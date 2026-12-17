import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, map, of, tap } from 'rxjs';
import type {
  AuthPayload,
  AuthUser,
  ForgotPasswordRequest,
  ForgotPasswordResponse,
  LoginRequest,
  RegisterRequest,
  UserRole,
} from '../models/auth.models';
import { ApiService } from './api.service';

const TOKEN_STORAGE_KEY = 'janasetu_access_token';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);

  private readonly userSignal = signal<AuthUser | null>(null);
  private readonly sessionNoticeSignal = signal<string | null>(null);

  readonly currentUser = this.userSignal.asReadonly();
  readonly sessionNotice = this.sessionNoticeSignal.asReadonly();
  readonly isAuthenticated = computed(() => this.userSignal() !== null && this.getToken() !== null);
  readonly userRole = computed<UserRole | null>(() => this.userSignal()?.role ?? null);

  getToken(): string | null {
    return sessionStorage.getItem(TOKEN_STORAGE_KEY) ?? localStorage.getItem(TOKEN_STORAGE_KEY);
  }

  clearSessionNotice(): void {
    this.sessionNoticeSignal.set(null);
  }

  login(payload: LoginRequest, rememberMe = false): Observable<AuthPayload> {
    return this.api.post<AuthPayload>('/auth/login', payload).pipe(
      map((res) => res.data),
      tap((data) => {
        this.persistSession(data.token, data.user, rememberMe);
        this.sessionNoticeSignal.set(null);
      }),
    );
  }

  register(payload: RegisterRequest): Observable<AuthPayload> {
    return this.api.post<AuthPayload>('/auth/register', payload).pipe(
      map((res) => res.data),
      tap((data) => {
        this.persistSession(data.token, data.user, false);
        this.sessionNoticeSignal.set(null);
      }),
    );
  }

  forgotPassword(payload: ForgotPasswordRequest): Observable<ForgotPasswordResponse> {
    return this.api.post<ForgotPasswordResponse>('/auth/forgot-password', payload).pipe(
      map((res) => res.data),
    );
  }

  restoreSession(): Observable<boolean> {
    if (this.userSignal() && this.getToken()) {
      return of(true);
    }

    const token = this.getToken();
    if (!token) {
      return of(false);
    }

    return this.api.get<AuthUser>('/auth/me').pipe(
      map((res) => {
        this.userSignal.set(res.data);
        return true;
      }),
      catchError(() => {
        this.clearStorage();
        this.userSignal.set(null);
        return of(false);
      }),
    );
  }

  handleExpiredSession(): void {
    this.clearStorage();
    this.userSignal.set(null);
    this.sessionNoticeSignal.set('Your session has expired. Please sign in again.');
    void this.router.navigate(['/auth/login']);
  }

  logout(): void {
    this.clearStorage();
    this.userSignal.set(null);
    this.sessionNoticeSignal.set(null);
    void this.router.navigate(['/auth/login']);
  }

  getDashboardRouteForRole(role: UserRole | null | undefined): string {
    switch (role) {
      case 'admin':
        return '/admin/dashboard';
      case 'officer':
        return '/officer/dashboard';
      case 'citizen':
      default:
        return '/citizen/dashboard';
    }
  }

  private persistSession(token: string, user: AuthUser, rememberMe: boolean): void {
    this.clearStorage();
    if (rememberMe) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
    }
    this.userSignal.set(user);
  }

  private clearStorage(): void {
    sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}
