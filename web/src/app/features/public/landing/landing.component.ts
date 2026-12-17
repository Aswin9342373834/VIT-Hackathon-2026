import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { environment } from '../../../../environments/environment';

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './landing.component.html',
})
export class LandingComponent {
  readonly appName = environment.appName;
  readonly tagline = environment.tagline;

  readonly highlights = [
    {
      title: 'Automated Department Routing',
      description: 'Classifies grievances across Water, Roads, Electricity, Sanitation, Health, and Police.',
    },
    {
      title: 'Urgency Prioritization',
      description: 'Flags Low, Medium, High, and Critical petitions so life-safety issues surface first.',
    },
    {
      title: 'Extractive Summaries & Deduplication',
      description: 'Generates concise officer briefs and detects similar complaints without auto-rejecting.',
    },
  ];

  readonly steps = [
    { step: '01', title: 'Submit Grievance', text: 'Citizens file complaints with optional photos, PDFs, or location.' },
    { step: '02', title: 'AI Triage Analysis', text: 'Predicts department, urgency, summary, and similar complaints.' },
    { step: '03', title: 'Officer Review', text: 'Department officers verify AI suggestions and assign resolution teams.' },
    { step: '04', title: 'Transparent Tracking', text: 'Citizens track real-time status updates using their JS-YYYY-XXXXXX ID.' },
  ];

  // Clearly labelled synthetic benchmark metrics from AI evaluation (not live production stats)
  readonly demoMetrics = [
    { label: 'Civic Departments Supported', value: '6' },
    { label: 'Synthetic Benchmark Dataset', value: '200' },
    { label: 'Critical Urgency Recall (Synthetic)', value: '100%' },
    { label: 'Supported Languages', value: 'EN / TA / TA-EN' },
  ];
}
