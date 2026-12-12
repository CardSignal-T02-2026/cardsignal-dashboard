import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AllDatasets, SectionId } from '../types/dashboard';
import {
  computeAnalystFindings,
  formatInteger,
  formatPercent,
  formatUtcDateOnly,
} from '../utils/analytics';
import { DATASET_SPECS } from '../utils/dataLoader';
import { ChartFooter } from './ChartFooter';
import { PanelStateGuard } from './DatasetStateView';

interface OverviewSectionProps {
  datasets: AllDatasets;
  onNavigate: (section: SectionId) => void;
  onReload: () => void;
  onTriggerUpload: () => void;
}

interface DailyTooltipProps {
  active?: boolean;
  payload?: Array<{
    dataKey?: string;
    value?: number | null;
    payload?: {
      dateLabel: string;
      transaction_count: number;
      alert_count: number | null;
    };
  }>;
}

function DailyOverviewTooltip({ active, payload }: DailyTooltipProps) {
  if (!active || !payload || payload.length === 0 || !payload[0].payload) {
    return null;
  }
  const row = payload[0].payload;
  return (
    <div className="chart-tooltip">
      <p className="chart-tooltip-title">{row.dateLabel} (UTC)</p>
      <div className="chart-tooltip-row">
        <span className="chart-tooltip-label">Transactions</span>
        <span className="chart-tooltip-val is-teal">{formatInteger(row.transaction_count)}</span>
      </div>
      <div className="chart-tooltip-row">
        <span className="chart-tooltip-label">Confirmed Alerts</span>
        {row.alert_count === null ? (
          <span className="chart-tooltip-val is-muted">No decision recorded</span>
        ) : (
          <span className="chart-tooltip-val is-orange">{formatInteger(row.alert_count)}</span>
        )}
      </div>
    </div>
  );
}

interface CardTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload?: {
      card_id: string;
      transaction_count: number;
    };
  }>;
}

function TopCardTooltip({ active, payload }: CardTooltipProps) {
  if (!active || !payload || payload.length === 0 || !payload[0].payload) {
    return null;
  }
  const row = payload[0].payload;
  return (
    <div className="chart-tooltip">
      <p className="chart-tooltip-title">Card {row.card_id}</p>
      <div className="chart-tooltip-row">
        <span className="chart-tooltip-label">Transactions</span>
        <span className="chart-tooltip-val is-teal">{formatInteger(row.transaction_count)}</span>
      </div>
    </div>
  );
}

