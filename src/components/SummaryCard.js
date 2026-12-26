import React from 'react';

export default function SummaryCard({
  title,
  value = 0,
  unit = '',
  icon,
  accent = 'green',
  subtitle,
  onClick,
}) {
  const displayValue =
    typeof value === 'number' ? Number(value.toFixed(2)).toLocaleString() : value;

  const content = (
    <>
      <div className="summary-card__top">
        <span className={`summary-card__icon summary-card__icon--${accent}`}>{icon}</span>
        {unit && <span className="summary-card__unit">{unit}</span>}
      </div>
      <div className="summary-card__value">
        {displayValue}
        {unit ? <span className="summary-card__value-unit"> {unit}</span> : null}
      </div>
      <div className="summary-card__title">{title}</div>
      {subtitle && <div className="summary-card__subtitle">{subtitle}</div>}
    </>
  );

  if (onClick) {
    return (
      <button type="button" className="summary-card summary-card--clickable" onClick={onClick}>
        {content}
      </button>
    );
  }
  return <div className="summary-card">{content}</div>;
}
