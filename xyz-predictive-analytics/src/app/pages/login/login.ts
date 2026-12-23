import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { readApiError } from '../../core/api-error';
import { AuthService } from '../../core/auth/auth.service';
import { ThemeService } from '../../core/theme.service';

@Component({
  selector: 'app-login',
  imports: [FormsModule],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly theme = inject(ThemeService);

  protected email = '';
  protected password = '';
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly notice = this.auth.endedReason;

  protected async submit(): Promise<void> {
    if (!this.email.trim() || !this.password) {
      this.error.set('Enter your email and password.');
      return;
    }

    this.busy.set(true);
    this.error.set(null);
    try {
      const user = await firstValueFrom(this.auth.login(this.email.trim(), this.password));
      this.password = '';
      await this.router.navigateByUrl(await this.landingUrl(user.role === 'admin'));
    } catch (error) {
      this.error.set(readApiError(error));
    } finally {
      this.busy.set(false);
    }
  }

  /** Back to the page that sent the user here; otherwise admins without data start at upload. */
  private async landingUrl(isAdmin: boolean): Promise<string> {
    const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
    const adminOnly = returnUrl?.startsWith('/admin');
    if (returnUrl && returnUrl.startsWith('/') && !returnUrl.startsWith('/login') && (isAdmin || !adminOnly)) {
      return returnUrl;
    }

    if (!isAdmin) {
      return '/operations';
    }

    try {
      const summary = await firstValueFrom(this.api.adminSummary());
      return summary.hasData ? '/admin' : '/admin/upload';
    } catch {
      return '/admin';
    }
  }
}
