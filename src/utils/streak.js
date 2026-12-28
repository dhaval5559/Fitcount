// Daily Workout Streak System — pure calendar-day logic and LocalStorage persistence.
//
// Rules:
// - A qualifying workout is any valid saved exercise record dated on or before
//   the user's LOCAL calendar date (never a future date).
// - One or more workouts on the same local calendar day count exactly once.
// - Consecutive local calendar days increase the current streak by 1.
// - Missing a calendar day resets the current streak to 0 on the next day.
// - longestStreak is historical and is never decreased automatically.
// - All calculations use local date components, never UTC date strings.
// - Every function accepts optional { now: Date } or { clock: () => Date } for
//   deterministic tests of consecutive days, misses and midnight rollover.

import { formatDateString } from './calculations.js';

export const STREAK_STORAGE_KEY = 'fitcount_streak';

const WEEKDAY_LABELS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

const EMPTY_STREAK = {
  currentStreak: 0,
  longestStreak: 0,
  lastWorkoutDate: null,
  workoutDates: [],
};

// Optional module-level clock override for deterministic tests and debugging.
// Call setStreakClock(null) to return to the real local clock.
let injectedClock = null;
export function setStreakClock(clock) {
  injectedClock = typeof clock === 'function' || clock instanceof Date ? clock : null;
}

function toValidDate(value) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value;
  if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return null;
}

function resolveNow(options) {
  // Accept a bare Date/string/timestamp or an options object { now, clock }.
  if (options instanceof Date || typeof options === 'string' || typeof options === 'number') {
    return toValidDate(options) || new Date();
  }
  const opts = options && typeof options === 'object' ? options : {};
  const candidate =
    opts.now ??
    (typeof opts.clock === 'function' ? opts.clock() : undefined) ??
    (typeof injectedClock === 'function' ? injectedClock() : injectedClock);
  return toValidDate(candidate) || new Date();
}

