import { Routes } from '@angular/router';
import { CitizenLayoutComponent } from './components/citizen-layout.component';

export const CITIZEN_ROUTES: Routes = [
  {
    path: '',
    component: CitizenLayoutComponent,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./dashboard/citizen-dashboard.component').then((m) => m.CitizenDashboardComponent),
      },
      {
        path: 'submit',
        loadComponent: () =>
          import('./submit-grievance/submit-grievance.component').then(
            (m) => m.SubmitGrievanceComponent,
          ),
      },
      {
        path: 'complaints',
        loadComponent: () =>
          import('./complaints/my-complaints.component').then((m) => m.MyComplaintsComponent),
      },
      {
        path: 'complaints/:id',
        loadComponent: () =>
          import('./complaint-details/complaint-details.component').then(
            (m) => m.ComplaintDetailsComponent,
          ),
      },
      {
        path: 'track',
        loadComponent: () =>
          import('./track-complaint/track-complaint.component').then(
            (m) => m.TrackComplaintComponent,
          ),
      },
      {
        path: 'notifications',
        loadComponent: () =>
          import('./notifications/citizen-notifications.component').then(
            (m) => m.CitizenNotificationsComponent,
          ),
      },
      {
        path: 'profile',
        loadComponent: () =>
          import('./profile/citizen-profile.component').then((m) => m.CitizenProfileComponent),
      },
      {
        path: 'settings',
        loadComponent: () =>
          import('./settings/citizen-settings.component').then((m) => m.CitizenSettingsComponent),
      },
    ],
  },
];
