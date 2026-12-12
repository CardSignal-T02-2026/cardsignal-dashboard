import { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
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
import { AllDatasets, FiveMinuteChartPoint } from '../types/dashboard';
import {
  buildFiveMinuteSeries,
  extractAvailableUtcDates,
  formatInteger,
  formatUtcDateOnly,
  formatUtcMonthOnly,
} from '../utils/analytics';
import { ChartFooter } from './ChartFooter';
import { PanelStateGuard } from './DatasetStateView';

interface ActivitySectionProps {
  datasets: AllDatasets;
  onReload: () => void;
  onTriggerUpload: () => void;
}

interface FiveMinTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload?: FiveMinuteChartPoint;
  }>;
}

function FiveMinuteTooltip({ active, payload }: FiveMinTooltipProps) {
  if (!active || !payload || payload.length === 0 || !payload[0].payload) {
    return null;
  }
  const point = payload[0].payload;
  return (
    <div className="chart-tooltip">
      <p className="chart-tooltip-title">{point.time_label}</p>
      <div className="chart-tooltip-row">
        <span className="chart-tooltip-label">Window End</span>
        <span className="chart-tooltip-val">{point.window_end_utc.slice(11, 16)} UTC</span>
      </div>
      <div className="chart-tooltip-row">
        <span className="chart-tooltip-label">Transactions</span>
        <span className="chart-tooltip-val is-teal">
          {formatInteger(point.transaction_count)}
          {point.is_missing_window ? ' (zero-filled)' : ''}
        </span>
      </div>
      <div className="chart-tooltip-row">
        <span className="chart-tooltip-label">Alert Decision</span>
        {point.alert_count === null ? (
          <span className="chart-tooltip-val is-muted">
            {point.is_missing_window ? 'No decision (missing window)' : 'No decision recorded'}
          </span>
        ) : (
          <span className="chart-tooltip-val is-orange">
            {formatInteger(point.alert_count)} confirmed
          </span>
        )}
      </div>
    </div>
  );
}

interface AggregateTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload?: {
      label: string;
      transaction_count: number;
      alert_count: number | null;
    };
  }>;
}

function AggregateTooltip({ active, payload }: AggregateTooltipProps) {
  if (!active || !payload || payload.length === 0 || !payload[0].payload) {
    return null;
  }
  const row = payload[0].payload;
  return (
    <div className="chart-tooltip">
      <p className="chart-tooltip-title">{row.label} (UTC)</p>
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

interface TopCardTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload?: {
      card_id: string;
      transaction_count: number;
    };
  }>;
}

