import React from 'react';
import { FiAward, FiCalendar, FiTarget, FiTrendingUp, FiZap } from 'react-icons/fi';
import { formatAmount } from '../utils/exerciseData.js';

export default function MonthlySummary({ summary }) {
  const {
    label,
    activeDays,
    totalEntries,
    byExercise,
    runningKm,
    goalsCompleted,
    medalsUnlocked,
    xpEarned,
    personalRecords,
    mostFrequentCategory,
  } = summary;

  return (
    <section className="card monthly-summary">
      <div className="card__head">
        <div>
          <h3><FiCalendar /> Monthly Activity Summary · {label}</h3>
          <p className="muted">A complete recap of what you recorded this month</p>
        </div>
        <span className="badge badge--green">{activeDays} active days</span>
      </div>

      <div className="mini-stat-grid">
        <div className="mini-stat">
          <span>Active Days</span>
          <strong>{activeDays}</strong>
        </div>
        <div className="mini-stat">
          <span>Exercise Entries</span>
          <strong>{totalEntries}</strong>
        </div>
        <div className="mini-stat">
          <span>Running Distance</span>
          <strong>{runningKm} KM</strong>
        </div>
        <div className="mini-stat">
          <span>Goals Completed</span>
          <strong>{goalsCompleted}</strong>
        </div>
        <div className="mini-stat">
          <span>Medals Unlocked</span>
          <strong>{medalsUnlocked.length}</strong>
        </div>
        <div className="mini-stat">
          <span>XP Earned</span>
          <strong>{xpEarned}</strong>
        </div>
        <div className="mini-stat">
          <span>Personal Records</span>
          <strong>{personalRecords.length}</strong>
        </div>
        <div className="mini-stat">
          <span>Top Category</span>
          <strong>{mostFrequentCategory ? mostFrequentCategory.label : '—'}</strong>
        </div>
      </div>

      {totalEntries === 0 ? (
        <p className="muted empty-text">No workouts were logged in {label}.</p>
      ) : (
        <div className="monthly-summary__details">
          <div>
            <h4>Totals by Exercise</h4>
            <ul className="activity-list">
              {byExercise.map((item) => (
                <li key={`${item.name}__${item.unit}`} className="activity-list__item">
                  <div>
                    <strong>{item.name}</strong>
                    <span className="muted">
                      {item.category} · {item.entries} entr{item.entries === 1 ? 'y' : 'ies'}
                    </span>
                  </div>
                  <strong>{formatAmount(item.total, item.unit)}</strong>
                </li>
              ))}
            </ul>
          </div>
          <div className="monthly-summary__highlights">
            <h4>Highlights</h4>
            {medalsUnlocked.length > 0 && (
              <p><FiAward aria-hidden="true" /> Medals earned: {medalsUnlocked.map((m) => m.name).join(', ')}</p>
            )}
            {personalRecords.length > 0 && (
              <p><FiTrendingUp aria-hidden="true" /> Records set: {personalRecords.map((r) => r.label || r.key).join(', ')}</p>
            )}
            {goalsCompleted > 0 && (
              <p><FiTarget aria-hidden="true" /> {goalsCompleted} goal completion{goalsCompleted === 1 ? '' : 's'} logged</p>
            )}
            <p><FiZap aria-hidden="true" /> {xpEarned} XP earned from recorded participation</p>
          </div>
        </div>
      )}
    </section>
  );
}
