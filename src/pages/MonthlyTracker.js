import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiChevronLeft, FiChevronRight, FiEdit2, FiTrash2 } from 'react-icons/fi';
import { useFitness } from '../context/FitnessContext';
import {
  formatDisplayDate,
  formatMonthLabel,
  getDaysInMonth,
} from '../utils/calculations';
import { formatAmount, formatCalories } from '../utils/exerciseData';
import { estimateRecordCalories } from '../utils/calculations';
import { getMonthlySummary } from '../utils/analyticsEngine.js';
import Calendar from '../components/Calendar';
import ExerciseBreakdown from '../components/ExerciseBreakdown';
import MonthlySummary from '../components/MonthlySummary.js';
import SummaryCard from '../components/SummaryCard';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export default function MonthlyTracker() {
  const {
    exercises,
    goals,
    customExercises,
    selectedMonth,
    focusDate,
    monthlyTotals,
    monthlyCalories,
    calorieOptions,
    setSelectedMonth,
    changeSelectedMonth,
    setFocusDate,
    deleteExerciseRecord,
    achievements,
    todayKey,
  } = useFitness();
  const navigate = useNavigate();

  const { year, month } = selectedMonth;
  const monthLabel = formatMonthLabel(year, month);
  const years = useMemo(() => {
    const current = new Date().getFullYear();
    return Array.from({ length: 12 }, (_, index) => current - 8 + index);
  }, []);

  // Re-check every day of the selected month to confirm month-only totals.
  const daysInMonth = getDaysInMonth(year, month);

  const monthlySummary = useMemo(
    () =>
      getMonthlySummary({
        exercises,
        goals,
        medalsState: achievements,
        xpEntries: achievements.xp?.entries,
        recordsState: achievements.records,
        year,
        month,
        today: todayKey,
      }),
    [exercises, goals, achievements, year, month, todayKey]
  );

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <span className="eyebrow">Monthly Overview</span>
          <h2>Monthly Tracker</h2>
          <p className="muted">
            Review combined totals, individual exercises and day-by-day workouts for any month.
          </p>
        </div>
        <div className="month-picker month-picker--full">
          <button
            type="button"
            className="icon-btn"
            aria-label="Previous month"
            onClick={() => changeSelectedMonth(-1)}
          >
            <FiChevronLeft />
          </button>
          <select
            aria-label="Select month"
            value={month}
            onChange={(event) => setSelectedMonth(year, Number(event.target.value))}
          >
            {MONTH_NAMES.map((name, index) => (
              <option key={name} value={index + 1}>
                {name}
              </option>
            ))}
          </select>
          <select
            aria-label="Select year"
            value={year}
            onChange={(event) => setSelectedMonth(Number(event.target.value), month)}
          >
            {years.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="icon-btn"
            aria-label="Next month"
            onClick={() => changeSelectedMonth(1)}
          >
            <FiChevronRight />
          </button>
        </div>
      </div>

      <div className="summary-grid summary-grid--four">
        <SummaryCard
          title="Combined Push-ups"
          value={monthlyTotals.byCategory['Push-ups']?.Reps || 0}
          unit="Reps"
          accent="green"
          subtitle="All push-up exercises"
        />
        <SummaryCard
          title="Combined Pull-ups"
          value={monthlyTotals.byCategory['Pull-ups']?.Reps || 0}
          unit="Reps"
          accent="blue"
          subtitle="All pull-up exercises"
        />
        <SummaryCard
          title="Combined Squats"
          value={monthlyTotals.byCategory.Squats?.Reps || 0}
          unit="Reps"
          accent="purple"
          subtitle="All squat exercises"
        />
        <SummaryCard
          title="Active Workout Days"
          value={monthlyTotals.activeDays}
          unit={`of ${daysInMonth} days`}
          accent="orange"
          subtitle={`${monthlyTotals.records.length} logged activities`}
        />
      </div>

      <div className="summary-grid summary-grid--four">
        <SummaryCard
          title="Total Running"
          value={monthlyTotals.byExercise['Running__KM']?.total || 0}
          unit="KM"
          accent="green"
        />
        <SummaryCard
          title="Total Walking"
          value={monthlyTotals.byExercise['Walking__KM']?.total || 0}
          unit="KM"
          accent="blue"
        />
        <SummaryCard
          title="Total Cycling"
          value={monthlyTotals.byExercise['Cycling__KM']?.total || 0}
          unit="KM"
          accent="teal"
        />
        <SummaryCard
          title="Estimated Burn"
          value={monthlyCalories.total}
          unit="kcal"
          accent="orange"
          subtitle="Estimated from your workouts"
        />
      </div>

      <MonthlySummary summary={monthlySummary} />

      <div className="tracker-grid">
        <div className="tracker-main">
          <ExerciseBreakdown
            summary={monthlyTotals}
            customExercises={customExercises}
            calorieOptions={calorieOptions}
            showAll
            title={`Monthly Exercise Summary · ${monthLabel}`}
          />

          <section className="card">
            <div className="card__head">
              <h3>Date-wise Exercise History · {monthLabel}</h3>
              <span className="muted">{monthlyTotals.daysWithActivity.length} active dates</span>
            </div>
            {monthlyTotals.daysWithActivity.length === 0 ? (
              <p className="muted empty-text">No workout records for {monthLabel}.</p>
            ) : (
              <div className="date-groups">
                {monthlyTotals.daysWithActivity.map((date) => (
                  <div key={date} className="date-group">
                    <div className="date-group__head">
                      <strong>{formatDisplayDate(date)}</strong>
                      <div className="calendar-details__badges">
                        {monthlyCalories.daily[date] > 0 && (
                          <span className="badge badge--orange">
                            ≈ {formatCalories(monthlyCalories.daily[date])}
                          </span>
                        )}
                        <span className="badge badge--green">
                          {monthlyTotals.daily[date].records.length} entries
                        </span>
                      </div>
                    </div>
                    <ul className="activity-list">
                      {monthlyTotals.daily[date].records.map((record) => (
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
                            <button
                              type="button"
                              className="icon-text-btn"
                              onClick={() => navigate(`/add?edit=${record.id}`)}
                            >
                              <FiEdit2 /> Edit
                            </button>
                            <button
                              type="button"
                              className="icon-text-btn icon-text-btn--danger"
                              onClick={() => deleteExerciseRecord(record.id)}
                            >
                              <FiTrash2 /> Delete
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <div className="tracker-side">
          <section className="card">
            <div className="card__head">
              <h3>Daily Activity Calendar</h3>
              <span className="muted">Click a date</span>
            </div>
            <Calendar
              year={year}
              month={month}
              daily={monthlyTotals.daily}
              selectedDate={focusDate}
              onSelectDate={setFocusDate}
              onChangeMonth={changeSelectedMonth}
              onEditRecord={(record) => navigate(`/add?edit=${record.id}`)}
            />
          </section>
        </div>
      </div>
    </div>
  );
}
