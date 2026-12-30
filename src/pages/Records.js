import React from 'react';
import { Link } from 'react-router-dom';
import { useFitness } from '../context/FitnessContext';
import PersonalRecords from '../components/PersonalRecords.js';

export default function Records() {
  const { achievements, levelInfo, totalXp } = useFitness();
  return (
    <div className="page">
      <div className="page-header">
        <div>
          <span className="eyebrow">Milestones</span>
          <h2>Personal Records</h2>
          <p className="muted">
            Highest single-session values and consistency peaks detected automatically from your
            saved workout history. Only compatible units are compared.
          </p>
        </div>
        <Link to="/badges" className="btn btn--secondary">
          View Medal Collection
        </Link>
      </div>

      <div className="summary-grid summary-grid--three">
        <div className="card collection-stat">
          <span>Records Held</span>
          <strong>{Object.keys(achievements.records || {}).length}</strong>
          <p className="muted tiny-text">Based on your logged activity</p>
        </div>
        <div className="card collection-stat">
          <span>Record-Breaker XP</span>
          <strong>
            +{(achievements.xp?.entries || [])
              .filter((entry) => entry.type === 'personalRecord')
              .reduce((sum, entry) => sum + (Number(entry.amount) || 0), 0)}{' '}
            XP
          </strong>
          <p className="muted tiny-text">+40 XP per new personal record</p>
        </div>
        <div className="card collection-stat">
          <span>Level {levelInfo.level}</span>
          <strong>{totalXp.toLocaleString('en-US')} XP</strong>
          <p className="muted tiny-text">{levelInfo.title}</p>
        </div>
      </div>

      <PersonalRecords recordsState={achievements.records} />
    </div>
  );
}
