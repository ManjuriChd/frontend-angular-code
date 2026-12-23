import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { readApiError } from '../../core/api-error';
import { PageContext } from '../../core/page-context';
import type { ImportJob } from '../../core/models';
import { TimeAgoPipe } from '../../shared/time-ago.pipe';

@Component({
  selector: 'app-imports',
  imports: [DatePipe, DecimalPipe, TimeAgoPipe],
  templateUrl: './imports.html',
})
export class Imports {
  protected readonly jobs = signal<ImportJob[] | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly loading = signal(true);

  constructor() {
    inject(PageContext).set('Import History');
    void this.load();
  }

  private readonly api = inject(ApiService);

  private async load(): Promise<void> {
    try {
      this.jobs.set(await firstValueFrom(this.api.imports()));
    } catch (error) {
      this.error.set(readApiError(error));
    } finally {
      this.loading.set(false);
    }
  }
}
