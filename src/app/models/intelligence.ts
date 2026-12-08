export type SortDir = 'asc' | 'desc';

export type IntelligenceColumnKey =
  | 'modelName'
  | 'provider'
  | 'launchDate'
  | 'useCase'
  | 'globalUsage'
  | 'reliabilityScore';

export interface IntelligenceColumn {
  key: IntelligenceColumnKey;
  label: string;
  numeric?: boolean;
}

export interface IntelligenceRow {
  id: number;
  modelName: string;
  provider: string;
  launchDate: string;
  useCase: string;
  globalUsage: number;
  reliabilityScore: number;
}

export interface IntelligenceQuery {
  q: string;
  sortKey: IntelligenceColumnKey;
  sortDir: SortDir;
  offset: number;
  limit: number;
}

export interface IntelligencePage {
  rows: IntelligenceRow[];
  total: number;
  offset: number;
  limit: number;
}

export interface SuggestionItem {
  kind: string;
  value: string;
  score: number;
}

export const COLUMNS: readonly IntelligenceColumn[] = [
  { key: 'modelName', label: 'Model Name' },
  { key: 'provider', label: 'Provider' },
  { key: 'launchDate', label: 'Launch Date' },
  { key: 'useCase', label: 'Use Case' },
  { key: 'globalUsage', label: 'Global Usage', numeric: true },
  { key: 'reliabilityScore', label: 'Reliability Score', numeric: true },
];

export const PAGE_SIZE = 50;
export const ROW_HEIGHT = 44;
export const OVERSCAN = 10;
/** Start the next page while this many loaded rows are still below the viewport. */
export const PREFETCH_ROWS = 30;
