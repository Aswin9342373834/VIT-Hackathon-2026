import { Component, inject } from '@angular/core';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-portal-shell',
  standalone: true,
  template: `
    <div class="min-h-screen bg-slate-50">
      <header class="border-b border-slate-200 bg-white">
        <div class="mx-auto max-w-6xl px-4 py-4 flex items-center justify-between">
          <div class="flex items-center gap-3">
            <span class="text-lg font-bold text-[#0f2942]">{{ appName }}</span>
            <span class="rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-semibold uppercase text-teal-800 border border-teal-200">
              {{ user()?.role }}
            </span>
          </div>
          <div class="flex items-center gap-4">
            <span class="hidden sm:inline text-sm text-slate-600">{{ user()?.email }}</span>
            <button
              type="button"
              (click)="logout()"
              class="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main class="mx-auto max-w-6xl px-4 py-8">
        <div class="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h1 class="text-xl font-semibold text-[#0f2942]">
            Welcome, {{ user()?.name }}
          </h1>
          <p class="mt-2 text-sm text-slate-600">
            Authenticated as <span class="font-medium uppercase">{{ user()?.role }}</span>.
            @if (user()?.department) {
              <span>Department: <span class="font-medium">{{ user()?.department }}</span>.</span>
            }
          </p>
        </div>
      </main>
    </div>
  `,
})
export class PortalShellComponent {
  private readonly authService = inject(AuthService);
  readonly appName = environment.appName;
  readonly user = this.authService.currentUser;

  logout(): void {
    this.authService.logout();
  }
}
