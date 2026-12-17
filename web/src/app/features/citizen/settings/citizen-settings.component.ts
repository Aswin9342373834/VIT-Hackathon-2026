import { Component, inject } from '@angular/core';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-citizen-settings',
  standalone: true,
  template: `
    <div class="max-w-2xl space-y-6">
      <div>
        <h1 class="text-2xl font-bold text-[#0f2942]">Settings</h1>
        <p class="mt-1 text-sm text-slate-600">Account session and security preferences.</p>
      </div>

      <div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <div class="flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <h2 class="text-sm font-semibold text-slate-900">Active Role</h2>
            <p class="text-xs text-slate-500">Your account is scoped to the Citizen Portal.</p>
          </div>
          <span class="rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold uppercase text-teal-800 border border-teal-200">
            {{ user()?.role }}
          </span>
        </div>

        <div class="flex items-center justify-between">
          <div>
            <h2 class="text-sm font-semibold text-slate-900">Session Management</h2>
            <p class="text-xs text-slate-500">Sign out of your current session on this browser.</p>
          </div>
          <button
            type="button"
            (click)="logout()"
            class="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
          >
            Sign Out
          </button>
        </div>
      </div>
    </div>
  `,
})
export class CitizenSettingsComponent {
  private readonly authService = inject(AuthService);
  readonly user = this.authService.currentUser;

  logout(): void {
    this.authService.logout();
  }
}
