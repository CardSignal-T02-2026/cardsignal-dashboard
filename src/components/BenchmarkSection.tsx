import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AllDatasets } from '../types/dashboard';
import {
  formatDecimal,
  formatInteger,
  normalizeBenchmarkData,
} from '../utils/analytics';
import { ChartFooter } from './ChartFooter';
import { PanelStateGuard } from './DatasetStateView';

interface BenchmarkSectionProps {
  datasets: AllDatasets;
  onReload: () => void;
  onTriggerUpload: () => void;
}

interface MetricTooltipProps {
  active?: boolean;
  unit: string;
  decimals?: number;
  payload?: Array<{
    name?: string;
    value?: number;
    payload?: {
      method: string;
    };
  }>;
}

function BenchmarkMetricTooltip({ active, payload, unit, decimals = 3 }: MetricTooltipProps) {
  if (!active || !payload || payload.length === 0 || !payload[0].payload) {
    return null;
  }
  const entry = payload[0];
  return (
    <div className="chart-tooltip">
      <p className="chart-tooltip-title">{entry.payload?.method}</p>
      <div className="chart-tooltip-row">
        <span className="chart-tooltip-label">{entry.name || 'Value'}</span>
        <span className="chart-tooltip-val is-teal">
          {formatDecimal(entry.value, decimals)} {unit}
        </span>
      </div>
    </div>
  );
}

