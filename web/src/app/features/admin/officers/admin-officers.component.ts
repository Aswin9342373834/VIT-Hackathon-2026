import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import {
  DEFAULT_CATEGORIES,
  type AdminUserItem,
  type DepartmentItem,
} from '../models/admin.models';
import { AdminService } from '../services/admin.service';

@Component({
  selector: 'app-admin-officers',
  standalone: true,
  imports: [DatePipe, ReactiveFormsModule],
  templateUrl: './admin-officers.component.html',
})
export class AdminOfficersComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly adminService = inject(AdminService);

  readonly officers = signal<AdminUserItem[]>([]);
  readonly departments = signal<string[]>([...DEFAULT_CATEGORIES]);
  readonly isLoading = signal(true);
  readonly isCreating = signal(false);
  readonly isReassigning = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly successMessage = signal<string | null>(null);

  readonly createForm = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
    department: ['Water', [Validators.required]],
    phone: [''],
  });

  readonly reassignForm = this.fb.nonNullable.group({
    officerId: ['', [Validators.required]],
    department: ['Water', [Validators.required]],
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    forkJoin({
      users: this.adminService.getUsers(),
      departments: this.adminService.getDepartments(),
    }).subscribe({
      next: ({ users, departments }) => {
        const officerList = users.filter((u) => u.role === 'officer');
        this.officers.set(officerList);
        if (departments.length > 0) {
          this.departments.set(departments.map((d: DepartmentItem) => d.name));
        }
        if (officerList.length > 0 && !this.reassignForm.getRawValue().officerId) {
          this.reassignForm.patchValue({ officerId: officerList[0].id });
        }
        this.isLoading.set(false);
      },
      error: (err: unknown) => {
        this.errorMessage.set(ApiService.extractErrorMessage(err));
        this.isLoading.set(false);
      },
    });
  }

  onCreateOfficer(): void {
    this.errorMessage.set(null);
    this.successMessage.set(null);

    if (this.createForm.invalid) {
      this.createForm.markAllAsTouched();
      return;
    }

    const raw = this.createForm.getRawValue();
    this.isCreating.set(true);

    this.adminService
      .createOfficer({
        name: raw.name.trim(),
        email: raw.email.trim(),
        password: raw.password,
        department: raw.department,
        ...(raw.phone.trim() ? { phone: raw.phone.trim() } : {}),
      })
      .subscribe({
        next: (created) => {
          this.isCreating.set(false);
          this.successMessage.set(`Officer account created for ${created.email} (${created.department}).`);
          this.createForm.reset({ department: this.departments()[0] ?? 'Water' });
          this.load();
        },
        error: (err: unknown) => {
          this.isCreating.set(false);
          this.errorMessage.set(ApiService.extractErrorMessage(err));
        },
      });
  }

  onReassignDepartment(): void {
    this.errorMessage.set(null);
    this.successMessage.set(null);

    if (this.reassignForm.invalid) {
      this.reassignForm.markAllAsTouched();
      return;
    }

    const raw = this.reassignForm.getRawValue();
    this.isReassigning.set(true);

    this.adminService.assignOfficerToDepartment(raw).subscribe({
      next: () => {
        this.isReassigning.set(false);
        this.successMessage.set(`Officer reassigned to ${raw.department}.`);
        this.load();
      },
      error: (err: unknown) => {
        this.isReassigning.set(false);
        this.errorMessage.set(ApiService.extractErrorMessage(err));
      },
    });
  }
}
