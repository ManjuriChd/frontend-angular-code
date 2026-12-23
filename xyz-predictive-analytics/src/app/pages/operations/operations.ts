import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { auditTime, firstValueFrom, merge } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { readApiError } from '../../core/api-error';
import { AuthService } from '../../core/auth/auth.service';
import type { OpsSummary } from '../../core/models';
import { RealtimeService } from '../../core/realtime.service';
import { HealthBar } from '../../shared/health-bar';
import { TimeAgoPipe } from '../../shared/time-ago.pipe';

@Component({
  selector: 'app-operations',
  imports: [RouterLink, TimeAgoPipe, HealthBar],
  templateUrl: './operations.html',
  styleUrl: './operations.css',
})
export class Operations {
  private readonly api = inject(ApiService);
  protected readonly auth = inject(AuthService);
  protected readonly router = inject(Router);

  protected readonly summary = signal<OpsSummary | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly loading = signal(true);

  constructor() {
    const realtime = inject(RealtimeService);
    merge(realtime.messages$, realtime.readingsUpdated$)
      .pipe(auditTime(2000), takeUntilDestroyed())
      .subscribe(() => void this.load());
    void this.load();
  }

  protected async load(): Promise<void> {
    try {
      this.summary.set(await firstValueFrom(this.api.opsSummary()));
      this.error.set(null);
    } catch (error) {
      this.error.set(readApiError(error));
    } finally {
      this.loading.set(false);
    }
  }
}
