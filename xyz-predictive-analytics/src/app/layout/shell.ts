import { Component, computed, effect, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter, firstValueFrom } from 'rxjs';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth/auth.service';
import { PageContext } from '../core/page-context';
import { RealtimeService } from '../core/realtime.service';
import { ThemeService } from '../core/theme.service';
import { ToastService } from '../core/toast.service';
import { SessionWarning } from './session-warning';

interface NavItem {
  path: string;
  label: string;
}

function managerNav(openAlerts: number | null): NavItem[] {
  const backlog = openAlerts === null ? 'Alert Backlog' : `Alert Backlog (${openAlerts})`;
  return [
    { path: '/overview', label: 'Fleet Overview' },
    { path: '/backlog', label: backlog },
    { path: '/kpi', label: 'KPI & Downtime' },
    { path: '/imports', label: 'Import History' },
    { path: '/reports', label: 'Scheduled Reports' },
  ];
}

const ADMIN_NAV: NavItem[] = [
  { path: '/admin/health', label: 'System Health' },
  { path: '/admin/imports', label: 'CSV Data Import' },
  { path: '/admin/drift', label: 'Model Drift' },
  { path: '/admin/access', label: 'Users & RBAC' },
  { path: '/admin/audit', label: 'Audit Logs' },
];

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, SessionWarning],
  templateUrl: './shell.html',
  styleUrl: './shell.css',
})
export class Shell {
  private readonly api = inject(ApiService);
  protected readonly auth = inject(AuthService);
  protected readonly page = inject(PageContext);
  protected readonly realtime = inject(RealtimeService);
  protected readonly theme = inject(ThemeService);
  protected readonly toasts = inject(ToastService);
  protected readonly menuOpen = signal(false);
  private readonly openAlerts = signal<number | null>(null);

  protected readonly roleLabel = computed(() => {
    const role = this.auth.user()?.role;
    return role ? role.charAt(0).toUpperCase() + role.slice(1) : '';
  });

  protected readonly nav = computed(() => {
    switch (this.auth.user()?.role) {
      case 'admin':
        return ADMIN_NAV;
      case 'manager':
        return managerNav(this.openAlerts());
      default:
        return [
          { path: '/alerts', label: 'Assets' },
          { path: '/upload', label: 'Upload Telemetry' },
          { path: '/imports', label: 'Import History' },
        ];
    }
  });

  protected readonly scope = computed(() => {
    switch (this.auth.user()?.role) {
      case 'admin':
        return this.realtime.connected() ? 'Status: Healthy' : 'Status: Offline';
      case 'manager':
        return 'Scope: All Plants · 30d';
      default:
        return 'Window: Last 7d';
    }
  });

  constructor() {
    inject(Router)
      .events.pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.menuOpen.set(false));

    effect(() => {
      if (this.auth.user()?.role === 'manager') {
        void this.loadBacklogCount();
      } else {
        this.openAlerts.set(null);
      }
    });
  }

  private async loadBacklogCount(): Promise<void> {
    try {
      const overview = await firstValueFrom(this.api.overview());
      this.openAlerts.set(overview.openAlerts);
    } catch {
      this.openAlerts.set(null);
    }
  }

  protected logout(): void {
    void this.auth.logout();
  }
}
