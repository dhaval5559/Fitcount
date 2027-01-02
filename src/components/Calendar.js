import React from 'react';
import { FiChevronLeft, FiChevronRight } from 'react-icons/fi';
import { useFitness } from '../context/FitnessContext';
import {
  formatDisplayDate,
  formatMonthLabel,
  getMonthCalendarGrid,
  getTodayString,
} from '../utils/calculations';
import { formatAmount, formatCalories } from '../utils/exerciseData';
import { estimateRecordCalories } from '../utils/calculations';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function Calendar({
  year,
  month,
  daily,
  selectedDate,
  onSelectDate,
  onChangeMonth,
  onEditRecord,
  compact = false,
}) {
  const { changeSelectedMonth, deleteExerciseRecord, calorieOptions } = useFitness();
  const cells = getMonthCalendarGrid(year, month);
  const today = getTodayString();
  const moveMonth = onChangeMonth || changeSelectedMonth;
  const dayRecords = selectedDate ? daily?.[selectedDate]?.records || [] : [];

  return (
    <div className="calendar-wrap">
      <div className="calendar">
        <div className="calendar__header" aria-label="Calendar month">
          <button
            type="button"
            className="icon-btn"
            aria-label="Previous month"
            onClick={() => moveMonth(-1)}
          >
            <FiChevronLeft />
          </button>
          <strong>{formatMonthLabel(year, month)}</strong>
          <button
            type="button"
            className="icon-btn"
            aria-label="Next month"
            onClick={() => moveMonth(1)}
          >
            <FiChevronRight />
          </button>
        </div>

        <div className="calendar__weekdays">
          {WEEKDAYS.map((day) => (
            <span key={day}>{day}</span>
          ))}
        </div>

        <div className="calendar__grid">
          {cells.map((cell) => {
            const dayData = daily?.[cell.date];
            const hasWorkout = Boolean(dayData && dayData.records.length > 0);
            const classes = [
              'calendar__cell',
              !cell.inMonth ? 'calendar__cell--muted' : '',
              cell.date === today ? 'calendar__cell--today' : '',
              hasWorkout ? 'calendar__cell--workout' : '',
              cell.date === selectedDate ? 'calendar__cell--selected' : '',
            ]
              .filter(Boolean)
              .join(' ');

            return (
              <button
                key={cell.date}
                type="button"
                className={classes}
                disabled={!cell.inMonth}
                onClick={() => onSelectDate?.(cell.date)}
                aria-label={`${formatDisplayDate(cell.date)}${hasWorkout ? ', workout logged' : ''}`}
              >
                <span className="calendar__day">{cell.day}</span>
                {hasWorkout && <span className="calendar__dot" />}
                {!compact && hasWorkout && (
                  <span className="calendar__mini">
                    {dayData.records.length} {dayData.records.length === 1 ? 'entry' : 'entries'}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="calendar__legend">
          <span><i className="legend-dot legend-dot--workout" /> Workout day</span>
          <span><i className="legend-dot legend-dot--today" /> Today</span>
        </div>
      </div>

      {selectedDate && (
        <div className="calendar-details">
          <div className="calendar-details__head">
            <h3>{formatDisplayDate(selectedDate)}</h3>
            <div className="calendar-details__badges">
              {dayRecords.length > 0 && (
                <span className="badge badge--orange">
                  ≈ {formatCalories(
                      Math.round(
                        dayRecords.reduce(
                          (sum, record) => sum + estimateRecordCalories(record, calorieOptions),
                          0
                        ) * 10
                      ) / 10
                    )}
                </span>
              )}
              <span className="badge badge--green">
                {dayRecords.length} {dayRecords.length === 1 ? 'exercise' : 'exercises'}
              </span>
            </div>
          </div>
          {dayRecords.length === 0 ? (
            <p className="muted">No exercises recorded on this date.</p>
          ) : (
            <ul className="activity-list">
              {dayRecords.map((record) => (
                <li key={record.id} className="activity-list__item">
                  <div>
                    <strong>{record.name}</strong>
                    <span className="muted">
                      {record.category} · {formatAmount(record.value, record.unit)} · ≈{' '}
                      {formatCalories(estimateRecordCalories(record, calorieOptions))}
                      {record.notes ? ` · ${record.notes}` : ''}
                    </span>
                  </div>
                  <div className="activity-list__actions">
                    {onEditRecord && (
                      <button
                        type="button"
                        className="icon-text-btn"
                        onClick={() => onEditRecord(record)}
                      >
                        Edit
                      </button>
                    )}
                    <button
                      type="button"
                      className="icon-text-btn icon-text-btn--danger"
                      onClick={() => deleteExerciseRecord(record.id)}
                    >
                      Delete
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
