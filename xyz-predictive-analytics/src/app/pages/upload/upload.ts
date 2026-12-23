import { DecimalPipe } from '@angular/common';
import { HttpEventType } from '@angular/common/http';
import { Component, DestroyRef, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Subscription, filter, firstValueFrom, last, tap } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { readApiError } from '../../core/api-error';
import { AuthService } from '../../core/auth/auth.service';
import type { ImportJob, ImportType } from '../../core/models';

/** Must match Import:MaxFileBytes on the API. */
const MAX_FILE_BYTES = 20 * 1024 * 1024;
const ACCEPTED = ['.csv'];

type Stage = 'select' | 'uploading' | 'processing' | 'done';

@Component({
  selector: 'app-upload',
  imports: [RouterLink, DecimalPipe],
  templateUrl: './upload.html',
  styleUrl: './upload.css',
})
export class Upload {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private upload: Subscription | null = null;
  private stopped = false;

  /** Hides the page title when the dropzone sits inside the admin console. */
  readonly embedded = input(false);
  protected readonly importType = signal<ImportType>(this.auth.isAdmin() ? 'combined' : 'telemetry');
  protected readonly types: ImportType[] = this.auth.isAdmin()
    ? ['combined', 'assets', 'sensors', 'telemetry']
    : ['telemetry'];
  protected readonly accept = ACCEPTED.join(',');
  protected readonly maxMb = MAX_FILE_BYTES / (1024 * 1024);
  protected readonly stage = signal<Stage>('select');
  protected readonly file = signal<File | null>(null);
  protected readonly progress = signal(0);
  protected readonly job = signal<ImportJob | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly dragging = signal(false);

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.stopped = true;
      this.upload?.unsubscribe();
    });
  }

  protected onFileInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.choose(input.files?.[0] ?? null);
    input.value = '';
  }

  protected onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(false);
    this.choose(event.dataTransfer?.files?.[0] ?? null);
  }

  protected onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(true);
  }

  protected reset(): void {
    this.upload?.unsubscribe();
    this.stage.set('select');
    this.file.set(null);
    this.job.set(null);
    this.error.set(null);
    this.progress.set(0);
  }

  protected async start(): Promise<void> {
    const file = this.file();
    if (!file) {
      return;
    }

    this.stage.set('uploading');
    this.error.set(null);
    this.progress.set(0);

    try {
      const response = await new Promise<ImportJob>((resolve, reject) => {
        this.upload = this.api
          .upload(file, this.importType())
          .pipe(
            tap((event) => {
              if (event.type === HttpEventType.UploadProgress && event.total) {
                this.progress.set(Math.round((event.loaded / event.total) * 100));
              }
            }),
            filter((event) => event.type === HttpEventType.Response),
            last(),
          )
          .subscribe({
            next: (event) => (event.type === HttpEventType.Response ? resolve(event.body!) : undefined),
            error: reject,
          });
      });

      this.job.set(response);
      this.stage.set('processing');
      await this.waitForImport(response.id);
    } catch (error) {
      this.error.set(readApiError(error));
      this.stage.set('select');
    }
  }

  private async waitForImport(id: string): Promise<void> {
    while (!this.stopped) {
      const job = await firstValueFrom(this.api.importJob(id));
      this.job.set(job);
      if (job.status === 'completed' || job.status === 'failed') {
        this.stage.set('done');
        return;
      }

      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }

  private choose(file: File | null): void {
    this.error.set(null);
    if (!file) {
      return;
    }

    const extension = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
    if (!ACCEPTED.includes(extension)) {
      this.error.set('Choose a .csv file.');
      return;
    }

    if (file.size === 0) {
      this.error.set('That file is empty.');
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      this.error.set(`That file is larger than the ${this.maxMb} MB limit.`);
      return;
    }

    this.file.set(file);
  }
}
