import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { auditTime, filter, firstValueFrom } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { readApiError } from '../../core/api-error';
import { AuthService } from '../../core/auth/auth.service';
import type { Alert, AlertStatus, Severity } from '../../core/models';
import { RealtimeService } from '../../core/realtime.service';
import { TimeAgoPipe } from '../../shared/time-ago.pipe';

interface Action {
  status: AlertStatus;
  label: string;
  primary?: boolean;
}

@Component({
  selector: 'app-alerts',
  imports: [RouterLink, DatePipe, DecimalPipe, TimeAgoPipe],
  templateUrl: './alerts.html',
  styleUrl: './alerts.css',
})
export class Alerts {
  private readonly api = inject(ApiService);
  protected readonly auth = inject(AuthService);

  protected readonly openOnly = signal(true);
  protected readonly severity = signal<Severity | null>(null);
  protected readonly alerts = signal<Alert[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly busyId = signal<string | null>(null);

  constructor() {
    effect(() => {
      this.openOnly();
      this.severity();
      untracked(() => void this.load());
    });

    inject(RealtimeService)
      .messages$.pipe(
        filter((message) => message.type === 'alarm'),
        auditTime(1000),
        takeUntilDestroyed(),
      )
      .subscribe(() => void this.load());
  }

  /** Users can acknowledge and investigate; only managers and admins can resolve or close. */
  protected actionsFor(alert: Alert): Action[] {
    const actions: Action[] = [];
    if (alert.status === 'generated' || alert.status === 'notified') {
      actions.push({ status: 'acknowledged', label: 'Acknowledge', primary: true });
    }
    if (['generated', 'notified', 'acknowledged'].includes(alert.status)) {
      actions.push({ status: 'investigating', label: 'Investigate' });
    }
    if (this.auth.canResolveAlarms()) {
      if (alert.status !== 'resolved' && alert.status !== 'closed') {
        actions.push({ status: 'resolved', label: 'Resolve' });
      }
      if (alert.status !== 'closed') {
        actions.push({ status: 'closed', label: 'Close' });
      }
    }
    return actions;
  }

  protected async createWorkOrder(alert: Alert): Promise<void> {
    this.busyId.set(alert.id);
    this.error.set(null);
    try {
      await firstValueFrom(this.api.createWorkOrder(alert.id));
      await this.load();
    } catch (error) {
      this.error.set(readApiError(error));
    } finally {
      this.busyId.set(null);
    }
  }

  protected async markFalsePositive(alert: Alert): Promise<void> {
    this.busyId.set(alert.id);
    this.error.set(null);
    try {
      await firstValueFrom(this.api.markFalsePositive(alert.id));
      this.alerts.update((list) => (this.openOnly() ? list.filter((item) => item.id !== alert.id) : list));
      await this.load();
    } catch (error) {
      this.error.set(readApiError(error));
    } finally {
      this.busyId.set(null);
    }
  }

  protected async apply(alert: Alert, status: AlertStatus): Promise<void> {
    this.busyId.set(alert.id);
    this.error.set(null);
    try {
      const updated = await firstValueFrom(this.api.updateAlert(alert.id, status));
      this.alerts.update((list) =>
        this.openOnly() && (status === 'resolved' || status === 'closed')
          ? list.filter((a) => a.id !== alert.id)
          : list.map((a) => (a.id === alert.id ? updated : a)),
      );
    } catch (error) {
      this.error.set(readApiError(error));
    } finally {
      this.busyId.set(null);
    }
  }

  private async load(): Promise<void> {
    try {
      this.alerts.set(
        await firstValueFrom(this.api.alerts({ openOnly: this.openOnly(), severity: this.severity() })),
      );
      this.error.set(null);
    } catch (error) {
      this.error.set(readApiError(error));
    } finally {
      this.loading.set(false);
    }
  }
}
