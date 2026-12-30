import React from 'react';
import { FiTrendingUp } from 'react-icons/fi';
import { formatShortDate } from '../utils/dateUtils.js';

function formatValue(value, unit) {
  const num = Math.round(Number(value) * 100) / 100;
  const label = unit === 'days' ? 'days' : unit === 'entries' ? 'entries' : unit;
  return `${num} ${label}`;
}

export default function PersonalRecords({ recordsState = {}, emptyLabel = 'No personal records yet. Log your first workout to set one.' }) {
  const entries = Object.entries(recordsState || {})
    .map(([key, value]) => ({ key, ...value }))
    .sort(
      (a, b) =>
        Number(Boolean(b.isNew)) - Number(Boolean(a.isNew)) ||
        String(a.label || a.key || '').localeCompare(String(b.label || b.key || ''))
    );

  return (
    <section className="card records-card">
      <div className="card__head">
        <div>
          <h3><FiTrendingUp /> Personal Records</h3>
          <p className="muted">Auto-detected from compatible saved entries only</p>
        </div>
        <span className="badge badge--orange">{entries.length} record{entries.length === 1 ? '' : 's'}</span>
      </div>
      {entries.length === 0 ? (
        <p className="muted empty-text">{emptyLabel}</p>
      ) : (
        <div className="records-grid">
          {entries.map((record) => {
            const improvement = Math.round(Number(record.improvement || 0) * 100) / 100;
            return (
              <div key={record.key} className={`record-item ${record.isNew ? 'is-new' : ''}`}>
                <div className="record-item__head">
                  <strong>{record.label || record.key}</strong>
                  {record.isNew && <span className="badge badge--green">New Record</span>}
                </div>
                <div className="record-item__values">
                  <div>
                    <span className="muted">Current</span>
                    <strong>{formatValue(record.current, record.unit)}</strong>
                  </div>
                  <div>
                    <span className="muted">Previous</span>
                    <strong>{record.previous ? formatValue(record.previous, record.unit) : '—'}</strong>
                  </div>
                  <div>
                    <span className="muted">Achieved</span>
                    <strong>{record.dateAchieved ? formatShortDate(record.dateAchieved) : '—'}</strong>
                  </div>
                </div>
                {improvement > 0 && (
                  <span className="record-item__improvement">
                    <FiTrendingUp aria-hidden="true" /> +{improvement} {record.unit} improvement
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
