import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { readApiError } from '../../core/api-error';
import { PageContext } from '../../core/page-context';
import type { Alert, AssetDetail, AssetSummary, Reading, Sensor } from '../../core/models';
import { TrendChart } from '../../shared/trend-chart';

interface PlantGroup {
  name: string;
  assets: AssetSummary[];
}

interface Contribution {
  label: string;
  percent: number;
}

@Component({
  selector: 'app-workspace',
  imports: [RouterLink, TrendChart],
  templateUrl: './workspace.html',
  styleUrl: './workspace.css',
})
export class Workspace {
  private readonly api = inject(ApiService);
  private readonly page = inject(PageContext);

  protected readonly groups = signal<PlantGroup[]>([]);
  protected readonly detail = signal<AssetDetail | null>(null);
  protected readonly readings = signal<Reading[]>([]);
  protected readonly alerts = signal<Alert[]>([]);
  protected readonly selectedId = signal<string | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly busy = signal(false);

  protected readonly contributions = computed(() => contributionsOf(this.detail()?.sensors ?? []));
  protected readonly focusSensor = computed(() => {
    const sensors = this.detail()?.sensors ?? [];
    const ranked = [...sensors].sort((left, right) => deviation(right) - deviation(left));
    return ranked.find((sensor) => deviation(sensor) > 0) ?? sensors[0] ?? null;
  });
  protected readonly activeAlert = computed(
    () => this.alerts().find((alert) => alert.status !== 'resolved' && alert.status !== 'closed') ?? null,
  );

  constructor() {
    this.page.set('Assets');
    void this.loadAssets();
  }

  protected async select(asset: AssetSummary): Promise<void> {
    this.selectedId.set(asset.id);
    this.page.set(`Assets › ${asset.code}`);
    this.error.set(null);
    try {
      const detail = await firstValueFrom(this.api.asset(asset.id));
      this.detail.set(detail);
      const alerts = await firstValueFrom(this.api.alerts({ openOnly: true, assetId: asset.id }));
      this.alerts.set(alerts);
      const sensor = this.focusSensor();
      this.readings.set(sensor ? (await firstValueFrom(this.api.readings(sensor.id))).readings : []);
    } catch (error) {
      this.error.set(readApiError(error));
    }
  }

  protected async acknowledge(): Promise<void> {
    const alert = this.activeAlert();
    if (!alert || alert.status === 'acknowledged' || alert.status === 'investigating') {
      return;
    }

    this.busy.set(true);
    try {
      const updated = await firstValueFrom(this.api.updateAlert(alert.id, 'acknowledged'));
      this.alerts.update((list) => list.map((item) => (item.id === updated.id ? updated : item)));
    } catch (error) {
      this.error.set(readApiError(error));
    } finally {
      this.busy.set(false);
    }
  }

  protected async createWorkOrder(): Promise<void> {
    const alert = this.activeAlert();
    if (!alert) {
      return;
    }

    this.busy.set(true);
    try {
      await firstValueFrom(this.api.createWorkOrder(alert.id));
      const alerts = await firstValueFrom(this.api.alerts({ openOnly: true, assetId: alert.assetId }));
      this.alerts.set(alerts);
    } catch (error) {
      this.error.set(readApiError(error));
    } finally {
      this.busy.set(false);
    }
  }

  protected async markFalsePositive(): Promise<void> {
    const alert = this.activeAlert();
    if (!alert) {
      return;
    }

    this.busy.set(true);
    try {
      const updated = await firstValueFrom(this.api.markFalsePositive(alert.id));
      this.alerts.update((list) => list.map((item) => (item.id === updated.id ? updated : item)));
    } catch (error) {
      this.error.set(readApiError(error));
    } finally {
      this.busy.set(false);
    }
  }

  private async loadAssets(): Promise<void> {
    try {
      const assets = await firstValueFrom(this.api.assets());
      const grouped = new Map<string, AssetSummary[]>();
      for (const asset of assets) {
        const list = grouped.get(asset.plantName) ?? [];
        list.push(asset);
        grouped.set(asset.plantName, list);
      }
      this.groups.set([...grouped.entries()].map(([name, items]) => ({ name, assets: items })));
      const first = assets.find((asset) => asset.openAlarms > 0) ?? assets[0];
      if (first) {
        await this.select(first);
      } else {
        this.page.set('Assets');
      }
    } catch (error) {
      this.error.set(readApiError(error));
    } finally {
      this.loading.set(false);
    }
  }
}

function deviation(sensor: Sensor): number {
  const value = sensor.latestValue;
  if (value === null) {
    return 0;
  }
  if (sensor.highLimit !== null && value > sensor.highLimit) {
    return value - sensor.highLimit;
  }
  if (sensor.lowLimit !== null && value < sensor.lowLimit) {
    return sensor.lowLimit - value;
  }
  return 0;
}

function contributionsOf(sensors: Sensor[]): Contribution[] {
  const scored = sensors
    .map((sensor) => ({ label: sensor.parameter || sensor.tag, score: deviation(sensor) }))
    .filter((item) => item.score > 0);
  const total = scored.reduce((sum, item) => sum + item.score, 0);
  if (total === 0) {
    return [];
  }
  return scored
    .map((item) => ({ label: item.label, percent: Math.round((item.score / total) * 100) }))
    .sort((left, right) => right.percent - left.percent);
}
