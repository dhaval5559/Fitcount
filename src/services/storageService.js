// Single storage service for FitCount. All components and the context read and
// write browser data through this module; LocalStorage remains the only store.
// Existing keys are preserved and never cleared on startup.

import {
  addCustomExercise,
  addExercise,
  addGoal,
  clearAllData,
  createBackup,
  DEFAULT_SETTINGS,
  deleteCustomExercise,
  deleteExercise,
  deleteGoal,
  exercisesToCSV,
  generateId,
  getCustomExercises,
  getExercises,
  getGoals,
  getSettings,
  normalizeCustomExercise,
  normalizeExerciseRecord,
  normalizeGoal,
  recoverFromLocalBackup,
  restoreBackup,
  saveCustomExercises,
  saveExercises,
  saveGoals,
  saveSettings,
  STORAGE_KEYS,
  updateExercise,
  updateGoal,
  validateBackup,
} from '../utils/storage.js';
import { getStreakData } from '../utils/streak.js';
import {
  createEmptyAchievements,
  sanitizeAchievements,
  syncAchievements,
} from '../utils/achievementEngine.js';
import { sanitizeMuscleList } from '../data/exerciseMapping.js';

export const ACHIEVEMENTS_KEY = 'fitcount_achievements';
export const BACKUP_SCHEMA_VERSION = 2;

export {
  addCustomExercise,
  addExercise,
  addGoal,
  clearAllData,
  createBackup,
  DEFAULT_SETTINGS,
  deleteCustomExercise,
  deleteExercise,
  deleteGoal,
  exercisesToCSV,
  generateId,
  getCustomExercises,
  getExercises,
  getGoals,
  getSettings,
  normalizeCustomExercise,
  normalizeExerciseRecord,
  normalizeGoal,
  recoverFromLocalBackup,
  restoreBackup,
  saveCustomExercises,
  saveExercises,
  saveGoals,
  saveSettings,
  STORAGE_KEYS,
  updateExercise,
  updateGoal,
  validateBackup,
};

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

function sanitizeFullSettings(raw) {
  const base = { ...DEFAULT_SETTINGS, ...(raw && typeof raw === 'object' ? raw : {}) };
  base.soundMuted = Boolean(raw?.soundMuted);
  const mappings = {};
  if (raw?.muscleMappings && typeof raw.muscleMappings === 'object') {
    for (const [name, muscles] of Object.entries(raw.muscleMappings).slice(0, 200)) {
      const key = String(name || '').trim();
      const clean = sanitizeMuscleList(muscles);
      if (key && clean.length) mappings[key] = clean;
    }
  }
  base.muscleMappings = mappings;
  return base;
}

export function getFullSettings() {
  return sanitizeFullSettings(getSettings());
}

export function getSoundMuted() {
  return Boolean(getSettings().soundMuted);
}

export function saveSoundMuted(muted) {
  const next = saveSettings({ soundMuted: Boolean(muted) });
  return sanitizeFullSettings(next);
}

export function getMuscleMappings() {
  return getFullSettings().muscleMappings;
}

export function saveMuscleMapping(name, muscles) {
  const key = String(name || '').trim();
  const clean = sanitizeMuscleList(muscles);
  const mappings = { ...getMuscleMappings() };
  if (clean.length) mappings[key] = clean;
  else delete mappings[key];
  saveSettings({ muscleMappings: mappings });
  return mappings;
}

// ---------- Achievements, XP and personal records ----------
export function getAchievements() {
  return sanitizeAchievements(readJSON(ACHIEVEMENTS_KEY, createEmptyAchievements()));
}

export function saveAchievements(state) {
  const clean = sanitizeAchievements(state);
  writeJSON(ACHIEVEMENTS_KEY, clean);
  return clean;
}

export function clearAchievements() {
  return saveAchievements(createEmptyAchievements());
}

// ---------- Full versioned backup (schema v2) ----------
export function createFullBackup(options = {}) {
  const base = createBackup(options);
  return {
    ...base,
    version: BACKUP_SCHEMA_VERSION,
    settings: getFullSettings(),
    achievements: getAchievements(),
  };
}

export function validateFullBackup(data, options = {}) {
  const validated = validateBackup(data, options);
  if (data.achievements !== undefined && (typeof data.achievements !== 'object' || data.achievements === null || Array.isArray(data.achievements))) {
    throw new Error('Backup has an invalid "achievements" object.');
  }
  const achievements = data.achievements
    ? sanitizeAchievements(data.achievements)
    : createEmptyAchievements();
  return {
    ...validated,
    version: Number(data.version) || 1,
    settings: sanitizeFullSettings(validated.settings),
    achievements,
  };
}

export function restoreFullBackup(validated, options = {}) {
  const restored = restoreBackup(validated, options);
  let achievements;
  if (validated.achievements && Object.keys(validated.achievements.medals || {}).length) {
    achievements = saveAchievements(validated.achievements);
  } else {
    // Older (v1) backups carry no achievements; recalculate from restored data.
    const synced = syncAchievements({
      exercises: restored.exercises,
      goals: restored.goals,
      streak: restored.streak,
      previous: createEmptyAchievements(),
      ...options,
    });
    achievements = saveAchievements(synced.state);
  }
  return {
    ...restored,
    settings: getFullSettings(),
    streak: getStreakData(options),
    achievements,
  };
}

export function clearAllFull(options = {}) {
  clearAllData(options);
  clearAchievements();
  // Keep the user's theme and accessibility preferences intact.
  return {
    exercises: getExercises(),
    goals: getGoals(),
    customExercises: getCustomExercises(),
    settings: getFullSettings(),
    streak: getStreakData(options),
    achievements: getAchievements(),
  };
}
