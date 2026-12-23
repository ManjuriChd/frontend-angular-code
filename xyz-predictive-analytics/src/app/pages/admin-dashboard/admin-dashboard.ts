import { DatePipe, DecimalPipe, PercentPipe, UpperCasePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { auditTime, filter, firstValueFrom, merge } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { readApiError } from '../../core/api-error';
import type { AdminSummary } from '../../core/models';
import { RealtimeService } from '../../core/realtime.service';
import { HealthBar } from '../../shared/health-bar';
import { TimeAgoPipe } from '../../shared/time-ago.pipe';

@Component({
  selector: 'app-admin-dashboard',
  imports: [RouterLink, DatePipe, DecimalPipe, PercentPipe, UpperCasePipe, TimeAgoPipe, HealthBar],
  templateUrl: './admin-dashboard.html',
})
export class AdminDashboard {
  private readonly api = inject(ApiService);

  protected readonly summary = signal<AdminSummary | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly loading = signal(true);

  protected readonly quality = computed(() => {
    const q = this.summary()?.dataQuality;
    const total = q ? q.good + q.bad + q.uncertain : 0;
    return q && total > 0
      ? { good: q.good / total, bad: q.bad / total, uncertain: q.uncertain / total }
      : null;
  });

  protected readonly roles = computed(() => Object.entries(this.summary()?.usersByRole ?? {}));

  constructor() {
    const realtime = inject(RealtimeService);
    merge(
      realtime.messages$.pipe(filter((message) => message.type === 'import')),
      realtime.readingsUpdated$,
    )
      .pipe(auditTime(2000), takeUntilDestroyed())
      .subscribe(() => void this.load());
    void this.load();
  }

  protected async load(): Promise<void> {
    try {
      this.summary.set(await firstValueFrom(this.api.adminSummary()));
      this.error.set(null);
    } catch (error) {
      this.error.set(readApiError(error));
    } finally {
      this.loading.set(false);
    }
  }
}
