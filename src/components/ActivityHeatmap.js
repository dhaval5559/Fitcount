import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FiCalendar, FiChevronLeft, FiChevronRight } from 'react-icons/fi';
import { getHeatmapWeeks } from '../utils/analyticsEngine.js';
import { formatShortDate, getLocalDate } from '../utils/dateUtils.js';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function intensityLevel(count) {
  if (!count) return 0;
  if (count === 1) return 1;
  if (count === 2) return 2;
  if (count === 3) return 3;
  return 4;
}

export default function ActivityHeatmap({ dailyCounts = {}, streak = {}, today = getLocalDate() }) {
  const currentYear = Number(today.slice(0, 4));
  const currentMonth = Number(today.slice(5, 7));
  const [year, setYear] = useState(currentYear);
  const [month, setMonth] = useState(currentMonth);
  const [selected, setSelected] = useState(null);
  const gridRef = useRef(null);

  const { weeks } = useMemo(
    () => getHeatmapWeeks({ year, month, dailyCounts, today }),
    [year, month, dailyCounts, today]
  );

  const selectedCount = selected ? dailyCounts[selected] || 0 : 0;

  useEffect(() => {
    const target = gridRef.current?.querySelector(`[data-month="${month}"]`);
    if (target && gridRef.current && gridRef.current.scrollWidth > gridRef.current.clientWidth) {
      target.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
    }
  }, [month, year]);

  const monthLabels = weeks.map((week, index) => {
    const isFirst = index === 0 || weeks[index - 1].month !== week.month;
    return isFirst ? { index, label: MONTH_NAMES[week.month - 1].slice(0, 3) } : null;
  }).filter(Boolean);

  return (
    <section className="card heatmap-card">
      <div className="card__head">
        <div>
          <h3><FiCalendar /> Activity Heatmap</h3>
          <p className="muted">Each square is one local calendar day; shade = number of logged entries</p>
        </div>
        <div className="heatmap-controls">
          <button
            type="button"
            className="icon-btn"
            aria-label="Previous year"
            onClick={() => setYear((value) => value - 1)}
          >
            <FiChevronLeft />
          </button>
          <strong>{year}</strong>
          <button
            type="button"
            className="icon-btn"
            aria-label="Next year"
            onClick={() => setYear((value) => Math.min(currentYear, value + 1))}
            disabled={year >= currentYear}
          >
            <FiChevronRight />
          </button>
          <select
            aria-label="Jump to month"
            value={month}
            onChange={(event) => setMonth(Number(event.target.value))}
          >
            {MONTH_NAMES.map((name, index) => (
              <option key={name} value={index + 1}>{name}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="heatmap-stats">
        <div className="mini-stat">
          <span>Current Streak</span>
          <strong>{streak.currentStreak || 0} days</strong>
        </div>
        <div className="mini-stat">
          <span>Longest Streak</span>
          <strong>{streak.longestStreak || 0} days</strong>
        </div>
        <div className="mini-stat">
          <span>Active Days ({year})</span>
          <strong>
            {weeks.flatMap((week) => week.days).filter((day) => day.inYear && day.count > 0).length}
          </strong>
        </div>
      </div>

      <div className="heatmap-scroll" ref={gridRef}>
        <div className="heatmap-grid">
          <div className="heatmap-months">
            {monthLabels.map((item) => (
              <span key={item.index} style={{ gridColumn: item.index + 2 }}>{item.label}</span>
            ))}
          </div>
          <div className="heatmap-body">
            <div className="heatmap-days">
              {DAY_LABELS.map((label, index) => (
                <span key={label}>{index % 2 === 0 ? label : ''}</span>
              ))}
            </div>
            <div className="heatmap-weeks">
              {weeks.map((week) => (
                <div className="heatmap-week" key={week.start}>
                  {week.days.map((day) => (
                    <button
                      key={day.date}
                      type="button"
                      data-month={day.month}
                      className={`heatmap-cell level-${intensityLevel(day.count)} ${
                        !day.inYear ? 'is-outside' : ''
                      } ${day.isFuture ? 'is-future' : ''} ${
                        selected === day.date ? 'is-selected' : ''
                      }`}
                      aria-label={`${formatShortDate(day.date)}: ${day.count} exercise entries`}
                      title={`${formatShortDate(day.date)}: ${day.count} exercise entr${day.count === 1 ? 'y' : 'ies'}`}
                      onClick={() => setSelected(day.date)}
                      onMouseEnter={() => setSelected(day.date)}
                      onFocus={() => setSelected(day.date)}
                      disabled={!day.inYear}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="heatmap-footer">
        <span className="heatmap-tooltip" role="status">
          {selected
            ? `${formatShortDate(selected)} · ${selectedCount} exercise entr${selectedCount === 1 ? 'y' : 'ies'}`
            : 'Hover or tap a square for its date and entry count'}
        </span>
        <div className="heatmap-legend" aria-label="Entry count legend">
          <span className="muted">Less</span>
          {[0, 1, 2, 3, 4].map((level) => (
            <span key={level} className={`heatmap-cell level-${level}`} aria-hidden="true" />
          ))}
          <span className="muted">More (4+)</span>
        </div>
      </div>
    </section>
  );
}
