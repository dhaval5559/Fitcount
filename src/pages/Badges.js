import React, { useMemo, useState } from 'react';
import { FiAward, FiLock } from 'react-icons/fi';
import { useFitness } from '../context/FitnessContext';
import { MEDAL_CATEGORIES } from '../data/medals.js';
import MedalCard from '../components/MedalCard.js';
import MedalDetail from '../components/MedalDetail.js';
import LevelCard from '../components/LevelCard.js';
import PersonalRecords from '../components/PersonalRecords.js';

export default function Badges() {
  const {
    medalProgress,
    medalsUnlocked,
    totalMedals,
    levelInfo,
    achievements,
    totalXp,
    replayMedal,
  } = useFitness();
  const [filter, setFilter] = useState('all');
  const [selectedMedal, setSelectedMedal] = useState(null);

  const completion = totalMedals ? Math.round((medalsUnlocked / totalMedals) * 100) : 0;
  const filtered = useMemo(() => {
    switch (filter) {
      case 'earned':
        return medalProgress.filter((medal) => medal.unlocked);
      case 'locked':
        return medalProgress.filter((medal) => !medal.unlocked);
      case 'consistency':
      case 'milestones':
      case 'personal':
        return medalProgress.filter((medal) => medal.category === filter);
      default:
        return medalProgress;
    }
  }, [filter, medalProgress]);

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <span className="eyebrow">Achievements</span>
          <h2>Medal Collection</h2>
          <p className="muted">
            Earn original metallic medals for consistency, workout milestones and personal goals —
            all calculated locally from your recorded activity.
          </p>
        </div>
      </div>

      <div className="summary-grid summary-grid--three">
        <div className="card collection-stat">
          <span><FiAward className="text-green" /> Medals Earned</span>
          <strong>{medalsUnlocked} <small>/ {totalMedals}</small></strong>
          <div className="medal-card__progress-bar">
            <span style={{ width: `${completion}%` }} />
          </div>
          <span className="muted tiny-text">{completion}% of the collection unlocked</span>
        </div>
        <div className="card collection-stat">
          <span><FiLock className="text-green" /> Still Locked</span>
          <strong>{totalMedals - medalsUnlocked}</strong>
          <p className="muted tiny-text">Check progress on each locked medal below.</p>
        </div>
        <div className="card collection-stat">
          <span>Total XP</span>
          <strong>{totalXp.toLocaleString('en-US')} <small>XP</small></strong>
          <p className="muted tiny-text">Level {levelInfo.level} · {levelInfo.title}</p>
        </div>
      </div>

      <LevelCard
        levelInfo={levelInfo}
        xpEntries={achievements.xp?.entries}
        medalsUnlocked={medalsUnlocked}
        totalMedals={totalMedals}
      />

      <section className="card collection-card">
        <div className="card__head">
          <div>
            <h3>Medal Showcase</h3>
            <p className="muted">Select any medal to inspect its design and requirements</p>
          </div>
          <div className="filter-chips" role="group" aria-label="Filter medals">
            {MEDAL_CATEGORIES.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`filter-chip ${filter === item.id ? 'is-active' : ''}`}
                aria-pressed={filter === item.id}
                onClick={() => setFilter(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="empty-card">
            <strong>No medals in this view yet</strong>
            <p className="muted">Log workouts to start filling your medal collection.</p>
          </div>
        ) : (
          <div className="medal-grid">
            {filtered.map((medal) => (
              <MedalCard key={medal.id} medal={medal} onSelect={setSelectedMedal} />
            ))}
          </div>
        )}
        <p className="muted tiny-text">
          Milestones are app achievements for recorded participation, not recommended workout
          targets or health ratings.
        </p>
      </section>

      <PersonalRecords recordsState={achievements.records} />

      <MedalDetail
        medal={selectedMedal}
        onClose={() => setSelectedMedal(null)}
        onReplay={(medal) => {
          setSelectedMedal(null);
          replayMedal(medal);
        }}
      />
    </div>
  );
}
