import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import type { AdminUserItem, AnalyticsOverview, DepartmentItem } from '../models/admin.models';
import { AdminService } from '../services/admin.service';

@Component({
  selector: 'app-admin-departments',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './admin-departments.component.html',
})
export class AdminDepartmentsComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly adminService = inject(AdminService);

  readonly departments = signal<DepartmentItem[]>([]);
  readonly analytics = signal<AnalyticsOverview | null>(null);
  readonly officers = signal<AdminUserItem[]>([]);
  readonly isLoading = signal(true);
  readonly isCreating = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly successMessage = signal<string | null>(null);

  readonly departmentStats = computed(() => {
    const byDept = this.analytics()?.byDepartment ?? {};
    const officerList = this.officers();
    return this.departments().map((d) => ({
      ...d,
      complaintCount: byDept[d.name] ?? 0,
      officerCount: officerList.filter((o) => o.department === d.name).length,
    }));
  });

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(60)]],
    code: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(20)]],
    description: ['', [Validators.required, Validators.minLength(4), Validators.maxLength(300)]],
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    forkJoin({
      departments: this.adminService.getDepartments(),
      analytics: this.adminService.getAnalyticsOverview(),
      users: this.adminService.getUsers(),
    }).subscribe({
      next: ({ departments, analytics, users }) => {
        this.departments.set(departments);
        this.analytics.set(analytics);
        this.officers.set(users.filter((u) => u.role === 'officer'));
        this.isLoading.set(false);
      },
      error: (err: unknown) => {
        this.errorMessage.set(ApiService.extractErrorMessage(err));
        this.isLoading.set(false);
      },
    });
  }

  onCreate(): void {
    this.errorMessage.set(null);
    this.successMessage.set(null);

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    this.isCreating.set(true);

    this.adminService
      .createDepartment({
        name: raw.name.trim(),
        code: raw.code.trim().toUpperCase(),
        description: raw.description.trim(),
      })
      .subscribe({
        next: (dept) => {
          this.isCreating.set(false);
          this.successMessage.set(`Department "${dept.name}" created.`);
          this.form.reset();
          this.load();
        },
        error: (err: unknown) => {
          this.isCreating.set(false);
          this.errorMessage.set(ApiService.extractErrorMessage(err));
        },
      });
  }
}