export function BenchmarkSection({
  datasets,
  onReload,
  onTriggerUpload,
}: BenchmarkSectionProps) {
  const benchmarkState = datasets.benchmark_results;

  const normalized = useMemo(
    () => normalizeBenchmarkData(benchmarkState.rows, benchmarkState.headers),
    [benchmarkState.rows, benchmarkState.headers],
  );

  const latencyRows = useMemo(
    () =>
      normalized.methods
        .filter((m) => m.latency_ms !== null)
        .map((m) => ({
          method: m.method,
          latency_ns: (m.latency_ms as number) * 1_000_000,
          isBloom: m.method.toLowerCase().includes('bloom'),
        })),
    [normalized.methods],
  );

  const memoryRows = useMemo(
    () =>
      normalized.methods
        .filter((m) => m.estimated_memory_kb !== null)
        .map((m) => ({
          method: m.method,
          memory_bytes: (m.estimated_memory_kb as number) * 1024,
          isBloom: m.method.toLowerCase().includes('bloom'),
        })),
    [normalized.methods],
  );

  const errorCountRows = useMemo(() => {
    const items: Array<{ metric: string; count: number; isAlert: boolean }> = [];
    if (normalized.false_positives !== null) {
      items.push({
        metric: 'False Positives',
        count: normalized.false_positives,
        isAlert: true,
      });
    }
    if (normalized.false_negatives !== null) {
      items.push({
        metric: 'False Negatives',
        count: normalized.false_negatives,
        isAlert: false,
      });
    }
    return items;
  }, [normalized.false_positives, normalized.false_negatives]);

  const bloomMethod = normalized.methods.find((m) => m.method.toLowerCase().includes('bloom'));
  const exactMethod = normalized.methods.find((m) => m.method.toLowerCase().includes('exact'));
  const bloomRaw = normalized.raw_rows.find((row) => row.method?.toLowerCase().includes('bloom'));
  const rounds = bloomRaw?.lookup_rounds;
  const latencyRatio =
    bloomMethod?.latency_ms && exactMethod?.latency_ms && exactMethod.latency_ms > 0
      ? bloomMethod.latency_ms / exactMethod.latency_ms
      : null;

  return (
    <div className="section-stack">
      <PanelStateGuard
        status={benchmarkState.status}
        filename={benchmarkState.filename}
        errorMessage={benchmarkState.errorMessage}
        emptyTitle="Benchmark dataset unavailable"
        emptyDescription="Place benchmark_results.csv inside public/data/ to inspect Bloom filter vs exact lookup latency, memory footprint, sample size, false positives, and false negatives."
        onReload={onReload}
        onTriggerUpload={onTriggerUpload}
      >
        {/* Benchmark KPI Strip */}
        <section className="kpi-grid" aria-label="Benchmark key metrics">
          <article className="kpi-card">
            <span className="kpi-label">Lookups per Round</span>
            <span className="kpi-value is-teal">{formatInteger(normalized.sample_size)}</span>
            <span className="kpi-subtext">Positive + negative samples per round{rounds ? ` · ${rounds} rounds` : ''}</span>
          </article>

          <article className="kpi-card">
            <span className="kpi-label">False Positives</span>
            <span className="kpi-value is-orange">
              {formatInteger(normalized.false_positives)}
            </span>
            <span className="kpi-subtext">Bloom pre-screen hits cleared by exact check</span>
          </article>

          <article className="kpi-card">
            <span className="kpi-label">False Negatives</span>
            <span className="kpi-value is-teal">{formatInteger(normalized.false_negatives)}</span>
            <span className="kpi-subtext">Missed blocked cards in this benchmark</span>
          </article>

          <article className="kpi-card">
            <span className="kpi-label">Bloom / Exact Latency</span>
            <span className="kpi-value">
              {latencyRatio !== null ? `${formatDecimal(latencyRatio, 2)}x` : '—'}
            </span>
            <span className="kpi-subtext">Bloom latency / exact latency (above 1 means slower)</span>
          </article>
        </section>

        {/* Latency & Memory Charts */}
        <section className="chart-grid-two" aria-label="Latency and memory benchmark charts">
          <article className="panel">
            <div className="panel-header">
              <div>
                <h2 className="panel-title">Average Lookup Latency (ns/lookup)</h2>
                <p className="panel-subtitle">
                  Average lookup time per operation · lower is better
                </p>
              </div>
            </div>

            {latencyRows.length === 0 ? (
              <div className="state-box">
                <h3 className="state-title">No latency columns detected</h3>
                <p className="state-description">
                  Detected headers: <span className="mono">{normalized.raw_headers.join(', ')}</span>
                </p>
              </div>
            ) : (
              <div className="chart-box">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={latencyRows} margin={{ top: 12, right: 20, left: 0, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                    <XAxis
                      dataKey="method"
                      stroke="#64748b"
                      tick={{ fill: '#cbd5e1', fontSize: 12 }}
                    />
                    <YAxis
                      stroke="#64748b"
                      tick={{ fill: '#94a3b8', fontSize: 11 }}
                      tickFormatter={(val: number) => formatDecimal(val, 2)}
                    />
                    <Tooltip
                      content={<BenchmarkMetricTooltip unit="ns/lookup" decimals={2} />}
                    />
                    <Bar dataKey="latency_ns" name="Latency" radius={[4, 4, 0, 0]} maxBarSize={76}>
                      {latencyRows.map((entry) => (
                        <Cell
                          key={entry.method}
                          fill={entry.isBloom ? '#14b8a6' : '#60a5fa'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}

            <ChartFooter
              sourceFile="benchmark_results.csv"
              explanation="Average time per lookup in nanoseconds, from avg_lookup_ns. Lower is better. This measures each lookup structure, not the entire fraud detection pipeline."
            />
          </article>

          <article className="panel">
            <div className="panel-header">
              <div>
                <h2 className="panel-title">Object-Graph Memory (bytes)</h2>
                <p className="panel-subtitle">
                  Measured structure footprint using JOL · lower is better
                </p>
              </div>
            </div>

            {memoryRows.length === 0 ? (
              <div className="state-box">
                <h3 className="state-title">No memory columns detected</h3>
                <p className="state-description">
                  Detected headers: <span className="mono">{normalized.raw_headers.join(', ')}</span>
                </p>
              </div>
            ) : (
              <div className="chart-box">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={memoryRows} margin={{ top: 12, right: 20, left: 0, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                    <XAxis
                      dataKey="method"
                      stroke="#64748b"
                      tick={{ fill: '#cbd5e1', fontSize: 12 }}
                    />
                    <YAxis
                      stroke="#64748b"
                      tick={{ fill: '#94a3b8', fontSize: 11 }}
                      tickFormatter={(val: number) => formatInteger(val)}
                    />
                    <Tooltip
                      content={<BenchmarkMetricTooltip unit="bytes" decimals={0} />}
                    />
                    <Bar
                      dataKey="memory_bytes"
                      name="Object-Graph Memory"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={76}
                    >
                      {memoryRows.map((entry) => (
                        <Cell
                          key={entry.method}
                          fill={entry.isBloom ? '#2dd4bf' : '#60a5fa'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}

            <ChartFooter
              sourceFile="benchmark_results.csv"
              explanation="Measured object-graph size in bytes from jol_graph_bytes. This compares the individual structures, not the combined Bloom-plus-exact pipeline."
            />
          </article>
        </section>

        {/* False Positives / False Negatives & Raw Schema Table */}
        <section className="chart-grid-two" aria-label="Error rates and raw benchmark rows">
          <article className="panel">
            <div className="panel-header">
              <div>
                <h2 className="panel-title">False Positives vs False Negatives</h2>
                <p className="panel-subtitle">
                  Bloom results across {formatInteger(normalized.sample_size)} lookup samples
                  {bloomRaw?.observed_fpr && Number.isFinite(Number(bloomRaw.observed_fpr))
                    ? ` · Observed FPR: ${formatDecimal(Number(bloomRaw.observed_fpr) * 100, 3)}%`
                    : ''}
                </p>
              </div>
            </div>

            {errorCountRows.length === 0 ? (
              <div className="state-box">
                <h3 className="state-title">No false positive / negative counts detected</h3>
                <p className="state-description">
                  Provide columns such as <span className="mono">false_positives</span> and{' '}
                  <span className="mono">false_negatives</span> in benchmark_results.csv to plot
                  error counts.
                </p>
              </div>
            ) : (
              <div className="chart-box">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={errorCountRows}
                    margin={{ top: 12, right: 20, left: 0, bottom: 8 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                    <XAxis
                      dataKey="metric"
                      stroke="#64748b"
                      tick={{ fill: '#cbd5e1', fontSize: 12 }}
                    />
                    <YAxis
                      stroke="#64748b"
                      tick={{ fill: '#94a3b8', fontSize: 11 }}
                      allowDecimals={false}
                    />
                    <Tooltip
                      formatter={(value) => [
                        formatInteger(typeof value === 'number' ? value : Number(value)),
                        'Count',
                      ]}
                      contentStyle={{
                        backgroundColor: '#091120',
                        borderColor: 'rgba(148,163,184,0.28)',
                        color: '#f1f5f9',
                      }}
                    />
                    <Bar dataKey="count" name="Occurrences" radius={[4, 4, 0, 0]} maxBarSize={76}>
                      {errorCountRows.map((entry) => (
                        <Cell
                          key={entry.metric}
                          fill={entry.isAlert ? '#f97316' : '#14b8a6'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}

            <ChartFooter
              sourceFile="benchmark_results.csv"
              explanation="False positives are unlisted cards reported as possible matches; exact lookup can reject them. False negatives are blocked cards missed by the filter. Counts are from the saved benchmark, not replay alert totals."
            />
          </article>

          <article className="panel">
            <div className="panel-header">
              <div>
                <h2 className="panel-title">Verified CSV Benchmark Schema & Rows</h2>
                <p className="panel-subtitle">
                  Direct inspection of columns present in benchmark_results.csv ({normalized.schema_mode}{' '}
                  adapter)
                </p>
              </div>
            </div>

            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    {normalized.raw_headers.map((header) => (
                      <th key={header} className="mono">
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {normalized.raw_rows.map((row, rowIdx) => (
                    <tr key={rowIdx}>
                      {normalized.raw_headers.map((header) => (
                        <td key={header} className="mono">
                          {row[header] || '—'}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ChartFooter
              sourceFile="benchmark_results.csv"
              explanation="Raw tabular view of benchmark_results.csv after schema inspection, ensuring full transparency between the source file and rendered charts."
            />
          </article>
        </section>
      </PanelStateGuard>
    </div>
  );
}
