export type Role = 'admin' | 'manager' | 'user';
export type Severity = 'info' | 'warning' | 'critical';
export type AssetStatus = 'healthy' | 'warning' | 'critical' | 'unknown';
export type AlertStatus = 'generated' | 'notified' | 'acknowledged' | 'investigating' | 'resolved' | 'closed';
export type ImportStatus = 'queued' | 'processing' | 'completed' | 'failed';

export interface User {
  id: string;
  email: string;
  fullName: string;
  role: Role;
}

export interface SessionResponse {
  accessToken: string;
  expiresAt: string;
  expiresInSeconds: number;
  user: User;
}

export interface ImportSummary {
  rowsStaged: number;
  plantsInFile: number;
  assetsInFile: number;
  sensorsInFile: number;
  nonGoodQualityRows: number;
  firstTimestamp: string | null;
  lastTimestamp: string | null;
  plantsCreated: number;
  assetsCreated: number;
  sensorsCreated: number;
  readingsInserted: number;
  readingsUpdated: number;
}

export interface ImportError {
  line: number;
  message: string;
}

export type ImportType = 'assets' | 'sensors' | 'telemetry' | 'combined';

export interface ImportJob {
  id: string;
  userId: string;
  uploadedBy: string;
  fileName: string;
  fileType: 'csv';
  importType: ImportType;
  fileSizeBytes: number;
  status: ImportStatus;
  rowsRead: number;
  rowsRejected: number;
  summary: ImportSummary | null;
  errors: ImportError[];
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
}

export interface AssetHealth {
  healthy: number;
  warning: number;
  critical: number;
  unknown: number;
}

export interface AdminSummary {
  hasData: boolean;
  totals: { plants: number; assets: number; sensors: number; readings: number };
  assetHealth: AssetHealth;
  dataQuality: {
    good: number;
    bad: number;
    uncertain: number;
    firstReadingAt: string | null;
    lastReadingAt: string | null;
  };
  usersByRole: Record<string, number>;
  lastSuccessfulImport: ImportJob | null;
  recentImports: ImportJob[];
}

export interface AssetSummary {
  id: string;
  code: string;
  name: string;
  assetType: string | null;
  plantCode: string;
  plantName: string;
  status: AssetStatus;
  criticality: number;
  sensorCount: number;
  openAlarms: number;
  lastReadingAt: string | null;
}

export interface Sensor {
  id: string;
  tag: string;
  parameter: string;
  unit: string | null;
  lowLimit: number | null;
  highLimit: number | null;
  latestValue: number | null;
  latestQuality: string | null;
  latestAt: string | null;
}

export interface AssetDetail {
  asset: AssetSummary;
  sensors: Sensor[];
}

export interface Reading {
  ts: string;
  value: number;
  qualityCode: string;
}

export interface SensorReadings {
  sensor: Sensor;
  assetCode: string;
  readings: Reading[];
}

export interface Alert {
  id: string;
  assetId: string;
  assetCode: string;
  assetName: string;
  plantCode: string;
  sensorId: string | null;
  sensorTag: string | null;
  severity: Severity;
  status: AlertStatus;
  source: string;
  title: string;
  detail: string;
  observedValue: number | null;
  expectedLow: number | null;
  expectedHigh: number | null;
  observedAt: string | null;
  createdAt: string;
  acknowledgedBy: string | null;
  acknowledgedAt: string | null;
  resolvedAt: string | null;
}

export interface OpsSummary {
  hasData: boolean;
  assetHealth: AssetHealth;
  openAlarms: { critical: number; warning: number; info: number };
  unreadMessages: number;
  assets: AssetSummary[];
  recentAlarms: Alert[];
}

export interface UserMessage {
  id: string;
  type: 'alarm' | 'import' | 'system';
  severity: Severity;
  title: string;
  body: string;
  alarmId: string | null;
  assetCode: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface Inbox {
  messages: UserMessage[];
  unreadCount: number;
}

export interface TypeHealth {
  assetType: string;
  count: number;
  healthy: number;
  warning: number;
  critical: number;
  unknown: number;
}

export interface FleetOverview {
  availability: number | null;
  mtbfHours: number | null;
  mttrHours: number | null;
  downtimeHours: number;
  openAlerts: number;
  alertAge: Record<string, number>;
  assetHealthByType: TypeHealth[];
}

export interface Connector {
  source: string;
  state: string;
  latencyMs: number | null;
  lastSeenAt: string | null;
}

export interface DriftRow {
  assetCode: string;
  sensorTag: string;
  baselineMean: number;
  recentMean: number;
  drift: number;
}

export interface PermissionRow {
  id: string;
  role: string;
  tableName: string;
  canRead: boolean;
  canWrite: boolean;
  version: number;
  updatedAt: string;
}

export interface AuditRow {
  id: number;
  email: string | null;
  action: string;
  entity: string | null;
  entityId: string | null;
  createdAt: string;
}

export interface WorkOrder {
  id: string;
  assetId: string;
  alertId: string;
  action: string;
  dueDate: string | null;
  status: string;
}
