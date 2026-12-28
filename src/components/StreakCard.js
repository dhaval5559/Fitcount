import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiPlus } from 'react-icons/fi';
import { useFitness } from '../context/FitnessContext';
import { getMidnightCountdown } from '../utils/streak';
import { formatDisplayDate } from '../utils/calculations';

const STATUS_LABELS = {
  active: 'Today’s Status: Workout Completed',
  pending: 'Today’s Status: Pending',
  broken: 'Today’s Status: Broken',
};

const STATUS_PILLS = {
  active: 'Active',
  pending: 'Pending',
  broken: 'Broken',
};

// Premium dashboard streak card: flame, current & longest streak, today's
// status, weekly Monday–Sunday activity, motivational message and live
// countdown to local midnight.
export default function StreakCard() {
  const { streak, streakStatus, weeklyActivity, todayKey } = useFitness();
  const { currentStreak = 0, longestStreak = 0, workoutDates = [] } = streak || {};
  const { status = 'broken', todayCompleted = false, message = 'Start your workout streak today!' } =
    streakStatus || {};

  const [countdown, setCountdown] = useState(() => getMidnightCountdown());
  const [celebrate, setCelebrate] = useState(false);
  const previousStreak = useRef(currentStreak);

  // Live countdown only ticks while today's workout is still pending.
  useEffect(() => {
    if (status !== 'pending') return undefined;
    setCountdown(getMidnightCountdown());
    const timer = window.setInterval(() => setCountdown(getMidnightCountdown()), 1000);
    return () => window.clearInterval(timer);
  }, [status, todayKey]);

  // Flame animation whenever the streak increases.
  useEffect(() => {
    if (currentStreak > previousStreak.current) {
      setCelebrate(true);
      const timer = window.setTimeout(() => setCelebrate(false), 1400);
      previousStreak.current = currentStreak;
      return () => window.clearTimeout(timer);
    }
    previousStreak.current = currentStreak;
    return undefined;
  }, [currentStreak]);

  const motivationalMessage =
    status === 'pending'
      ? 'Complete your workout before midnight to keep your streak alive.'
      : status === 'active' && currentStreak > 0
        ? `${message} Record a workout tomorrow to continue your streak.`
        : currentStreak === 0
          ? 'Start a new streak today!'
          : message;

  const completedDates = new Set(workoutDates);

  return (
    <section
      className={`streak-card streak-card--${status}${celebrate ? ' streak-card--celebrate' : ''}`}
      aria-label="Daily workout streak"
    >
      <div className="streak-card__glow" aria-hidden="true" />

      <div className="streak-card__main">
        <div className="streak-card__headline">
          <span className="streak-card__flame" aria-hidden="true">
            🔥
          </span>
          <div className="streak-card__headline-text">
            <h3 className="streak-card__title">
              <span key={currentStreak} className="streak-card__number">
                {currentStreak}
              </span>{' '}
              Day Streak
            </h3>
            <p className="streak-card__longest">
              Longest Streak: <strong>{longestStreak}</strong> {longestStreak === 1 ? 'Day' : 'Days'}
            </p>
          </div>
        </div>

        <div className="streak-card__status-row">
          <span className={`streak-card__status streak-card__status--${status}`}>
            {STATUS_LABELS[status]}
          </span>
          <span className={`streak-card__pill streak-card__pill--${status}`}>
            {STATUS_PILLS[status]}
          </span>
          {!todayCompleted && (
            <Link to="/add" className="btn btn--sm streak-card__cta">
              <FiPlus /> Log workout
            </Link>
          )}
        </div>

        <p className="streak-card__message" aria-live="polite">
          {motivationalMessage}
        </p>
      </div>

      <div className="streak-card__side">
        <div className="streak-card__week" role="list" aria-label="This week's workout activity">
          {weeklyActivity.map((day) => (
            <div
              key={day.date}
              role="listitem"
              className={[
                'streak-card__day',
                day.completed ? 'streak-card__day--done' : 'streak-card__day--empty',
                day.isToday ? 'streak-card__day--today' : '',
                day.isFuture ? 'streak-card__day--future' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              title={`${formatDisplayDate(day.date)}: ${
                day.completed || completedDates.has(day.date) ? 'Workout completed' : 'No workout'
              }`}
              aria-label={`${formatDisplayDate(day.date)}: ${
                day.completed ? 'workout completed' : 'no recorded workout'
              }${day.isToday ? ', today' : ''}`}
            >
              <span className="streak-card__day-label">{day.label}</span>
              <span className="streak-card__day-dot" aria-hidden="true">
                {day.completed ? '🔥' : ''}
              </span>
            </div>
          ))}
        </div>

        <div className="streak-card__countdown">
          {status === 'active' ? (
            <span className="streak-card__secured">Today&apos;s streak secured! 🔥</span>
          ) : status === 'pending' ? (
            <span>
              Time left to maintain streak:{' '}
              <strong className="streak-card__timer">{countdown.label}</strong>
            </span>
          ) : (
            <span className="muted">Record a workout today to begin your streak.</span>
          )}
        </div>
      </div>
    </section>
  );
}
