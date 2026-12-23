import { Component, computed, input } from '@angular/core';
import type { AssetHealth } from '../core/models';

const SEGMENTS: { key: keyof AssetHealth; label: string }[] = [
  { key: 'critical', label: 'Critical' },
  { key: 'warning', label: 'Warning' },
  { key: 'healthy', label: 'Healthy' },
  { key: 'unknown', label: 'No data' },
];

@Component({
  selector: 'app-health-bar',
  template: `
    <div class="bar" role="img" [attr.aria-label]="summary()">
      @for (segment of segments(); track segment.key) {
        @if (segment.count > 0) {
          <span class="seg {{ segment.key }}" [style.flex-grow]="segment.count"></span>
        }
      }
    </div>
    <ul class="legend">
      @for (segment of segments(); track segment.key) {
        <li>
          <span class="swatch {{ segment.key }}"></span>{{ segment.label }} <strong>{{ segment.count }}</strong>
        </li>
      }
    </ul>
  `,
  styles: `
    .bar {
      display: flex;
      height: 0.8rem;
      overflow: hidden;
      border-radius: 999px;
      background: var(--hover);
      gap: 2px;
    }
    .seg,
    .swatch {
      background: var(--unknown);
    }
    .critical {
      background: var(--critical);
    }
    .warning {
      background: var(--warning);
    }
    .healthy {
      background: var(--ok);
    }
    .legend {
      display: flex;
      flex-wrap: wrap;
      gap: 0.4rem 1.2rem;
      margin: 0.9rem 0 0;
      padding: 0;
      list-style: none;
      font-size: 0.85rem;
      color: var(--muted);
    }
    .legend strong {
      margin-left: 0.25rem;
      color: var(--fg);
    }
    .swatch {
      display: inline-block;
      width: 0.6rem;
      height: 0.6rem;
      margin-right: 0.4rem;
      border-radius: 2px;
    }
  `,
})
export class HealthBar {
  readonly health = input.required<AssetHealth>();

  protected readonly segments = computed(() =>
    SEGMENTS.map((segment) => ({ ...segment, count: this.health()[segment.key] })),
  );

  protected readonly summary = computed(() =>
    this.segments()
      .map((segment) => `${segment.count} ${segment.label.toLowerCase()}`)
      .join(', '),
  );
}
