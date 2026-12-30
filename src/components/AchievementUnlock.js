import React, { useEffect, useRef } from 'react';
import { FiVolume2, FiVolumeX } from 'react-icons/fi';
import { MEDAL_TIERS, XP_REWARDS } from '../data/medals.js';
import MedalArt from './MedalArt.js';

const PARTICLES = Array.from({ length: 26 }, (_, index) => {
  const angle = (index * 360) / 26;
  const distance = 95 + (index % 5) * 22;
  return {
    angle,
    x: Math.round(Math.cos((angle * Math.PI) / 180) * distance),
    y: Math.round(Math.sin((angle * Math.PI) / 180) * distance),
    delay: (index % 6) * 0.06,
    size: index % 3 === 0 ? 7 : 4,
  };
});

function playChime() {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    const context = new AudioContextClass();
    const notes = [659.25, 880, 1174.66];
    notes.forEach((frequency, index) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const start = context.currentTime + index * 0.11;
      oscillator.type = 'triangle';
      oscillator.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.12, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.42);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(start);
      oscillator.stop(start + 0.45);
    });
    window.setTimeout(() => context.close().catch(() => {}), 1200);
  } catch {
    // Sound is optional; never surface an error if audio is blocked.
  }
}

export default function AchievementUnlock({
  medal,
  remaining = 1,
  replay = false,
  soundMuted = false,
  onToggleSound,
  onContinue,
}) {
  const continueRef = useRef(null);

  useEffect(() => {
    if (!medal) return undefined;
    continueRef.current?.focus();
    if (!soundMuted) playChime();
    const onKeyDown = (event) => {
      if (event.key === 'Escape' || event.key === 'Enter') onContinue();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [medal, soundMuted, onContinue]);

  if (!medal) return null;
  const tier = MEDAL_TIERS[medal.tier] || MEDAL_TIERS.bronze;

  return (
    <div className="unlock-overlay" role="dialog" aria-modal="true" aria-labelledby="unlock-title">
      <div className="unlock-overlay__backdrop" onClick={onContinue} />
      <div className="unlock-card" style={{ '--tier-glow': tier.glow }}>
        <button
          type="button"
          className="unlock-overlay__sound icon-btn"
          onClick={onToggleSound}
          aria-label={soundMuted ? 'Unmute achievement sound' : 'Mute achievement sound'}
          title={soundMuted ? 'Unmute sound' : 'Mute sound'}
        >
          {soundMuted ? <FiVolumeX /> : <FiVolume2 />}
        </button>

        <div className="unlock-card__stage">
          <div className="unlock-card__halo" aria-hidden="true" />
          <div className="unlock-card__particles" aria-hidden="true">
            {PARTICLES.map((particle, index) => (
              <span
                key={index}
                style={{
                  '--px': `${particle.x}px`,
                  '--py': `${particle.y}px`,
                  '--delay': `${particle.delay}s`,
                  width: particle.size,
                  height: particle.size,
                }}
              />
            ))}
          </div>
          <div className="unlock-card__medal">
            <MedalArt medal={medal} size={158} />
          </div>
        </div>

        <span className="eyebrow">{replay ? 'Medal Showcase' : 'Achievement Unlocked'}</span>
        <h2 id="unlock-title" className="unlock-card__title">{medal.name}</h2>
        <span className={`medal-tier medal-tier--${medal.tier}`}>{tier.label} Medal</span>
        <p className="unlock-card__description">{medal.description}</p>
        {!replay && (
          <p className="unlock-card__xp">+{XP_REWARDS.medal} XP · Reward saved to your profile</p>
        )}
        {!replay && remaining > 1 && (
          <p className="unlock-card__queue">{remaining - 1} more achievement{remaining - 1 === 1 ? '' : 's'} to celebrate</p>
        )}

        <button
          ref={continueRef}
          type="button"
          className="btn btn--primary unlock-card__continue"
          onClick={onContinue}
        >
          {replay ? 'Done' : 'Continue'}
        </button>
      </div>
    </div>
  );
}
