import React from 'react';
import { DatasetStatus } from '../types/dashboard';
import { DATASET_SPECS } from '../utils/dataLoader';

interface PanelStateGuardProps {
  status: DatasetStatus;
  filename: string;
  errorMessage?: string;
  emptyTitle?: string;
  emptyDescription?: string;
  onReload: () => void;
  onTriggerUpload: () => void;
  children: React.ReactNode;
}

export function PanelStateGuard({
  status,
  filename,
  errorMessage,
  emptyTitle,
  emptyDescription,
  onReload,
  onTriggerUpload,
  children,
}: PanelStateGuardProps) {
  if (status === 'loading') {
    return (
      <div className="panel" aria-busy="true" aria-label={`Loading ${filename}`}>
        <div className="skeleton-line" style={{ width: '36%' }} />
        <div className="skeleton-line" style={{ width: '58%' }} />
        <div className="skeleton-line skeleton-chart" />
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="state-box state-error" role="alert">
        <h3 className="state-title">Could not parse public/data/{filename}</h3>
        <p className="state-description">
          {errorMessage || 'The CSV file structure did not match the expected schema.'}
        </p>
        <div className="context-controls">
          <button type="button" className="btn btn-secondary" onClick={onReload}>
            Retry Reload
          </button>
          <button type="button" className="btn btn-ghost" onClick={onTriggerUpload}>
            Load Local CSV
          </button>
        </div>
      </div>
    );
  }

  if (status === 'unavailable') {
    const spec = DATASET_SPECS.find((item) => item.filename === filename);
    return (
      <div className="state-box">
        <h3 className="state-title">{emptyTitle || `${filename} is not loaded`}</h3>
        <p className="state-description">
          {emptyDescription ||
            `Place ${filename} inside public/data/ or load it from your computer to render this visualization.`}
          {spec && spec.requiredColumns.length > 0 && (
            <>
              {' '}
              Expected columns:{' '}
              <span className="mono">{spec.requiredColumns.join(', ')}</span>.
            </>
          )}
        </p>
        <div className="context-controls">
          <button type="button" className="btn btn-secondary" onClick={onReload}>
            Check public/data
          </button>
          <button type="button" className="btn btn-primary" onClick={onTriggerUpload}>
            Load CSV Files
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
