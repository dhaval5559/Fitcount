import React, { useCallback, useEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  FiBarChart2,
  FiCalendar,
  FiClock,
  FiHome,
  FiMoreHorizontal,
  FiPlus,
  FiSettings,
  FiTarget,
} from 'react-icons/fi';
import { NAV_ITEMS } from './Sidebar';
import './MobileLiquidNav.css';

// Routes come from the existing NAV_ITEMS export — no new routes are introduced.
const routeFor = (path) => NAV_ITEMS.find((item) => item.path === path);

const PRIMARY_ITEMS = [
  { ...routeFor('/'), icon: FiHome },
  { ...routeFor('/add'), icon: FiPlus },
  { ...routeFor('/monthly'), icon: FiCalendar },
  { ...routeFor('/goals'), icon: FiTarget },
  { ...routeFor('/analytics'), icon: FiBarChart2 },
];

// Remaining existing routes are reachable through the accessible More menu.
const MORE_ITEMS = [
  { ...routeFor('/history'), icon: FiClock },
  { ...routeFor('/settings'), icon: FiSettings },
];

const MORE_PATHS = MORE_ITEMS.map((item) => item.path);
const ITEM_COUNT = PRIMARY_ITEMS.length + 1;

function isPathActive(pathname, path) {
  return path === '/' ? pathname === '/' : pathname === path || pathname.startsWith(`${path}/`);
}

// Apple iOS 26-style floating Liquid Glass bottom navigation for mobile.
// Hidden by CSS on desktop (>= 981px) so the existing sidebar remains unchanged.
export default function MobileLiquidNav() {
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  const moreBtnRef = useRef(null);
  const firstMenuLinkRef = useRef(null);

  const activePrimaryIndex = PRIMARY_ITEMS.findIndex((item) =>
    isPathActive(location.pathname, item.path)
  );
  const moreActive = MORE_PATHS.some((path) => isPathActive(location.pathname, path));
  const activeIndex =
    activePrimaryIndex >= 0 ? activePrimaryIndex : moreActive ? PRIMARY_ITEMS.length : 0;

  const closeMenu = useCallback(() => setMenuOpen(false), []);
  const toggleMenu = useCallback(() => setMenuOpen((open) => !open), []);

  // Close the More sheet whenever the route changes.
  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  // Dismiss on outside tap or Escape, restoring keyboard focus to the More button.
  useEffect(() => {
    if (!menuOpen) return undefined;
    const onPointerDown = (event) => {
      if (menuRef.current?.contains(event.target)) return;
      if (moreBtnRef.current?.contains(event.target)) return;
      setMenuOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        moreBtnRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  useEffect(() => {
    if (menuOpen) firstMenuLinkRef.current?.focus();
  }, [menuOpen]);

  return (
    <nav className="liquid-nav-wrap" aria-label="Mobile navigation">
      <div
        className="liquid-nav"
        style={{ '--liquid-active-index': activeIndex, '--liquid-item-count': ITEM_COUNT }}
      >
        <span className="liquid-nav__ambient" aria-hidden="true" />
        {/* Single sliding active glass indicator behind the selected icon. */}
        <span className="liquid-nav__indicator" aria-hidden="true" />

        <div className="liquid-nav__items">
          {PRIMARY_ITEMS.map(({ path, label, icon: Icon }) => {
            const active = isPathActive(location.pathname, path);
            return (
              <NavLink
                key={path}
                to={path}
                end={path === '/'}
                aria-label={label}
                title={label}
                className={`liquid-nav__item${active ? ' is-active' : ''}`}
              >
                <span className="liquid-nav__icon">
                  <Icon aria-hidden="true" />
                </span>
              </NavLink>
            );
          })}

          <button
            ref={moreBtnRef}
            type="button"
            aria-label="More pages"
            title="More pages"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-controls="liquid-nav-more-menu"
            {...(moreActive ? { 'aria-current': 'page' } : {})}
            onClick={toggleMenu}
            className={`liquid-nav__item liquid-nav__more${
              moreActive || menuOpen ? ' is-active' : ''
            }`}
          >
            <span className="liquid-nav__icon">
              <FiMoreHorizontal aria-hidden="true" />
            </span>
          </button>
        </div>
      </div>

      {menuOpen && (
        <div
          ref={menuRef}
          id="liquid-nav-more-menu"
          className="liquid-nav__menu"
          role="menu"
          aria-label="More pages"
        >
          <span className="liquid-nav__menu-glow" aria-hidden="true" />
          {MORE_ITEMS.map(({ path, label, icon: Icon }, index) => {
            const active = isPathActive(location.pathname, path);
            return (
              <NavLink
                key={path}
                ref={index === 0 ? firstMenuLinkRef : undefined}
                to={path}
                role="menuitem"
                aria-label={label}
                className={`liquid-nav__menu-item${active ? ' is-active' : ''}`}
                onClick={closeMenu}
              >
                <span className="liquid-nav__menu-icon">
                  <Icon aria-hidden="true" />
                </span>
                <span className="liquid-nav__menu-label">{label}</span>
                {active && (
                  <span className="liquid-nav__menu-check" aria-hidden="true">
                    ✓
                  </span>
                )}
              </NavLink>
            );
          })}
        </div>
      )}
    </nav>
  );
}
