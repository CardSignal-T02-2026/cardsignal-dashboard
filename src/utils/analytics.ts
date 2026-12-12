import {
  AllDatasets,
  AnalystFinding,
  BenchmarkMethodMetrics,
  FiveMinuteActivityRow,
  FiveMinuteChartPoint,
  NormalizedBenchmarkData,
  RawCsvRecord,
} from '../types/dashboard';
import { parseNullableNumber, parseUtcDate } from './csvParser';

const integerFormatter = new Intl.NumberFormat('en-US');

export function formatInteger(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }
  return integerFormatter.format(Math.round(value));
}

export function formatDecimal(value: number | null | undefined, decimals = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }
  return value.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatPercent(value: number | null | undefined, decimals = 3): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }
  return `${value.toFixed(decimals)}%`;
}

export function formatUtcTimestamp(raw: string): string {
  const date = parseUtcDate(raw);
  if (!date) {
    return raw || '—';
  }
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(date.getUTCDate()).padStart(2, '0');
  const hh = String(date.getUTCHours()).padStart(2, '0');
  const min = String(date.getUTCMinutes()).padStart(2, '0');
  const sec = String(date.getUTCSeconds()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}:${sec} UTC`;
}

export function formatUtcDateOnly(raw: string): string {
  const date = parseUtcDate(raw);
  if (!date) {
    return raw;
  }
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(date.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function formatUtcMonthOnly(raw: string): string {
  const date = parseUtcDate(raw);
  if (!date) {
    return raw;
  }
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${yyyy}-${mm}`;
}

export function extractAvailableUtcDates(rows: FiveMinuteActivityRow[]): string[] {
  const dates = new Set<string>();
  for (const row of rows) {
    const parsed = parseUtcDate(row.window_start);
    if (parsed) {
      dates.add(formatUtcDateOnly(parsed.toISOString()));
    }
  }
  return Array.from(dates).sort();
}

/**
 * Builds all 288 five-minute UTC windows (00:00 to 23:55) for a selected UTC date.
 * Missing windows are filled with transaction_count = 0, while alert_count remains null
 * so missing alert decisions are never misrepresented as confirmed zero alerts.
 */
export function buildFiveMinuteSeries(
  rows: FiveMinuteActivityRow[],
  selectedUtcDate: string,
): FiveMinuteChartPoint[] {
  if (!selectedUtcDate) {
    return [];
  }

  const bucketMap = new Map<string, FiveMinuteActivityRow>();
  for (const row of rows) {
    const start = parseUtcDate(row.window_start);
    if (!start) {
      continue;
    }
    const day = formatUtcDateOnly(start.toISOString());
    if (day !== selectedUtcDate) {
      continue;
    }
    const hh = String(start.getUTCHours()).padStart(2, '0');
    const mm = String(Math.floor(start.getUTCMinutes() / 5) * 5).padStart(2, '0');
    bucketMap.set(`${hh}:${mm}`, row);
  }

  const baseMidnight = Date.parse(`${selectedUtcDate}T00:00:00Z`);
  if (Number.isNaN(baseMidnight)) {
    return [];
  }

  const points: FiveMinuteChartPoint[] = [];
  for (let slot = 0; slot < 288; slot += 1) {
    const startMs = baseMidnight + slot * 5 * 60 * 1000;
    const endMs = startMs + 5 * 60 * 1000;
    const startDate = new Date(startMs);
    const endDate = new Date(endMs);

    const hh = String(startDate.getUTCHours()).padStart(2, '0');
    const mm = String(startDate.getUTCMinutes()).padStart(2, '0');
    const key = `${hh}:${mm}`;
    const existing = bucketMap.get(key);

    if (existing) {
      points.push({
        window_start_utc: startDate.toISOString().replace('.000Z', 'Z'),
        window_end_utc: endDate.toISOString().replace('.000Z', 'Z'),
        time_label: `${key} UTC`,
        transaction_count: existing.transaction_count,
        alert_count: existing.alert_count,
        is_missing_window: false,
        has_alert_decision: existing.alert_count !== null,
      });
    } else {
      points.push({
        window_start_utc: startDate.toISOString().replace('.000Z', 'Z'),
        window_end_utc: endDate.toISOString().replace('.000Z', 'Z'),
        time_label: `${key} UTC`,
        transaction_count: 0,
        alert_count: null,
        is_missing_window: true,
        has_alert_decision: false,
      });
    }
  }

  return points;
}

