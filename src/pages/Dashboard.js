import React, { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  FiActivity,
  FiChevronLeft,
  FiChevronRight,
  FiClock,
  FiEdit2,
  FiNavigation,
  FiPlus,
  FiTarget,
  FiTrash2,
  FiTrendingUp,
} from 'react-icons/fi';
import { useFitness } from '../context/FitnessContext';
import {
  calculateGoalProgress,
  estimateRecordCalories,
  formatDisplayDate,
  formatMonthLabel,
} from '../utils/calculations';
import { formatAmount, formatCalories } from '../utils/exerciseData';
import StreakCard from '../components/StreakCard';
import SummaryCard from '../components/SummaryCard';
import ExerciseBreakdown from '../components/ExerciseBreakdown';
import Calendar from '../components/Calendar';
import ProgressBar from '../components/ProgressBar';
import { MiniTrendChart } from '../components/Charts';
import SmartInsights from '../components/SmartInsights';
import LevelCard from '../components/LevelCard';
import DeveloperCredit from '../components/DeveloperCredit';
import AchievementShowcase from '../components/AchievementShowcase';

export default function Dashboard() {
  const {
    exercises,
    goals,
    customExercises,
    theme,
    selectedMonth,
    focusDate,
    todayTotals,
    monthlyTotals,
    todayCalories,
    monthlyCalories,
    calorieOptions,
    weightKg,
    changeSelectedMonth,
    setFocusDate,
    deleteExerciseRecord,
    smartInsights,
    levelInfo,
    achievements,
    medalsUnlocked,
    totalMedals,
  } = useFitness();
  const navigate = useNavigate();

  const monthLabel = formatMonthLabel(selectedMonth.year, selectedMonth.month);

  const recentActivities = useMemo(
    () =>
      [...exercises]
        .sort((a, b) => {
          const byDate = b.date.localeCompare(a.date);
          return byDate !== 0
            ? byDate
            : String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
        })
        .slice(0, 6),
    [exercises]
  );

  const monthlyGoalProgress = useMemo(
    () =>
      goals
        .filter((goal) => goal.period === 'monthly')
        .map((goal) =>
          calculateGoalProgress(goal, exercises, {
            year: selectedMonth.year,
            month: selectedMonth.month,
            ...calorieOptions,
          })
        ),
    [goals, exercises, selectedMonth, calorieOptions]
  );

  const avgGoalPercent = monthlyGoalProgress.length
    ? Math.round(
        monthlyGoalProgress.reduce((sum, item) => sum + item.percent, 0) /
          monthlyGoalProgress.length
      )
    : 0;
  const completedGoals = monthlyGoalProgress.filter((item) => item.completed).length;

  return (
    <div className="page dashboard-page">
      <div className="page-header">
        <div>
          <span className="eyebrow">Overview</span>
          <h2>Fitness Dashboard</h2>
          <p className="muted">Track your daily work and monthly progress at a glance.</p>
        </div>
        <div className="page-header__actions">
          <div
            className="month-picker"
            aria-label="Dashboard month and year"
            title="Controls dashboard data for the selected month"
          >
            <button
              type="button"
              className="icon-btn"
              aria-label="Previous month"
              onClick={() => changeSelectedMonth(-1)}
            >
              <FiChevronLeft />
            </button>
            <strong>{monthLabel}</strong>
            <button
              type="button"
              className="icon-btn"
              aria-label="Next month"
              onClick={() => changeSelectedMonth(1)}
            >
              <FiChevronRight />
            </button>
          </div>
          <Link to="/add" className="btn btn--primary">
            <FiPlus /> Quick Add Exercise
          </Link>
        </div>
      </div>

      {/* Daily workout streak — local calendar days, integrated with saved records */}
      <StreakCard />

      <SmartInsights insights={smartInsights} />
      <LevelCard
        levelInfo={levelInfo}
        xpEntries={achievements.xp?.entries}
        medalsUnlocked={medalsUnlocked}
        totalMedals={totalMedals}
      />

      {/* Today's category totals — all calculated from saved records */}
      <div className="summary-grid summary-grid--six">
        <SummaryCard
          title="Today's Push-ups"
          value={todayTotals.pushups}
          unit="Reps"
          icon={<FiActivity />}
          accent="green"
          subtitle="Combined push-up variations"
        />
        <SummaryCard
          title="Today's Pull-ups"
          value={todayTotals.pullups}
          unit="Reps"
          icon={<FiTrendingUp />}
          accent="blue"
          subtitle="Combined pull-up variations"
        />
        <SummaryCard
          title="Today's Squats"
          value={todayTotals.squats}
          unit="Reps"
          icon={<FiActivity />}
          accent="purple"
          subtitle="Combined squat variations"
        />
        <SummaryCard
          title="Today's Running"
          value={todayTotals.running}
          unit="KM"
          icon={<FiNavigation />}
          accent="orange"
          subtitle="Distance covered"
        />
        <SummaryCard
          title="Today's Walking"
          value={todayTotals.walking}
          unit="KM"
          icon={<FiNavigation />}
          accent="teal"
          subtitle="Distance covered"
        />
        <SummaryCard
          title="Today's Estimated Burn"
          value={todayCalories}
          unit="kcal"
          icon={<FiTrendingUp />}
          accent="orange"
          subtitle={`Estimated at ${weightKg} kg`}
        />
      </div>

      <div className="dashboard-grid">
        <div className="dashboard-main">
          {/* Monthly combined category totals */}
          <section className="card">
            <div className="card__head">
              <h3>Monthly Totals · {monthLabel}</h3>
              <span className="muted">Combined where units match</span>
            </div>
            <div className="mini-stat-grid">
              <div className="mini-stat">
                <span>Push-ups (Reps)</span>
                <strong>{monthlyTotals.byCategory['Push-ups']?.Reps || 0}</strong>
              </div>
              <div className="mini-stat">
                <span>Pull-ups (Reps)</span>
                <strong>{monthlyTotals.byCategory['Pull-ups']?.Reps || 0}</strong>
              </div>
              <div className="mini-stat">
                <span>Squats (Reps)</span>
                <strong>{monthlyTotals.byCategory.Squats?.Reps || 0}</strong>
              </div>
              <div className="mini-stat">
                <span>Running (KM)</span>
                <strong>{monthlyTotals.byExercise['Running__KM']?.total || 0}</strong>
              </div>
              <div className="mini-stat">
                <span>Walking (KM)</span>
                <strong>{monthlyTotals.byExercise['Walking__KM']?.total || 0}</strong>
              </div>
              <div className="mini-stat">
                <span>Cycling (KM)</span>
                <strong>{monthlyTotals.byExercise['Cycling__KM']?.total || 0}</strong>
              </div>
              <div className="mini-stat">
                <span>Active Workout Days</span>
                <strong>{monthlyTotals.activeDays}</strong>
              </div>
              <div className="mini-stat">
                <span>Logged Activities</span>
                <strong>{monthlyTotals.records.length}</strong>
              </div>
              <div className="mini-stat">
                <span>Estimated Burn (kcal)</span>
                <strong>{monthlyCalories.total}</strong>
              </div>
            </div>
            <p className="muted tiny-text">
              Calorie burn is an estimate based on your weight ({weightKg} kg), exercise MET
              values and estimated duration. Adjust your weight in Settings.
            </p>
          </section>

          <ExerciseBreakdown
            summary={monthlyTotals}
            customExercises={customExercises}
            calorieOptions={calorieOptions}
            showAll
            title={`Exercise Breakdown · ${monthLabel}`}
          />

          <section className="card">
            <div className="card__head">
              <h3>Recent Exercise Activities</h3>
              <Link to="/history" className="link-btn">
                View all history →
              </Link>
            </div>
            {recentActivities.length === 0 ? (
              <p className="muted empty-text">
                No exercises logged yet. Add your first workout to start tracking.
              </p>
            ) : (
              <ul className="activity-list">
                {recentActivities.map((record) => (
                  <li key={record.id} className="activity-list__item">
                    <div>
                      <strong>{record.name}</strong>
                      <span className="muted">
                        {formatDisplayDate(record.date)} · {record.category} ·{' '}
                        {formatAmount(record.value, record.unit)} ·{' '}
                        {formatCalories(estimateRecordCalories(record, calorieOptions))}
                        {record.notes ? ` · ${record.notes}` : ''}
                      </span>
                    </div>
                    <div className="activity-list__actions">
                      <button
                        type="button"
                        className="icon-text-btn"
                        onClick={() => navigate(`/add?edit=${record.id}`)}
                        aria-label={`Edit ${record.name}`}
                      >
                        <FiEdit2 /> Edit
                      </button>
                      <button
                        type="button"
                        className="icon-text-btn icon-text-btn--danger"
                        onClick={() => deleteExerciseRecord(record.id)}
                        aria-label={`Delete ${record.name}`}
                      >
                        <FiTrash2 /> Delete
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="dashboard-side">
          <section className="card">
            <div className="card__head">
              <h3>Monthly Goal Progress</h3>
              <FiTarget className="text-green" />
            </div>
            {monthlyGoalProgress.length === 0 ? (
              <div className="empty-text">
                <p className="muted">You have not set any monthly goals for {monthLabel}.</p>
                <Link to="/goals" className="btn btn--secondary btn--sm">
                  Create a Goal
                </Link>
              </div>
            ) : (
              <>
                <div className="goal-summary">
                  <strong className="goal-summary__percent">{avgGoalPercent}%</strong>
                  <span className="muted">
                    {completedGoals} of {monthlyGoalProgress.length} completed
                  </span>
                </div>
                <ProgressBar percent={avgGoalPercent} label="Average goal completion" />
                <div className="goal-mini-list">
                  {monthlyGoalProgress.slice(0, 5).map((item) => (
                    <div key={item.goal.id} className="goal-mini-list__item">
                      <div className="goal-mini-list__row">
                        <span>{item.goal.name}</span>
                        <strong>
                          {Number(item.current.toFixed(2))}/{item.target} {item.goal.unit}
                        </strong>
                      </div>
                      <ProgressBar percent={item.percent} showLabel={false} />
                    </div>
                  ))}
                </div>
                <Link to="/goals" className="link-btn">
                  Manage goals →
                </Link>
              </>
            )}
          </section>

          <section className="card">
            <div className="card__head">
              <h3>
                <FiClock /> Workout Calendar
              </h3>
              <span className="muted">Tap a day</span>
            </div>
            <Calendar
              year={selectedMonth.year}
              month={selectedMonth.month}
              daily={monthlyTotals.daily}
              selectedDate={focusDate}
              onSelectDate={setFocusDate}
              onChangeMonth={changeSelectedMonth}
              compact
            />
          </section>

          <section className="card">
            <div className="card__head">
              <h3>Push-up Trend</h3>
              <span className="muted">Last 6 months · Reps</span>
            </div>
            <MiniTrendChart
              exercises={exercises}
              year={selectedMonth.year}
              month={selectedMonth.month}
              theme={theme}
            />
          </section>
        </div>
      </div>

      <AchievementShowcase />

      <DeveloperCredit />
    </div>
  );
}
