import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, input, signal } from '@angular/core';
import type { Reading } from '../core/models';

const WIDTH = 800;
const HEIGHT = 280;
const PAD = { top: 16, right: 16, bottom: 28, left: 56 };

interface Point {
  x: number;
  y: number;
  reading: Reading;
}

@Component({
  selector: 'app-trend-chart',
  imports: [DatePipe, DecimalPipe],
  template: `
    @if (readings().length < 2) {
      <p class="muted empty-chart">Not enough readings in this range to draw a trend.</p>
    } @else {
      <div class="chart" (mouseleave)="hover.set(null)">
        <svg
          [attr.viewBox]="'0 0 ' + width + ' ' + height"
          preserveAspectRatio="none"
          role="img"
          [attr.aria-label]="label()"
          (mousemove)="onMove($event)"
        >
          @for (tick of yTicks(); track tick.value) {
            <line class="grid" [attr.x1]="pad.left" [attr.x2]="width - pad.right" [attr.y1]="tick.y" [attr.y2]="tick.y" />
            <text class="axis" [attr.x]="pad.left - 8" [attr.y]="tick.y + 4" text-anchor="end">
              {{ tick.value | number: '1.0-1' }}
            </text>
          }
          @if (band(); as zone) {
            <rect
              class="band"
              [attr.x]="pad.left"
              [attr.y]="zone.top"
              [attr.width]="width - pad.left - pad.right"
              [attr.height]="zone.height"
            />
          }
          @for (limit of limits(); track limit.label) {
            <line class="limit" [attr.x1]="pad.left" [attr.x2]="width - pad.right" [attr.y1]="limit.y" [attr.y2]="limit.y" />
            <text class="limit-label" [attr.x]="width - pad.right - 4" [attr.y]="limit.y - 4" text-anchor="end">
              {{ limit.label }}
            </text>
          }
          <path class="area" [attr.d]="areaPath()" />
          <path class="line" [attr.d]="linePath()" />
          @for (point of flagged(); track point.reading.ts) {
            <circle class="flag" [attr.cx]="point.x" [attr.cy]="point.y" r="3.5" />
          }
          @for (tick of xTicks(); track tick.x) {
            <text class="axis" [attr.x]="tick.x" [attr.y]="height - 8" [attr.text-anchor]="tick.anchor">
              {{ tick.ts | date: 'MMM d, HH:mm' }}
            </text>
          }
          @if (hovered(); as h) {
            <line class="cursor" [attr.x1]="h.x" [attr.x2]="h.x" [attr.y1]="pad.top" [attr.y2]="height - pad.bottom" />
            <circle class="cursor-dot" [attr.cx]="h.x" [attr.cy]="h.y" r="4" />
          }
        </svg>
        @if (hovered(); as h) {
          <div class="tooltip" [style.left.%]="(h.x / width) * 100" [class.flip]="h.x > width * 0.7">
            <strong>{{ h.reading.value | number: '1.0-2' }} {{ unit() }}</strong>
            <span>{{ h.reading.ts | date: 'medium' }}</span>
            @if (h.reading.qualityCode !== 'good') {
              <span class="quality">{{ h.reading.qualityCode }} quality</span>
            }
          </div>
        }
      </div>
    }
  `,
  styles: `
    .chart {
      position: relative;
    }
    .band {
      fill: color-mix(in srgb, var(--warn, #f59e0b) 18%, transparent);
    }
    svg {
      display: block;
      width: 100%;
      height: 18rem;
      overflow: visible;
    }
    .grid {
      stroke: var(--border);
      stroke-width: 1;
      vector-effect: non-scaling-stroke;
    }
    .axis {
      fill: var(--muted);
      stroke: none;
      font-size: 11px;
    }
    .limit {
      stroke: var(--critical);
      stroke-width: 1.2;
      stroke-dasharray: 6 4;
      vector-effect: non-scaling-stroke;
    }
    .limit-label {
      fill: var(--critical);
      stroke: none;
      font-size: 11px;
    }
    .line {
      stroke: var(--chart-line);
      stroke-width: 2;
      vector-effect: non-scaling-stroke;
    }
    .area {
      fill: color-mix(in srgb, var(--chart-line) 12%, transparent);
      stroke: none;
    }
    .flag {
      fill: var(--warning);
      stroke: var(--surface);
      stroke-width: 1;
    }
    .cursor {
      stroke: var(--muted);
      stroke-width: 1;
      vector-effect: non-scaling-stroke;
    }
    .cursor-dot {
      fill: var(--chart-line);
      stroke: var(--surface);
      stroke-width: 2;
    }
    .tooltip {
      position: absolute;
      top: 0.5rem;
      display: flex;
      flex-direction: column;
      gap: 0.1rem;
      padding: 0.45rem 0.6rem;
      border: 1px solid var(--border);
      border-radius: 0.5rem;
      background: var(--surface);
      box-shadow: var(--shadow);
      font-size: 0.78rem;
      white-space: nowrap;
      pointer-events: none;
      transform: translateX(10px);
    }
    .tooltip.flip {
      transform: translateX(calc(-100% - 10px));
    }
    .tooltip span {
      color: var(--muted);
    }
    .tooltip .quality {
      color: var(--warning);
      text-transform: capitalize;
    }
    .empty-chart {
      padding: 3rem 1rem;
      text-align: center;
    }
  `,
})
export class TrendChart {
  readonly readings = input.required<Reading[]>();
  readonly lowLimit = input<number | null>(null);
  readonly highLimit = input<number | null>(null);
  readonly unit = input<string | null>(null);
  readonly sensorName = input('Sensor');