function findColumn(headers: string[], candidates: string[]): string | undefined {
  const lowerMap = new Map(headers.map((h) => [h.toLowerCase(), h]));
  for (const candidate of candidates) {
    const match = lowerMap.get(candidate.toLowerCase());
    if (match) {
      return match;
    }
  }
  for (const header of headers) {
    const lower = header.toLowerCase();
    if (candidates.some((c) => lower.includes(c.toLowerCase()))) {
      return header;
    }
  }
  return undefined;
}

function convertToKilobytes(value: number | null, headerName: string): { kb: number | null; unit: string } {
  if (value === null) {
    return { kb: null, unit: 'KB' };
  }
  const lower = headerName.toLowerCase();
  if (lower.includes('byte') && !lower.includes('kb') && !lower.includes('mb')) {
    return { kb: value / 1024, unit: 'KB (from bytes)' };
  }
  if (lower.includes('mb')) {
    return { kb: value * 1024, unit: 'KB (from MB)' };
  }
  return { kb: value, unit: 'KB' };
}

function convertToMilliseconds(value: number | null, headerName: string): { ms: number | null; unit: string } {
  if (value === null) {
    return { ms: null, unit: 'ms' };
  }
  const lower = headerName.toLowerCase();
  if (lower.includes('_us') || lower.includes('micro')) {
    return { ms: value / 1000, unit: 'ms (from µs)' };
  }
  if (lower.includes('_ns') || lower.includes('nano')) {
    return { ms: value / 1_000_000, unit: 'ms (from ns)' };
  }
  if ((lower.includes('_s') || lower.includes('sec')) && !lower.includes('ms')) {
    return { ms: value * 1000, unit: 'ms (from s)' };
  }
  return { ms: value, unit: 'ms' };
}

/**
 * Dynamically adapts benchmark_results.csv whether it uses a long schema
 * (one row per lookup method) or a wide schema (bloom_* vs exact_* columns).
 */
