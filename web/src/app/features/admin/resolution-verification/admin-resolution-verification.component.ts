import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../../core/services/api.service';
import { AdminService } from '../services/admin.service';

@Component({
  selector: 'app-admin-resolution-verification',
  standalone: true,
  imports: [RouterLink, DatePipe],
  template: `
    <div class="space-y-6">
      <div>
        <h1 class="text-2xl font-bold text-[#0f2942]">Resolution Verification</h1>
        <p class="mt-1 text-sm text-slate-600">
          Review officer-submitted field inspections, before/after evidence, GPT comparisons, and issue final verification decisions.
        </p>
      </div>

      @if (errorMessage()) {
        <div role="alert" class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {{ errorMessage() }}
        </div>
      }

      @if (counts(); as c) {
        <div class="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <div class="rounded-xl border border-amber-200 bg-amber-50 p-4">
            <p class="text-xs font-medium text-amber-800">Awaiting Verification</p>
            <p class="mt-1 text-2xl font-bold text-amber-900">{{ c.awaitingVerification }}</p>
          </div>
          <div class="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
            <p class="text-xs font-medium text-emerald-800">Approved Resolutions</p>
            <p class="mt-1 text-2xl font-bold text-emerald-900">{{ c.approvedResolutions }}</p>
          </div>
          <div class="rounded-xl border border-red-200 bg-red-50 p-4">
            <p class="text-xs font-medium text-red-800">Rejected Resolutions</p>
            <p class="mt-1 text-2xl font-bold text-red-900">{{ c.rejectedResolutions }}</p>
          </div>
          <div class="rounded-xl border border-indigo-200 bg-indigo-50 p-4">
            <p class="text-xs font-medium text-indigo-800">Additional Evidence</p>
            <p class="mt-1 text-2xl font-bold text-indigo-900">{{ c.additionalEvidenceRequested }}</p>
          </div>
          <div class="rounded-xl border border-rose-200 bg-rose-50 p-4">
            <p class="text-xs font-medium text-rose-800">Reopened Complaints</p>
            <p class="mt-1 text-2xl font-bold text-rose-900">{{ c.reopenedComplaints }}</p>
          </div>
        </div>
      }

      <div class="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div class="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 class="text-base font-bold text-[#0f2942]">Submitted Resolution Reports</h2>
          <button
            type="button"
            (click)="load()"
            class="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Refresh
          </button>
        </div>

        @if (isLoading()) {
          <div class="p-8 text-center text-sm text-slate-500">Loading resolution reports...</div>
        } @else if (reports().length === 0) {
          <div class="p-8 text-center text-sm text-slate-500">No resolution reports submitted yet.</div>
        } @else {
          <div class="overflow-x-auto">
            <table class="min-w-full divide-y divide-slate-200 text-sm">
              <thead class="bg-slate-50 text-left text-xs font-semibold text-slate-600">
                <tr>
                  <th class="px-4 py-3">Reference</th>
                  <th class="px-4 py-3">Title &amp; Department</th>
                  <th class="px-4 py-3">Officer</th>
                  <th class="px-4 py-3">Evidence</th>
                  <th class="px-4 py-3">Status</th>
                  <th class="px-4 py-3">Submitted</th>
                  <th class="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                @for (r of reports(); track r.id) {
                  <tr class="hover:bg-slate-50">
                    <td class="px-4 py-3 font-mono text-xs font-bold text-teal-700">{{ r.referenceId }}</td>
                    <td class="px-4 py-3">
                      <p class="font-semibold text-slate-900">{{ r.title }}</p>
                      <p class="text-xs text-slate-500">{{ r.department }}</p>
                    </td>
                    <td class="px-4 py-3 text-xs text-slate-700">{{ r.officerName }}</td>
                    <td class="px-4 py-3 text-xs text-slate-600">
                      Before: {{ r.beforeCount }} · After: {{ r.afterCount }}
                    </td>
                    <td class="px-4 py-3">
                      <span class="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-800">
                        {{ r.verificationStatus }}
                      </span>
                    </td>
                    <td class="px-4 py-3 text-xs text-slate-500">{{ r.submittedAt | date: 'short' }}</td>
                    <td class="px-4 py-3 text-right">
                      <a
                        [routerLink]="['/admin/complaints', r.complaintId]"
                        class="text-xs font-semibold text-teal-700 hover:underline"
                      >
                        Review Case →
                      </a>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </div>
    </div>
  `,
})
export class AdminResolutionVerificationComponent implements OnInit {
  private readonly adminService = inject(AdminService);

  readonly isLoading = signal(true);
  readonly errorMessage = signal<string | null>(null);
  readonly counts = signal<{
    awaitingVerification: number;
    approvedResolutions: number;
    rejectedResolutions: number;
    additionalEvidenceRequested: number;
    reopenedComplaints: number;
  } | null>(null);
  readonly reports = signal<
    Array<{
      id: string;
      complaintId: string;
      referenceId: string;
      title: string;
      department: string;
      complaintStatus: string;
      officerId: string;
      officerName: string;
      verificationStatus: string;
      beforeCount: number;
      afterCount: number;
      apparentImprovement: string | null;
      submittedAt: string;
    }>
  >([]);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);
    this.adminService.getResolutionReportsDashboard().subscribe({
      next: (data) => {
        this.counts.set(data.counts);
        this.reports.set(data.reports);
        this.isLoading.set(false);
      },
      error: (err: unknown) => {
        this.errorMessage.set(ApiService.extractErrorMessage(err));
        this.isLoading.set(false);
      },
    });
  }
}
