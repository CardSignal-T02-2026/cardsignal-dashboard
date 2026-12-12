export type SectionId = 'overview' | 'activity' | 'alerts' | 'benchmark';

export type DatasetStatus = 'loading' | 'ready' | 'unavailable' | 'error';

export type DatasetKey =
  | 'dashboard_summary'
  | 'five_minute_activity'
  | 'daily_activity'
  | 'monthly_activity'
  | 'top_cards'
  | 'confirmed_alerts'
  | 'benchmark_results';

export interface DatasetFileState<T> {
  key: DatasetKey;
  filename: string;
  status: DatasetStatus;
  rows: T[];
  headers: string[];
  errorMessage?: string;
}

export interface DashboardSummaryRow {
  total_transactions: number;
  confirmed_blocked_card_alerts: number;
  distinct_alerted_cards: number;
}

export interface FiveMinuteActivityRow {
  window_start: string;
  window_end: string;
  transaction_count: number;
  alert_count: number | null;
}

export interface FiveMinuteChartPoint {
  window_start_utc: string;
  window_end_utc: string;
  time_label: string;
  transaction_count: number;
  alert_count: number | null;
  is_missing_window: boolean;
  has_alert_decision: boolean;
}

export interface DailyActivityRow {
  date: string;
  transaction_count: number;
  alert_count: number | null;
}

export interface MonthlyActivityRow {
  month_start: string;
  transaction_count: number;
  alert_count: number | null;
}

export interface TopCardRow {
  card_id: string;
  transaction_count: number;
}

export interface ConfirmedAlertRow {
  event_time: string;
  card_id: string;
  transaction_id: string;
  reason: string;
  bloom_match: boolean | null;
  bloom_match_raw: string;
  exact_check: boolean | null;
  exact_check_raw: string;
}

export interface RawCsvRecord {
  [column: string]: string;
}

export interface BenchmarkMethodMetrics {
  method: string;
  latency_ms: number | null;
  latency_unit: string;
  estimated_memory_kb: number | null;
  memory_unit: string;
  sample_size: number | null;
  false_positives: number | null;
  false_negatives: number | null;
  false_positive_rate: number | null;
}

export interface NormalizedBenchmarkData {
  methods: BenchmarkMethodMetrics[];
  sample_size: number | null;
  false_positives: number | null;
  false_negatives: number | null;
  raw_headers: string[];
  raw_rows: RawCsvRecord[];
  schema_mode: 'long' | 'wide' | 'generic';
}

export interface AnalystFinding {
  id: string;
  category: string;
  title: string;
  detail: string;
  metricValue: string;
  sourceFile: string;
}

export interface AllDatasets {
  dashboard_summary: DatasetFileState<DashboardSummaryRow>;
  five_minute_activity: DatasetFileState<FiveMinuteActivityRow>;
  daily_activity: DatasetFileState<DailyActivityRow>;
  monthly_activity: DatasetFileState<MonthlyActivityRow>;
  top_cards: DatasetFileState<TopCardRow>;
  confirmed_alerts: DatasetFileState<ConfirmedAlertRow>;
  benchmark_results: DatasetFileState<RawCsvRecord>;
}