function TopCardTooltip({ active, payload }: TopCardTooltipProps) {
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

export function ActivitySection({
  datasets,
  onReload,
  onTriggerUpload,
}: ActivitySectionProps) {
  const availableDates = useMemo(
    () => extractAvailableUtcDates(datasets.five_minute_activity.rows),
    [datasets.five_minute_activity.rows],
  );

  const [selectedDate, setSelectedDate] = useState<string>('');
  const [showAlertsOverlay, setShowAlertsOverlay] = useState<boolean>(true);

  useEffect(() => {
    if (availableDates.length > 0 && !availableDates.includes(selectedDate)) {
      setSelectedDate(availableDates[0]);
    }
  }, [availableDates, selectedDate]);

  const fiveMinuteSeries = useMemo(
    () => buildFiveMinuteSeries(datasets.five_minute_activity.rows, selectedDate),
    [datasets.five_minute_activity.rows, selectedDate],
  );

  const selectedDayStats = useMemo(() => {
    let txSum = 0;
    let missingCount = 0;
    let decisionCount = 0;
    let alertSum = 0;

    for (const point of fiveMinuteSeries) {
      txSum += point.transaction_count;
      if (point.is_missing_window) {
        missingCount += 1;
      }
      if (point.alert_count !== null) {
        decisionCount += 1;
        alertSum += point.alert_count;
      }
    }
    return { txSum, missingCount, decisionCount, alertSum };
  }, [fiveMinuteSeries]);

  const selectedIndex = availableDates.indexOf(selectedDate);

  const dailyChartRows = useMemo(
    () =>
      datasets.daily_activity.rows.slice(-90).map((row) => ({
        label: formatUtcDateOnly(row.date),
        transaction_count: row.transaction_count,
        alert_count: row.alert_count,
      })),
    [datasets.daily_activity.rows],
  );

  const monthlyChartRows = useMemo(
    () =>
      datasets.monthly_activity.rows.map((row) => ({
        label: formatUtcMonthOnly(row.month_start),
        transaction_count: row.transaction_count,
        alert_count: row.alert_count,
      })),
    [datasets.monthly_activity.rows],
  );

  const topCards = useMemo(
    () =>
      [...datasets.top_cards.rows]
        .sort((a, b) => b.transaction_count - a.transaction_count)
        .slice(0, 10),
    [datasets.top_cards.rows],
  );

  return (
    <div className="section-stack">
      {/* 5-Minute UTC Activity Chart */}
      <PanelStateGuard
        status={datasets.five_minute_activity.status}
        filename={datasets.five_minute_activity.filename}
        errorMessage={datasets.five_minute_activity.errorMessage}
        emptyTitle="Five-minute activity dataset unavailable"
        emptyDescription="Place five_minute_activity.csv in public/data/ to inspect 5-minute UTC transaction windows across any replay date."
        onReload={onReload}
        onTriggerUpload={onTriggerUpload}
      >
        <section className="panel" aria-label="Five-minute transaction activity">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">Five-Minute Transaction Activity (UTC)</h2>
              <p className="panel-subtitle">
                288 daily 5-minute windows · {formatInteger(selectedDayStats.txSum)} transactions ·{' '}
                {formatInteger(selectedDayStats.missingCount)} zero-filled missing windows ·{' '}
                {formatInteger(selectedDayStats.decisionCount)} windows with alert decisions (
                {formatInteger(selectedDayStats.alertSum)} alerts)
              </p>
            </div>

            <div className="panel-actions">
              <div className="field-group">
                <label htmlFor="utc-date-select" className="field-label">
                  UTC Date
                </label>
                <button
                  type="button"
                  className="btn btn-ghost"
                  disabled={selectedIndex <= 0}
                  onClick={() => setSelectedDate(availableDates[selectedIndex - 1])}
                >
                  Prev
                </button>
                <select
                  id="utc-date-select"
                  className="select mono"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                >
                  {availableDates.map((dateStr) => (
                    <option key={dateStr} value={dateStr}>
                      {dateStr} UTC
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn btn-ghost"
                  disabled={selectedIndex < 0 || selectedIndex >= availableDates.length - 1}
                  onClick={() => setSelectedDate(availableDates[selectedIndex + 1])}
                >
                  Next
                </button>
              </div>

              <div className="segmented" role="group" aria-label="Five-minute chart series mode">
                <button
                  type="button"
                  className={`segmented-btn ${showAlertsOverlay ? 'is-active' : ''}`}
                  onClick={() => setShowAlertsOverlay(true)}
                >
                  Tx + Alerts
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${!showAlertsOverlay ? 'is-active' : ''}`}
                  onClick={() => setShowAlertsOverlay(false)}
                >
                  Tx Only
                </button>
              </div>
            </div>
          </div>

          <div className="chart-box-tall">
            <ResponsiveContainer width="100%" height="100%">
              {showAlertsOverlay ? (
                <ComposedChart
                  data={fiveMinuteSeries}
                  margin={{ top: 12, right: 18, left: 0, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                  <XAxis
                    dataKey="time_label"
                    stroke="#64748b"
                    tick={{ fill: '#94a3b8', fontSize: 11 }}
                    interval={23}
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
                  <Tooltip content={<FiveMinuteTooltip />} />
                  <Area
                    yAxisId="tx"
                    type="monotone"
                    dataKey="transaction_count"
                    name="Transactions"
                    stroke="#14b8a6"
                    fill="rgba(20, 184, 166, 0.22)"
                    strokeWidth={1.75}
                  />
                  <Line
                    yAxisId="alerts"
                    type="monotone"
                    dataKey="alert_count"
                    name="Confirmed Alerts"
                    stroke="#f97316"
                    strokeWidth={2}
                    dot={{ r: 2.5, fill: '#f97316' }}
                    connectNulls={false}
                  />
                </ComposedChart>
              ) : (
                <AreaChart
                  data={fiveMinuteSeries}
                  margin={{ top: 12, right: 18, left: 0, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                  <XAxis
                    dataKey="time_label"
                    stroke="#64748b"
                    tick={{ fill: '#94a3b8', fontSize: 11 }}
                    interval={23}
                  />
                  <YAxis
                    stroke="#64748b"
                    tick={{ fill: '#94a3b8', fontSize: 11 }}
                    tickFormatter={(val: number) => formatInteger(val)}
                    allowDecimals={false}
                  />
                  <Tooltip content={<FiveMinuteTooltip />} />
                  <Area
                    type="monotone"
                    dataKey="transaction_count"
                    name="Transactions"
                    stroke="#14b8a6"
                    fill="rgba(20, 184, 166, 0.22)"
                    strokeWidth={1.75}
                  />
                </AreaChart>
              )}
            </ResponsiveContainer>
          </div>

          <ChartFooter
            sourceFile="five_minute_activity.csv"
            explanation="Every selected UTC day is expanded into all 288 five-minute buckets (00:00 to 23:55 UTC). Missing buckets are zero-filled for transaction_count, while missing alert_count values remain null (unconnected) so absent alert decisions are never misreported as confirmed zero alerts."
          />
        </section>
      </PanelStateGuard>

      {/* Daily & Monthly Activity Charts */}
      <div className="chart-grid-two">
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
                <h2 className="panel-title">Daily Transaction & Alert Activity</h2>
                <p className="panel-subtitle">Last 90 recorded UTC dates in the historical replay</p>
              </div>
            </div>

            <div className="chart-box">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={dailyChartRows}
                  margin={{ top: 10, right: 16, left: 0, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                  <XAxis
                    dataKey="label"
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
                  <Tooltip content={<AggregateTooltip />} />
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
              explanation="Daily transaction volume (teal bars, left axis) compared against confirmed blocked-card alert counts (orange line, right axis) per UTC calendar day."
            />
          </article>
        </PanelStateGuard>

        <PanelStateGuard
          status={datasets.monthly_activity.status}
          filename={datasets.monthly_activity.filename}
          errorMessage={datasets.monthly_activity.errorMessage}
          onReload={onReload}
          onTriggerUpload={onTriggerUpload}
        >
          <article className="panel">
            <div className="panel-header">
              <div>
                <h2 className="panel-title">Monthly Transaction & Alert Activity</h2>
                <p className="panel-subtitle">Aggregated UTC month totals</p>
              </div>
            </div>

            <div className="chart-box">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={monthlyChartRows}
                  margin={{ top: 10, right: 16, left: 0, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                  <XAxis
                    dataKey="label"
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
                  <Tooltip content={<AggregateTooltip />} />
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
              sourceFile="monthly_activity.csv"
              explanation="Monthly rollup keyed by month_start (UTC), showing macro transaction volume alongside confirmed alert counts."
            />
          </article>
        </PanelStateGuard>
      </div>

      {/* Top 10 Most Active Cards Horizontal Bar Chart */}
      <PanelStateGuard
        status={datasets.top_cards.status}
        filename={datasets.top_cards.filename}
        errorMessage={datasets.top_cards.errorMessage}
        onReload={onReload}
        onTriggerUpload={onTriggerUpload}
      >
        <section className="panel" aria-label="Ten most active cards">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">Ten Most Active Cards</h2>
              <p className="panel-subtitle">
                Ranked descending by historical transaction count · card_id preserved as string
              </p>
            </div>
          </div>

          <div className="chart-box-tall">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={topCards}
                layout="vertical"
                margin={{ top: 8, right: 24, left: 28, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                <XAxis
                  type="number"
                  stroke="#64748b"
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                  tickFormatter={(val: number) => formatInteger(val)}
                  allowDecimals={false}
                />
                <YAxis
                  type="category"
                  dataKey="card_id"
                  width={150}
                  stroke="#64748b"
                  tick={{ fill: '#e2e8f0', fontSize: 12, fontFamily: 'JetBrains Mono' }}
                />
                <Tooltip content={<TopCardTooltip />} />
                <Bar
                  dataKey="transaction_count"
                  name="Transactions"
                  fill="#2dd4bf"
                  radius={[0, 4, 4, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <ChartFooter
            sourceFile="top_cards.csv"
            explanation="Top 10 cards ranked by total transaction count across the historical dataset. All card_id values are handled strictly as text strings rather than integers."
          />
        </section>
      </PanelStateGuard>
    </div>
  );
}
