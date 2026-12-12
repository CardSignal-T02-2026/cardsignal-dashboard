import {
  AllDatasets,
  ConfirmedAlertRow,
  DailyActivityRow,
  DashboardSummaryRow,
  DatasetFileState,
  DatasetKey,
  FiveMinuteActivityRow,
  MonthlyActivityRow,
  RawCsvRecord,
  TopCardRow,
} from '../types/dashboard';
import {
  parseCsvText,
  parseNullableBoolean,
  parseNullableNumber,
  parseStrictNumber,
} from './csvParser';

export interface DatasetSpec {
  key: DatasetKey;
  filename: string;
  requiredColumns: string[];
  description: string;
}

export const DATASET_SPECS: DatasetSpec[] = [
  {
    key: 'dashboard_summary',
    filename: 'dashboard_summary.csv',
    requiredColumns: [
      'total_transactions',
      'confirmed_blocked_card_alerts',
      'distinct_alerted_cards',
    ],
    description: 'Aggregate KPI totals for the historical replay batch',
  },
  {
    key: 'five_minute_activity',
    filename: 'five_minute_activity.csv',
    requiredColumns: ['window_start', 'window_end', 'transaction_count', 'alert_count'],
    description: 'Five-minute UTC transaction windows and alert counts',
  },
  {
    key: 'daily_activity',
    filename: 'daily_activity.csv',
    requiredColumns: ['date', 'transaction_count', 'alert_count'],
    description: 'Daily UTC transaction and confirmed alert counts',
  },
  {
    key: 'monthly_activity',
    filename: 'monthly_activity.csv',
    requiredColumns: ['month_start', 'transaction_count', 'alert_count'],
    description: 'Monthly UTC transaction and confirmed alert counts',
  },
  {
    key: 'top_cards',
    filename: 'top_cards.csv',
    requiredColumns: ['card_id', 'transaction_count'],
    description: 'Top 10 most active cards (card IDs preserved as strings)',
  },
  {
    key: 'confirmed_alerts',
    filename: 'confirmed_alerts.csv',
    requiredColumns: [
      'event_time',
      'card_id',
      'transaction_id',
      'reason',
      'bloom_match',
      'exact_check',
    ],
    description: 'Confirmed blocked-card alert records with Bloom and exact check outcomes',
  },
  {
    key: 'benchmark_results',
    filename: 'benchmark_results.csv',
    requiredColumns: [],
    description: 'Bloom filter vs exact lookup benchmark metrics',
  },
];

function createEmptyState<T>(spec: DatasetSpec, status: DatasetFileState<T>['status'] = 'loading'): DatasetFileState<T> {
  return {
    key: spec.key,
    filename: spec.filename,
    status,
    rows: [],
    headers: [],
  };
}

export function createInitialDatasets(status: 'loading' | 'unavailable' = 'loading'): AllDatasets {
  return {
    dashboard_summary: createEmptyState<DashboardSummaryRow>(DATASET_SPECS[0], status),
    five_minute_activity: createEmptyState<FiveMinuteActivityRow>(DATASET_SPECS[1], status),
    daily_activity: createEmptyState<DailyActivityRow>(DATASET_SPECS[2], status),
    monthly_activity: createEmptyState<MonthlyActivityRow>(DATASET_SPECS[3], status),
    top_cards: createEmptyState<TopCardRow>(DATASET_SPECS[4], status),
    confirmed_alerts: createEmptyState<ConfirmedAlertRow>(DATASET_SPECS[5], status),
    benchmark_results: createEmptyState<RawCsvRecord>(DATASET_SPECS[6], status),
  };
}

function isLikelyHtmlFallback(text: string, contentType: string | null): boolean {
  const trimmed = text.trim().toLowerCase();
  if (contentType && contentType.toLowerCase().includes('text/html')) {
    return true;
  }
  return trimmed.startsWith('<!doctype') || trimmed.startsWith('<html') || trimmed.startsWith('<head');
}

function hasRequiredColumns(headers: string[], required: string[]): boolean {
  if (required.length === 0) {
    return headers.length > 0;
  }
  const normalized = new Set(headers.map((h) => h.trim().toLowerCase()));
  return required.every((col) => normalized.has(col.toLowerCase()));
}

