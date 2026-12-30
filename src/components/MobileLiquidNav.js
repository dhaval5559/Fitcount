import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  FiAward,
  FiBarChart2,
  FiCalendar,
  FiClock,
  FiHome,
  FiMoreHorizontal,
  FiPlus,
  FiSettings,
  FiTarget,
  FiTrendingUp,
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

// Remaining routes are reachable through the accessible More menu.
const MORE_ITEMS = [
  { ...routeFor('/badges'), icon: FiAward },
  { ...routeFor('/records'), icon: FiTrendingUp },
  { ...routeFor('/history'), icon: FiClock },
  { ...routeFor('/settings'), icon: FiSettings },
];

const MORE_INDEX = PRIMARY_ITEMS.length;
const MORE_PATHS = MORE_ITEMS.map((item) => item.path);
const ITEM_COUNT = MORE_INDEX + 1;
const DRAG_THRESHOLD = 8; // px before a touch becomes a drag instead of a tap

function isPathActive(pathname, path) {
  return path === '/' ? pathname === '/' : pathname === path || pathname.startsWith(`${path}/`);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(value, max));
}

// Apple iOS 26-style floating Liquid Glass bottom navigation for mobile.
// The active glass capsule can be dragged with a finger/mouse using native
// Pointer Events; taps, keyboard focus and all existing routes still work.
// Hidden by CSS on desktop (>= 981px) so the existing sidebar remains unchanged.
export default function MobileLiquidNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const navRef = useRef(null);
  const indicatorRef = useRef(null);
  const itemsRef = useRef([]);
  const menuRef = useRef(null);
  const moreBtnRef = useRef(null);
  const firstMenuLinkRef = useRef(null);

  const dragRef = useRef({ pointerId: null, isDragging: false, nearestIndex: -1 });
  const rafRef = useRef(null);
  const indicatorXRef = useRef(0);
  const suppressClicksUntilRef = useRef(0);
  const firstLayoutRef = useRef(true);

  const activePrimaryIndex = PRIMARY_ITEMS.findIndex((item) =>
    isPathActive(location.pathname, item.path)
  );
  const moreActive = MORE_PATHS.some((path) => isPathActive(location.pathname, path));
  const activeIndex =
    activePrimaryIndex >= 0 ? activePrimaryIndex : moreActive ? MORE_INDEX : 0;

  const closeMenu = useCallback(() => setMenuOpen(false), []);
  const toggleMenu = useCallback(() => setMenuOpen((open) => !open), []);

  // Measure item offsets relative to the indicator's untransformed position.
  const measureLayout = useCallback(() => {
    const nav = navRef.current;
    const indicator = indicatorRef.current;
    if (!nav || !indicator) return null;
    const navRect = nav.getBoundingClientRect();
    const inset = parseFloat(window.getComputedStyle(indicator).left) || 0;
    const baseX = navRect.left + nav.clientLeft + inset;
    const items = itemsRef.current
      .map((el) => {
        if (!el) return null;
        const rect = el.getBoundingClientRect();
        return {
          left: rect.left - baseX,
          center: rect.left + rect.width / 2 - baseX,
          width: rect.width,
        };
      })
      .filter(Boolean);
    if (!items.length) return null;
    return { baseX, items, minX: items[0].left, maxX: items[items.length - 1].left };
  }, []);

  // GPU-friendly transform; applied directly so the glass tracks the finger
  // with zero React render delay.
  const applyIndicator = useCallback((x, stretch = 0) => {
    const el = indicatorRef.current;
    if (!el) return;
    indicatorXRef.current = x;
    const scale =
      stretch > 0.001
        ? ` scale(${(1 + stretch).toFixed(3)}, ${(1 + stretch * 0.6).toFixed(3)})`
        : '';
    el.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0)${scale}`;
  }, []);

  const snapToIndex = useCallback(
    (index, instant = false) => {
      const layout = measureLayout();
      if (!layout) return;
      const x = clamp(layout.items[index]?.left ?? layout.minX, layout.minX, layout.maxX);
      const el = indicatorRef.current;
      if (el && instant) {
        el.style.transition = 'none';
        applyIndicator(x);
        window.requestAnimationFrame(() => {
          if (el) el.style.transition = '';
        });
      } else {
        applyIndicator(x);
      }
    },
    [applyIndicator, measureLayout]
  );

  const nearestIndex = useCallback((x, layout) => {
    let best = 0;
    let bestDistance = Infinity;
    layout.items.forEach((item, index) => {
      const distance = Math.abs(item.left - x);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = index;
      }
    });
    return best;
  }, []);

  const setDragNear = useCallback((index) => {
    itemsRef.current.forEach((el, i) => el?.classList.toggle('is-drag-near', i === index));
  }, []);

  const clearDragNear = useCallback(() => {
    itemsRef.current.forEach((el) => el?.classList.remove('is-drag-near'));
  }, []);

  // Coalesce pointermove updates to one visual update per animation frame.
  const scheduleFrame = useCallback(() => {
    if (rafRef.current !== null) return;
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null;
      const drag = dragRef.current;
      const layout = measureLayout();
      if (!drag.isDragging || !layout) return;

      const rawX = drag.clientX - drag.grabOffset - layout.baseX;
      const x = clamp(rawX, layout.minX, layout.maxX);
      applyIndicator(x, drag.stretch);
      // Relax the elastic stretch back to rest on the next frame.
      drag.stretch *= 0.6;
      if (drag.stretch > 0.001) scheduleFrame();

      const nextIndex = nearestIndex(x, layout);
      if (nextIndex !== drag.nearestIndex) {
        drag.nearestIndex = nextIndex;
        setDragNear(nextIndex);
        // Subtle haptic only when crossing into a new item; ignore unsupported browsers.
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          try {
            navigator.vibrate(10);
          } catch (_) {
            // Vibration is optional.
          }
        }
      }
    });
  }, [applyIndicator, measureLayout, nearestIndex, setDragNear]);

  const onPointerDown = (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const layout = measureLayout();
    if (!layout) return;

    // Grabbing the active capsule keeps the exact finger contact point;
    // starting a drag from another icon centers the capsule under the finger.
    const rect = indicatorRef.current.getBoundingClientRect();
    const onIndicator = event.clientX >= rect.left - 8 && event.clientX <= rect.right + 8;
    const grabOffset = onIndicator
      ? event.clientX - layout.baseX - indicatorXRef.current
      : rect.width / 2;

    // Capture only once dragging starts, so ordinary taps still fire link clicks.
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      clientX: event.clientX,
      lastClientX: event.clientX,
      grabOffset,
      isDragging: false,
      nearestIndex: activeIndex,
      finishing: false,
    };
  };

  const onPointerMove = (event) => {
    const drag = dragRef.current;
    if (drag.pointerId !== event.pointerId || drag.finishing) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;

    if (!drag.isDragging) {
      // Horizontal-dominant movement past the threshold starts the drag.
      if (Math.abs(dx) <= DRAG_THRESHOLD || Math.abs(dx) <= Math.abs(dy)) return;
      drag.isDragging = true;
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch (_) {
        // Pointer capture is an enhancement; direct tracking still works.
      }
      navRef.current?.classList.add('is-dragging');
      indicatorRef.current?.classList.add('is-dragging');
    }

    drag.stretch = Math.min(0.1, Math.abs(event.clientX - drag.lastClientX) * 0.005);
    drag.lastClientX = event.clientX;
    drag.clientX = event.clientX;
    scheduleFrame();
  };

  const finishDrag = useCallback(
    (event, cancelled = false) => {
      const drag = dragRef.current;
      if (!drag.pointerId || drag.pointerId !== event.pointerId || drag.finishing) return;
      drag.finishing = true;

      try {
        if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
          event.currentTarget.releasePointerCapture(event.pointerId);
        }
      } catch (_) {
        // Ignore if capture was already released.
      }
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }

      if (!drag.isDragging) {
        dragRef.current = { pointerId: null, isDragging: false, nearestIndex: -1 };
        return; // Short tap: let the normal NavLink / button click handle it.
      }

      // Suppress the browser's synthesized click after a drag to avoid double navigation.
      suppressClicksUntilRef.current = performance.now() + 400;
      navRef.current?.classList.remove('is-dragging');
      indicatorRef.current?.classList.remove('is-dragging');
      clearDragNear();

      const layout = measureLayout();
      // Compare in the same coordinate space as the rendered indicator.
      const releaseX = layout
        ? clamp(drag.clientX - drag.grabOffset - layout.baseX, layout.minX, layout.maxX)
        : 0;
      const target = cancelled || !layout ? activeIndex : nearestIndex(releaseX, layout);
      dragRef.current = { pointerId: null, isDragging: false, nearestIndex: -1 };

      if (!cancelled && target !== MORE_INDEX && target !== activeIndex) {
        navigate(PRIMARY_ITEMS[target].path);
      } else if (!cancelled && target === MORE_INDEX) {
        setMenuOpen(true);
      } else {
        snapToIndex(cancelled ? activeIndex : target);
      }
    },
    [activeIndex, clearDragNear, measureLayout, navigate, nearestIndex, snapToIndex]
  );

  const onLostPointerCapture = (event) => {
    if (dragRef.current.pointerId === event.pointerId && dragRef.current.isDragging) {
      finishDrag(event, true);
    }
  };

  const onClickCapture = (event) => {
    if (performance.now() < suppressClicksUntilRef.current) {
      event.preventDefault();
      event.stopPropagation();
    }
  };

  // Keep the indicator aligned with the active route, the open More sheet,
  // and any resize/orientation change.
  useLayoutEffect(() => {
    if (dragRef.current.isDragging || dragRef.current.pointerId !== null) return;
    const index = menuOpen ? MORE_INDEX : activeIndex;
    if (firstLayoutRef.current) {
      firstLayoutRef.current = false;
      snapToIndex(index, true);
    } else {
      snapToIndex(index);
    }
  }, [activeIndex, menuOpen, location.pathname, snapToIndex]);

  useEffect(() => {
    const onResize = () => {
      if (dragRef.current.isDragging) return;
      const el = indicatorRef.current;
      if (el) el.style.transition = 'none';
      snapToIndex(menuOpen ? MORE_INDEX : activeIndex);
      window.requestAnimationFrame(() => {
        if (el) el.style.transition = '';
      });
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    const observer =
      typeof ResizeObserver !== 'undefined' && navRef.current
        ? new ResizeObserver(onResize)
        : null;
    if (observer && navRef.current) observer.observe(navRef.current);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      observer?.disconnect();
    };
  }, [activeIndex, menuOpen, snapToIndex]);

  // Close the More sheet whenever the route changes.
  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  // Dismiss on outside tap or Escape, restoring keyboard focus to the More button.
  useEffect(() => {
    if (!menuOpen) return undefined;
    const onDocumentPointerDown = (event) => {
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
    document.addEventListener('pointerdown', onDocumentPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onDocumentPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  useEffect(() => {
    if (menuOpen) firstMenuLinkRef.current?.focus();
  }, [menuOpen]);

  return (
    <nav className="liquid-nav-wrap" aria-label="Mobile navigation">
      <div
        ref={navRef}
        className="liquid-nav"
        style={{ '--liquid-active-index': activeIndex, '--liquid-item-count': ITEM_COUNT }}
        onAnimationEnd={(event) => {
          // The entrance scale animation skews getBoundingClientRect(); re-align once it ends.
          if (
            event.target === navRef.current &&
            !dragRef.current.isDragging &&
            dragRef.current.pointerId === null
          ) {
            snapToIndex(menuOpen ? MORE_INDEX : activeIndex, true);
          }
        }}
      >
        <span className="liquid-nav__ambient" aria-hidden="true" />
        {/* Single draggable active glass indicator behind the icons. */}
        <span ref={indicatorRef} className="liquid-nav__indicator" aria-hidden="true" />

        <div
          className="liquid-nav__items"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={(event) => finishDrag(event, false)}
          onPointerCancel={(event) => finishDrag(event, true)}
          onLostPointerCapture={onLostPointerCapture}
          onClickCapture={onClickCapture}
          onDragStart={(event) => event.preventDefault()}
        >
          {PRIMARY_ITEMS.map(({ path, label, icon: Icon }, index) => {
            const active = isPathActive(location.pathname, path);
            return (
              <NavLink
                key={path}
                ref={(el) => {
                  itemsRef.current[index] = el;
                }}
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
            ref={(el) => {
              itemsRef.current[MORE_INDEX] = el;
              moreBtnRef.current = el;
            }}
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
