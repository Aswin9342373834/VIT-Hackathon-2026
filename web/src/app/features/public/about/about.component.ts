import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-about',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div>
        <span class="text-xs font-semibold uppercase tracking-wider text-teal-700">About JANASETU AI</span>
        <h1 class="mt-2 text-3xl font-bold text-[#0f2942]">AI-Powered Petition Triage Engine for Citizen Grievances</h1>
        <p class="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed">
          Built for VIT Chennai – HackNorth Polar Edition (Problem Statement 1.3), JANASETU AI bridges citizens and public administration by turning unstructured, multilingual grievances into prioritized, officer-ready action items.
        </p>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-2">
          <h2 class="text-lg font-bold text-[#0f2942]">Our Mission</h2>
          <p class="text-sm text-slate-600 leading-relaxed">
            Reduce manual grievance misrouting and ensure critical civic hazards—such as live electrical wires, contaminated water, or public safety emergencies—are surfaced immediately.
          </p>
        </div>
        <div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-2">
          <h2 class="text-lg font-bold text-[#0f2942]">Responsible AI &amp; Human Oversight</h2>
          <p class="text-sm text-slate-600 leading-relaxed">
            AI predictions are strictly advisory. JANASETU AI never automatically rejects or closes complaints; critical and low-confidence predictions are flagged for mandatory officer review.
          </p>
        </div>
      </div>

      <div class="rounded-2xl border border-slate-200 bg-slate-50 p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 class="text-base font-bold text-[#0f2942]">Ready to submit or track a grievance?</h2>
          <p class="text-xs text-slate-600">Create a Citizen account or sign in to your department portal.</p>
        </div>
        <a routerLink="/auth/register" class="rounded-lg bg-[#0f2942] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#163a5c]">
          Get Started
        </a>
      </div>
    </div>
  `,
})
export class AboutComponent {}
