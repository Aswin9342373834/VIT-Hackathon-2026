import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();

    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    sessionStorage.clear();
    localStorage.clear();
  });

  it('logs in and stores token in sessionStorage when rememberMe is false', () => {
    service.login({ email: 'citizen@example.com', password: 'Password123!' }, false).subscribe((res) => {
      expect(res.user.role).toBe('citizen');
    });

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/auth/login`);
    expect(req.request.method).toBe('POST');
    req.flush({
      success: true,
      data: {
        token: 'jwt-token-123',
        user: { id: 'u1', name: 'Citizen', email: 'citizen@example.com', role: 'citizen' },
      },
    });

    expect(sessionStorage.getItem('janasetu_access_token')).toBe('jwt-token-123');
    expect(localStorage.getItem('janasetu_access_token')).toBeNull();
    expect(service.isAuthenticated()).toBeTrue();
  });

  it('maps roles to the correct dashboard routes', () => {
    expect(service.getDashboardRouteForRole('citizen')).toBe('/citizen/dashboard');
    expect(service.getDashboardRouteForRole('officer')).toBe('/officer/dashboard');
    expect(service.getDashboardRouteForRole('admin')).toBe('/admin/dashboard');
  });

  it('clears expired token when /auth/me returns 401', () => {
    sessionStorage.setItem('janasetu_access_token', 'expired-token');
    let result = true;
    service.restoreSession().subscribe((ok) => {
      result = ok;
    });

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/auth/me`);
    expect(req.request.method).toBe('GET');
    req.flush({ success: false, data: null, error: 'Invalid or expired token' }, { status: 401, statusText: 'Unauthorized' });

    expect(result).toBeFalse();
    expect(service.getToken()).toBeNull();
  });
});
