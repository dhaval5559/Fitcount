import React, { useEffect } from 'react';
import { FiAward, FiPlay, FiX } from 'react-icons/fi';
import { MEDAL_TIERS } from '../data/medals.js';
import MedalArt from './MedalArt.js';

export default function MedalDetail({ medal, onClose, onReplay }) {
  useEffect(() => {
    if (!medal) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [medal, onClose]);

  if (!medal) return null;
  const tier = MEDAL_TIERS[medal.tier] || MEDAL_TIERS.bronze;

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="modal medal-detail"
        role="dialog"
        aria-modal="true"
        aria-labelledby="medal-detail-title"
        onClick={(event) => event.stopPropagation()}
      >
        <button type="button" className="icon-btn medal-detail__close" onClick={onClose} aria-label="Close medal details">
          <FiX />
        </button>
        <div className="medal-detail__stage">
          <span className="medal-detail__aura" style={{ '--tier-glow': tier.glow }} aria-hidden="true" />
          <MedalArt medal={medal} size={150} locked={!medal.unlocked} />
        </div>
        <div className="medal-detail__text">
          <span className={`medal-tier medal-tier--${medal.tier}`}>{tier.label} Medal</span>
          <h3 id="medal-detail-title">{medal.name}</h3>
          <p>{medal.description}</p>
        </div>
        <div className="medal-detail__requirements">
          <div className="medal-detail__row">
            <span>Requirement</span>
            <strong>{medal.requirement}</strong>
          </div>
          <div className="medal-detail__row">
            <span>Status</span>
            <strong>{medal.unlocked ? 'Earned' : 'Locked'}</strong>
          </div>
          {medal.unlocked ? (
            <div className="medal-detail__row">
              <span>Unlocked on</span>
              <strong>
                {medal.unlockedAt
                  ? new Date(`${medal.unlockedAt}T12:00:00`).toLocaleDateString('en-US', {
                      month: 'long',
                      day: 'numeric',
                      year: 'numeric',
                    })
                  : '—'}
              </strong>
            </div>
          ) : (
            <>
              <div className="medal-detail__row">
                <span>Your progress</span>
                <strong>{medal.progressLabel}</strong>
              </div>
              <div className="medal-card__progress-bar medal-detail__bar">
                <span style={{ width: `${medal.percent}%` }} />
              </div>
            </>
          )}
        </div>
        <div className="modal__actions">
          {medal.unlocked && (
            <button type="button" className="btn btn--secondary" onClick={() => onReplay(medal)}>
              <FiPlay /> Replay Animation
            </button>
          )}
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            Close
          </button>
        </div>
        <p className="medal-detail__note">
          <FiAward aria-hidden="true" /> Medals celebrate logged participation and are not fitness
          or health ratings.
        </p>
      </div>
    </div>
  );
}
