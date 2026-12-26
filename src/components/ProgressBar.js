import React from 'react';

export default function ProgressBar({ percent = 0, color = 'green', showLabel = true, label }) {
  const safePercent = Math.max(0, Math.min(100, Number(percent) || 0));
  return (
    <div className="progress-block">
      {(showLabel || label) && (
        <div className="progress-meta">
          <span>{label || 'Progress'}</span>
          <span className="progress-percent">{safePercent}%</span>
        </div>
      )}
      <div
        className="progress-track"
        role="progressbar"
        aria-valuenow={safePercent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={`progress-fill progress-fill--${color}`}
          style={{ width: `${safePercent}%` }}
        />
      </div>
    </div>
  );
}
