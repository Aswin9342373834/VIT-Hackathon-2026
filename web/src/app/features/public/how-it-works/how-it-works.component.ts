import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-how-it-works',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div>
        <span class="text-xs font-semibold uppercase tracking-wider text-teal-700">Workflow</span>
        <h1 class="mt-2 text-3xl font-bold text-[#0f2942]">How It Works</h1>
        <p class="mt-2 text-sm text-slate-600">From citizen submission to officer resolution in six transparent steps.</p>
      </div>

      <ol class="space-y-4">
        @for (s of steps; track s.num) {
          <li class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex gap-4 items-start">
            <span class="h-8 w-8 rounded-lg bg-[#0f2942] text-white font-mono text-xs font-bold flex items-center justify-center shrink-0">
              {{ s.num }}
            </span>
            <div>
              <h2 class="text-base font-bold text-[#0f2942]">{{ s.title }}</h2>
              <p class="mt-1 text-sm text-slate-600">{{ s.detail }}</p>
            </div>
          </li>
        }
      </ol>

      <div class="pt-2">
        <a routerLink="/auth/register" class="inline-flex rounded-lg bg-[#0f2942] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#163a5c]">
          Submit a Grievance
        </a>
      </div>
    </div>
  `,
})
export class HowItWorksComponent {
  readonly steps = [
    { num: '01', title: 'Citizen Submits Grievance', detail: 'Enter title, description, category, optional coordinates, and photo/PDF evidence.' },
    { num: '02', title: 'AI Service Analyzes Complaint', detail: 'FastAPI engine processes the text using TF-IDF + Logistic Regression and extractive summarization.' },
    { num: '03', title: 'Recommendations Generated', detail: 'Department, urgency, confidence, explanation, and similar complaints are saved.' },
    { num: '04', title: 'Officer Reviews Recommendation', detail: 'Authorized department officers inspect AI predictions and can override department or urgency.' },
    { num: '05', title: 'Officer Updates Status', detail: 'Status transitions (Submitted → In Review → Assigned → In Progress → Resolved) are logged.' },
    { num: '06', title: 'Citizen Tracks Progress', detail: 'Citizens receive notifications and track the timeline via their JS-YYYY-XXXXXX reference ID.' },
  ];
}
