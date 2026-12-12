import { ArrowDown, ArrowUp, ArrowUpDown, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { AllDatasets, ConfirmedAlertRow } from '../types/dashboard';
import { parseUtcDate } from '../utils/csvParser';
import { formatInteger, formatUtcTimestamp } from '../utils/analytics';
import { ChartFooter } from './ChartFooter';
import { PanelStateGuard } from './DatasetStateView';

interface ConfirmedAlertsSectionProps {
  datasets: AllDatasets;
  onReload: () => void;
  onTriggerUpload: () => void;
}

type SortField =
  | 'event_time'
  | 'card_id'
  | 'transaction_id'
  | 'reason'
  | 'bloom_match'
  | 'exact_check';

type SortDirection = 'asc' | 'desc';

const PAGE_SIZE = 15;

function formatBooleanCheck(value: boolean | null, raw: string): { text: string; className: string } {
  if (value === true) {
    return { text: 'True (Match)', className: 'status-text-alert' };
  }
  if (value === false) {
    return { text: 'False (Miss)', className: 'status-text-positive' };
  }
  return { text: raw || 'Unknown', className: 'status-text-muted' };
}

export function ConfirmedAlertsSection({
  datasets,
  onReload,
  onTriggerUpload,
}: ConfirmedAlertsSectionProps) {
  const alertsState = datasets.confirmed_alerts;

  const [searchQuery, setSearchQuery] = useState('');
  const [reasonFilter, setReasonFilter] = useState('all');
  const [sortField, setSortField] = useState<SortField>('event_time');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const [page, setPage] = useState(1);

  const distinctReasons = useMemo(() => {
    const reasons = new Set<string>();
    for (const row of alertsState.rows) {
      if (row.reason) {
        reasons.add(row.reason);
      }
    }
    return Array.from(reasons).sort();
  }, [alertsState.rows]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return alertsState.rows.filter((row) => {
      if (reasonFilter !== 'all' && row.reason !== reasonFilter) {
        return false;
      }
      if (!q) {
        return true;
      }
      return (
        row.card_id.toLowerCase().includes(q) ||
        row.transaction_id.toLowerCase().includes(q) ||
        row.reason.toLowerCase().includes(q) ||
        row.event_time.toLowerCase().includes(q)
      );
    });
  }, [alertsState.rows, searchQuery, reasonFilter]);

  const sortedRows = useMemo(() => {
    const copy = [...filteredRows];
    copy.sort((a: ConfirmedAlertRow, b: ConfirmedAlertRow) => {
      let comparison = 0;

      if (sortField === 'event_time') {
        const timeA = parseUtcDate(a.event_time)?.getTime() ?? 0;
        const timeB = parseUtcDate(b.event_time)?.getTime() ?? 0;
        comparison = timeA - timeB;
      } else if (sortField === 'bloom_match') {
        const valA = a.bloom_match === null ? -1 : a.bloom_match ? 1 : 0;
        const valB = b.bloom_match === null ? -1 : b.bloom_match ? 1 : 0;
        comparison = valA - valB;
      } else if (sortField === 'exact_check') {
        const valA = a.exact_check === null ? -1 : a.exact_check ? 1 : 0;
        const valB = b.exact_check === null ? -1 : b.exact_check ? 1 : 0;
        comparison = valA - valB;
      } else {
        comparison = a[sortField].localeCompare(b[sortField]);
      }

      return sortDirection === 'asc' ? comparison : -comparison;
    });
    return copy;
  }, [filteredRows, sortField, sortDirection]);

  const totalPages = Math.max(1, Math.ceil(sortedRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visibleRows = sortedRows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  function handleSort(field: SortField) {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection(field === 'event_time' ? 'desc' : 'asc');
    }
    setPage(1);
  }

  function renderSortIcon(field: SortField) {
    if (sortField !== field) {
      return <ArrowUpDown size={14} aria-hidden="true" />;
    }
    return sortDirection === 'asc' ? (
      <ArrowUp size={14} aria-hidden="true" />
    ) : (
      <ArrowDown size={14} aria-hidden="true" />
    );
  }

  function handleExportCsv() {
    if (sortedRows.length === 0) {
      return;
    }
    const headers = [
      'event_time',
      'card_id',
      'transaction_id',
      'reason',
      'bloom_match',
      'exact_check',
    ];
    const escapeCell = (value: string) => `"${value.replace(/"/g, '""')}"`;
    const lines = [
      headers.join(','),
      ...sortedRows.map((row) =>
        [
          escapeCell(row.event_time),
          escapeCell(row.card_id),
          escapeCell(row.transaction_id),
          escapeCell(row.reason),
          escapeCell(row.bloom_match_raw),
          escapeCell(row.exact_check_raw),
        ].join(','),
      ),
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'cardsignal_filtered_alerts.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  function handleClearFilters() {
    setSearchQuery('');
    setReasonFilter('all');
    setPage(1);
  }

  return (
    <div className="section-stack">
      <PanelStateGuard
        status={alertsState.status}
        filename={alertsState.filename}
        errorMessage={alertsState.errorMessage}
        emptyTitle="Confirmed alerts dataset unavailable"
        emptyDescription="Place confirmed_alerts.csv in public/data/ to inspect blocked-card alert events, UTC timestamps, Bloom matches, and exact lookup confirmations."
        onReload={onReload}
        onTriggerUpload={onTriggerUpload}
      >
        <section className="panel" aria-label="Confirmed blocked-card alerts">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">Confirmed Blocked-Card Alerts</h2>
              <p className="panel-subtitle">
                Showing {formatInteger(sortedRows.length)} of{' '}
                {formatInteger(alertsState.rows.length)} confirmed replay alert records · UTC
                timestamps
              </p>
            </div>
            <div className="panel-actions">
              <button
                type="button"
                className="btn btn-secondary"
                disabled={sortedRows.length === 0}
                onClick={handleExportCsv}
              >
                Export Filtered CSV
              </button>
            </div>
          </div>

          <div className="table-toolbar">
            <div className="search-wrapper">
              <Search size={16} className="search-icon" aria-hidden="true" />
              <input
                type="search"
                className="input search-input"
                aria-label="Search confirmed alerts by card ID, transaction ID, reason, or timestamp"
                placeholder="Search card_id, transaction_id, reason, or UTC time..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
              />
            </div>

            <div className="field-group">
              <label htmlFor="reason-filter" className="field-label">
                Reason
              </label>
              <select
                id="reason-filter"
                className="select"
                value={reasonFilter}
                onChange={(e) => {
                  setReasonFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="all">All reasons ({formatInteger(alertsState.rows.length)})</option>
                {distinctReasons.map((reason) => (
                  <option key={reason} value={reason}>
                    {reason}
                  </option>
                ))}
              </select>
            </div>

            {(searchQuery !== '' || reasonFilter !== 'all') && (
              <button type="button" className="btn btn-ghost" onClick={handleClearFilters}>
                Clear Filters
              </button>
            )}
          </div>

          {sortedRows.length === 0 ? (
            <div className="state-box">
              <h3 className="state-title">No matching confirmed alerts</h3>
              <p className="state-description">
                Your current search query or reason filter matched 0 rows out of{' '}
                {formatInteger(alertsState.rows.length)} confirmed alerts.
              </p>
              <button type="button" className="btn btn-secondary" onClick={handleClearFilters}>
                Reset Search & Filters
              </button>
            </div>
          ) : (
            <>
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>
                        <button
                          type="button"
                          className="sort-btn"
                          onClick={() => handleSort('event_time')}
                        >
                          Event Time (UTC) {renderSortIcon('event_time')}
                        </button>
                      </th>
                      <th>
                        <button
                          type="button"
                          className="sort-btn"
                          onClick={() => handleSort('card_id')}
                        >
                          Card ID {renderSortIcon('card_id')}
                        </button>
                      </th>
                      <th>
                        <button
                          type="button"
                          className="sort-btn"
                          onClick={() => handleSort('transaction_id')}
                        >
                          Transaction ID {renderSortIcon('transaction_id')}
                        </button>
                      </th>
                      <th>
                        <button
                          type="button"
                          className="sort-btn"
                          onClick={() => handleSort('reason')}
                        >
                          Reason {renderSortIcon('reason')}
                        </button>
                      </th>
                      <th>
                        <button
                          type="button"
                          className="sort-btn"
                          onClick={() => handleSort('bloom_match')}
                        >
                          Bloom Match {renderSortIcon('bloom_match')}
                        </button>
                      </th>
                      <th>
                        <button
                          type="button"
                          className="sort-btn"
                          onClick={() => handleSort('exact_check')}
                        >
                          Exact Check {renderSortIcon('exact_check')}
                        </button>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleRows.map((row, idx) => {
                      const bloomStatus = formatBooleanCheck(row.bloom_match, row.bloom_match_raw);
                      const exactStatus = formatBooleanCheck(row.exact_check, row.exact_check_raw);
                      return (
                        <tr key={`${row.transaction_id}-${row.event_time}-${idx}`}>
                          <td className="mono">{formatUtcTimestamp(row.event_time)}</td>
                          <td className="mono">{row.card_id || '—'}</td>
                          <td className="mono">{row.transaction_id || '—'}</td>
                          <td>{row.reason || '—'}</td>
                          <td className={bloomStatus.className}>{bloomStatus.text}</td>
                          <td className={exactStatus.className}>{exactStatus.text}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="pagination-bar">
                <span>
                  Page <strong className="mono">{safePage}</strong> of{' '}
                  <strong className="mono">{totalPages}</strong> · Displaying{' '}
                  <strong className="mono">{visibleRows.length}</strong> rows
                </span>
                <div className="pagination-controls">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    Next
                  </button>
                </div>
              </div>
            </>
          )}

          <ChartFooter
            sourceFile="confirmed_alerts.csv"
            explanation="Each row represents a historical transaction flagged during replay. Both card_id and transaction_id are preserved as strings, timestamps are displayed in UTC, bloom_match records probabilistic pre-screen hits, and exact_check confirms deterministic blacklist verification."
          />
        </section>
      </PanelStateGuard>
    </div>
  );
}
