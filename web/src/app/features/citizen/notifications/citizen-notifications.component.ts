import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { ApiService } from '../../../core/services/api.service';
import { CitizenService } from '../services/citizen.service';

@Component({
  selector: 'app-citizen-notifications',
  standalone: true,
  imports: [DatePipe],
  templateUrl: './citizen-notifications.component.html',
})
export class CitizenNotificationsComponent implements OnInit {
  private readonly citizenService = inject(CitizenService);

  readonly notifications = this.citizenService.notifications;
  readonly isLoading = signal(true);
  readonly errorMessage = signal<string | null>(null);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    this.citizenService.loadNotifications().subscribe({
      next: () => this.isLoading.set(false),
      error: (err: unknown) => {
        this.errorMessage.set(ApiService.extractErrorMessage(err));
        this.isLoading.set(false);
      },
    });
  }

  markAsRead(id: string): void {
    this.citizenService.markNotificationRead(id).subscribe({
      error: (err: unknown) => this.errorMessage.set(ApiService.extractErrorMessage(err)),
    });
  }
}
