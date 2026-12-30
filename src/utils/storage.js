// LocalStorage persistence layer.
// IMPORTANT: Nothing here ever clears or resets existing data on startup.
// Every mutation reads the latest value from LocalStorage before writing so
// records added in another browser tab are never accidentally overwritten.

import { CATEGORIES, DEFAULT_WEIGHT_KG, GOAL_UNITS, UNITS } from './exerciseData.js';
import {
  calculateStreak,
  EMPTY_STREAK,
  getStreakData,
  isValidLocalDate,
  recalculateStreakFromExercises,
  saveStreakData,
} from './streak.js';

export const STORAGE_KEYS = {
  EXERCISES: 'fitcount_exercises',
  GOALS: 'fitcount_goals',
  CUSTOM_EXERCISES: 'fitcount_custom_exercises',
  SETTINGS: 'fitcount_settings',
  STREAK: 'fitcount_streak',
};

// Snapshot left by the temporary database build; kept for safe local recovery.
const LOCAL_BACKUP_KEY = 'fitcount_migration_backup';

export const DEFAULT_SETTINGS = {
  theme: 'dark',
  weightKg: DEFAULT_WEIGHT_KG,
};

export function generateId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `fc_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function readJSON(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null || raw === '') return fallback;
    return JSON.parse(raw);
  } catch (error) {
    console.warn(`FitCount: could not read ${key}`, error);
    return fallback;
  }
}

function writeJSON(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.error(`FitCount: could not save ${key}`, error);
    return false;
  }
}

function readArray(key) {
  const parsed = readJSON(key, []);
  return Array.isArray(parsed) ? parsed : [];
}

function isValidDateString(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

// Validate a single exercise record. Returns a clean copy or null if invalid.
export function normalizeExerciseRecord(item) {
  if (!item || typeof item !== 'object') return null;
  const name = String(item.name ?? '').trim();
  const category = String(item.category ?? '').trim();
  const unit = String(item.unit ?? '').trim();
  const value = Number(item.value);
  const date = String(item.date ?? '').trim();

  if (!name || !CATEGORIES.includes(category) || !UNITS.includes(unit)) return null;
  if (!Number.isFinite(value) || value <= 0) return null;
  if (!isValidDateString(date)) return null;

  return {
    id: String(item.id ?? '').trim() || generateId(),
    name,
    category,
    unit,
    value,
    date,
    notes: String(item.notes ?? '').trim(),
    createdAt: item.createdAt ?? new Date().toISOString(),
  };
}

export function normalizeGoal(item) {
  if (!item || typeof item !== 'object') return null;
  const type = item.type === 'category' ? 'category' : 'exercise';
  const name = String(item.name ?? '').trim();
  const category = String(item.category ?? '').trim();
  const unit = String(item.unit ?? '').trim();
  const target = Number(item.target);
  const period = item.period === 'daily' ? 'daily' : 'monthly';
  const startDate = String(item.startDate ?? '').trim();

  if (!name || !GOAL_UNITS.includes(unit)) return null;
  if (type === 'category' && !CATEGORIES.includes(category)) return null;
  if (!Number.isFinite(target) || target <= 0) return null;
  if (!isValidDateString(startDate)) return null;

  return {
    id: String(item.id ?? '').trim() || generateId(),
    type,
    name, // Exercise name when type === 'exercise', category name when type === 'category'
    category,
    unit,
    target,
    period,
    startDate,
    createdAt: item.createdAt ?? new Date().toISOString(),
  };
}

export function normalizeCustomExercise(item) {
  if (!item || typeof item !== 'object') return null;
  const name = String(item.name ?? '').trim();
  const category = String(item.category ?? '').trim();
  const unit = String(item.unit ?? '').trim();
  if (!name || !CATEGORIES.includes(category) || !UNITS.includes(unit)) return null;
  const met = item.met === undefined || item.met === '' || item.met === null
    ? null
    : Number(item.met);
  return {
    id: String(item.id ?? '').trim() || generateId(),
    name,
    category,
    unit,
    ...(met !== null && Number.isFinite(met) && met > 0 && met <= 25 ? { met } : {}),
    createdAt: item.createdAt ?? new Date().toISOString(),
  };
}

// The temporary database build never deleted the original LocalStorage keys and
// saved a snapshot under `fitcount_migration_backup`. When returning to browser-
// only storage, fill any primary key that is missing/empty from that snapshot.
// Existing records are never overwritten and the backup key is never removed.
export function recoverFromLocalBackup() {
  const backup = readJSON(LOCAL_BACKUP_KEY, null);
  if (!backup || typeof backup !== 'object') return false;

  let recovered = false;
  for (const [key, field, normalize] of [
    [STORAGE_KEYS.EXERCISES, 'exercises', normalizeExerciseRecord],
    [STORAGE_KEYS.GOALS, 'goals', normalizeGoal],
  ]) {
    if (readArray(key).length > 0) continue;
    const source = backup[field];
    if (!Array.isArray(source) || source.length === 0) continue;
    const clean = source.map(normalize).filter(Boolean);
    if (clean.length && writeJSON(key, clean)) recovered = true;
  }

  if (readArray(STORAGE_KEYS.CUSTOM_EXERCISES).length === 0) {
    let custom = backup.customExercises;
    if (typeof custom === 'string') {
      try {
        custom = JSON.parse(custom);
      } catch {
        custom = null;
      }
    }
    if (Array.isArray(custom)) {
      const clean = custom.map(normalizeCustomExercise).filter(Boolean);
      if (clean.length && writeJSON(STORAGE_KEYS.CUSTOM_EXERCISES, clean)) recovered = true;
    }
  }
  return recovered;
}

// ---------- Exercises ----------
export function getExercises() {
  return readArray(STORAGE_KEYS.EXERCISES)
    .map(normalizeExerciseRecord)
    .filter(Boolean);
}

export function saveExercises(exercises) {
  return writeJSON(STORAGE_KEYS.EXERCISES, exercises);
}

export function addExercise(record) {
  const clean = normalizeExerciseRecord(record);
  if (!clean) throw new Error('Please enter a valid exercise with a positive value and date.');
  const existing = getExercises();
  // Always assign a fresh unique ID for a new record.
  const entry = { ...clean, id: generateId(), createdAt: new Date().toISOString() };
  const next = [...existing, entry];
  saveExercises(next);
  // Recalculate streaks from saved records (future dates are excluded).
  recalculateStreakFromExercises(next);
  return entry;
}

export function updateExercise(id, updates) {
  const existing = getExercises();
  let updatedRecord = null;
  const next = existing.map((record) => {
    if (record.id !== id) return record;
    updatedRecord = normalizeExerciseRecord({ ...record, ...updates, id });
    if (!updatedRecord) throw new Error('Please enter a valid exercise with a positive value and date.');
    return updatedRecord;
  });
  if (!updatedRecord) throw new Error('Exercise record not found.');
  saveExercises(next);
  recalculateStreakFromExercises(next);
  return updatedRecord;
}

export function deleteExercise(id) {
  const existing = getExercises();
  const next = existing.filter((record) => record.id !== id);
  saveExercises(next);
  recalculateStreakFromExercises(next);
  return next;
}

// ---------- Goals ----------
export function getGoals() {
  return readArray(STORAGE_KEYS.GOALS).map(normalizeGoal).filter(Boolean);
}

export function saveGoals(goals) {
  return writeJSON(STORAGE_KEYS.GOALS, goals);
}

export function addGoal(goal) {
  const clean = normalizeGoal(goal);
  if (!clean) throw new Error('Please enter a valid goal with a positive target and start date.');
  const existing = getGoals();
  const entry = { ...clean, id: generateId(), createdAt: new Date().toISOString() };
  saveGoals([...existing, entry]);
  return entry;
}

export function updateGoal(id, updates) {
  const existing = getGoals();
  let updated = null;
  const next = existing.map((goal) => {
    if (goal.id !== id) return goal;
    updated = normalizeGoal({ ...goal, ...updates, id });
    if (!updated) throw new Error('Please enter a valid goal with a positive target and start date.');
    return updated;
  });
  if (!updated) throw new Error('Goal not found.');
  saveGoals(next);
  return updated;
}

export function deleteGoal(id) {
  const next = getGoals().filter((goal) => goal.id !== id);
  saveGoals(next);
  return next;
}

// ---------- Custom Exercises ----------
export function getCustomExercises() {
  return readArray(STORAGE_KEYS.CUSTOM_EXERCISES)
    .map(normalizeCustomExercise)
    .filter(Boolean);
}

export function saveCustomExercises(customExercises) {
  return writeJSON(STORAGE_KEYS.CUSTOM_EXERCISES, customExercises);
}

export function addCustomExercise(item) {
  const clean = normalizeCustomExercise(item);
  if (!clean) throw new Error('Please enter a custom exercise name, category and unit.');
  const existing = getCustomExercises();
  if (existing.some((c) => c.name.toLowerCase() === clean.name.toLowerCase())) {
    throw new Error('An exercise with this name already exists.');
  }
  const entry = { ...clean, id: generateId(), createdAt: new Date().toISOString() };
  saveCustomExercises([...existing, entry]);
  return entry;
}

export function deleteCustomExercise(id) {
  const next = getCustomExercises().filter((item) => item.id !== id);
  saveCustomExercises(next);
  return next;
}

// ---------- Settings (theme, etc.) ----------
function sanitizeWeightKg(weight) {
  const num = Number(weight);
  return Number.isFinite(num) && num >= 20 && num <= 300 ? num : DEFAULT_WEIGHT_KG;
}

export function getSettings() {
  const raw = readJSON(STORAGE_KEYS.SETTINGS, {});
  return {
    ...DEFAULT_SETTINGS,
    ...(raw && typeof raw === 'object' ? raw : {}),
    weightKg: sanitizeWeightKg(raw && typeof raw === 'object' ? raw.weightKg : NaN),
  };
}

export function saveSettings(updates) {
  const next = { ...getSettings(), ...updates };
  next.weightKg = sanitizeWeightKg(next.weightKg);
  writeJSON(STORAGE_KEYS.SETTINGS, next);
  return next;
}

// ---------- Backup & Export ----------
export function createBackup(options = {}) {
  return {
    app: 'FitCount',
    version: 1,
    exportedAt: new Date().toISOString(),
    exercises: getExercises(),
    goals: getGoals(),
    customExercises: getCustomExercises(),
    settings: getSettings(),
    streak: getStreakData(options),
  };
}

function normalizeBackupStreak(raw, options = {}) {
  if (raw === null || raw === undefined) return null;
  if (typeof raw !== 'object') {
    throw new Error('Backup has an invalid "streak" object.');
  }
  if (raw.workoutDates !== undefined && !Array.isArray(raw.workoutDates)) {
    throw new Error('Backup has an invalid "streak.workoutDates" array.');
  }
  const dates = Array.isArray(raw.workoutDates) ? raw.workoutDates.filter(isValidLocalDate) : [];
  const computed = calculateStreak(dates, options);
  const savedLongest = Number(raw.longestStreak);
  return {
    currentStreak: computed.currentStreak,
    longestStreak: Math.max(
      Number.isFinite(savedLongest) && savedLongest > 0 ? Math.floor(savedLongest) : 0,
      computed.longestStreak
    ),
    lastWorkoutDate: computed.lastWorkoutDate,
    workoutDates: computed.workoutDates,
  };
}

// Validate an imported JSON backup before replacing any existing data.
export function validateBackup(data, options = {}) {
  if (!data || typeof data !== 'object') {
    throw new Error('Backup file must contain a JSON object.');
  }
  const rawExercises = data.exercises;
  const rawGoals = data.goals ?? [];
  const rawCustom = data.customExercises ?? data.custom_exercises ?? [];

  if (!Array.isArray(rawExercises)) {
    throw new Error('Backup is missing a valid "exercises" array.');
  }
  if (!Array.isArray(rawGoals)) {
    throw new Error('Backup has an invalid "goals" array.');
  }
  if (!Array.isArray(rawCustom)) {
    throw new Error('Backup has an invalid "customExercises" array.');
  }

  const exercises = rawExercises.map(normalizeExerciseRecord);
  const goals = rawGoals.map(normalizeGoal);
  const customExercises = rawCustom.map(normalizeCustomExercise);
  const streak = normalizeBackupStreak(data.streak, options);

  if (exercises.some((item) => !item)) {
    throw new Error('Some exercise records in the backup are invalid (bad date, unit or value).');
  }
  if (goals.some((item) => !item)) {
    throw new Error('Some goals in the backup are invalid.');
  }
  if (customExercises.some((item) => !item)) {
    throw new Error('Some custom exercises in the backup are invalid.');
  }

  return { exercises, goals, customExercises, settings: data.settings ?? null, streak };
}

// Write all restored data to LocalStorage in one pass.
export function restoreBackup(validated, options = {}) {
  writeJSON(STORAGE_KEYS.EXERCISES, validated.exercises);
  writeJSON(STORAGE_KEYS.GOALS, validated.goals);
  writeJSON(STORAGE_KEYS.CUSTOM_EXERCISES, validated.customExercises);
  if (validated.settings && typeof validated.settings === 'object') {
    writeJSON(STORAGE_KEYS.SETTINGS, {
      ...DEFAULT_SETTINGS,
      ...validated.settings,
    });
  }
  if (validated.streak) {
    saveStreakData(validated.streak, options);
  } else {
    // Older backups without streak data are migrated from restored exercise dates.
    recalculateStreakFromExercises(validated.exercises, options);
  }
  return {
    exercises: getExercises(),
    goals: getGoals(),
    customExercises: getCustomExercises(),
    settings: getSettings(),
    streak: getStreakData(options),
  };
}

export function clearAllData(options = {}) {
  writeJSON(STORAGE_KEYS.EXERCISES, []);
  writeJSON(STORAGE_KEYS.GOALS, []);
  writeJSON(STORAGE_KEYS.CUSTOM_EXERCISES, []);
  saveStreakData(EMPTY_STREAK, options);
  // Keep the user's theme preference intact when resetting fitness data.
}

function escapeCsv(value) {
  const text = String(value ?? '');
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function exercisesToCSV(exercises) {
  const header = ['Date', 'Exercise', 'Category', 'Value', 'Unit', 'Notes'];
  const rows = [...exercises]
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((item) =>
      [item.date, item.name, item.category, item.value, item.unit, item.notes]
        .map(escapeCsv)
        .join(',')
    );
  return [header.join(','), ...rows].join('\r\n');
}
