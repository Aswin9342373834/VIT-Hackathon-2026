import { Component, input } from '@angular/core';
import type { ComplaintStatus, UrgencyLevel } from '../models/citizen.models';

@Component({
  selector: 'app-status-badge',
  standalone: true,
  template: `
    <span [class]="badgeClasses()">
      {{ value() }}
    </span>
  `,
})
export class StatusBadgeComponent {
  readonly kind = input<'status' | 'urgency'>('status');
  readonly value = input.required<ComplaintStatus | UrgencyLevel | string>();

  badgeClasses(): string {
    const base = 'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold border';
    const val = this.value();

    if (this.kind() === 'urgency') {
      switch (val) {
        case 'Critical':
          return `${base} bg-red-50 text-red-700 border-red-200`;
        case 'High':
          return `${base} bg-amber-50 text-amber-800 border-amber-200`;
        case 'Medium':
          return `${base} bg-sky-50 text-sky-800 border-sky-200`;
        case 'Low':
        default:
          return `${base} bg-slate-100 text-slate-700 border-slate-200`;
      }
    }

    switch (val) {
      case 'Verified Completed':
      case 'Resolved':
      case 'Closed':
        return `${base} bg-emerald-50 text-emerald-800 border-emerald-200`;
      case 'Pending Admin Verification':
      case 'Work Reported Completed':
        return `${base} bg-amber-50 text-amber-800 border-amber-200`;
      case 'Reopened':
        return `${base} bg-rose-50 text-rose-800 border-rose-200`;
      case 'In Progress':
      case 'Assigned':
        return `${base} bg-teal-50 text-teal-800 border-teal-200`;
      case 'In Review':
        return `${base} bg-indigo-50 text-indigo-800 border-indigo-200`;
      case 'Submitted':
      default:
        return `${base} bg-slate-100 text-slate-700 border-slate-200`;
    }
  }
}
