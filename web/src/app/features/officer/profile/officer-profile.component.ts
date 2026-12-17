import { Component, inject } from '@angular/core';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-officer-profile',
  standalone: true,
  template: `
    <div class="max-w-2xl space-y-6">
      <div>
        <h1 class="text-2xl font-bold text-[#0f2942]">Officer Profile</h1>
        <p class="mt-1 text-sm text-slate-600">Authorized department officer account details.</p>
      </div>

      <div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <p class="text-xs font-semibold uppercase text-slate-500">Full Name</p>
            <p class="mt-1 font-medium text-slate-900">{{ user()?.name }}</p>
          </div>
          <div>
            <p class="text-xs font-semibold uppercase text-slate-500">Email</p>
            <p class="mt-1 font-medium text-slate-900">{{ user()?.email }}</p>
          </div>
          <div>
            <p class="text-xs font-semibold uppercase text-slate-500">Role</p>
            <p class="mt-1 font-semibold uppercase text-teal-700">{{ user()?.role }}</p>
          </div>
          <div>
            <p class="text-xs font-semibold uppercase text-slate-500">Assigned Department</p>
            <p class="mt-1 font-medium text-slate-900">{{ user()?.department || 'Unassigned' }}</p>
          </div>
          @if (user()?.phone) {
            <div>
              <p class="text-xs font-semibold uppercase text-slate-500">Phone</p>
              <p class="mt-1 font-medium text-slate-900">{{ user()?.phone }}</p>
            </div>
          }
        </div>
      </div>
    </div>
  `,
})
export class OfficerProfileComponent {
  private readonly authService = inject(AuthService);
  readonly user = this.authService.currentUser;
}
