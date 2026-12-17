import { Routes } from '@angular/router';
import { OfficerLayoutComponent } from './components/officer-layout.component';

export const OFFICER_ROUTES: Routes = [
  {
    path: '',
    component: OfficerLayoutComponent,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./dashboard/officer-dashboard.component').then((m) => m.OfficerDashboardComponent),
      },
      {
        path: 'complaints',
        loadComponent: () =>
          import('./assigned-complaints/assigned-complaints.component').then(
            (m) => m.AssignedComplaintsComponent,
          ),
      },
      {
        path: 'complaints/:id',
        loadComponent: () =>
          import('./complaint-review/complaint-review.component').then(
            (m) => m.ComplaintReviewComponent,
          ),
      },
      {
        path: 'profile',
        loadComponent: () =>
          import('./profile/officer-profile.component').then((m) => m.OfficerProfileComponent),
      },
    ],
  },
];
