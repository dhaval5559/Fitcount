import React from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { FaDumbbell } from 'react-icons/fa';
import { FiMoon, FiPlus, FiSun } from 'react-icons/fi';
import { useFitness } from '../context/FitnessContext';
import { formatDisplayDate, getTodayString } from '../utils/calculations';
import { NAV_ITEMS } from './Sidebar';

export default function Navbar() {
  const { theme, toggleTheme } = useFitness();
  const location = useLocation();
  const activeItem =
    NAV_ITEMS.find((item) =>
      item.path === '/' ? location.pathname === '/' : location.pathname.startsWith(item.path)
    ) || NAV_ITEMS[0];

  return (
    <>
      <header className="topbar">
        <div className="topbar__left">
          <Link to="/" className="brand brand--mobile" aria-label="FitCount home">
            <span className="brand__mark">
              <FaDumbbell />
            </span>
            <span className="brand__text">
              Fit<span>Count</span>
            </span>
          </Link>
          <div>
            <h1 className="topbar__title">{activeItem.label}</h1>
            <p className="topbar__date">{formatDisplayDate(getTodayString())}</p>
          </div>
        </div>
        <div className="topbar__actions">
          <button
            type="button"
            className="icon-btn"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? <FiSun /> : <FiMoon />}
          </button>
          <Link to="/add" className="btn btn--primary topbar__quick-add">
            <FiPlus /> Quick Add
          </Link>
        </div>
      </header>

      <nav className="bottom-nav" aria-label="Mobile navigation">
        {NAV_ITEMS.map(({ path, label, icon: Icon }) => (
          <NavLink
            key={path}
            to={path}
            end={path === '/'}
            className={({ isActive }) => `bottom-nav__item ${isActive ? 'is-active' : ''}`}
          >
            <Icon />
            <span>{path === '/add' ? 'Add' : label.split(' ')[0]}</span>
          </NavLink>
        ))}
      </nav>
    </>
  );
}
