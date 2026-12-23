import { DatePipe } from '@angular/common';
import { Component, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { readApiError } from '../../core/api-error';
import type { UserMessage } from '../../core/models';
import { RealtimeService } from '../../core/realtime.service';
import { TimeAgoPipe } from '../../shared/time-ago.pipe';

@Component({
  selector: 'app-messages',
  imports: [RouterLink, DatePipe, TimeAgoPipe],
  templateUrl: './messages.html',
  styleUrl: './messages.css',
})
export class Messages {
  private readonly api = inject(ApiService);
  private readonly realtime = inject(RealtimeService);

  protected readonly unreadOnly = signal(false);
  protected readonly messages = signal<UserMessage[]>([]);
  protected readonly unreadCount = this.realtime.unreadCount;
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  constructor() {
    effect(() => {
      this.unreadOnly();
      untracked(() => void this.load());
    });

    this.realtime.messages$
      .pipe(takeUntilDestroyed())
      .subscribe((message) => this.messages.update((list) => [message, ...list]));
  }

  protected linkFor(message: UserMessage): string | null {
    if (message.type === 'alarm') return '/alerts';
    if (message.type === 'import') return '/admin/imports';
    return null;
  }

  protected async markRead(message: UserMessage): Promise<void> {
    if (message.isRead) return;
    try {
      await firstValueFrom(this.api.markRead(message.id));
      this.messages.update((list) =>
        this.unreadOnly()
          ? list.filter((m) => m.id !== message.id)
          : list.map((m) => (m.id === message.id ? { ...m, isRead: true } : m)),
      );
      this.realtime.unreadCount.update((count) => Math.max(0, count - 1));
    } catch (error) {
      this.error.set(readApiError(error));
    }
  }

  protected async markAllRead(): Promise<void> {
    try {
      await firstValueFrom(this.api.markAllRead());
      this.messages.update((list) => (this.unreadOnly() ? [] : list.map((m) => ({ ...m, isRead: true }))));
      this.realtime.unreadCount.set(0);
    } catch (error) {
      this.error.set(readApiError(error));
    }
  }

  private async load(): Promise<void> {
    try {
      const inbox = await firstValueFrom(this.api.inbox(this.unreadOnly()));
      this.messages.set(inbox.messages);
      this.realtime.unreadCount.set(inbox.unreadCount);
      this.error.set(null);
    } catch (error) {
      this.error.set(readApiError(error));
    } finally {
      this.loading.set(false);
    }
  }
}
