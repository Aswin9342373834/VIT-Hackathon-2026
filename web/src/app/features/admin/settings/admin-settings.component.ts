import { Component, inject } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-admin-settings',
  standalone: true,
  template: `
    <div class="max-w-2xl space-y-6">
      <div>
        <h1 class="text-2xl font-bold text-[#0f2942]">Platform Settings</h1>
        <p class="mt-1 text-sm text-slate-600">Environment configuration summary and administrator session controls.</p>
      </div>

      <div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4 text-sm">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 border-b border-slate-100 pb-4">
          <div>
            <p class="text-xs font-semibold uppercase text-slate-500">Application</p>
            <p class="mt-1 font-medium text-slate-900">{{ appName }}</p>
          </div>
          <div>
            <p class="text-xs font-semibold uppercase text-slate-500">API Base URL</p>
            <p class="mt-1 font-mono text-xs text-slate-700">{{ apiBaseUrl }}</p>
          </div>
          <div>
            <p class="text-xs font-semibold uppercase text-slate-500">Administrator</p>
            <p class="mt-1 font-medium text-slate-900">{{ user()?.email }}</p>
          </div>
          <div>
            <p class="text-xs font-semibold uppercase text-slate-500">Role</p>
            <p class="mt-1 font-semibold uppercase text-teal-700">{{ user()?.role }}</p>
          </div>
        </div>

        <div class="flex items-center justify-between">
          <div>
            <p class="font-semibold text-slate-900">Sign Out</p>
            <p class="text-xs text-slate-500">End your current administrator session.</p>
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
export class AdminSettingsComponent {
  private readonly authService = inject(AuthService);
  readonly appName = environment.appName;
  readonly apiBaseUrl = environment.apiBaseUrl;
  readonly user = this.authService.currentUser;

  logout(): void {
    this.authService.logout();
  }
}