export function OverviewSection({
  datasets,
  onNavigate,
  onReload,
  onTriggerUpload,
}: OverviewSectionProps) {
  const summaryState = datasets.dashboard_summary;
  const summary = summaryState.rows[0];

  const totalTransactions = summary ? summary.total_transactions : null;
  const confirmedAlerts = summary ? summary.confirmed_blocked_card_alerts : null;
  const distinctCards = summary ? summary.distinct_alerted_cards : null;
  const alertRatePct =
    summary && summary.total_transactions > 0
      ? (summary.confirmed_blocked_card_alerts / summary.total_transactions) * 100
      : null;

  const findings = computeAnalystFindings(datasets);

  const dailyData = datasets.daily_activity.rows
  .slice(-90)
  .map((row) => ({
    ...row,
    dateLabel: formatUtcDateOnly(row.date),
  }));
  const topTenCards = [...datasets.top_cards.rows]
    .sort((a, b) => b.transaction_count - a.transaction_count)
    .slice(0, 10);

  return (
    <div className="section-stack">
      {/* KPI Strip */}
      <PanelStateGuard
        status={summaryState.status}
        filename={summaryState.filename}
        errorMessage={summaryState.errorMessage}
        emptyTitle="Summary KPI dataset unavailable"
        emptyDescription="Place dashboard_summary.csv in public/data/ to display replay totals and confirmed alert rates."
        onReload={onReload}
        onTriggerUpload={onTriggerUpload}
      >
        <section className="kpi-grid" aria-label="Key performance metrics">
          <article className="kpi-card">
            <span className="kpi-label">Total Transactions</span>
            <span className="kpi-value is-teal">{formatInteger(totalTransactions)}</span>
            <span className="kpi-subtext">Historical batch replay volume · dashboard_summary.csv</span>
          </article>

          <article className="kpi-card">
            <span className="kpi-label">Confirmed Blocked-Card Alerts</span>
            <span className="kpi-value is-orange">{formatInteger(confirmedAlerts)}</span>
            <span className="kpi-subtext">Exact-verified blocked card matches</span>
          </article>

          <article className="kpi-card">
            <span className="kpi-label">Distinct Alerted Cards</span>
            <span className="kpi-value">{formatInteger(distinctCards)}</span>
            <span className="kpi-subtext">Unique card IDs flagged in replay</span>
          </article>

          <article className="kpi-card">
            <span className="kpi-label">Confirmed Alert Rate</span>
            <span className="kpi-value is-orange">{formatPercent(alertRatePct, 3)}</span>
            <span className="kpi-subtext">Confirmed alerts / total transactions</span>
          </article>
        </section>
      </PanelStateGuard>

      {/* Overview Snapshot Charts */}
      <section className="chart-grid-two" aria-label="Overview activity snapshots">
        <PanelStateGuard
          status={datasets.daily_activity.status}
          filename={datasets.daily_activity.filename}
          errorMessage={datasets.daily_activity.errorMessage}
          onReload={onReload}
          onTriggerUpload={onTriggerUpload}
        >
          <article className="panel">
            <div className="panel-header">
              <div>
                <h2 className="panel-title">Daily Replay Volume & Confirmed Alerts</h2>
                <p className="panel-subtitle">Last 90 recorded UTC dates in the historical replay</p>
              </div>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => onNavigate('activity')}
              >
                Explore 5-Min Windows
              </button>
            </div>

            <div className="chart-box">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={dailyData} margin={{ top: 10, right: 16, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                  <XAxis
                    dataKey="dateLabel"
                    stroke="#64748b"
                    tick={{ fill: '#94a3b8', fontSize: 11 }}
                  />
                  <YAxis
                    yAxisId="tx"
                    stroke="#64748b"
                    tick={{ fill: '#94a3b8', fontSize: 11 }}
                    tickFormatter={(val: number) => formatInteger(val)}
                  />
                  <YAxis
                    yAxisId="alerts"
                    orientation="right"
                    stroke="#f97316"
                    tick={{ fill: '#fb923c', fontSize: 11 }}
                    allowDecimals={false}
                  />
                  <Tooltip content={<DailyOverviewTooltip />} />
                  <Bar
                    yAxisId="tx"
                    dataKey="transaction_count"
                    name="Transactions"
                    fill="#14b8a6"
                    radius={[3, 3, 0, 0]}
                  />
                  <Line
                    yAxisId="alerts"
                    type="monotone"
                    dataKey="alert_count"
                    name="Confirmed Alerts"
                    stroke="#f97316"
                    strokeWidth={2}
                    dot={false}
                    isAnimationActive={false}
                    connectNulls={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>

            <ChartFooter
              sourceFile="daily_activity.csv"
              explanation="Left axis shows total replayed transactions per UTC date; right orange axis shows confirmed blocked-card alerts without interpolating missing alert decisions."
            />
          </article>
        </PanelStateGuard>

        <PanelStateGuard
          status={datasets.top_cards.status}
          filename={datasets.top_cards.filename}
          errorMessage={datasets.top_cards.errorMessage}
          onReload={onReload}
          onTriggerUpload={onTriggerUpload}
        >
          <article className="panel">
            <div className="panel-header">
              <div>
                <h2 className="panel-title">Ten Most Active Cards</h2>
                <p className="panel-subtitle">Card identifiers preserved verbatim as strings</p>
              </div>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => onNavigate('alerts')}
              >
                Inspect Alerts
              </button>
            </div>

            <div className="chart-box">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={topTenCards}
                  layout="vertical"
                  margin={{ top: 6, right: 20, left: 20, bottom: 6 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                  <XAxis
                    type="number"
                    stroke="#64748b"
                    tick={{ fill: '#94a3b8', fontSize: 11 }}
                    tickFormatter={(val: number) => formatInteger(val)}
                  />
                  <YAxis
                    type="category"
                    dataKey="card_id"
                    width={132}
                    stroke="#64748b"
                    tick={{ fill: '#cbd5e1', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                  />
                  <Tooltip content={<TopCardTooltip />} />
                  <Bar
                    dataKey="transaction_count"
                    name="Transactions"
                    fill="#2dd4bf"
                    radius={[0, 3, 3, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <ChartFooter
              sourceFile="top_cards.csv"
              explanation="Horizontal ranking of the 10 highest-volume card IDs in the historical replay. Card IDs remain string values to prevent numeric truncation or leading-zero loss."
            />
          </article>
        </PanelStateGuard>
      </section>

      {/* Analyst Findings calculated from actual data */}
      <section className="panel" aria-label="Analyst findings">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Analyst Findings</h2>
            <p className="panel-subtitle">
              Computed dynamically from loaded CSV records — zero hardcoded metrics
            </p>
          </div>
        </div>

        {findings.length === 0 ? (
          <div className="state-box">
            <h3 className="state-title">No findings available yet</h3>
            <p className="state-description">
              Load one or more CSV datasets from public/data/ or your local machine to calculate
              replay statistics, peak windows, alert verification rates, and Bloom benchmark ratios.
            </p>
          </div>
        ) : (
          <div className="findings-grid">
            {findings.map((finding) => (
              <article key={finding.id} className="finding-item">
                <div className="finding-top">
                  <span className="finding-category">{finding.category}</span>
                  <span className="finding-metric">{finding.metricValue}</span>
                </div>
                <h3 className="finding-title">{finding.title}</h3>
                <p className="finding-detail">{finding.detail}</p>
                <div className="finding-source">Derived from public/data/{finding.sourceFile}</div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* CSV Source Inventory */}
      <section className="panel" aria-label="Dataset inventory">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">CSV Dataset Inventory (public/data)</h2>
            <p className="panel-subtitle">
              Live status of each expected historical replay file and row count
            </p>
          </div>
          <div className="panel-actions">
            <button type="button" className="btn btn-secondary" onClick={onReload}>
              Reload public/data
            </button>
            <button type="button" className="btn btn-primary" onClick={onTriggerUpload}>
              Load Local CSV Files
            </button>
          </div>
        </div>

        <div className="table-scroll">
          <table className="file-checklist">
            <thead>
              <tr>
                <th>Filename</th>
                <th>Purpose</th>
                <th>Status</th>
                <th className="th-numeric">Rows Loaded</th>
              </tr>
            </thead>
            <tbody>
              {DATASET_SPECS.map((spec) => {
                const state = datasets[spec.key];
                return (
                  <tr key={spec.key}>
                    <td className="mono">{spec.filename}</td>
                    <td>{spec.description}</td>
                    <td>
                      {state.status === 'ready' && (
                        <span className="status-text-positive">Loaded</span>
                      )}
                      {state.status === 'loading' && (
                        <span className="status-text-muted">Loading...</span>
                      )}
                      {state.status === 'unavailable' && (
                        <span className="status-text-alert">Unavailable</span>
                      )}
                      {state.status === 'error' && (
                        <span className="status-text-alert">Schema Error</span>
                      )}
                    </td>
                    <td className="td-numeric mono">
                      {state.status === 'ready' ? formatInteger(state.rows.length) : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
