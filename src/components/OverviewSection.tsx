import { useEffect, useMemo, useState } from 'react';
import type { PointerEvent } from 'react';
import {
  Bar,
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

function MetricIcon({ kind }: { kind: 'transactions' | 'shield' | 'card' | 'rate' }) {
  return <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {kind === 'transactions' && <><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>}
    {kind === 'shield' && <><path d="M12 3 4 6v6c0 5 8 9 8 9s8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/></>}
    {kind === 'card' && <><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 10h18M7 15h4"/></>}
    {kind === 'rate' && <><path d="m5 19 14-14"/><circle cx="7" cy="7" r="3"/><circle cx="17" cy="17" r="3"/></>}
  </svg>;
}

// Visual-only pointer interaction: no React renders or data updates on mouse movement.
function tiltCards(event: PointerEvent<HTMLDivElement>) {
  if (event.pointerType === 'touch' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const element = event.currentTarget;
  const bounds = element.getBoundingClientRect();
  const x = Math.max(-1, Math.min(1, (event.clientX - bounds.left) / bounds.width * 2 - 1));
  const y = Math.max(-1, Math.min(1, (event.clientY - bounds.top) / bounds.height * 2 - 1));
  element.style.setProperty('--tilt-x', `${-y * 12}deg`);
  element.style.setProperty('--tilt-y', `${x * 16}deg`);
  element.style.setProperty('--light-x', `${50 + x * 40}%`);
  element.style.setProperty('--light-y', `${50 + y * 40}%`);
}

function resetCards(event: PointerEvent<HTMLDivElement>) {
  for (const property of ['--tilt-x', '--tilt-y', '--light-x', '--light-y']) {
    event.currentTarget.style.removeProperty(property);
  }
}

function AnimatedMetric({ value, percent = false }: { value: number | null; percent?: boolean }) {
  const [display, setDisplay] = useState(value);
  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (value === null || motion.matches) { setDisplay(value); return; }
    let frame = 0;
    let start: number | undefined;
    const tick = (now: number) => {
      if (motion.matches) { setDisplay(value); return; }
      start ??= now;
      const progress = Math.min(1, (now - start) / 700);
      setDisplay(value * (1 - Math.pow(1 - progress, 3)));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    setDisplay(0);
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  const format = (n: number | null) => percent ? formatPercent(n, 3) : formatInteger(n);
  return <span className="kpi-value"><span className="premium-sr-only">{format(value)}</span><span aria-hidden="true">{format(value === null ? null : display)}</span></span>;
}

function PaymentCard({ id, back }: { id?: string; back?: boolean }) {
  return <div className={`replay-card ${back ? 'replay-card-back' : 'replay-card-front'}`}>
    <div className="replay-card-top"><strong>CardSignal</strong><svg width="24" height="18" viewBox="0 0 24 18" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M1 10h5l3-6 4 11 3-7 3 2h4"/></svg></div>
    <span className="replay-card-chip"><i/><i/><i/></span>
    <div className="replay-card-bottom"><span>REPLAY CARD ID</span><strong>{id ?? 'SAMPLE'}</strong></div>
  </div>;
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

  const [dateRange, setDateRange] = useState<30 | 90>(30);
  const [cardLimit, setCardLimit] = useState<5 | 10>(5);
  const findings = useMemo(() => computeAnalystFindings(datasets), [datasets]);
  const alertedIds = useMemo(() => {
    const counts = new Map<string, number>();
    for (const row of datasets.confirmed_alerts.rows) {
      counts.set(row.card_id, (counts.get(row.card_id) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([id]) => id);
  }, [datasets.confirmed_alerts.rows]);

  const dailyData = datasets.daily_activity.rows
  .slice(-dateRange)
  .map((row) => ({
    ...row,
    dateLabel: formatUtcDateOnly(row.date),
  }));
  const topTenCards = [...datasets.top_cards.rows]
    .sort((a, b) => b.transaction_count - a.transaction_count)
    .slice(0, cardLimit);
  const maxCardCount = Math.max(1, ...topTenCards.map(row => row.transaction_count));

  return (
    <div className="section-stack overview-redesign">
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
        <section className="replay-hero" aria-labelledby="replay-headline">
          <div className="replay-hero-copy">
            <p className="replay-eyebrow">CREDIT CARD FRAUD DETECTION · HISTORICAL REPLAY</p>
            <h1 id="replay-headline">{formatInteger(confirmedAlerts)} confirmed {confirmedAlerts === 1 ? 'alert' : 'alerts'}. <span>{formatInteger(distinctCards)} blocked {distinctCards === 1 ? 'card' : 'cards'}.</span></h1>
            <p>{formatInteger(totalTransactions)} transactions analyzed against the test blocklist. Confirmed alerts are included in the replay total.</p>
            <button type="button" className="btn btn-primary replay-cta" onClick={() => onNavigate('alerts')}>View confirmed alerts <span aria-hidden="true">→</span></button>
            <small>Historical evaluation, not live monitoring.</small>
          </div>
          <div className="replay-hero-art" aria-hidden="true" onPointerMove={tiltCards} onPointerLeave={resetCards} onPointerCancel={resetCards}>
            <div className="replay-orbit"/>
            <div className="premium-card-stage">
            {alertedIds.length !== 1 && <PaymentCard back id={alertedIds[1]}/>}
            <PaymentCard id={alertedIds[0]}/>
            </div>
          </div>
        </section>
        <section className="kpi-grid replay-kpis" aria-label="Key performance metrics">
          {([
            { kind: 'transactions', label: 'Replayed transactions', value: totalTransactions, note: 'Valid transaction records' },
            { kind: 'shield', label: 'Confirmed alerts', value: confirmedAlerts, note: 'Exact blocklist matches' },
            { kind: 'card', label: 'Unique blocked cards', value: distinctCards, note: 'Distinct matches in this replay' },
            { kind: 'rate', label: 'Alert rate', value: alertRatePct, note: 'Confirmed alerts ÷ transactions' },
          ] as const).map(metric => <article key={metric.kind} className="kpi-card replay-kpi">
            <span className="replay-kpi-label"><span className={`replay-icon replay-icon-${metric.kind}`}><MetricIcon kind={metric.kind}/></span>{metric.label}</span>
            <AnimatedMetric value={metric.value} percent={metric.kind === 'rate'}/>
            <span className="kpi-subtext">{metric.note}</span>
          </article>)}
        </section>
      </PanelStateGuard>

      {/* Overview Snapshot Charts */}
      <section className="chart-grid-two replay-chart-grid" aria-label="Overview activity snapshots">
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
                <h2 className="panel-title">Daily transaction volume</h2>
                <p className="panel-subtitle">Last {dailyData.length} recorded UTC dates · transactions and confirmed alerts</p>
              </div>
              <div className="segmented" aria-label="Recorded date range">
                {([30, 90] as const).map(range => <button key={range} type="button" className={`segmented-btn ${dateRange === range ? 'is-active' : ''}`} aria-pressed={dateRange === range} onClick={() => setDateRange(range)}>{range} dates</button>)}
              </div>
            </div>

            <div className="replay-legend"><span><i/>Transactions</span><span><i/>Confirmed alerts</span></div>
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
                    allowDecimals={false}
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
                    fill="#69dbc1"
                    isAnimationActive={false}
                    radius={[3, 3, 0, 0]}
                  />
                  <Line
                    yAxisId="alerts"
                    type="monotone"
                    dataKey="alert_count"
                    name="Confirmed Alerts"
                    stroke="#f97316"
                    strokeWidth={2}
                    dot={{ r: 2 }}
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
                <h2 className="panel-title">Most active cards</h2>
                <p className="panel-subtitle">Top {topTenCards.length} by transaction count</p>
              </div>
              <div className="segmented" aria-label="Number of ranked cards">
                {([5, 10] as const).map(limit => <button key={limit} type="button" className={`segmented-btn ${cardLimit === limit ? 'is-active' : ''}`} aria-pressed={cardLimit === limit} onClick={() => setCardLimit(limit)}>{limit}</button>)}
              </div>
            </div>
            <div className="replay-rank" aria-label="Card ranking by transaction count">
              {topTenCards.map(card => <div className="replay-rank-row" key={card.card_id}>
                <span className="mono">{card.card_id}</span><div className="replay-rank-track"><div style={{ width: `${card.transaction_count / maxCardCount * 100}%` }}/></div><strong className="mono">{formatInteger(card.transaction_count)}</strong>
              </div>)}
            </div>
            <button className="btn btn-ghost replay-activity-link" type="button" onClick={() => onNavigate('activity')}>Explore transaction activity →</button>

            <ChartFooter
              sourceFile="top_cards.csv"
              explanation="Horizontal ranking of the selected highest-volume card IDs in the historical replay, measured in transactions. High activity alone does not establish fraud."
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
      <section id="data-sources" className="panel" aria-label="Dataset inventory">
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
