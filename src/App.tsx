import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivitySection } from './components/ActivitySection';
import { BenchmarkSection } from './components/BenchmarkSection';
import { ConfirmedAlertsSection } from './components/ConfirmedAlertsSection';
import { OverviewSection } from './components/OverviewSection';
import { AllDatasets, SectionId } from './types/dashboard';
import {
  createInitialDatasets,
  DATASET_SPECS,
  loadAllDatasetsFromPublic,
  loadDatasetsFromUploadedFiles,
} from './utils/dataLoader';

const NAV_ITEMS: Array<{ id: SectionId; label: string; title: string }> = [
  { id: 'overview', label: 'Overview', title: 'Historical Replay Overview' },
  { id: 'activity', label: 'Transaction Activity', title: 'UTC Transaction & Alert Activity' },
  { id: 'alerts', label: 'Confirmed Alerts', title: 'Confirmed Blocked-Card Alerts' },
  { id: 'benchmark', label: 'Bloom Benchmark', title: 'Bloom Filter vs Exact Lookup Benchmark' },
];

function getSectionFromHash(): SectionId {
  const raw = window.location.hash.replace('#', '');
  if (raw === 'overview' || raw === 'activity' || raw === 'alerts' || raw === 'benchmark') {
    return raw;
  }
  return 'overview';
}

export default function App() {
  const [activeSection, setActiveSection] = useState<SectionId>(getSectionFromHash);
  const [datasets, setDatasets] = useState<AllDatasets>(() => createInitialDatasets('loading'));
  const [isReloading, setIsReloading] = useState<boolean>(true);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const fetchFromPublic = useCallback(async () => {
    setIsReloading(true);
    setDatasets(createInitialDatasets('loading'));
    const loaded = await loadAllDatasetsFromPublic();
    setDatasets(loaded);
    setIsReloading(false);
  }, []);

  useEffect(() => {
    fetchFromPublic();
  }, [fetchFromPublic]);

  useEffect(() => {
    const onHashChange = () => {
      setActiveSection(getSectionFromHash());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  function handleNavigate(section: SectionId) {
    setActiveSection(section);
    if (window.location.hash !== `#${section}`) {
      window.location.hash = section;
    }
  }

  function handleTriggerUpload() {
    fileInputRef.current?.click();
  }

  async function handleFileSelection(event: React.ChangeEvent<HTMLInputElement>) {
    const files = event.target.files;
    if (!files || files.length === 0) {
      return;
    }
    const updated = await loadDatasetsFromUploadedFiles(files, datasets);
    setDatasets(updated);
    event.target.value = '';
  }

  const readyCount = DATASET_SPECS.filter((spec) => datasets[spec.key].status === 'ready').length;
  const activeMeta = NAV_ITEMS.find((item) => item.id === activeSection) ?? NAV_ITEMS[0];

  return (
    <div className="app-shell">
      <input
        ref={fileInputRef}
        type="file"
        accept=".csv,text/csv"
        multiple
        className="hidden-file-input"
        aria-label="Upload local CSV files"
        onChange={handleFileSelection}
      />

      {/* Top Bar Contract: 1-line wordmark, 4 nav links, 1 primary action */}
      <header className="topbar">
        <div className="topbar-inner">
          <button
            type="button"
            className="brand-wordmark"
            onClick={() => handleNavigate('overview')}
          >
            Card<span>Signal</span>
          </button>

          <nav className="topnav" aria-label="Dashboard sections">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`nav-link ${activeSection === item.id ? 'is-active' : ''}`}
                aria-current={activeSection === item.id ? 'page' : undefined}
                onClick={() => handleNavigate(item.id)}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="topbar-action">
            <button type="button" className="btn btn-primary" onClick={handleTriggerUpload}>
              Load CSV Files
            </button>
          </div>
        </div>
      </header>

      <main className="main-container">
        <div className="context-header">
          <div>
            <p className="context-kicker">
              Historical Replay Analytics · Offline Batch Evaluation (Not Live Monitoring)
            </p>
            <h1 className="context-title">{activeMeta.title}</h1>
            <p className="context-meta">
              <span>All timestamps in UTC</span>
              <span aria-hidden="true">·</span>
              <span>Card IDs preserved as strings</span>
              <span aria-hidden="true">·</span>
              <span className="mono">
                {readyCount} / {DATASET_SPECS.length} CSV datasets loaded
              </span>
            </p>
          </div>

          <div className="context-controls">
            <button
              type="button"
              className="btn btn-secondary"
              disabled={isReloading}
              onClick={fetchFromPublic}
            >
              {isReloading ? 'Reloading...' : 'Reload public/data'}
            </button>
          </div>
        </div>

        {activeSection === 'overview' && (
          <OverviewSection
            datasets={datasets}
            onNavigate={handleNavigate}
            onReload={fetchFromPublic}
            onTriggerUpload={handleTriggerUpload}
          />
        )}

        {activeSection === 'activity' && (
          <ActivitySection
            datasets={datasets}
            onReload={fetchFromPublic}
            onTriggerUpload={handleTriggerUpload}
          />
        )}

        {activeSection === 'alerts' && (
          <ConfirmedAlertsSection
            datasets={datasets}
            onReload={fetchFromPublic}
            onTriggerUpload={handleTriggerUpload}
          />
        )}

        {activeSection === 'benchmark' && (
          <BenchmarkSection
            datasets={datasets}
            onReload={fetchFromPublic}
            onTriggerUpload={handleTriggerUpload}
          />
        )}
      </main>

      <footer className="app-footer">
        <div className="app-footer-inner">
          <span>CardSignal · University Big Data Credit Card Fraud Detection Project</span>
          <span>Historical replay analytics · Source directory: public/data</span>
        </div>
      </footer>
    </div>
  );
}