export function normalizeBenchmarkData(
  rawRows: RawCsvRecord[],
  headers: string[],
): NormalizedBenchmarkData {
  if (rawRows.length === 0 || headers.length === 0) {
    return {
      methods: [],
      sample_size: null,
      false_positives: null,
      false_negatives: null,
      raw_headers: headers,
      raw_rows: rawRows,
      schema_mode: 'generic',
    };
  }

  const methodCol = findColumn(headers, [
    'method',
    'lookup_method',
    'implementation',
    'approach',
    'structure',
    'algorithm',
    'engine',
    'type',
    'name',
  ]);

  if (methodCol) {
    const latencyCol = findColumn(headers, [
      'avg_lookup_ns',
      'latency_ms',
      'avg_latency_ms',
      'total_latency_ms',
      'query_time_ms',
      'lookup_time_ms',
      'elapsed_ms',
      'duration_ms',
      'latency',
      'time_ms',
      'time',
    ]);
    const memoryCol = findColumn(headers, [
      'jol_graph_bytes',
      'estimated_memory_kb',
      'memory_kb',
      'memory_bytes',
      'estimated_memory_bytes',
      'memory_mb',
      'estimated_memory',
      'memory',
    ]);
    const sampleCol = findColumn(headers, [
      'sample_size',
      'samples',
      'num_queries',
      'queries',
      'transactions_tested',
      'total_lookups',
    ]);
    const fpCol = findColumn(headers, ['false_positives', 'fp_count', 'fp']);
    const fnCol = findColumn(headers, ['false_negatives', 'fn_count', 'fn']);
    const fprCol = findColumn(headers, ['observed_fpr', 'false_positive_rate', 'fpr', 'fp_rate']);

    const methods: BenchmarkMethodMetrics[] = rawRows.map((row) => {
      const rawLat = latencyCol ? parseNullableNumber(row[latencyCol]) : null;
      const latConverted = convertToMilliseconds(rawLat, latencyCol ?? '');
      const rawMem = memoryCol ? parseNullableNumber(row[memoryCol]) : null;
      const memConverted = convertToKilobytes(rawMem, memoryCol ?? '');

      const positive = parseNullableNumber(row.positive_lookups);
      const negative = parseNullableNumber(row.negative_lookups);

      return {
        method: row[methodCol] || 'Unnamed Method',
        latency_ms: latConverted.ms,
        latency_unit: latConverted.unit,
        estimated_memory_kb: memConverted.kb,
        memory_unit: memConverted.unit,
        sample_size: sampleCol
          ? parseNullableNumber(row[sampleCol])
          : positive !== null && negative !== null ? positive + negative : null,
        false_positives: fpCol ? parseNullableNumber(row[fpCol]) : null,
        false_negatives: fnCol ? parseNullableNumber(row[fnCol]) : null,
        false_positive_rate: fprCol ? parseNullableNumber(row[fprCol]) : null,
      };
    });

    const totalSample = methods.reduce<number | null>(
      (acc, m) => (m.sample_size !== null ? Math.max(acc ?? 0, m.sample_size) : acc),
      null,
    );
    const bloomLike = methods.find((m) => m.method.toLowerCase().includes('bloom')) ?? methods[0];

    return {
      methods,
      sample_size: totalSample,
      false_positives: bloomLike?.false_positives ?? null,
      false_negatives: bloomLike?.false_negatives ?? null,
      raw_headers: headers,
      raw_rows: rawRows,
      schema_mode: 'long',
    };
  }

  // Wide schema fallback: e.g. bloom_latency_ms, exact_latency_ms, bloom_memory_kb, exact_memory_kb
  const first = rawRows[0];
  const bloomLatCol = findColumn(headers, ['bloom_latency', 'bloom_time', 'bloom_ms', 'bloom_duration']);
  const exactLatCol = findColumn(headers, ['exact_latency', 'exact_time', 'exact_ms', 'exact_duration']);
  const bloomMemCol = findColumn(headers, ['bloom_memory', 'bloom_mem', 'bloom_kb', 'bloom_bytes']);
  const exactMemCol = findColumn(headers, ['exact_memory', 'exact_mem', 'exact_kb', 'exact_bytes']);
  const sampleCol = findColumn(headers, ['sample_size', 'samples', 'num_queries', 'total_lookups']);
  const fpCol = findColumn(headers, ['false_positives', 'fp_count', 'fp']);
  const fnCol = findColumn(headers, ['false_negatives', 'fn_count', 'fn']);
  const fprCol = findColumn(headers, ['false_positive_rate', 'fpr', 'fp_rate']);

  if (bloomLatCol || exactLatCol || bloomMemCol || exactMemCol) {
    const sampleSize = sampleCol ? parseNullableNumber(first[sampleCol]) : null;
    const fp = fpCol ? parseNullableNumber(first[fpCol]) : null;
    const fn = fnCol ? parseNullableNumber(first[fnCol]) : null;
    const fpr = fprCol ? parseNullableNumber(first[fprCol]) : null;

    const bloomLat = convertToMilliseconds(
      bloomLatCol ? parseNullableNumber(first[bloomLatCol]) : null,
      bloomLatCol ?? '',
    );
    const exactLat = convertToMilliseconds(
      exactLatCol ? parseNullableNumber(first[exactLatCol]) : null,
      exactLatCol ?? '',
    );
    const bloomMem = convertToKilobytes(
      bloomMemCol ? parseNullableNumber(first[bloomMemCol]) : null,
      bloomMemCol ?? '',
    );
    const exactMem = convertToKilobytes(
      exactMemCol ? parseNullableNumber(first[exactMemCol]) : null,
      exactMemCol ?? '',
    );

    const methods: BenchmarkMethodMetrics[] = [
      {
        method: 'Bloom Filter',
        latency_ms: bloomLat.ms,
        latency_unit: bloomLat.unit,
        estimated_memory_kb: bloomMem.kb,
        memory_unit: bloomMem.unit,
        sample_size: sampleSize,
        false_positives: fp,
        false_negatives: fn,
        false_positive_rate: fpr,
      },
      {
        method: 'Exact Lookup',
        latency_ms: exactLat.ms,
        latency_unit: exactLat.unit,
        estimated_memory_kb: exactMem.kb,
        memory_unit: exactMem.unit,
        sample_size: sampleSize,
        false_positives: 0,
        false_negatives: 0,
        false_positive_rate: 0,
      },
    ];

    return {
      methods,
      sample_size: sampleSize,
      false_positives: fp,
      false_negatives: fn,
      raw_headers: headers,
      raw_rows: rawRows,
      schema_mode: 'wide',
    };
  }

  return {
    methods: [],
    sample_size: null,
    false_positives: null,
    false_negatives: null,
    raw_headers: headers,
    raw_rows: rawRows,
    schema_mode: 'generic',
  };
}

