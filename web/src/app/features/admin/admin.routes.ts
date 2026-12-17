import { Routes } from '@angular/router';
import { AdminLayoutComponent } from './components/admin-layout.component';

export const ADMIN_ROUTES: Routes = [
  {
    path: '',
    component: AdminLayoutComponent,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./dashboard/admin-dashboard.component').then((m) => m.AdminDashboardComponent),
      },
      {
        path: 'complaints',
        loadComponent: () =>
          import('./complaints/admin-complaints.component').then((m) => m.AdminComplaintsComponent),
      },
      {
        path: 'complaints/:id',
        loadComponent: () =>
          import('./complaints/admin-complaint-detail.component').then(
            (m) => m.AdminComplaintDetailComponent,
          ),
      },
      {
        path: 'resolution-verification',
        loadComponent: () =>
          import('./resolution-verification/admin-resolution-verification.component').then(
            (m) => m.AdminResolutionVerificationComponent,
          ),
      },
      {
        path: 'citizens',
        loadComponent: () =>
          import('./citizens/admin-citizens.component').then((m) => m.AdminCitizensComponent),
      },
      {
        path: 'officers',
        loadComponent: () =>
          import('./officers/admin-officers.component').then((m) => m.AdminOfficersComponent),
      },
      {
        path: 'departments',
        loadComponent: () =>
          import('./departments/admin-departments.component').then(
            (m) => m.AdminDepartmentsComponent,
          ),
      },
      {
        path: 'assignments',
        loadComponent: () =>
          import('./assignments/admin-assignments.component').then(
            (m) => m.AdminAssignmentsComponent,
          ),
      },
      {
        path: 'analytics',
        loadComponent: () =>
          import('./analytics/admin-analytics.component').then((m) => m.AdminAnalyticsComponent),
      },
      {
        path: 'audit-logs',
        loadComponent: () =>
          import('./audit-logs/admin-audit-logs.component').then((m) => m.AdminAuditLogsComponent),
      },
      {
        path: 'settings',
        loadComponent: () =>
          import('./settings/admin-settings.component').then((m) => m.AdminSettingsComponent),
      },
    ],
  },
];