// Local calendar date in YYYY-MM-DD (no toISOString / UTC conversion).
export function getLocalDate(options = {}) {
  const now = resolveNow(options);
  return formatDateString(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export function isValidLocalDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

// Add/subtract calendar days in local time (safe across month/year/DST boundaries).
export function shiftLocalDate(dateString, offsetDays) {
  const [year, month, day] = String(dateString).split('-').map(Number);
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() + offsetDays);
  return formatDateString(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

// Calendar-day distance between two local YYYY-MM-DD strings, DST-independent.
export function daysBetweenLocal(startDate, endDate) {
  const [sy, sm, sd] = String(startDate).split('-').map(Number);
  const [ey, em, ed] = String(endDate).split('-').map(Number);
  return Math.round((Date.UTC(ey, em - 1, ed) - Date.UTC(sy, sm - 1, sd)) / 86400000);
}

function normalizeDateList(input, maxDate = null) {
  const items = Array.isArray(input) ? input : [];
  const dates = new Set();
  items.forEach((item) => {
    const value = item && typeof item === 'object' ? item.date : item;
    if (!isValidLocalDate(value)) return;
    if (maxDate && value > maxDate) return;
    dates.add(value);
  });
  return [...dates].sort();
}

function readStreakRaw() {
  try {
    const raw = window.localStorage.getItem(STREAK_STORAGE_KEY);
    if (raw === null || raw === '') return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch (error) {
    console.warn('FitCount: could not read streak data', error);
    return null;
  }
}

function writeStreakRaw(data) {
  try {
    window.localStorage.setItem(STREAK_STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch (error) {
    console.error('FitCount: could not save streak data', error);
    return false;
  }
}

function nonNegativeInt(value) {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? Math.floor(num) : 0;
}

// Calculate current and longest streak from a set of workout dates.
// Future dates (after `today`) are always excluded.
export function calculateStreak(datesOrData = [], options = {}) {
  const today = getLocalDate(options);
  const dates = normalizeDateList(datesOrData, today);
  const dateSet = new Set(dates);

  let longest = 0;
  let run = 0;
  let previous = null;
  for (const date of dates) {
    run = previous !== null && daysBetweenLocal(previous, date) === 1 ? run + 1 : 1;
    if (run > longest) longest = run;
    previous = date;
  }

  // A streak is alive if today is completed (active) or yesterday was completed
  // (pending — the user can still save today's workout before local midnight).
  const yesterday = shiftLocalDate(today, -1);
  const anchor = dateSet.has(today) ? today : dateSet.has(yesterday) ? yesterday : null;
  let current = 0;
  if (anchor) {
    let cursor = anchor;
    while (dateSet.has(cursor)) {
      current += 1;
      cursor = shiftLocalDate(cursor, -1);
    }
  }

  return {
    currentStreak: current,
    longestStreak: longest,
    lastWorkoutDate: dates.length ? dates[dates.length - 1] : null,
    workoutDates: dates,
    todayCompleted: dateSet.has(today),
    yesterdayCompleted: dateSet.has(yesterday),
  };
}

// Load and sanitize saved streak data without writing anything.
export function getStreakData(options = {}) {
  const today = getLocalDate(options);
  const raw = readStreakRaw();
  const savedDates = normalizeDateList(raw?.workoutDates, today);
  const computed = calculateStreak(savedDates, options);
  return {
    currentStreak: computed.currentStreak,
    longestStreak: Math.max(nonNegativeInt(raw?.longestStreak), computed.longestStreak),
    lastWorkoutDate: computed.lastWorkoutDate,
    workoutDates: computed.workoutDates,
  };
}

export function saveStreakData(data = {}, options = {}) {
  const today = getLocalDate(options);
  const dates = normalizeDateList(data.workoutDates, today);
  const computed = calculateStreak(dates, options);
  const clean = {
    currentStreak: computed.currentStreak,
    longestStreak: Math.max(nonNegativeInt(data.longestStreak), computed.longestStreak),
    lastWorkoutDate: computed.lastWorkoutDate,
    workoutDates: computed.workoutDates,
  };
  writeStreakRaw(clean);
  return clean;
}

// Recalculate streaks authoritatively from saved exercise records.
// Called after every add, edit, delete, restore and startup check.
export function recalculateStreakFromExercises(exercises, options = {}) {
  const today = getLocalDate(options);
  const dates = normalizeDateList(exercises, today);
  const existing = getStreakData(options);
  const computed = calculateStreak(dates, options);
  return saveStreakData(
    {
      currentStreak: computed.currentStreak,
      longestStreak: Math.max(existing.longestStreak, computed.longestStreak),
      lastWorkoutDate: computed.lastWorkoutDate,
      workoutDates: computed.workoutDates,
    },
    options
  );
}

// Generic update entry point.
// - { exercises }: recalculate from saved exercise records (add/edit/delete)
// - { record }: add that one record's date to stored workout dates and recalculate
// - no arguments: recalculate/expire stored dates against the current local date
export function updateStreak(options = {}) {
  if (Array.isArray(options.exercises)) {
    return recalculateStreakFromExercises(options.exercises, options);
  }
  const stored = getStreakData(options);
  const extra = options.record ? [options.record] : [];
  return recalculateStreakFromExercises([...stored.workoutDates, ...extra], options);
}

// Called on app startup, refresh, date change and after CRUD.
// Migrates existing exercise history when fitcount_streak does not yet exist,
// expires broken streaks, keeps longestStreak and saves the normalized result.
export function checkExpiredStreak(options = {}) {
  const hadStoredStreak = readStreakRaw() !== null;
  if (!hadStoredStreak && Array.isArray(options.exercises)) {
    return recalculateStreakFromExercises(options.exercises, options);
  }
  return saveStreakData(getStreakData(options), options);
}

export function getLongestStreak(options = {}) {
  return getStreakData(options).longestStreak;
}

// Seven day indicators (Monday first) for the current local week.
export function getWeeklyActivity(options = {}) {
  const today = getLocalDate(options);
  const dates = normalizeDateList(options.workoutDates ?? getStreakData(options).workoutDates, today);
  const completed = new Set(dates);
  const monday = shiftLocalDate(today, -((resolveNow(options).getDay() + 6) % 7));

  return WEEKDAY_LABELS.map((label, index) => {
    const date = shiftLocalDate(monday, index);
    return {
      label,
      date,
      completed: completed.has(date),
      isToday: date === today,
      isFuture: date > today,
    };
  });
}

export function getStreakStatus(data = {}, options = {}) {
  const today = getLocalDate(options);
  const todayCompleted = normalizeDateList(data.workoutDates, today).includes(today);
  const status = todayCompleted ? 'active' : nonNegativeInt(data.currentStreak) > 0 ? 'pending' : 'broken';
  return {
    status,
    todayCompleted,
    message: getMotivationalMessage(nonNegativeInt(data.currentStreak)),
  };
}

export function getMotivationalMessage(currentStreak) {
  const streakDays = nonNegativeInt(currentStreak);
  if (streakDays === 0) return 'Start your workout streak today!';
  if (streakDays <= 2) return 'Great start! Keep going!';
  if (streakDays <= 6) return 'You are building consistency!';
  if (streakDays <= 13) return 'One week or more of consistency!';
  if (streakDays <= 29) return 'Amazing consistency!';
  return 'Incredible workout streak!';
}

// Live time remaining until the next LOCAL midnight.
export function getMidnightCountdown(now = new Date()) {
  const date = now instanceof Date && !Number.isNaN(now.getTime()) ? now : new Date();
  const midnight = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1, 0, 0, 0, 0);
  const totalSeconds = Math.max(0, Math.floor((midnight.getTime() - date.getTime()) / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (value) => String(value).padStart(2, '0');
  return {
    hours,
    minutes,
    seconds,
    totalSeconds,
    label: `${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`,
  };
}

export { EMPTY_STREAK };
