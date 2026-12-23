import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { RealtimeService } from '../../core/realtime.service';
import { readApiError } from '../../core/api-error';
import { PageContext } from '../../core/page-context';
import type { AdminSummary, AuditRow, Connector, DriftRow, PermissionRow } from '../../core/models';
import { HealthBar } from '../../shared/health-bar';
import { TimeAgoPipe } from '../../shared/time-ago.pipe';
import { Upload } from '../upload/upload';

type Section = 'imports' | 'health' | 'drift' | 'access' | 'audit';

const CRUMBS: Record<Section, string> = {
  imports: 'Admin Console',
  health: 'System Health',
  drift: 'Model Drift',
  access: 'Users & RBAC',
  audit: 'Audit Logs',
};

@Component({
  selector: 'app-admin-console',
  imports: [DatePipe, DecimalPipe, TimeAgoPipe, HealthBar, Upload],
  templateUrl: './admin-console.html',
  styleUrl: './admin-console.css',
})
export class AdminConsole {
  protected readonly realtime = inject(RealtimeService);
  private readonly api = inject(ApiService);

  protected readonly section = signal<Section>('imports');
  protected readonly summary = signal<AdminSummary | null>(null);
  protected readonly connectors = signal<Connector[]>([]);
  protected readonly drift = signal<DriftRow[]>([]);
  protected readonly permissions = signal<PermissionRow[]>([]);
  protected readonly audit = signal<AuditRow[]>([]);
  protected readonly error = signal<string | null>(null);
  protected readonly loading = signal(true);
  protected readonly busyId = signal<string | null>(null);

  protected readonly quality = computed(() => {
    const q = this.summary()?.dataQuality;
    const total = q ? q.good + q.bad + q.uncertain : 0;
    return q && total > 0 ? { good: q.good / total, bad: q.bad / total, uncertain: q.uncertain / total } : null;
  });

  protected readonly roles = computed(() => Object.entries(this.summary()?.usersByRole ?? {}));

  constructor() {
    const page = inject(PageContext);
    inject(ActivatedRoute)
      .data.pipe(takeUntilDestroyed())
      .subscribe((data) => {
        const section = data['section'] as Section;
        this.section.set(section);
        page.set(CRUMBS[section]);
        void this.load(section);
      });
  }

  protected async toggle(row: PermissionRow, field: 'canRead' | 'canWrite'): Promise<void> {
    this.busyId.set(row.id);
    this.error.set(null);
    try {
      const next = await firstValueFrom(
        this.api.updatePermission(
          row.id,
          field === 'canRead' ? !row.canRead : row.canRead,
          field === 'canWrite' ? !row.canWrite : row.canWrite,
          row.version,
        ),
      );
      this.permissions.update((list) =>
        list.map((item) =>
          item.id === row.id
            ? {
                ...item,
                canRead: field === 'canRead' ? !row.canRead : row.canRead,
                canWrite: field === 'canWrite' ? !row.canWrite : row.canWrite,
                version: next.version,
              }
            : item,
        ),
      );
    } catch (error) {
      this.error.set(readApiError(error));
      this.permissions.set(await firstValueFrom(this.api.permissions()));
    } finally {
      this.busyId.set(null);
    }
  }

  private async load(section: Section): Promise<void> {
    this.loading.set(true);
    try {
      this.summary.set(await firstValueFrom(this.api.adminSummary()));
      if (section === 'imports' || section === 'health') {
        this.connectors.set(await firstValueFrom(this.api.connectors()));
      }
      if (section === 'imports' || section === 'access') {
        this.permissions.set(await firstValueFrom(this.api.permissions()));
      }
      if (section === 'drift') {
        this.drift.set(await firstValueFrom(this.api.modelDrift()));
      }
      if (section === 'audit') {
        this.audit.set(await firstValueFrom(this.api.audit()));
      }
      this.error.set(null);
    } catch (error) {
      this.error.set(readApiError(error));
    } finally {
      this.loading.set(false);
    }
  }
}
