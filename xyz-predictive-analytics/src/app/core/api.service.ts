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
  AuditRow,
  Connector,
  DriftRow,
  FleetOverview,
  ImportJob,
  ImportType,
  Inbox,
  OpsSummary,
  PermissionRow,
  SensorReadings,
  Severity,
  WorkOrder,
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

  overview(): Observable<FleetOverview> {
    return this.http.get<FleetOverview>(`${this.api}/dashboard/overview`);
  }

  connectors(): Observable<Connector[]> {
    return this.http.get<Connector[]>(`${this.api}/admin/connectors`);
  }

  modelDrift(): Observable<DriftRow[]> {
    return this.http.get<DriftRow[]>(`${this.api}/admin/model-drift`);
  }

  audit(limit = 50): Observable<AuditRow[]> {
    return this.http.get<AuditRow[]>(`${this.api}/admin/audit`, { params: { limit } });
  }

  permissions(): Observable<PermissionRow[]> {
    return this.http.get<PermissionRow[]>(`${this.api}/permissions`);
  }

  updatePermission(id: string, canRead: boolean, canWrite: boolean, expectedVersion: number): Observable<{ version: number }> {
    return this.http.put<{ version: number }>(`${this.api}/permissions/${id}`, { canRead, canWrite, expectedVersion });
  }

  /** Combined plant CSV for admins, or a blueprint CSV when importType is set. */
  upload(file: File, importType?: ImportType): Observable<HttpEvent<ImportJob>> {
    const form = new FormData();
    form.append('file', file, file.name);
    if (importType && importType !== 'combined') {
      form.append('importType', importType);
      return this.http.post<ImportJob>(`${this.api}/imports/csv`, form, { reportProgress: true, observe: 'events' });
    }
    return this.http.post<ImportJob>(`${this.api}/data/upload`, form, { reportProgress: true, observe: 'events' });
  }

  imports(limit = 50): Observable<ImportJob[]> {
    return this.http.get<ImportJob[]>(`${this.api}/imports`, { params: { limit } });
  }

  importJob(id: string): Observable<ImportJob> {
    return this.http.get<ImportJob>(`${this.api}/imports/${id}`);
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

  createWorkOrder(id: string, action = 'Inspect asset'): Observable<WorkOrder> {
    return this.http.post<WorkOrder>(`${this.api}/alerts/${id}/work-order`, { action });
  }

  markFalsePositive(id: string): Observable<Alert> {
    return this.http.post<Alert>(`${this.api}/alerts/${id}/false-positive`, null);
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
