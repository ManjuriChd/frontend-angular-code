import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, finalize, firstValueFrom, map, of, shareReplay, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import type { SessionResponse, User } from '../models';

interface Session {
  accessToken: string;
  expiresAt: number;
  user: User;
}

const base = environment.apiBaseUrl.replace(/\/+$/, '');
export const AUTH_URL = `${base}/api/auth`;

/**
 * Holds the access token in memory only; the refresh token is an HttpOnly cookie the browser sends to /api/auth.
 * A page reload restores the session through {@link restore}.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly session = signal<Session | null>(null);
  private refreshInFlight: Observable<boolean> | null = null;

  readonly user = computed(() => this.session()?.user ?? null);
  readonly isSignedIn = computed(() => this.session() !== null);
  readonly isAdmin = computed(() => this.session()?.user.role === 'admin');
  readonly canResolveAlarms = computed(() => {
    const role = this.session()?.user.role;
    return role === 'admin' || role === 'manager';
  });
  readonly isManager = computed(() => {
    const role = this.session()?.user.role;
    return role === 'admin' || role === 'manager';
  });
  /** Epoch milliseconds when the access token expires. */
  readonly expiresAt = computed(() => this.session()?.expiresAt ?? null);
  /** Why the last session ended without the user signing out; shown on the login page. */
  readonly endedReason = signal<string | null>(null);

  accessToken(): string | null {
    return this.session()?.accessToken ?? null;
  }

  /** Role landing routes from the architecture blueprint. */
  homeUrl(): string {
    switch (this.session()?.user.role) {
      case 'admin':
        return '/admin/imports';
      case 'manager':
        return '/overview';
      default:
        return '/alerts';
    }
  }

  login(email: string, password: string): Observable<User> {
    return this.http
      .post<SessionResponse>(`${AUTH_URL}/login`, { email, password }, { withCredentials: true })
      .pipe(
        tap((response) => {
          this.endedReason.set(null);
          this.apply(response);
        }),
        map((response) => this.session()!.user),
      );
  }

  /**
   * Swaps the refresh cookie for a new 30-minute access token. Concurrent callers share one request,
   * because the server rotates the refresh token and a second use of the old one would fail.
   */
  refresh(): Observable<boolean> {
    this.refreshInFlight ??= this.http
      .post<SessionResponse>(`${AUTH_URL}/refresh`, null, { withCredentials: true })
      .pipe(
        tap((response) => this.apply(response)),
        map(() => true),
        catchError(() => of(false)),
        finalize(() => (this.refreshInFlight = null)),
        shareReplay(1),
      );
    return this.refreshInFlight;
  }

  /** App start: resume the session if a valid refresh cookie exists. */
  async restore(): Promise<void> {
    await firstValueFrom(this.refresh());
  }

  async logout(): Promise<void> {
    const token = this.accessToken();
    this.session.set(null);
    this.endedReason.set(null);
    try {
      await firstValueFrom(
        this.http.post(`${AUTH_URL}/logout`, null, {
          withCredentials: true,
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        }),
      );
    } catch {
      // The local session is already gone; the server session expires on its own.
    }
    await this.router.navigateByUrl('/login');
  }

  /** Ends the session without calling the API, e.g. when the token expired or refresh failed. */
  endSession(reason: string): void {
    if (!this.session()) {
      return;
    }

    this.session.set(null);
    this.endedReason.set(reason);
    void this.router.navigate(['/login'], { queryParams: { returnUrl: this.router.url } });
  }

  private apply(response: SessionResponse): void {
    this.session.set({
      accessToken: response.accessToken,
      // Use the server's lifetime against the local clock so a skewed client clock cannot shorten or extend it.
      expiresAt: Date.now() + response.expiresInSeconds * 1000,
      user: { ...response.user, role: response.user.role.toLowerCase() as User['role'] },
    });
  }
}
