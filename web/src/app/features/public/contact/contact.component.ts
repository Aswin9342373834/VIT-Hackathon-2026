import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

@Component({
  selector: 'app-contact',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <div class="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 lg:grid-cols-12 gap-8">
      <div class="lg:col-span-5 space-y-4">
        <span class="text-xs font-semibold uppercase tracking-wider text-teal-700">Contact &amp; Team</span>
        <h1 class="text-3xl font-bold text-[#0f2942]">Get in Touch</h1>
        <p class="text-sm text-slate-600 leading-relaxed">
          JANASETU AI is developed for <strong>VIT Chennai – HackNorth Polar Edition</strong> (Problem Statement 1.3).
        </p>
        <div class="rounded-2xl border border-slate-200 bg-slate-50 p-5 space-y-2 text-xs text-slate-700">
          <p><strong>Maintainer:</strong> Aswin</p>
          <p><strong>GitHub:</strong> https://github.com/Aswin9342373834/VIT-Hackathon-2026</p>
          <p><strong>Contact Email:</strong> contact&#64;janasetu-ai.example (placeholder)</p>
        </div>
      </div>

      <div class="lg:col-span-7">
        <form [formGroup]="form" (ngSubmit)="onSubmit()" class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4" novalidate>
          <h2 class="text-lg font-bold text-[#0f2942]">Send an Inquiry</h2>

          @if (submitted()) {
            <div role="status" class="rounded-lg border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-800">
              Inquiry validated locally. Note: No public contact-ticket backend endpoint is configured in this build.
            </div>
          }

          <div>
            <label class="block text-xs font-semibold text-slate-700">Name</label>
            <input type="text" formControlName="name" class="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            @if (form.controls.name.touched && form.controls.name.invalid) {
              <p class="mt-1 text-xs text-red-600">Name is required (min 2 characters).</p>
            }
          </div>

          <div>
            <label class="block text-xs font-semibold text-slate-700">Email</label>
            <input type="email" formControlName="email" class="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            @if (form.controls.email.touched && form.controls.email.invalid) {
              <p class="mt-1 text-xs text-red-600">Enter a valid email address.</p>
            }
          </div>

          <div>
            <label class="block text-xs font-semibold text-slate-700">Message</label>
            <textarea rows="4" formControlName="message" class="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"></textarea>
            @if (form.controls.message.touched && form.controls.message.invalid) {
              <p class="mt-1 text-xs text-red-600">Message must be at least 10 characters.</p>
            }
          </div>

          <button type="submit" class="rounded-lg bg-[#0f2942] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#163a5c]">
            Send Message
          </button>
        </form>
      </div>
    </div>
  `,
})
export class ContactComponent {
  private readonly fb = inject(FormBuilder);
  readonly submitted = signal(false);

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    email: ['', [Validators.required, Validators.email]],
    message: ['', [Validators.required, Validators.minLength(10)]],
  });

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitted.set(true);
    this.form.reset();
  }
}
