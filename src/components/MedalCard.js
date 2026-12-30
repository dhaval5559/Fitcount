import React from 'react';
import { FiLock } from 'react-icons/fi';
import { MEDAL_TIERS } from '../data/medals.js';
import MedalArt from './MedalArt.js';

export default function MedalCard({ medal, onSelect }) {
  const tier = MEDAL_TIERS[medal.tier] || MEDAL_TIERS.bronze;
  return (
    <button
      type="button"
      className={`medal-card ${medal.unlocked ? 'is-earned' : 'is-locked'}`}
      onClick={() => onSelect(medal)}
      aria-label={`${medal.name}, ${tier.label} tier, ${medal.unlocked ? 'earned' : 'locked'}`}
    >
      <span className="medal-card__ribbon-glow" style={{ '--tier-glow': tier.glow }} aria-hidden="true" />
      <MedalArt medal={medal} size={104} locked={!medal.unlocked} />
      <div className="medal-card__body">
        <div className="medal-card__meta">
          <span className={`medal-tier medal-tier--${medal.tier}`}>{tier.label}</span>
          {medal.unlocked ? (
            <span className="medal-card__status">Earned</span>
          ) : (
            <span className="medal-card__status medal-card__status--locked">
              <FiLock aria-hidden="true" /> Locked
            </span>
          )}
        </div>
        <strong className="medal-card__name">{medal.name}</strong>
        <p className="medal-card__requirement">{medal.requirement}</p>
        {medal.unlocked ? (
          <span className="medal-card__date">
            Unlocked {medal.unlockedAt ? new Date(`${medal.unlockedAt}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'}
          </span>
        ) : (
          <div className="medal-card__progress">
            <div className="medal-card__progress-bar">
              <span style={{ width: `${medal.percent}%` }} />
            </div>
            <span className="medal-card__progress-text">
              {medal.progressLabel} · {medal.percent}%
            </span>
          </div>
        )}
      </div>
    </button>
  );
}
