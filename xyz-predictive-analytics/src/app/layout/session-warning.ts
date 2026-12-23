import { Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../core/auth/auth.service';

/** How long before the 30-minute token expires the warning appears. */
const WARNING_SECONDS = 5 * 60;

@Component({
  selector: 'app-session-warning',
  template: `
    @if (visible()) {
      <div class="backdrop">
        <section
          class="dialog card"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="session-warning-title"
          aria-describedby="session-warning-body"
        >
          <h2 id="session-warning-title">You will be signed out soon</h2>
          <p id="session-warning-body">
            For security, your session ends in <strong class="countdown">{{ countdown() }}</strong>. Continue to stay
            signed in for another 30 minutes.
          </p>
          @if (error()) {
            <p class="error" role="alert">{{ error() }}</p>
          }
          <div class="actions">
            <button type="button" class="btn" (click)="logout()" [disabled]="busy()">Log out</button>
            <button type="button" class="btn primary" (click)="continueSession()" [disabled]="busy()" autofocus>
              {{ busy() ? 'Continuing…' : 'Continue session' }}
            </button>
          </div>
        </section>
      </div>
    }
  `,
  styles: `
    .backdrop {
      position: fixed;
      inset: 0;
      z-index: 50;
      display: grid;
      place-items: center;
      padding: 1rem;
      background: rgb(0 0 0 / 45%);
    }
    .dialog {
      width: min(28rem, 100%);
      padding: 1.5rem;
      background: var(--surface);
      box-shadow: var(--shadow);
    }
    h2 {
      margin: 0 0 0.5rem;
      font-size: 1.125rem;
    }
    p {
      margin: 0 0 1rem;
      color: var(--muted);
      line-height: 1.5;
    }
    .countdown {
      color: var(--fg);
      font-variant-numeric: tabular-nums;
    }
    .actions {
      display: flex;
      justify-content: flex-end;
      gap: 0.5rem;
      flex-wrap: wrap;
    }
  `,
})
export class SessionWarning {
  private readonly auth = inject(AuthService);
  private readonly now = signal(Date.now());

  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  private readonly secondsLeft = computed(() => {
    const expiresAt = this.auth.expiresAt();
    return expiresAt === null ? null : Math.max(0, Math.ceil((expiresAt - this.now()) / 1000));
  });

  protected readonly visible = computed(() => {
    const left = this.secondsLeft();
    return left !== null && left <= WARNING_SECONDS;
  });

  protected readonly countdown = computed(() => {
    const left = this.secondsLeft() ?? 0;
    return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  });

  constructor() {
    const timer = setInterval(() => this.now.set(Date.now()), 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));

    effect(() => {
      if (this.secondsLeft() === 0) {
        this.auth.endSession('Your session expired after 30 minutes. Sign in again.');
      }
    });
  }

  protected async continueSession(): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    const refreshed = await firstValueFrom(this.auth.refresh());
    this.busy.set(false);
    if (!refreshed) {
      this.auth.endSession('Your session could not be extended. Sign in again.');
    }
  }

  protected logout(): void {
    void this.auth.logout();
  }
}
