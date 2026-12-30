import React, { useState } from 'react';
import { FiActivity, FiInfo } from 'react-icons/fi';
import { RANGE_OPTIONS } from '../utils/analyticsEngine.js';

// Original anatomical silhouette with independently colourable muscle zones.
// Intensity reflects the share of logged entries associated with a group —
// not strength, size or physical condition.
const ZONES = [
  { id: 'shoulders', d: 'M64 54c-9 2-16 8-19 16l9 5c3-6 8-10 15-11z' },
  { id: 'shoulders', d: 'M116 54c9 2 16 8 19 16l-9 5c-3-6-8-10-15-11z' },
  { id: 'back', d: 'M65 72l9 2 3 34-10-3z' },
  { id: 'back', d: 'M115 72l-9 2-3 34 10-3z' },
  { id: 'chest', d: 'M75 63h30l4 38-19 7-19-7z' },
  { id: 'biceps', d: 'M46 76l10 4-4 28-10-3z' },
  { id: 'biceps', d: 'M134 76l-10 4 4 28 10-3z' },
  { id: 'triceps', d: 'M41 78l4 2-3 27-6-2z' },
  { id: 'triceps', d: 'M139 78l-4 2 3 27 6-2z' },
  { id: 'core', d: 'M76 111h28l-3 42-11 4-11-4z' },
  { id: 'glutes', d: 'M72 156h36l4 22H68z' },
  { id: 'quadriceps', d: 'M71 181h17l-2 54-13-4z' },
  { id: 'quadriceps', d: 'M109 181H92l2 54 13-4z' },
  { id: 'legs', d: 'M73 236l13 4-2 20-11-2z' },
  { id: 'legs', d: 'M107 236l-13 4 2 20 11-2z' },
  { id: 'calves', d: 'M75 261l9 2-2 38-9-2z' },
  { id: 'calves', d: 'M105 261l-9 2 2 38 9-2z' },
];

function zoneStyle(group) {
  if (!group || group.entries === 0) {
    return { fill: 'var(--surface)', stroke: 'var(--border)', fillOpacity: 1 };
  }
  return {
    fill: group.color,
    fillOpacity: 0.2 + group.intensity * 0.72,
    stroke: group.color,
    strokeOpacity: 0.85,
  };
}

export default function MuscleActivityChart({ analytics, range, onRangeChange, customMappings = {} }) {
  const [activeId, setActiveId] = useState(null);
  const groups = analytics.muscleActivity.groups;
  const byId = Object.fromEntries(groups.map((group) => [group.id, group]));
  const activeGroup = activeId ? byId[activeId] : null;
  const hasData = analytics.totalRecords > 0;

  return (
    <section className="card muscle-card">
      <div className="card__head">
        <div>
          <h3><FiActivity /> Muscle-Group Activity</h3>
          <p className="muted">Based on logged entries and exercise-to-muscle mapping</p>
        </div>
        <div className="segmented" role="group" aria-label="Activity time range">
          {RANGE_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              className={`segmented__btn ${range === option.id ? 'is-active' : ''}`}
              aria-pressed={range === option.id}
              onClick={() => onRangeChange(option.id)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {!hasData ? (
        <div className="empty-card">
          <strong>No activity in this period yet</strong>
          <p className="muted">
            Log a workout to see which exercise categories and associated muscle groups appear in
            your recorded activity.
          </p>
        </div>
      ) : (
        <div className="muscle-layout">
          <div className="muscle-figure">
            <svg viewBox="0 0 180 310" className="muscle-svg" role="img" aria-label="Muscle-group activity silhouette">
              <circle cx="90" cy="28" r="17" fill="var(--surface)" stroke="var(--border)" />
              <path d="M64 54h52l10 14-9 98-8 12H71l-8-12-9-98z" fill="var(--surface)" stroke="var(--border)" opacity="0.5" />
              {ZONES.map((zone, index) => (
                <path
                  key={`${zone.id}-${index}`}
                  d={zone.d}
                  style={zoneStyle(byId[zone.id])}
                  className={`muscle-zone ${activeId === zone.id ? 'is-active' : ''}`}
                  onMouseEnter={() => setActiveId(zone.id)}
                  onMouseLeave={() => setActiveId(null)}
                  onClick={() => setActiveId((current) => (current === zone.id ? null : zone.id))}
                >
                  <title>{`${byId[zone.id]?.label || zone.id}: ${byId[zone.id]?.entries || 0} entries`}</title>
                </path>
              ))}
            </svg>
            <div className="muscle-figure__caption">
              {activeGroup ? (
                <>
                  <strong style={{ color: activeGroup.color }}>{activeGroup.label}</strong>
                  <span className="muted">
                    {activeGroup.entries} logged entr{activeGroup.entries === 1 ? 'y' : 'ies'}
                    {activeGroup.topExercises.length
                      ? ` · ${activeGroup.topExercises.map((item) => item.name).join(', ')}`
                      : ''}
                  </span>
                </>
              ) : (
                <span className="muted">Tap or hover a zone or legend item to inspect</span>
              )}
            </div>
          </div>

          <div className="muscle-legend">
            <h4>Associated muscle groups by activity</h4>
            <ul className="muscle-legend__list">
              {groups
                .filter((group) => group.id !== 'other')
                .sort((a, b) => b.entries - a.entries)
                .map((group) => (
                  <li key={group.id}>
                    <button
                      type="button"
                      className={`muscle-legend__item ${activeId === group.id ? 'is-active' : ''}`}
                      onMouseEnter={() => setActiveId(group.id)}
                      onMouseLeave={() => setActiveId(null)}
                      onFocus={() => setActiveId(group.id)}
                      onBlur={() => setActiveId(null)}
                      onClick={() => setActiveId((current) => (current === group.id ? null : group.id))}
                    >
                      <span className="muscle-legend__dot" style={{ background: group.color }} />
                      <span className="muscle-legend__label">{group.label}</span>
                      <span className="muscle-legend__bar">
                        <span style={{ width: `${Math.round(group.intensity * 100)}%`, background: group.color }} />
                      </span>
                      <strong>{group.entries}</strong>
                    </button>
                  </li>
                ))}
            </ul>
            {byId.other?.entries > 0 && (
              <div className="muscle-legend__other">
                <span className="muscle-legend__dot" style={{ background: byId.other.color }} />
                <span>Other (unmapped): {byId.other.entries} entr{byId.other.entries === 1 ? 'y' : 'ies'}</span>
              </div>
            )}
            <p className="muted tiny-text">
              <FiInfo aria-hidden="true" /> One logged entry can be associated with several muscle
              groups. Shades show relative recorded activity only — they do not indicate strength,
              muscle size or physical condition.
              {Object.keys(customMappings || {}).length > 0 &&
                ' Custom exercise mappings from Settings are applied.'}
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
