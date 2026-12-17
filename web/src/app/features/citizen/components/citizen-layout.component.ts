import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { AuthService } from '../../../core/services/auth.service';
import { CitizenService } from '../services/citizen.service';

@Component({
  selector: 'app-citizen-layout',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './citizen-layout.component.html',
})
export class CitizenLayoutComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly citizenService = inject(CitizenService);

  readonly appName = environment.appName;
  readonly user = this.authService.currentUser;
  readonly unreadCount = this.citizenService.unreadCount;
  readonly mobileMenuOpen = signal(false);
  readonly profileMenuOpen = signal(false);

  readonly navItems = [
    { label: 'Dashboard', path: '/citizen/dashboard' },
    { label: 'Submit Grievance', path: '/citizen/submit' },
    { label: 'My Complaints', path: '/citizen/complaints' },
    { label: 'Track Complaint', path: '/citizen/track' },
    { label: 'Notifications', path: '/citizen/notifications' },
    { label: 'My Profile', path: '/citizen/profile' },
    { label: 'Settings', path: '/citizen/settings' },
  ];

  ngOnInit(): void {
    this.citizenService.loadNotifications().subscribe({ error: () => undefined });
  }

  toggleMobileMenu(): void {
    this.mobileMenuOpen.update((v) => !v);
  }

  closeMobileMenu(): void {
    this.mobileMenuOpen.set(false);
  }

  toggleProfileMenu(): void {
    this.profileMenuOpen.update((v) => !v);
  }

  logout(): void {
    this.authService.logout();
  }
}
