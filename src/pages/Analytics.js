import React, { useMemo, useState } from 'react';
import { FiChevronLeft, FiChevronRight, FiFilter } from 'react-icons/fi';
import { useFitness } from '../context/FitnessContext';
import {
  calculateGoalProgress,
  formatMonthLabel,
  getTodayString,
} from '../utils/calculations';
import { getAllExercises } from '../utils/exerciseData';
import { getCategoryAnalytics, RANGE_OPTIONS } from '../utils/analyticsEngine.js';
import ActivityHeatmap from '../components/ActivityHeatmap.js';
import MuscleActivityChart from '../components/MuscleActivityChart.js';
import {
  ActivityTrendChart,
  DailyCalorieChart,
  DailyExerciseChart,
  DistanceChart,
  DistributionChart,
  GoalProgressChart,
  MonthlyCalorieChart,
  MonthlyComparisonChart,
} from '../components/Charts';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export default function Analytics() {
  const {
    exercises,
    goals,
    customExercises,
    calorieOptions,
    weightKg,
    theme,
    selectedMonth,
    focusDate,
    setSelectedMonth,
    changeSelectedMonth,
    dailyEntryCounts,
    streak,
    todayKey,
    muscleMappings,
  } = useFitness();

  const [exerciseFilter, setExerciseFilter] = useState('Push-ups (Category)');
  const [range, setRange] = useState('30d');

  const { year, month } = selectedMonth;
  const years = useMemo(() => {
    const current = new Date().getFullYear();
    return Array.from({ length: 12 }, (_, index) => current - 8 + index);
  }, []);

  const allExercises = useMemo(() => getAllExercises(customExercises), [customExercises]);

  const filter = useMemo(() => {
    if (exerciseFilter === 'Push-ups (Category)') {
      return { category: 'Push-ups', unit: 'Reps' };
    }
    if (exerciseFilter === 'All (Reps)') {
      return { unit: 'Reps' };
    }
    const found = allExercises.find((item) => item.name === exerciseFilter);
    return found ? { name: found.name, unit: found.unit } : { category: 'Push-ups', unit: 'Reps' };
  }, [exerciseFilter, allExercises]);

  const categoryAnalytics = useMemo(
    () => getCategoryAnalytics(exercises, range, { customMappings: muscleMappings, today: todayKey }),
    [exercises, range, muscleMappings, todayKey]
  );

  const goalProgress = useMemo(() => {
    const monthly = goals
      .filter((goal) => goal.period === 'monthly')
      .map((goal) =>
        calculateGoalProgress(goal, exercises, { year, month, ...calorieOptions })
      );
    if (monthly.length > 0) return monthly;
    return goals
      .filter((goal) => goal.period === 'daily')
      .map((goal) =>
        calculateGoalProgress(goal, exercises, {
          date: focusDate || getTodayString(),
          ...calorieOptions,
        })
      );
  }, [goals, exercises, year, month, focusDate, calorieOptions]);

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <span className="eyebrow">Insights</span>
          <h2>Analytics</h2>
          <p className="muted">
            Visualize your workouts by day and month, plus estimated calorie burn at{' '}
            {weightKg} kg. Every chart uses the correct measurement unit.
          </p>
        </div>
      </div>

      <div className="filter-bar card">
        <div className="filter-bar__group">
          <FiFilter className="text-green" />
          <span className="filter-label">Filters</span>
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
            aria-label="Analytics month"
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
            aria-label="Analytics year"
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
        <div className="form-field filter-bar__exercise">
          <label htmlFor="analytics-exercise">Exercise</label>
          <select
            id="analytics-exercise"
            value={exerciseFilter}
            onChange={(event) => setExerciseFilter(event.target.value)}
          >
            <option value="Push-ups (Category)">Push-ups (Category)</option>
            <option value="All (Reps)">All Reps Combined</option>
            {allExercises.map((item) => (
              <option key={item.name} value={item.name}>
                {item.name} ({item.unit})
              </option>
            ))}
          </select>
        </div>
      </div>

      <MuscleActivityChart
        analytics={categoryAnalytics}
        range={range}
        onRangeChange={setRange}
        customMappings={muscleMappings}
      />

      <section className="card">
        <div className="card__head">
          <div>
            <h3>Category &amp; Exercise Activity</h3>
            <p className="muted">
              {RANGE_OPTIONS.find((option) => option.id === range)?.label || '30 Days'} · based on
              your logged entries
            </p>
          </div>
          <span className="badge badge--green">{categoryAnalytics.totalRecords} entries</span>
        </div>
        <div className="mini-stat-grid">
          <div className="mini-stat">
            <span>Logged Entries</span>
            <strong>{categoryAnalytics.totalRecords}</strong>
          </div>
          <div className="mini-stat">
            <span>Active Days</span>
            <strong>{categoryAnalytics.activeDays}</strong>
          </div>
          <div className="mini-stat">
            <span>Most Logged Category</span>
            <strong>{categoryAnalytics.mostLoggedCategory?.label || '—'}</strong>
          </div>
          <div className="mini-stat">
            <span>Most Frequent Exercise</span>
            <strong>{categoryAnalytics.mostFrequentExercise?.name || '—'}</strong>
          </div>
        </div>
        <div className="muscle-layout">
          <div className="muscle-legend">
            <h4>Entries by Category</h4>
            {categoryAnalytics.categoryFrequency.length === 0 ? (
              <p className="muted">No category activity in this period.</p>
            ) : (
              <ul className="muscle-legend__list">
                {categoryAnalytics.categoryFrequency.map((item) => (
                  <li key={item.category}>
                    <div className="muscle-legend__item">
                      <span className="muscle-legend__label">{item.label}</span>
                      <span className="muscle-legend__bar">
                        <span
                          style={{
                            width: `${
                              categoryAnalytics.totalRecords
                                ? Math.round((item.entries / categoryAnalytics.totalRecords) * 100)
                                : 0
                            }%`,
                            background: 'var(--green)',
                          }}
                        />
                      </span>
                      <strong>{item.entries}</strong>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <p className="muted tiny-text">
              Categories with no logged sessions in this period:{' '}
              {categoryAnalytics.underrepresentedCategories
                .filter((item) => item.sessions === 0)
                .map((item) => item.category)
                .join(', ') || 'None'}
              .
            </p>
          </div>
          <div className="muscle-legend">
            <h4>Most Logged Exercises</h4>
            {categoryAnalytics.exerciseDistribution.length === 0 ? (
              <p className="muted">No exercise activity in this period.</p>
            ) : (
              <ul className="activity-list">
                {categoryAnalytics.exerciseDistribution.slice(0, 8).map((item) => (
                  <li key={`${item.name}__${item.unit}`} className="activity-list__item">
                    <div>
                      <strong>{item.name}</strong>
                      <span className="muted">
                        {item.category} · {item.entries} entr{item.entries === 1 ? 'y' : 'ies'}
                      </span>
                    </div>
                    <strong>
                      {item.total.toLocaleString('en-US')} {item.unit}
                    </strong>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        <p className="muted tiny-text">
          Activity counts describe recorded entries and associated muscle groups only — they never
          assess strength, muscle size or physical condition.
        </p>
      </section>

      <div className="charts-grid">
        <DailyExerciseChart
          exercises={exercises}
          year={year}
          month={month}
          theme={theme}
          filter={filter}
          title={
            filter.name
              ? `Daily ${filter.name}`
              : filter.category
              ? `Daily ${filter.category}`
              : 'Daily Reps (All Exercises)'
          }
          subtitle={`${formatMonthLabel(year, month)} · ${filter.unit} per day`}
        />

        <MonthlyComparisonChart exercises={exercises} year={year} month={month} theme={theme} />

        <DistanceChart
          exercises={exercises}
          year={year}
          month={month}
          theme={theme}
          name="Running"
          color="green"
        />

        <DistanceChart
          exercises={exercises}
          year={year}
          month={month}
          theme={theme}
          name="Walking"
          color="blue"
        />

        <DistributionChart
          exercises={exercises}
          year={year}
          month={month}
          theme={theme}
          customExercises={customExercises}
        />

        <ActivityTrendChart
          exercises={exercises}
          year={year}
          month={month}
          theme={theme}
          unit={filter.unit}
        />

        <DailyCalorieChart
          exercises={exercises}
          year={year}
          month={month}
          theme={theme}
          options={calorieOptions}
        />

        <MonthlyCalorieChart
          exercises={exercises}
          year={year}
          month={month}
          theme={theme}
          options={calorieOptions}
        />

        <GoalProgressChart progressItems={goalProgress} theme={theme} className="chart-card--wide" />
      </div>

      <ActivityHeatmap dailyCounts={dailyEntryCounts} streak={streak} today={todayKey} />
    </div>
  );
}
