import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiAward } from 'react-icons/fi';
import { useFitness } from '../context/FitnessContext';
import { MEDAL_TIERS } from '../data/medals.js';
import MedalArt from './MedalArt.js';
import MedalDetail from './MedalDetail.js';

export default function AchievementShowcase() {
  const { medalProgress, medalsUnlocked, totalMedals, replayMedal } = useFitness();
  const [selectedMedal, setSelectedMedal] = useState(null);

  const badges = useMemo(() => {
    const unlocked = medalProgress
      .filter((medal) => medal.unlocked)
      .sort((a, b) => String(b.unlockedAt || '').localeCompare(String(a.unlockedAt || '')));
    if (unlocked.length > 0) return unlocked.slice(0, 6);
    return medalProgress.filter((medal) => !medal.unlocked).slice(0, 4);
  }, [medalProgress]);

  return (
    <section className="card achievement-showcase" aria-labelledby="achievement-showcase-title">
      <div className="card__head achievement-showcase__head">
        <div>
          <h3 id="achievement-showcase-title">
            <FiAward className="text-green" /> Achievements
          </h3>
          <p className="muted">Your fitness milestones</p>
        </div>
        <div className="achievement-showcase__actions">
          <span className="achievement-showcase__count">
            {medalsUnlocked}/{totalMedals} Unlocked
          </span>
          <Link to="/badges" className="btn btn--secondary btn--sm">
            View All
          </Link>
        </div>
      </div>

      {medalsUnlocked === 0 && (
        <p className="muted achievement-showcase__empty">
          Log your first workout to start unlocking badges — your milestones will appear here.
        </p>
      )}

      <div className="achievement-showcase__row">
        {badges.map((medal, index) => (
          <button
            key={medal.id}
            type="button"
            className="showcase-badge"
            style={{ '--enter-delay': `${index * 55}ms` }}
            onClick={() => setSelectedMedal(medal)}
            aria-label={`${medal.name}, ${MEDAL_TIERS[medal.tier]?.label || 'Bronze'} tier, ${
              medal.unlocked ? 'earned' : 'locked'
            }`}
          >
            <MedalArt medal={medal} size={76} locked={!medal.unlocked} />
            <span className="showcase-badge__name">{medal.name}</span>
            {medal.unlocked && <span className="showcase-badge__status">Earned</span>}
          </button>
        ))}
      </div>

      <MedalDetail
        medal={selectedMedal}
        onClose={() => setSelectedMedal(null)}
        onReplay={(medal) => {
          setSelectedMedal(null);
          replayMedal(medal);
        }}
      />
    </section>
  );
}
