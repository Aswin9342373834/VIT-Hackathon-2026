import { Injectable, OnDestroy, inject } from '@angular/core';
import { Subject } from 'rxjs';
import { io, type Socket } from 'socket.io-client';
import { environment } from '../../../environments/environment';
import { AuthService } from './auth.service';

export interface RealtimeEvent {
  event: string;
  payload: Record<string, unknown>;
}

@Injectable({ providedIn: 'root' })
export class RealtimeService implements OnDestroy {
  private readonly authService = inject(AuthService);
  private socket: Socket | null = null;
  private readonly eventsSubject = new Subject<RealtimeEvent>();

  readonly events$ = this.eventsSubject.asObservable();

  connect(): void {
    const token = this.authService.getToken();
    if (!token || this.socket?.connected) {
      return;
    }

    const baseOrigin = environment.apiBaseUrl.replace(/\/api\/v1\/?$/, '');
    this.socket = io(baseOrigin || window.location.origin, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 2000,
    });

    const eventNames = [
      'complaint:created',
      'complaint:ai_updated',
      'complaint:assigned',
      'complaint:status_updated',
      'notification:new',
      'stats:updated',
    ];

    for (const ev of eventNames) {
      this.socket.on(ev, (payload: Record<string, unknown>) => {
        this.eventsSubject.next({ event: ev, payload });
      });
    }
  }

  disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  }

  ngOnDestroy(): void {
    this.disconnect();
    this.eventsSubject.complete();
  }
}
