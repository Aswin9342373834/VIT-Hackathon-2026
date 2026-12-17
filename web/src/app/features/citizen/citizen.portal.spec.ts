import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { CitizenDashboardComponent } from './dashboard/citizen-dashboard.component';
import { CitizenNotificationsComponent } from './notifications/citizen-notifications.component';
import { CitizenProfileComponent } from './profile/citizen-profile.component';
import { SubmitGrievanceComponent } from './submit-grievance/submit-grievance.component';
import { TrackComplaintComponent } from './track-complaint/track-complaint.component';

describe('Citizen Portal Components', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        CitizenDashboardComponent,
        SubmitGrievanceComponent,
        TrackComplaintComponent,
        CitizenNotificationsComponent,
        CitizenProfileComponent,
      ],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('loads CitizenDashboardComponent KPIs from backend APIs', () => {
    const fixture = TestBed.createComponent(CitizenDashboardComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    const compReq = httpMock.expectOne(`${environment.apiBaseUrl}/complaints`);
    compReq.flush({
      success: true,
      data: [
        {
          id: 'c1',
          referenceId: 'JS-2026-AA11BB',
          citizenId: 'u1',
          title: 'Water leak',
          description: 'Pipe burst on street 2',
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
        },
        {
          id: 'c2',
          referenceId: 'JS-2026-CC22DD',
          citizenId: 'u1',
          title: 'Streetlight fixed',
          description: 'Pole 4 repaired',
          department: 'Electricity',
          urgency: 'Low',
          status: 'Resolved',
          assignedOfficerId: null,
          aiAnalysisId: null,
          address: null,
          location: null,
          attachments: [],
          createdAt: '2026-12-16T08:00:00Z',
          updatedAt: '2026-12-17T08:00:00Z',
        },
      ],
    });

    const notifReq = httpMock.expectOne(`${environment.apiBaseUrl}/notifications`);
    notifReq.flush({ success: true, data: [] });

    expect(comp.totalCount()).toBe(2);
    expect(comp.pendingCount()).toBe(1);
    expect(comp.resolvedCount()).toBe(1);
  });

  it('validates file uploads and submits grievance in SubmitGrievanceComponent', () => {
    const fixture = TestBed.createComponent(SubmitGrievanceComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    const deptReq = httpMock.expectOne(`${environment.apiBaseUrl}/departments`);
    deptReq.flush({
      success: true,
      data: [{ id: 'd1', name: 'Water', code: 'WATER', description: 'Water', isActive: true }],
    });

    const invalidFile = new File(['MZ'], 'bad.exe', { type: 'application/x-msdownload' });
    comp.onFilesSelected({ target: { files: [invalidFile] } } as unknown as Event);
    expect(comp.fileError()).toContain('Unsupported file');

    const validFile = new File(['img'], 'photo.png', { type: 'image/png' });
    comp.onFilesSelected({ target: { files: [validFile] } } as unknown as Event);
    expect(comp.fileError()).toBeNull();
    comp.removeFile(0);

    comp.form.setValue({
      title: 'Broken water pipe near school',
      description: 'Water has been leaking continuously for 6 hours.',
      department: 'Water',
      address: 'Ward 5',
      latitude: '',
      longitude: '',
    });
    comp.onSubmit();

    const postReq = httpMock.expectOne(`${environment.apiBaseUrl}/complaints`);
    expect(postReq.request.method).toBe('POST');
    postReq.flush({
      success: true,
      data: {
        id: 'c9',
        referenceId: 'JS-2026-99AA11',
        citizenId: 'u1',
        title: 'Broken water pipe near school',
        description: 'Water has been leaking continuously for 6 hours.',
        department: 'Water',
        urgency: 'Medium',
        status: 'Submitted',
        assignedOfficerId: null,
        aiAnalysisId: null,
        address: 'Ward 5',
        location: null,
        attachments: [],
        createdAt: '2026-12-17T08:00:00Z',
        updatedAt: '2026-12-17T08:00:00Z',
      },
    });

    expect(comp.submittedComplaint()?.referenceId).toBe('JS-2026-99AA11');
  });

  it('tracks complaint by referenceId and marks notifications as read', () => {
    const trackFixture = TestBed.createComponent(TrackComplaintComponent);
    const trackComp = trackFixture.componentInstance;
    trackFixture.detectChanges();

    trackComp.form.setValue({ referenceId: 'JS-2026-AA11BB' });
    trackComp.onSubmit();

    const trackReq = httpMock.expectOne(`${environment.apiBaseUrl}/complaints/track/JS-2026-AA11BB`);
    trackReq.flush({
      success: true,
      data: {
        complaint: {
          id: 'c1',
          referenceId: 'JS-2026-AA11BB',
          citizenId: 'u1',
          title: 'Water leak',
          description: 'Pipe burst',
          department: 'Water',
          urgency: 'High',
          status: 'In Review',
          assignedOfficerId: null,
          aiAnalysisId: null,
          address: null,
          location: null,
          attachments: [],
          createdAt: '2026-12-17T08:00:00Z',
          updatedAt: '2026-12-17T09:00:00Z',
        },
        history: [
          {
            id: 'h1',
            fromStatus: null,
            toStatus: 'Submitted',
            changedByRole: 'citizen',
            note: 'Complaint submitted',
            createdAt: '2026-12-17T08:00:00Z',
          },
        ],
      },
    });
    expect(trackComp.result()?.complaint.status).toBe('In Review');

    const notifFixture = TestBed.createComponent(CitizenNotificationsComponent);
    const notifComp = notifFixture.componentInstance;
    notifFixture.detectChanges();

    const notifListReq = httpMock.expectOne(`${environment.apiBaseUrl}/notifications`);
    notifListReq.flush({
      success: true,
      data: [
        {
          id: 'n1',
          complaintId: 'c1',
          title: 'Updated',
          message: 'Status changed',
          isRead: false,
          createdAt: '2026-12-17T09:00:00Z',
        },
      ],
    });

    notifComp.markAsRead('n1');
    const readReq = httpMock.expectOne(`${environment.apiBaseUrl}/notifications/n1/read`);
    expect(readReq.request.method).toBe('PATCH');
    readReq.flush({ success: true, data: { id: 'n1', isRead: true } });
    expect(notifComp.notifications()[0].isRead).toBeTrue();
  });

  it('updates citizen profile via PATCH /users/profile', () => {
    const fixture = TestBed.createComponent(CitizenProfileComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    comp.form.setValue({ name: 'Updated Citizen', phone: '+91 99999 88888' });
    comp.onSubmit();

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/users/profile`);
    expect(req.request.method).toBe('PATCH');
    req.flush({
      success: true,
      data: {
        id: 'u1',
        name: 'Updated Citizen',
        email: 'citizen@example.com',
        role: 'citizen',
        phone: '+91 99999 88888',
      },
    });

    expect(comp.successMessage()).toBe('Profile updated successfully.');
  });
});
