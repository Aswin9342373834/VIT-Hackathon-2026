import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { AssignedComplaintsComponent } from './assigned-complaints/assigned-complaints.component';
import { ComplaintReviewComponent } from './complaint-review/complaint-review.component';
import { OfficerDashboardComponent } from './dashboard/officer-dashboard.component';

describe('Officer Portal Components', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OfficerDashboardComponent, AssignedComplaintsComponent, ComplaintReviewComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: { get: () => 'c1' } } },
        },
      ],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('loads OfficerDashboardComponent KPIs and analytics', () => {
    const fixture = TestBed.createComponent(OfficerDashboardComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    httpMock.expectOne(`${environment.apiBaseUrl}/complaints`).flush({
      success: true,
      data: [
        {
          id: 'c1',
          referenceId: 'JS-2026-AA11BB',
          citizenId: 'u1',
          title: 'Main pipe burst',
          description: 'Flooding road',
          department: 'Water',
          urgency: 'Critical',
          status: 'In Progress',
          assignedOfficerId: 'o1',
          aiAnalysisId: null,
          address: null,
          location: null,
          attachments: [],
          createdAt: '2026-12-17T08:00:00Z',
          updatedAt: '2026-12-17T08:30:00Z',
        },
      ],
    });

    httpMock.expectOne(`${environment.apiBaseUrl}/analytics/overview`).flush({
      success: true,
      data: {
        totalComplaints: 1,
        byStatus: { 'In Progress': 1 },
        byUrgency: { Critical: 1 },
        byDepartment: { Water: 1 },
      },
    });

    expect(comp.totalAssigned()).toBe(1);
    expect(comp.highCriticalCount()).toBe(1);
    expect(comp.inProgressCount()).toBe(1);
  });

  it('filters complaints in AssignedComplaintsComponent', () => {
    const fixture = TestBed.createComponent(AssignedComplaintsComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    httpMock.expectOne(`${environment.apiBaseUrl}/complaints`).flush({
      success: true,
      data: [
        {
          id: 'c1',
          referenceId: 'JS-2026-AA11BB',
          citizenId: 'u1',
          title: 'Water leak',
          description: 'Pipe leak',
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
          citizenId: 'u2',
          title: 'Minor drip',
          description: 'Tap drip',
          department: 'Water',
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

    comp.selectedUrgency.set('High');
    expect(comp.filteredComplaints().length).toBe(1);
    expect(comp.filteredComplaints()[0].referenceId).toBe('JS-2026-AA11BB');
  });

  it('displays AI recommendation and updates complaint status in ComplaintReviewComponent', () => {
    const fixture = TestBed.createComponent(ComplaintReviewComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    httpMock.expectOne(`${environment.apiBaseUrl}/departments`).flush({
      success: true,
      data: [{ id: 'd1', name: 'Water', code: 'WATER', description: 'Water', isActive: true }],
    });

    const detailPayload = {
      complaint: {
        id: 'c1',
        referenceId: 'JS-2026-AA11BB',
        citizenId: 'u1',
        title: 'Contaminated water',
        description: 'Muddy water in ward 3',
        department: 'Water',
        urgency: 'Medium',
        status: 'Submitted',
        assignedOfficerId: null,
        aiAnalysisId: null,
        address: 'Ward 3',
        location: null,
        attachments: [],
        createdAt: '2026-12-17T08:00:00Z',
        updatedAt: '2026-12-17T08:00:00Z',
      },
      aiAnalysis: {
        predictedDepartment: 'Water',
        departmentConfidence: 0.92,
        departmentExplanation: 'Mentions contaminated tap water',
        predictedUrgency: 'High',
        urgencyExplanation: 'Health risk',
        summary: 'Contaminated tap water reported in Ward 3.',
      },
      history: [],
    };

    httpMock.expectOne(`${environment.apiBaseUrl}/complaints/c1`).flush({
      success: true,
      data: detailPayload,
    });
    httpMock.expectOne(`${environment.apiBaseUrl}/complaints/c1/resolution-report`).flush({
      success: true,
      data: null,
    });

    comp.applyAiSuggestions();
    expect(comp.updateForm.getRawValue().urgency).toBe('High');

    comp.updateForm.patchValue({ status: 'In Review', note: 'Water sample requested' });
    comp.onUpdateSubmit();

    const patchReq = httpMock.expectOne(`${environment.apiBaseUrl}/complaints/c1`);
    expect(patchReq.request.method).toBe('PATCH');
    patchReq.flush({ success: true, data: { ...detailPayload.complaint, status: 'In Review', urgency: 'High' } });

    // Reload after update
    httpMock.expectOne(`${environment.apiBaseUrl}/complaints/c1`).flush({
      success: true,
      data: detailPayload,
    });
    httpMock.expectOne(`${environment.apiBaseUrl}/complaints/c1/resolution-report`).flush({
      success: true,
      data: null,
    });

    expect(comp.actionSuccess()).toContain('updated');
  });
});
