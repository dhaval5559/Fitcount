// Local calendar date utilities. All dates are YYYY-MM-DD in the user's local
// timezone; never build date keys from toISOString() or UTC conversions.

import { formatDateString, formatMonthLabel, getDaysInMonth } from './calculations.js';
import { daysBetweenLocal, getLocalDate, isValidLocalDate, shiftLocalDate } from './streak.js';

export {
  daysBetweenLocal,
  getLocalDate,
  isValidLocalDate,
  shiftLocalDate,
  formatDateString,
  formatMonthLabel,
};

export function getLocalToday(options = {}) {
  return getLocalDate(options);
}

export function monthKey(dateString) {
  return String(dateString || '').slice(0, 7);
}

export function monthKeyFromParts(year, month) {
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function partsFromMonthKey(key) {
  const [year, month] = String(key).split('-').map(Number);
  return { year, month };
}

export function getWeekStart(dateString) {
  const [year, month, day] = String(dateString).split('-').map(Number);
  const date = new Date(year, month - 1, day);
  const mondayOffset = (date.getDay() + 6) % 7;
  return shiftLocalDate(dateString, -mondayOffset);
}

export function getWeekEnd(dateString) {
  return shiftLocalDate(getWeekStart(dateString), 6);
}

export function enumerateDates(startDate, endDate) {
  if (!isValidLocalDate(startDate) || !isValidLocalDate(endDate) || startDate > endDate) {
    return [];
  }
  const dates = [];
  let cursor = startDate;
  while (cursor <= endDate) {
    dates.push(cursor);
    cursor = shiftLocalDate(cursor, 1);
  }
  return dates;
}

// 7-day / 30-day / all-time local date cutoff (inclusive).
export function getRangeStartDate(range, options = {}) {
  const today = getLocalToday(options);
  if (range === '7d') return shiftLocalDate(today, -6);
  if (range === '30d') return shiftLocalDate(today, -29);
  return null;
}

export function getMonthDateBounds(year, month) {
  return {
    start: formatDateString(year, month, 1),
    end: formatDateString(year, month, getDaysInMonth(year, month)),
  };
}

export function monthDiff(startKey, endKey) {
  const [sy, sm] = String(startKey).split('-').map(Number);
  const [ey, em] = String(endKey).split('-').map(Number);
  return (ey - sy) * 12 + (em - sm);
}

export function formatShortDate(dateString) {
  const [year, month, day] = String(dateString).split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}
