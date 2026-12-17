import { Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-officer-layout',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './officer-layout.component.html',
})
export class OfficerLayoutComponent {
  private readonly authService = inject(AuthService);

  readonly appName = environment.appName;
  readonly user = this.authService.currentUser;
  readonly mobileMenuOpen = signal(false);

  readonly navItems = [
    { label: 'Dashboard', path: '/officer/dashboard' },
    { label: 'Assigned Complaints', path: '/officer/complaints' },
    { label: 'Officer Profile', path: '/officer/profile' },
  ];

  toggleMobileMenu(): void {
    this.mobileMenuOpen.update((v) => !v);
  }

  closeMobileMenu(): void {
    this.mobileMenuOpen.set(false);
  }

  logout(): void {
    this.authService.logout();
  }
}
