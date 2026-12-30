// One-time, non-destructive migration of existing browser LocalStorage data
// into the private Neon database. Original keys are never deleted or cleared;
// a separate backup copy is retained so the user always has a local fallback.

import { createWorkouts, createGoals } from './api.js';
import { getExercises, getGoals, STORAGE_KEYS } from './storage.js';
import { getStreakData } from './streak.js';

export const MIGRATION_MARKER_KEY = 'fitcount_cloud_migration';
export const MIGRATION_BACKUP_KEY = 'fitcount_migration_backup';

function readRaw(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeRaw(key, value) {
  try {
    window.localStorage.setItem(key, value);
    return true;
  } catch (error) {
    console.error(`FitCount: could not save ${key}`, error);
    return false;
  }
}

export function getMigrationMarker() {
  try {
    const raw = readRaw(MIGRATION_MARKER_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export function getLocalMigrationCounts() {
  return {
    exercises: getExercises().length,
    goals: getGoals().length,
  };
}

export function isMigrationPending() {
  if (getMigrationMarker()) return false;
  const { exercises, goals } = getLocalMigrationCounts();
  return exercises > 0 || goals > 0;
}

// Save a complete snapshot of the original LocalStorage values under a separate
// key before any server call. Nothing is removed from the original keys.
export function createLocalMigrationBackup() {
  const backup = {
    app: 'FitCount',
    version: 1,
    createdAt: new Date().toISOString(),
    originalKeys: Object.values(STORAGE_KEYS),
    exercises: getExercises(),
    goals: getGoals(),
    customExercises: readRaw(STORAGE_KEYS.CUSTOM_EXERCISES),
    settings: readRaw(STORAGE_KEYS.SETTINGS),
    streak: getStreakData(),
  };
  writeRaw(MIGRATION_BACKUP_KEY, JSON.stringify(backup));
  return backup;
}

const CHUNK_SIZE = 200;

async function importInChunks(records, sender, collection) {
  let imported = 0;
  for (let index = 0; index < records.length; index += CHUNK_SIZE) {
    const data = await sender(records.slice(index, index + CHUNK_SIZE));
    imported += (data[collection] || []).length;
  }
  return imported;
}

// Idempotent: the server hashes each record's original local ID + canonical
// fields into a unique migration_key, so retries never create duplicate rows.
export async function migrateLocalData() {
  const exercises = getExercises();
  const goals = getGoals();
  const backup = createLocalMigrationBackup();

  const importedExercises = exercises.length
    ? await importInChunks(
        exercises.map((item) => ({ ...item, sourceId: item.id, clientId: item.id })),
        createWorkouts,
        'workouts'
      )
    : 0;

  const importedGoals = goals.length
    ? await importInChunks(
        goals.map((item) => ({ ...item, sourceId: item.id, clientId: item.id })),
        createGoals,
        'goals'
      )
    : 0;

  const marker = {
    migratedAt: new Date().toISOString(),
    exercises: importedExercises,
    goals: importedGoals,
    localExercises: exercises.length,
    localGoals: goals.length,
    backupKey: MIGRATION_BACKUP_KEY,
  };
  writeRaw(MIGRATION_MARKER_KEY, JSON.stringify(marker));

  return { ...marker, backup };
}
