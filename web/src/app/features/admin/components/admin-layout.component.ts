import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { AuthService } from '../../../core/services/auth.service';
import { AdminService } from '../services/admin.service';

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './admin-layout.component.html',
})
export class AdminLayoutComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly adminService = inject(AdminService);

  readonly appName = environment.appName;
  readonly user = this.authService.currentUser;
  readonly unreadNotifications = signal(0);
  readonly mobileMenuOpen = signal(false);
  readonly profileMenuOpen = signal(false);

  readonly navItems = [
    { label: 'Dashboard', path: '/admin/dashboard' },
    { label: 'Resolution Verification', path: '/admin/resolution-verification' },
    { label: 'All Complaints', path: '/admin/complaints' },
    { label: 'Citizens', path: '/admin/citizens' },
    { label: 'Officers', path: '/admin/officers' },
    { label: 'Departments', path: '/admin/departments' },
    { label: 'Assignments', path: '/admin/assignments' },
    { label: 'Analytics', path: '/admin/analytics' },
    { label: 'Audit Logs', path: '/admin/audit-logs' },
    { label: 'Settings', path: '/admin/settings' },
  ];

  ngOnInit(): void {
    this.adminService.getNotifications().subscribe({
      next: (items) => this.unreadNotifications.set(items.filter((i) => !i.isRead).length),
      error: () => undefined,
    });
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