function parseDatasetByKey(key: DatasetKey, filename: string, csvText: string, requiredColumns: string[]): DatasetFileState<unknown> {
  const { headers, rows } = parseCsvText(csvText);

  if (headers.length === 0) {
    return {
      key,
      filename,
      status: 'unavailable',
      rows: [],
      headers: [],
      errorMessage: 'CSV file is empty.',
    };
  }

  if (!hasRequiredColumns(headers, requiredColumns)) {
    return {
      key,
      filename,
      status: 'error',
      rows: [],
      headers,
      errorMessage: `Missing expected column(s): ${requiredColumns.join(', ')}`,
    };
  }

  switch (key) {
    case 'dashboard_summary': {
      const mapped: DashboardSummaryRow[] = rows.map((row) => ({
        total_transactions: parseStrictNumber(row.total_transactions, 0),
        confirmed_blocked_card_alerts: parseStrictNumber(row.confirmed_blocked_card_alerts, 0),
        distinct_alerted_cards: parseStrictNumber(row.distinct_alerted_cards, 0),
      }));
      return {
        key,
        filename,
        status: mapped.length > 0 ? 'ready' : 'unavailable',
        rows: mapped,
        headers,
      };
    }

    case 'five_minute_activity': {
      const mapped: FiveMinuteActivityRow[] = rows.map((row) => ({
        window_start: String(row.window_start ?? ''),
        window_end: String(row.window_end ?? ''),
        transaction_count: parseStrictNumber(row.transaction_count, 0),
        alert_count: parseNullableNumber(row.alert_count),
      }));
      return {
        key,
        filename,
        status: mapped.length > 0 ? 'ready' : 'unavailable',
        rows: mapped,
        headers,
      };
    }

    case 'daily_activity': {
      const mapped: DailyActivityRow[] = rows.map((row) => ({
        date: String(row.date ?? ''),
        transaction_count: parseStrictNumber(row.transaction_count, 0),
        alert_count: parseNullableNumber(row.alert_count),
      }));
      return {
        key,
        filename,
        status: mapped.length > 0 ? 'ready' : 'unavailable',
        rows: mapped,
        headers,
      };
    }

    case 'monthly_activity': {
      const mapped: MonthlyActivityRow[] = rows.map((row) => ({
        month_start: String(row.month_start ?? ''),
        transaction_count: parseStrictNumber(row.transaction_count, 0),
        alert_count: parseNullableNumber(row.alert_count),
      }));
      return {
        key,
        filename,
        status: mapped.length > 0 ? 'ready' : 'unavailable',
        rows: mapped,
        headers,
      };
    }

    case 'top_cards': {
      // Preserve card_id strictly as a string
      const mapped: TopCardRow[] = rows.map((row) => ({
        card_id: String(row.card_id ?? ''),
        transaction_count: parseStrictNumber(row.transaction_count, 0),
      }));
      return {
        key,
        filename,
        status: mapped.length > 0 ? 'ready' : 'unavailable',
        rows: mapped,
        headers,
      };
    }

    case 'confirmed_alerts': {
      // Preserve card_id and transaction_id strictly as strings
      const mapped: ConfirmedAlertRow[] = rows.map((row) => ({
        event_time: String(row.event_time ?? ''),
        card_id: String(row.card_id ?? ''),
        transaction_id: String(row.transaction_id ?? ''),
        reason: String(row.reason ?? ''),
        bloom_match: parseNullableBoolean(row.bloom_match),
        bloom_match_raw: String(row.bloom_match ?? ''),
        exact_check:
         row.exact_check?.trim().toUpperCase() === 'BLOCKED'
          ? true
          : row.exact_check?.trim().toUpperCase() === 'UNLISTED'
          ? false
           : null,
        exact_check_raw: String(row.exact_check ?? ''),
      }));
      return {
        key,
        filename,
        status: mapped.length > 0 ? 'ready' : 'unavailable',
        rows: mapped,
        headers,
      };
    }

    case 'benchmark_results': {
      return {
        key,
        filename,
        status: rows.length > 0 ? 'ready' : 'unavailable',
        rows,
        headers,
      };
    }
  }
}

async function fetchSingleDataset(spec: DatasetSpec): Promise<DatasetFileState<unknown>> {
  try {
    const response = await fetch(`/data/${spec.filename}`, { cache: 'no-store' });
    if (!response.ok) {
      return {
        key: spec.key,
        filename: spec.filename,
        status: 'unavailable',
        rows: [],
        headers: [],
      };
    }

    const contentType = response.headers.get('content-type');
    const text = await response.text();
    if (!text.trim() || isLikelyHtmlFallback(text, contentType)) {
      return {
        key: spec.key,
        filename: spec.filename,
        status: 'unavailable',
        rows: [],
        headers: [],
      };
    }

    return parseDatasetByKey(spec.key, spec.filename, text, spec.requiredColumns);
  } catch (error) {
    return {
      key: spec.key,
      filename: spec.filename,
      status: 'error',
      rows: [],
      headers: [],
      errorMessage: error instanceof Error ? error.message : 'Network error reading CSV file.',
    };
  }
}

export async function loadAllDatasetsFromPublic(): Promise<AllDatasets> {
  const results = await Promise.all(DATASET_SPECS.map((spec) => fetchSingleDataset(spec)));
  const next = createInitialDatasets('unavailable');

  for (const result of results) {
    (next as unknown as Record<string, DatasetFileState<unknown>>)[result.key] = result;
  }

  return next;
}

export async function loadDatasetsFromUploadedFiles(
  fileList: FileList,
  current: AllDatasets,
): Promise<AllDatasets> {
  const next: AllDatasets = { ...current };
  const specByFilename = new Map(DATASET_SPECS.map((spec) => [spec.filename.toLowerCase(), spec]));

  for (const file of Array.from(fileList)) {
    const spec = specByFilename.get(file.name.toLowerCase());
    if (!spec) {
      continue;
    }
    try {
      const text = await file.text();
      const parsed = parseDatasetByKey(spec.key, spec.filename, text, spec.requiredColumns);
      (next as unknown as Record<string, DatasetFileState<unknown>>)[spec.key] = parsed;
    } catch (error) {
      (next as unknown as Record<string, DatasetFileState<unknown>>)[spec.key] = {
        key: spec.key,
        filename: spec.filename,
        status: 'error',
        rows: [],
        headers: [],
        errorMessage: error instanceof Error ? error.message : 'Unable to read uploaded file.',
      };
    }
  }

  return next;
}
