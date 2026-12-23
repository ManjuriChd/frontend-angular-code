import { Component, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { AuthService } from '../core/auth/auth.service';
import { RealtimeService } from '../core/realtime.service';
import { ThemeService } from '../core/theme.service';
import { ToastService } from '../core/toast.service';
import { SessionWarning } from './session-warning';

interface NavItem {
  path: string;
  label: string;
  adminOnly?: boolean;
}

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, SessionWarning],
  templateUrl: './shell.html',
  styleUrl: './shell.css',
})
export class Shell {
  protected readonly auth = inject(AuthService);
  protected readonly realtime = inject(RealtimeService);
  protected readonly theme = inject(ThemeService);
  protected readonly toasts = inject(ToastService);
  protected readonly menuOpen = signal(false);

  protected readonly nav: NavItem[] = [
    { path: '/admin', label: 'Admin dashboard', adminOnly: true },
    { path: '/admin/upload', label: 'Upload data', adminOnly: true },
    { path: '/operations', label: 'Operations' },
    { path: '/alerts', label: 'Alarms' },
    { path: '/messages', label: 'Messages' },
  ];

  constructor() {
    inject(Router)
      .events.pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.menuOpen.set(false));
  }

  protected logout(): void {
    void this.auth.logout();
  }
}
