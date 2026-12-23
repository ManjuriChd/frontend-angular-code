import { HttpClient, HttpEvent, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import type {
  AdminSummary,
  Alert,
  AlertStatus,
  AssetDetail,
  AssetSummary,
  ImportJob,
  Inbox,
  OpsSummary,
  SensorReadings,
  Severity,
} from './models';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly api = `${environment.apiBaseUrl.replace(/\/+$/, '')}/api`;

  adminSummary(): Observable<AdminSummary> {
    return this.http.get<AdminSummary>(`${this.api}/dashboard/admin-summary`);
  }

  opsSummary(): Observable<OpsSummary> {
    return this.http.get<OpsSummary>(`${this.api}/dashboard/ops-summary`);
  }

  /** Admin only. Emits upload progress events, then the queued import job. */
  upload(file: File): Observable<HttpEvent<ImportJob>> {
    const form = new FormData();
    form.append('file', file, file.name);
    return this.http.post<ImportJob>(`${this.api}/data/upload`, form, { reportProgress: true, observe: 'events' });
  }

  imports(limit = 50): Observable<ImportJob[]> {
    return this.http.get<ImportJob[]>(`${this.api}/data/uploads`, { params: { limit } });
  }

  importJob(id: string): Observable<ImportJob> {
    return this.http.get<ImportJob>(`${this.api}/data/uploads/${id}`);
  }

  assets(): Observable<AssetSummary[]> {
    return this.http.get<AssetSummary[]>(`${this.api}/assets`);
  }

  asset(id: string): Observable<AssetDetail> {
    return this.http.get<AssetDetail>(`${this.api}/assets/${id}`);
  }

  readings(sensorId: string, from?: Date, to?: Date): Observable<SensorReadings> {
    let params = new HttpParams();
    if (from) params = params.set('from', from.toISOString());
    if (to) params = params.set('to', to.toISOString());
    return this.http.get<SensorReadings>(`${this.api}/sensors/${sensorId}/readings`, { params });
  }

  alerts(filter: { openOnly?: boolean; severity?: Severity | null; assetId?: string }): Observable<Alert[]> {
    let params = new HttpParams().set('openOnly', filter.openOnly ?? false);
    if (filter.severity) params = params.set('severity', filter.severity);
    if (filter.assetId) params = params.set('assetId', filter.assetId);
    return this.http.get<Alert[]>(`${this.api}/alerts`, { params });
  }

  updateAlert(id: string, status: AlertStatus): Observable<Alert> {
    return this.http.patch<Alert>(`${this.api}/alerts/${id}`, { status });
  }

  inbox(unreadOnly = false): Observable<Inbox> {
    return this.http.get<Inbox>(`${this.api}/messages`, { params: { unreadOnly } });
  }

  markRead(id: string): Observable<void> {
    return this.http.patch<void>(`${this.api}/messages/${id}/read`, null);
  }

  markAllRead(): Observable<{ updated: number }> {
    return this.http.patch<{ updated: number }>(`${this.api}/messages/read-all`, null);
  }
}
