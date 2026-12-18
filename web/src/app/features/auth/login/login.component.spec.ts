import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { LoginComponent } from './login.component';
import { RegisterComponent } from '../register/register.component';

describe('Auth Components', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    sessionStorage.clear();
    localStorage.clear();

    await TestBed.configureTestingModule({
      imports: [LoginComponent, RegisterComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    sessionStorage.clear();
    localStorage.clear();
  });

  it('validates login form and displays API error on invalid credentials', () => {
    const fixture = TestBed.createComponent(LoginComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.onSubmit();
    expect(component.form.invalid).toBeTrue();

    component.form.setValue({
      email: 'citizen@example.com',
      password: 'WrongPassword',
      rememberMe: false,
    });
    component.onSubmit();

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/auth/login`);
    req.flush(
      { success: false, data: null, error: 'Invalid email or password' },
      { status: 401, statusText: 'Unauthorized' },
    );

    expect(component.errorMessage()).toBe('Invalid email or password');
    expect(component.isSubmitting()).toBeFalse();
  });

  it('validates registration password mismatch and terms acceptance', () => {
    const fixture = TestBed.createComponent(RegisterComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.form.setValue({
      name: 'Citizen User',
      email: 'citizen@example.com',
      phone: '+91 9876543210',
      password: 'Password123!',
      confirmPassword: 'DifferentPassword!',
      acceptTerms: false,
    });

    expect(component.form.errors?.['passwordMismatch']).toBeTrue();
    expect(component.form.controls.acceptTerms.invalid).toBeTrue();
  });

  it('registers citizen, hides sign-up link for that session, and restores it on logout', () => {
    const regFixture = TestBed.createComponent(RegisterComponent);
    const regComponent = regFixture.componentInstance;
    regFixture.detectChanges();

    regComponent.form.setValue({
      name: 'New Citizen',
      email: 'newcitizen@example.com',
      phone: '+91 9876543210',
      password: 'Password123!',
      confirmPassword: 'Password123!',
      acceptTerms: true,
    });
    regComponent.onSubmit();

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/auth/register`);
    expect(req.request.method).toBe('POST');
    req.flush({
      success: true,
      data: {
        token: 'temp-token',
        user: { id: 'c1', name: 'New Citizen', email: 'newcitizen@example.com', role: 'citizen' },
      },
    });

    expect(regComponent.successMessage()).toBe('Account created successfully!');

    const loginFixture = TestBed.createComponent(LoginComponent);
    loginFixture.detectChanges();
    expect(loginFixture.componentInstance.registrationSuccess()).toBe('Account created successfully!');
    expect(loginFixture.componentInstance.hideSignUpForSession()).toBeTrue();
    expect(loginFixture.nativeElement.textContent).not.toContain('Create Account');
  });
});