export function computeAnalystFindings(datasets: AllDatasets): AnalystFinding[] {
  const findings: AnalystFinding[] = [];

  // 1. Summary alert rate & card concentration
  const summary = datasets.dashboard_summary.rows[0];
  if (summary && summary.total_transactions > 0) {
    const ratePct = (summary.confirmed_blocked_card_alerts / summary.total_transactions) * 100;
    const alertsPerCard =
      summary.distinct_alerted_cards > 0
        ? summary.confirmed_blocked_card_alerts / summary.distinct_alerted_cards
        : 0;

    findings.push({
      id: 'summary-rate',
      category: 'Alert Concentration',
      title: 'Confirmed Blocked-Card Alert Rate',
      detail: `${formatInteger(summary.confirmed_blocked_card_alerts)} confirmed alerts occurred across ${formatInteger(summary.distinct_alerted_cards)} distinct card(s) out of ${formatInteger(summary.total_transactions)} replayed transactions (avg ${formatDecimal(alertsPerCard, 1)} alerts per alerted card).`,
      metricValue: formatPercent(ratePct, 3),
      sourceFile: 'dashboard_summary.csv',
    });
  }

  // 2. Peak daily volume
  if (datasets.daily_activity.rows.length > 0) {
    let peakDay = datasets.daily_activity.rows[0];
    let totalDailyTx = 0;
    for (const day of datasets.daily_activity.rows) {
      totalDailyTx += day.transaction_count;
      if (day.transaction_count > peakDay.transaction_count) {
        peakDay = day;
      }
    }
    const sharePct = totalDailyTx > 0 ? (peakDay.transaction_count / totalDailyTx) * 100 : 0;
    findings.push({
      id: 'peak-day',
      category: 'Daily Volume',
      title: `Peak Replay Day: ${formatUtcDateOnly(peakDay.date)}`,
      detail: `Highest daily throughput recorded ${formatInteger(peakDay.transaction_count)} transactions (${formatDecimal(sharePct, 3)}% of total replay volume)${peakDay.alert_count !== null ? ` with ${formatInteger(peakDay.alert_count)} confirmed alerts` : ''}.`,
      metricValue: `${formatInteger(peakDay.transaction_count)} tx`,
      sourceFile: 'daily_activity.csv',
    });
  }

  // 3. Peak 5-minute UTC window
  if (datasets.five_minute_activity.rows.length > 0) {
    let peakWindow = datasets.five_minute_activity.rows[0];
    for (const row of datasets.five_minute_activity.rows) {
      if (row.transaction_count > peakWindow.transaction_count) {
        peakWindow = row;
      }
    }
    findings.push({
      id: 'peak-5m',
      category: 'Intraday Spike',
      title: 'Peak 5-Minute UTC Window',
      detail: `Window starting ${formatUtcTimestamp(peakWindow.window_start)} processed the highest burst of ${formatInteger(peakWindow.transaction_count)} transactions across ${formatInteger(datasets.five_minute_activity.rows.length)} recorded windows.`,
      metricValue: `${formatInteger(peakWindow.transaction_count)} tx / 5m`,
      sourceFile: 'five_minute_activity.csv',
    });
  }

  // 4. Top active card concentration
  if (datasets.top_cards.rows.length > 0) {
    const sorted = [...datasets.top_cards.rows].sort(
      (a, b) => b.transaction_count - a.transaction_count,
    );
    const topCard = sorted[0];
    const top10Sum = sorted.slice(0, 10).reduce((sum, item) => sum + item.transaction_count, 0);
    const totalTx = summary?.total_transactions ?? 0;
    const top10Share = totalTx > 0 ? (top10Sum / totalTx) * 100 : null;

    findings.push({
      id: 'top-card',
      category: 'Card Concentration',
      title: `Most Active Card: ${topCard.card_id}`,
      detail: `Top card accounts for ${formatInteger(topCard.transaction_count)} transactions.${top10Share !== null ? ` The top ${Math.min(10, sorted.length)} cards represent ${formatDecimal(top10Share, 2)}% of total replayed traffic.` : ''}`,
      metricValue: `${formatInteger(topCard.transaction_count)} tx`,
      sourceFile: 'top_cards.csv',
    });
  }

  // 5. Confirmed alerts verification & dominant reason
  if (datasets.confirmed_alerts.rows.length > 0) {
    const reasonCounts = new Map<string, number>();
    let bothTrueCount = 0;
    for (const alert of datasets.confirmed_alerts.rows) {
      const reason = alert.reason || 'Unspecified';
      reasonCounts.set(reason, (reasonCounts.get(reason) ?? 0) + 1);
      if (alert.bloom_match === true && alert.exact_check === true) {
        bothTrueCount += 1;
      }
    }
    const topReason = Array.from(reasonCounts.entries()).sort((a, b) => b[1] - a[1])[0];
    findings.push({
      id: 'alert-verification',
      category: 'Alert Verification',
      title: 'Bloom + Exact Dual Verification',
      detail: `${formatInteger(bothTrueCount)} of ${formatInteger(datasets.confirmed_alerts.rows.length)} logged alert events matched both Bloom pre-screening and exact lookup. Top trigger reason: "${topReason?.[0] ?? 'N/A'}" (${formatInteger(topReason?.[1] ?? 0)} alerts).`,
      metricValue: `${formatInteger(bothTrueCount)} / ${formatInteger(datasets.confirmed_alerts.rows.length)}`,
      sourceFile: 'confirmed_alerts.csv',
    });
  }

  // 6. Benchmark comparison finding
  if (datasets.benchmark_results.rows.length > 0) {
    const normalized = normalizeBenchmarkData(
      datasets.benchmark_results.rows,
      datasets.benchmark_results.headers,
    );
    const bloom = normalized.methods.find((m) => m.method.toLowerCase().includes('bloom'));
    const exact = normalized.methods.find((m) => m.method.toLowerCase().includes('exact'));
    if (bloom && exact && bloom.latency_ms && exact.latency_ms && bloom.latency_ms > 0 && exact.latency_ms > 0) {
      const ratio = bloom.latency_ms / exact.latency_ms;
      const comparison = ratio > 1
        ? `Bloom has ${formatDecimal(ratio, 2)}x the lookup latency of the exact set`
        : ratio < 1
          ? `Bloom has ${formatDecimal(1 / ratio, 2)}x lower lookup latency than the exact set`
          : 'Both methods have equal lookup latency';
      const memSavings =
        bloom.estimated_memory_kb !== null &&
        exact.estimated_memory_kb !== null &&
        exact.estimated_memory_kb > 0
          ? ((exact.estimated_memory_kb - bloom.estimated_memory_kb) / exact.estimated_memory_kb) * 100
          : null;

      findings.push({
        id: 'benchmark-speedup',
        category: 'Algorithm Benchmark',
        title: 'Bloom Filter vs Exact Lookup Efficiency',
        detail: `${comparison} (${formatDecimal(bloom.latency_ms * 1_000_000, 2)} ns vs ${formatDecimal(exact.latency_ms * 1_000_000, 2)} ns per lookup).${memSavings !== null ? ` Bloom uses ${formatDecimal(Math.abs(memSavings), 2)}% ${memSavings >= 0 ? 'less' : 'more'} measured object-graph memory.` : ''} Bloom recorded ${formatInteger(normalized.false_positives)} false positives and ${formatInteger(normalized.false_negatives)} false negatives in this benchmark.`,
        metricValue: `${formatDecimal(ratio, 2)}x Bloom / Exact latency`,
        sourceFile: 'benchmark_results.csv',
      });
    }
  }

  return findings;
}
