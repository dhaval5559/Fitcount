import React, { useMemo, useState } from 'react';
import { FiChevronLeft, FiChevronRight, FiFilter } from 'react-icons/fi';
import { useFitness } from '../context/FitnessContext';
import {
  calculateGoalProgress,
  formatMonthLabel,
  getTodayString,
} from '../utils/calculations';
import { getAllExercises } from '../utils/exerciseData';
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
  } = useFitness();

  const [exerciseFilter, setExerciseFilter] = useState('Push-ups (Category)');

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
    </div>
  );
}
