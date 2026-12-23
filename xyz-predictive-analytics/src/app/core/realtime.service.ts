import { Injectable, effect, inject, signal } from '@angular/core';
import { HubConnection, HubConnectionBuilder, LogLevel } from '@microsoft/signalr';
import { Subject, firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { ApiService } from './api.service';
import { AuthService } from './auth/auth.service';
import type { UserMessage } from './models';
import { ToastService } from './toast.service';

/** Live alarm and import messages over SignalR, plus the unread count shown on the bell. */
@Injectable({ providedIn: 'root' })
export class RealtimeService {
  private readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly toasts = inject(ToastService);
  private connection: HubConnection | null = null;

  readonly unreadCount = signal(0);
  readonly connected = signal(false);
  readonly permissionNotice = signal<string | null>(null);
  readonly messages$ = new Subject<UserMessage>();
  readonly readingsUpdated$ = new Subject<void>();

  constructor() {
    effect(() => {
      if (this.auth.isSignedIn()) {
        void this.start();
      } else {
        void this.stop();
      }
    });
  }

  async refreshUnreadCount(): Promise<void> {
    try {
      const inbox = await firstValueFrom(this.api.inbox(true));
      this.unreadCount.set(inbox.unreadCount);
    } catch {
      // The bell keeps its last value; the next message or page load corrects it.
    }
  }

  private async start(): Promise<void> {
    await this.stop();
    void this.refreshUnreadCount();

    const connection = new HubConnectionBuilder()
      .withUrl(`${environment.apiBaseUrl.replace(/\/+$/, '')}/hubs/alarms`, {
        accessTokenFactory: () => this.auth.accessToken() ?? '',
      })
      .withAutomaticReconnect()
      .configureLogging(LogLevel.Warning)
      .build();

    connection.on('message', (message: UserMessage) => {
      this.unreadCount.update((count) => count + 1);
      this.messages$.next(message);
      this.toasts.show({
        severity: message.severity,
        title: message.title,
        body: message.body,
        link: message.type === 'alarm' ? '/alerts' : message.type === 'import' ? '/admin/imports' : '/messages',
      });
    });
    connection.on('readingsUpdated', () => this.readingsUpdated$.next());
    connection.on('permissions.changed', (event: { updatedBy?: string; message?: string }) => {
      const who = event.updatedBy ? event.updatedBy : 'another Admin';
      const notice =
        event.message ??
        `Permissions were updated by ${who}. Your current session continues on its original snapshot until you log out and sign back in.`;
      this.permissionNotice.set(notice);
      this.toasts.show({
        severity: 'info',
        title: 'Permissions updated',
        body: notice,
        link: '/admin/access',
      });
    });
    connection.onreconnected(() => {
      this.connected.set(true);
      void this.refreshUnreadCount();
    });
    connection.onreconnecting(() => this.connected.set(false));
    connection.onclose(() => this.connected.set(false));

    this.connection = connection;
    try {
      await connection.start();
      this.connected.set(true);
    } catch {
      // Live updates are optional: pages still load over HTTP, and the inbox shows missed messages.
      this.connected.set(false);
    }
  }

  private async stop(): Promise<void> {
    const connection = this.connection;
    this.connection = null;
    this.connected.set(false);
    this.unreadCount.set(0);
    if (connection) {
      await connection.stop();
    }
  }
}
