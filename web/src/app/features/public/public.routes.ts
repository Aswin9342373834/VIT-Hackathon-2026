import { Routes } from '@angular/router';
import { PublicLayoutComponent } from './components/public-layout.component';

export const PUBLIC_ROUTES: Routes = [
  {
    path: '',
    component: PublicLayoutComponent,
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () =>
          import('./landing/landing.component').then((m) => m.LandingComponent),
      },
      {
        path: 'about',
        loadComponent: () => import('./about/about.component').then((m) => m.AboutComponent),
      },
      {
        path: 'features',
        loadComponent: () =>
          import('./features/features.component').then((m) => m.FeaturesComponent),
      },
      {
        path: 'how-it-works',
        loadComponent: () =>
          import('./how-it-works/how-it-works.component').then((m) => m.HowItWorksComponent),
      },
      {
        path: 'contact',
        loadComponent: () =>
          import('./contact/contact.component').then((m) => m.ContactComponent),
      },
    ],
  },
];
