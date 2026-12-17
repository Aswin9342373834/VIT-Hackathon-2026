import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { AdminAnalyticsComponent } from './analytics/admin-analytics.component';
import { AdminAssignmentsComponent } from './assignments/admin-assignments.component';
import { AdminAuditLogsComponent } from './audit-logs/admin-audit-logs.component';
import { AdminDashboardComponent } from './dashboard/admin-dashboard.component';
import { AdminDepartmentsComponent } from './departments/admin-departments.component';
import { AdminOfficersComponent } from './officers/admin-officers.component';

describe('Admin Portal Components', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        AdminDashboardComponent,
        AdminOfficersComponent,
        AdminDepartmentsComponent,
        AdminAssignmentsComponent,
        AdminAnalyticsComponent,
        AdminAuditLogsComponent,
      ],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('loads AdminDashboardComponent metrics from backend APIs', () => {
    const fixture = TestBed.createComponent(AdminDashboardComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    httpMock.expectOne(`${environment.apiBaseUrl}/complaints`).flush({ success: true, data: [] });
    httpMock.expectOne(`${environment.apiBaseUrl}/users`).flush({
      success: true,
      data: [
        { id: 'u1', name: 'Cit', email: 'c@e.com', role: 'citizen', department: null, phone: null, isActive: true, createdAt: '2026-12-17T00:00:00Z' },
        { id: 'o1', name: 'Off', email: 'o@e.com', role: 'officer', department: 'Water', phone: null, isActive: true, createdAt: '2026-12-17T00:00:00Z' },
      ],
    });
    httpMock.expectOne(`${environment.apiBaseUrl}/analytics/overview`).flush({
      success: true,
      data: { totalComplaints: 4, byStatus: { Submitted: 2, Resolved: 2 }, byUrgency: { Critical: 1 }, byDepartment: { Water: 4 } },
    });
    httpMock.expectOne(`${environment.apiBaseUrl}/analytics/audit-logs`).flush({ success: true, data: [] });

    expect(comp.totalComplaints()).toBe(4);
    expect(comp.totalCitizens()).toBe(1);
    expect(comp.totalOfficers()).toBe(1);
    expect(comp.highCriticalCount()).toBe(1);
  });

  it('creates an officer via POST /users/officers', () => {
    const fixture = TestBed.createComponent(AdminOfficersComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    httpMock.expectOne(`${environment.apiBaseUrl}/users`).flush({ success: true, data: [] });
    httpMock.expectOne(`${environment.apiBaseUrl}/departments`).flush({
      success: true,
      data: [{ id: 'd1', name: 'Water', code: 'WATER', description: 'Water', isActive: true }],
    });

    comp.createForm.setValue({
      name: 'New Officer',
      email: 'officer@janasetu.gov.in',
      password: 'Password123!',
      department: 'Water',
      phone: '',
    });
    comp.onCreateOfficer();

    const postReq = httpMock.expectOne(`${environment.apiBaseUrl}/users/officers`);
    expect(postReq.request.method).toBe('POST');
    postReq.flush({
      success: true,
      data: { id: 'o2', name: 'New Officer', email: 'officer@janasetu.gov.in', role: 'officer', department: 'Water' },
    });

    // Reload after creation
    httpMock.expectOne(`${environment.apiBaseUrl}/users`).flush({ success: true, data: [] });
    httpMock.expectOne(`${environment.apiBaseUrl}/departments`).flush({ success: true, data: [] });

    expect(comp.successMessage()).toContain('officer@janasetu.gov.in');
  });

  it('creates a department via POST /departments', () => {
    const fixture = TestBed.createComponent(AdminDepartmentsComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    httpMock.expectOne(`${environment.apiBaseUrl}/departments`).flush({ success: true, data: [] });
    httpMock.expectOne(`${environment.apiBaseUrl}/analytics/overview`).flush({
      success: true,
      data: { totalComplaints: 0, byStatus: {}, byUrgency: {}, byDepartment: {} },
    });
    httpMock.expectOne(`${environment.apiBaseUrl}/users`).flush({ success: true, data: [] });

    comp.form.setValue({
      name: 'Transport',
      code: 'TRANSPORT',
      description: 'Public transit grievances',
    });
    comp.onCreate();

    const postReq = httpMock.expectOne(`${environment.apiBaseUrl}/departments`);
    expect(postReq.request.method).toBe('POST');
    postReq.flush({
      success: true,
      data: { id: 'd9', name: 'Transport', code: 'TRANSPORT', description: 'Public transit grievances', isActive: true },
    });

    httpMock.expectOne(`${environment.apiBaseUrl}/departments`).flush({ success: true, data: [] });
    httpMock.expectOne(`${environment.apiBaseUrl}/analytics/overview`).flush({
      success: true,
      data: { totalComplaints: 0, byStatus: {}, byUrgency: {}, byDepartment: {} },
    });
    httpMock.expectOne(`${environment.apiBaseUrl}/users`).flush({ success: true, data: [] });

    expect(comp.successMessage()).toContain('Transport');
  });

  it('assigns a complaint to an officer and loads audit logs', () => {
    const assignFixture = TestBed.createComponent(AdminAssignmentsComponent);
    const assignComp = assignFixture.componentInstance;
    assignFixture.detectChanges();

    httpMock.expectOne(`${environment.apiBaseUrl}/complaints`).flush({
      success: true,
      data: [{
        id: 'c1',
        referenceId: 'JS-2026-AA11BB',
        citizenId: 'u1',
        title: 'Water leak',
        description: 'Burst pipe',
        department: 'Water',
        urgency: 'High',
        status: 'Submitted',
        assignedOfficerId: null,
        aiAnalysisId: null,
        address: null,
        location: null,
        attachments: [],
        createdAt: '2026-12-17T08:00:00Z',
        updatedAt: '2026-12-17T08:00:00Z',
      }],
    });
    httpMock.expectOne(`${environment.apiBaseUrl}/users`).flush({
      success: true,
      data: [{ id: 'o1', name: 'Water Officer', email: 'wo@gov.in', role: 'officer', department: 'Water', phone: null, isActive: true, createdAt: '2026-12-17T00:00:00Z' }],
    });

    assignComp.onAssign();
    const assignReq = httpMock.expectOne(`${environment.apiBaseUrl}/complaints/c1/assign`);
    expect(assignReq.request.method).toBe('POST');
    assignReq.flush({ success: true, data: { complaintId: 'c1', assignedOfficerId: 'o1', department: 'Water', status: 'Assigned' } });

    httpMock.expectOne(`${environment.apiBaseUrl}/complaints`).flush({ success: true, data: [] });
    httpMock.expectOne(`${environment.apiBaseUrl}/users`).flush({ success: true, data: [] });
    expect(assignComp.successMessage()).toContain('Water');

    const auditFixture = TestBed.createComponent(AdminAuditLogsComponent);
    const auditComp = auditFixture.componentInstance;
    auditFixture.detectChanges();

    httpMock.expectOne(`${environment.apiBaseUrl}/analytics/audit-logs`).flush({
      success: true,
      data: [{ id: 'a1', actorId: 'adm1', actorRole: 'admin', action: 'COMPLAINT_ASSIGNED', resourceType: 'complaint', resourceId: 'c1', metadata: null, createdAt: '2026-12-17T08:30:00Z' }],
    });
    expect(auditComp.logs().length).toBe(1);
  });
});
