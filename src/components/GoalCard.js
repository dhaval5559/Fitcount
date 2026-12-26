import React from 'react';
import { FiCheckCircle, FiEdit2, FiTrash2 } from 'react-icons/fi';
import ProgressBar from './ProgressBar';

function CircularProgress({ percent, completed }) {
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.min(100, percent) / 100) * circumference;
  return (
    <div className="ring">
      <svg viewBox="0 0 84 84" className="ring__svg" aria-hidden="true">
        <circle className="ring__track" cx="42" cy="42" r={radius} />
        <circle
          className={`ring__fill ${completed ? 'ring__fill--done' : ''}`}
          cx="42"
          cy="42"
          r={radius}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <span className="ring__label">{percent}%</span>
    </div>
  );
}

export default function GoalCard({ goal, progress, onEdit, onDelete }) {
  const { current, target, remaining, percent, completed } = progress;
  const periodLabel = goal.period === 'monthly' ? 'Monthly' : 'Daily';
  const scopeLabel =
    goal.type === 'category'
      ? goal.unit === 'kcal'
        ? `${goal.name} · Estimated Burn`
        : `${goal.name} (all ${goal.unit})`
      : goal.name;

  return (
    <article className={`card goal-card ${completed ? 'goal-card--completed' : ''}`}>
      <div className="goal-card__header">
        <div>
          <span className="badge badge--blue">{periodLabel} Goal</span>
          {completed && (
            <span className="badge badge--green">
              <FiCheckCircle /> Completed
            </span>
          )}
          <h3>{scopeLabel}</h3>
          <p className="muted">
            Target: {target} {goal.unit} · From {goal.startDate}
          </p>
        </div>
        <CircularProgress percent={percent} completed={completed} />
      </div>

      <ProgressBar percent={percent} color={completed ? 'green' : 'blue'} label="Goal progress" />

      <div className="goal-card__stats">
        <div>
          <span className="stat-label">Completed</span>
          <strong>
            {Number(current.toFixed(2))} {goal.unit}
          </strong>
        </div>
        <div>
          <span className="stat-label">Remaining</span>
          <strong>
            {Number(remaining.toFixed(2))} {goal.unit}
          </strong>
        </div>
        <div>
          <span className="stat-label">Target</span>
          <strong>
            {target} {goal.unit}
          </strong>
        </div>
      </div>

      <div className="goal-card__actions">
        <button type="button" className="icon-text-btn" onClick={() => onEdit?.(goal)}>
          <FiEdit2 /> Edit
        </button>
        <button type="button" className="icon-text-btn icon-text-btn--danger" onClick={() => onDelete?.(goal)}>
          <FiTrash2 /> Delete
        </button>
      </div>
    </article>
  );
}
