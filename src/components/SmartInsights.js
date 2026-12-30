import React from 'react';
import { Link } from 'react-router-dom';
import { FiCompass, FiStar } from 'react-icons/fi';

export default function SmartInsights({ insights = [] }) {
  return (
    <section className="card insights-card">
      <div className="card__head">
        <div>
          <h3><FiStar className="text-green" /> Smart Insights</h3>
          <p className="muted">Generated locally from your recorded activity</p>
        </div>
        <Link to="/analytics" className="link-btn">
          Explore analytics →
        </Link>
      </div>
      {insights.length === 0 ? (
        <p className="muted empty-text">
          Log a workout to see insights based on your recorded activity.
        </p>
      ) : (
        <ul className="insights-list">
          {insights.map((text, index) => (
            <li key={`${index}-${text}`}>
              <FiCompass aria-hidden="true" />
              <span>{text}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="muted tiny-text">
        Insights describe logged activity only and never assess physical strength or fitness.
      </p>
    </section>
  );
}
