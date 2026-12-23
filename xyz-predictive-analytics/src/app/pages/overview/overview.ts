import { DecimalPipe, PercentPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { readApiError } from '../../core/api-error';
import { PageContext } from '../../core/page-context';
import type { AssetHealth, FleetOverview } from '../../core/models';
import { HealthBar } from '../../shared/health-bar';

interface AgeBucket {
  label: string;
  count: number;
}

@Component({
  selector: 'app-overview',
  imports: [RouterLink, DecimalPipe, PercentPipe, HealthBar],
  templateUrl: './overview.html',
  styleUrl: './overview.css',
})
export class Overview {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);

  protected readonly kpiFocus = this.router.url.startsWith('/kpi');
  protected readonly overview = signal<FleetOverview | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  protected readonly ages = computed(() => ageBuckets(this.overview()?.alertAge ?? {}));
  protected readonly maxAge = computed(() => Math.max(1, ...this.ages().map((bucket) => bucket.count)));

  constructor() {
    inject(PageContext).set(this.kpiFocus ? 'KPI & Downtime' : 'Fleet Overview');
    void this.load();
  }

  protected healthOf(group: FleetOverview['assetHealthByType'][number]): AssetHealth {
    return {
      healthy: group.healthy,
      warning: group.warning,
      critical: group.critical,
      unknown: group.unknown,
    };
  }

  private async load(): Promise<void> {
    try {
      this.overview.set(await firstValueFrom(this.api.overview()));
      this.error.set(null);
    } catch (error) {
      this.error.set(readApiError(error));
    } finally {
      this.loading.set(false);
    }
  }
}

function ageBuckets(alertAge: Record<string, number>): AgeBucket[] {
  return ['0-2d', '3-7d', '8-14d', '15-30d', '>30d'].map((label) => ({
    label,
    count: alertAge[label] ?? 0,
  }));
}
