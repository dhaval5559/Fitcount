import React from 'react';
import { FiAward, FiZap } from 'react-icons/fi';

const REWARD_LABELS = {
  workout: 'Workouts logged',
  dailyGoal: 'Daily goals',
  monthlyGoal: 'Monthly goals',
  medal: 'Medals unlocked',
  personalRecord: 'Personal records',
};

export default function LevelCard({ levelInfo, xpEntries = [], medalsUnlocked = 0, totalMedals = 0 }) {
  const breakdown = Object.entries(REWARD_LABELS)
    .map(([type, label]) => ({
      type,
      label,
      xp: xpEntries.filter((entry) => entry.type === type).reduce((sum, entry) => sum + (Number(entry.amount) || 0), 0),
    }))
    .filter((item) => item.xp > 0);

  return (
    <section className="card level-card">
      <div className="card__head">
        <div>
          <h3><FiZap className="text-green" /> Level {levelInfo.level} · {levelInfo.title}</h3>
          <p className="muted">XP reflects recorded participation, not physical fitness.</p>
        </div>
        <span className="badge badge--green">{levelInfo.totalXp.toLocaleString('en-US')} XP</span>
      </div>
      <div className="level-card__progress">
        <div className="level-card__labels">
          <span>Level {levelInfo.level}</span>
          <strong>
            {levelInfo.remaining.toLocaleString('en-US')} XP to Level {levelInfo.level + 1}
          </strong>
        </div>
        <div
          className="level-card__bar"
          role="progressbar"
          aria-label="XP progress to next level"
          aria-valuenow={levelInfo.percent}
          aria-valuemin="0"
          aria-valuemax="100"
        >
          <span style={{ width: `${levelInfo.percent}%` }} />
        </div>
        <div className="level-card__range muted">
          <span>{levelInfo.levelStart.toLocaleString('en-US')} XP</span>
          <span>{levelInfo.nextLevelXp.toLocaleString('en-US')} XP</span>
        </div>
      </div>
      <div className="level-card__stats">
        <div className="mini-stat">
          <span>Earned Medals</span>
          <strong><FiAward /> {medalsUnlocked} / {totalMedals}</strong>
        </div>
        <div className="mini-stat">
          <span>XP Sources</span>
          <strong>{breakdown.length || 'None yet'}</strong>
        </div>
      </div>
      {breakdown.length > 0 && (
        <ul className="level-card__breakdown">
          {breakdown.map((item) => (
            <li key={item.type}>
              <span className="muted">{item.label}</span>
              <strong>+{item.xp} XP</strong>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
