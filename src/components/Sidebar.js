import React from 'react';
import { NavLink } from 'react-router-dom';
import { FaDumbbell } from 'react-icons/fa';
import {
  FiActivity,
  FiAward,
  FiBarChart2,
  FiCalendar,
  FiClock,
  FiPlusCircle,
  FiSettings,
  FiTarget,
  FiTrendingUp,
} from 'react-icons/fi';

export const NAV_ITEMS = [
  { path: '/', label: 'Dashboard', icon: FiActivity },
  { path: '/add', label: 'Add Exercise', icon: FiPlusCircle },
  { path: '/monthly', label: 'Monthly Tracker', icon: FiCalendar },
  { path: '/goals', label: 'Goals', icon: FiTarget },
  { path: '/analytics', label: 'Analytics', icon: FiBarChart2 },
  { path: '/badges', label: 'Badges', icon: FiAward },
  { path: '/records', label: 'Records', icon: FiTrendingUp },
  { path: '/history', label: 'History', icon: FiClock },
  { path: '/settings', label: 'Settings', icon: FiSettings },
];

export default function Sidebar() {
  return (
    <aside className="sidebar">
      <NavLink to="/" className="brand" aria-label="FitCount home">
        <span className="brand__mark">
          <FaDumbbell />
        </span>
        <span className="brand__text">
          Fit<span>Count</span>
        </span>
      </NavLink>

      <nav className="sidebar__nav" aria-label="Main navigation">
        {NAV_ITEMS.map(({ path, label, icon: Icon }) => (
          <NavLink
            key={path}
            to={path}
            end={path === '/'}
            className={({ isActive }) => `sidebar__link ${isActive ? 'is-active' : ''}`}
          >
            <Icon className="sidebar__icon" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="sidebar__footer">
        <span className="status-dot" />
        <div>
          <strong>Private by design</strong>
          <p>Data saved in this browser only</p>
        </div>
      </div>
    </aside>
  );
}
