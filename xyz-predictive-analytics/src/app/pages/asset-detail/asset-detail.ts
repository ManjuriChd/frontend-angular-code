import { DecimalPipe } from '@angular/common';
import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { auditTime, firstValueFrom } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { readApiError } from '../../core/api-error';
import type { Alert, AssetDetail, Reading, Sensor } from '../../core/models';
import { RealtimeService } from '../../core/realtime.service';
import { TimeAgoPipe } from '../../shared/time-ago.pipe';
import { TrendChart } from '../../shared/trend-chart';

const RANGES = [
  { key: '24h', label: '24 h', hours: 24 },
  { key: '7d', label: '7 days', hours: 24 * 7 },
  { key: '30d', label: '30 days', hours: 24 * 30 },
] as const;

type RangeKey = (typeof RANGES)[number]['key'];

@Component({
  selector: 'app-asset-detail',
  imports: [RouterLink, DecimalPipe, TimeAgoPipe, TrendChart],
  templateUrl: './asset-detail.html',
  styleUrl: './asset-detail.css',
})
export class AssetDetailPage {
  private readonly api = inject(ApiService);

  /** Route parameter, bound with withComponentInputBinding. */
  readonly id = input.required<string>();

  protected readonly ranges = RANGES;
  protected readonly detail = signal<AssetDetail | null>(null);
  protected readonly alarms = signal<Alert[]>([]);
  protected readonly selectedId = signal<string | null>(null);
  protected readonly range = signal<RangeKey>('7d');
  protected readonly readings = signal<Reading[]>([]);
  protected readonly error = signal<string | null>(null);
  protected readonly loadingTrend = signal(false);

  protected readonly selected = computed<Sensor | null>(
    () => this.detail()?.sensors.find((s) => s.id === this.selectedId()) ?? null,
  );

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => void this.loadAsset(id, true));
    });

    effect(() => {
      const sensor = this.selected();
      const range = this.range();
      if (sensor) {
        untracked(() => void this.loadTrend(sensor, range));
      }
    });

    inject(RealtimeService)
      .readingsUpdated$.pipe(auditTime(3000), takeUntilDestroyed())
      .subscribe(() => void this.loadAsset(this.id(), false));
  }

  protected isOutside(sensor: Sensor): boolean {
    const v = sensor.latestValue;
    return (
      v !== null &&
      ((sensor.highLimit !== null && v > sensor.highLimit) || (sensor.lowLimit !== null && v < sensor.lowLimit))
    );
  }

  private async loadAsset(id: string, resetSelection: boolean): Promise<void> {
    try {
      const [detail, alarms] = await Promise.all([
        firstValueFrom(this.api.asset(id)),
        firstValueFrom(this.api.alerts({ assetId: id })),
      ]);
      this.detail.set(detail);
      this.alarms.set(alarms.slice(0, 10));
      this.error.set(null);

      const current = this.selectedId();
      if (resetSelection || !detail.sensors.some((s) => s.id === current)) {
        const alarmed = alarms.find((a) => a.sensorId && a.status !== 'closed' && a.status !== 'resolved');
        this.selectedId.set(alarmed?.sensorId ?? detail.sensors[0]?.id ?? null);
      }
    } catch (error) {
      this.error.set(readApiError(error));
    }
  }

  /** Ranges end at the sensor's latest reading so imported history is visible even when it is not recent. */
  private async loadTrend(sensor: Sensor, rangeKey: RangeKey): Promise<void> {
    const hours = RANGES.find((r) => r.key === rangeKey)!.hours;
    const to = sensor.latestAt ? new Date(sensor.latestAt) : new Date();
    const from = new Date(to.getTime() - hours * 3600 * 1000);
    this.loadingTrend.set(true);
    try {
      const result = await firstValueFrom(this.api.readings(sensor.id, from, to));
      if (this.selectedId() === sensor.id) {
        this.readings.set(result.readings);
      }
    } catch (error) {
      this.error.set(readApiError(error));
    } finally {
      this.loadingTrend.set(false);
    }
  }
}
