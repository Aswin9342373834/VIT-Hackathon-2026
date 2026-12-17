import { Component } from '@angular/core';

@Component({
  selector: 'app-features',
  standalone: true,
  template: `
    <div class="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div class="max-w-2xl">
        <span class="text-xs font-semibold uppercase tracking-wider text-teal-700">Platform Capabilities</span>
        <h1 class="mt-2 text-3xl font-bold text-[#0f2942]">Key Features</h1>
        <p class="mt-2 text-sm text-slate-600">
          End-to-end grievance intake, AI-assisted triage, and role-based resolution workflows.
        </p>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        @for (item of features; track item.title) {
          <div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-2">
            <span class="inline-block rounded-full bg-teal-50 border border-teal-200 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800">
              {{ item.tag }}
            </span>
            <h2 class="text-lg font-bold text-[#0f2942]">{{ item.title }}</h2>
            <p class="text-sm text-slate-600 leading-relaxed">{{ item.description }}</p>
          </div>
        }
      </div>
    </div>
  `,
})
export class FeaturesComponent {
  readonly features = [
    {
      tag: 'NLP Classification',
      title: 'Department Classification',
      description: 'Predicts Water, Roads, Electricity, Sanitation, Health, or Police with confidence scores and term explanations.',
    },
    {
      tag: 'Priority Scoring',
      title: 'Urgency Prediction',
      description: 'Categorizes complaints into Low, Medium, High, or Critical tiers and flags critical issues for human review.',
    },
    {
      tag: 'Extractive NLP',
      title: 'Complaint Summarization',
      description: 'Produces concise, fact-preserving summaries for department officers without inventing details.',
    },
    {
      tag: 'Similarity Engine',
      title: 'Duplicate Complaint Detection',
      description: 'Uses hybrid word + character n-gram cosine similarity to surface related petitions without auto-rejecting.',
    },
    {
      tag: 'Multilingual',
      title: 'English, Tamil & Code-Mixed',
      description: 'Designed to handle English, Tamil script, and Tamil-English transliterated grievances.',
    },
    {
      tag: 'Governance',
      title: 'Tracking & Analytics',
      description: 'Unique JS-YYYY-XXXXXX reference IDs, status timelines, notifications, and department analytics.',
    },
  ];
}