  protected readonly width = WIDTH;
  protected readonly height = HEIGHT;
  protected readonly pad = PAD;
  protected readonly hover = signal<number | null>(null);

  private readonly domain = computed(() => {
    const readings = this.readings();
    const times = readings.map((r) => new Date(r.ts).getTime());
    const values = readings.map((r) => r.value);
    for (const limit of [this.lowLimit(), this.highLimit()]) {
      if (limit !== null) values.push(limit);
    }

    let min = Math.min(...values);
    let max = Math.max(...values);
    const padding = (max - min || Math.abs(max) || 1) * 0.08;
    min -= padding;
    max += padding;
    return { t0: Math.min(...times), t1: Math.max(...times), min, max };
  });

  private readonly points = computed<Point[]>(() => {
    const { t0, t1, min, max } = this.domain();
    const plotW = WIDTH - PAD.left - PAD.right;
    const plotH = HEIGHT - PAD.top - PAD.bottom;
    return this.readings().map((reading) => ({
      x: PAD.left + ((new Date(reading.ts).getTime() - t0) / (t1 - t0 || 1)) * plotW,
      y: PAD.top + (1 - (reading.value - min) / (max - min)) * plotH,
      reading,
    }));
  });

  protected readonly linePath = computed(() =>
    this.points()
      .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
      .join(' '),
  );

  protected readonly areaPath = computed(() => {
    const points = this.points();
    const bottom = HEIGHT - PAD.bottom;
    return `${this.linePath()} L${points.at(-1)!.x.toFixed(1)},${bottom} L${points[0].x.toFixed(1)},${bottom} Z`;
  });

  protected readonly flagged = computed(() => this.points().filter((p) => p.reading.qualityCode !== 'good'));

  protected readonly yTicks = computed(() => {
    const { min, max } = this.domain();
    const plotH = HEIGHT - PAD.top - PAD.bottom;
    return [0, 0.25, 0.5, 0.75, 1].map((f) => ({ value: min + (max - min) * f, y: PAD.top + (1 - f) * plotH }));
  });

  protected readonly xTicks = computed(() => {
    const points = this.points();
    const picks = [points[0], points[Math.floor(points.length / 2)], points.at(-1)!];
    const anchors = ['start', 'middle', 'end'];
    return picks.map((p, i) => ({ x: p.x, ts: p.reading.ts, anchor: anchors[i] }));
  });

  protected readonly limits = computed(() => {
    const { min, max } = this.domain();
    const plotH = HEIGHT - PAD.top - PAD.bottom;
    const y = (value: number) => PAD.top + (1 - (value - min) / (max - min)) * plotH;
    const result: { label: string; y: number }[] = [];
    const high = this.highLimit();
    const low = this.lowLimit();
    if (high !== null) result.push({ label: 'Critical Threshold', y: y(high) });
    const warning = low ?? (high === null ? null : high * 0.9);
    if (warning !== null) result.push({ label: 'Warning Band', y: y(warning) });
    return result;
  });

  protected readonly band = computed(() => {
    const drawn = this.limits();
    const critical = drawn.find((limit) => limit.label === 'Critical Threshold');
    const warning = drawn.find((limit) => limit.label === 'Warning Band');
    if (!critical || !warning) {
      return null;
    }
    const top = Math.min(critical.y, warning.y);
    return { top, height: Math.abs(critical.y - warning.y) };
  });

  protected readonly hovered = computed(() => {
    const index = this.hover();
    return index === null ? null : (this.points()[index] ?? null);
  });

  protected readonly label = computed(() => {
    const values = this.readings().map((r) => r.value);
    return `${this.sensorName()} trend: ${values.length} readings between ${Math.min(...values).toFixed(1)} and ${Math.max(...values).toFixed(1)} ${this.unit() ?? ''}`;
  });

  protected onMove(event: MouseEvent): void {
    const svg = event.currentTarget as SVGSVGElement;
    const box = svg.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * WIDTH;
    const points = this.points();
    let best = 0;
    for (let i = 1; i < points.length; i++) {
      if (Math.abs(points[i].x - x) < Math.abs(points[best].x - x)) best = i;
    }
    this.hover.set(best);
  }
}
