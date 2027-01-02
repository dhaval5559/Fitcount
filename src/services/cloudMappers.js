// Pure mapping between FitCount's localStorage shapes and Supabase table rows.
// Reuses the app's existing normalizers so cloud data is always validated
// with the exact same rules as local data.

import {
  normalizeCustomExercise,
  normalizeExerciseRecord,
  normalizeGoal,
} from '../utils/storage.js';
import { sanitizeAchievements } from '../utils/achievementEngine.js';
import { getLevelInfo, sumXp } from '../utils/xpEngine.js';
import { MEDAL_BY_ID } from '../data/medals.js';
import { createEmptyAchievements } from '../utils/achievementEngine.js';

function cleanText(value, max = 500) {
  return String(value ?? '').slice(0, max);
}

function positiveOrNull(value) {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? num : null;
}

function dateOrNull(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(value ?? '')) ? String(value) : null;
}

function isoOrNow(value) {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString();
}

// ---------- Workouts ----------
export function workoutToRow(userId, record) {
  const clean = normalizeExerciseRecord(record);
  if (!clean || !userId) return null;
  return {
    user_id: userId,
    id: clean.id,
    exercise_name: clean.name,
    exercise_type: clean.category,
    exercise_unit: clean.unit,
    value: clean.value,
    reps: clean.unit === 'Reps' ? clean.value : null,
    distance: clean.unit === 'KM' ? clean.value : null,
    duration: clean.unit === 'Minutes' || clean.unit === 'Seconds' ? clean.value : null,
    workout_date: clean.date,
    notes: clean.notes,
    created_at: isoOrNow(clean.createdAt),
  };
}

export function rowToWorkout(row) {
  if (!row || typeof row !== 'object') return null;
  return normalizeExerciseRecord({
    id: row.id,
    name: row.exercise_name,
    category: row.exercise_type,
    unit: row.exercise_unit,
    value: row.value,
    date: row.workout_date,
    notes: row.notes,
    createdAt: row.created_at,
  });
}

// ---------- Goals ----------
export function goalToRow(userId, goal) {
  const clean = normalizeGoal(goal);
  if (!clean || !userId) return null;
  return {
    user_id: userId,
    id: clean.id,
    goal_type: clean.type,
    exercise_name: clean.name,
    category: clean.category,
    unit: clean.unit,
    target_value: clean.target,
    goal_period: clean.period,
    start_date: clean.startDate,
    status: 'active',
    created_at: isoOrNow(clean.createdAt),
  };
}

export function rowToGoal(row) {
  if (!row || typeof row !== 'object') return null;
  return normalizeGoal({
    id: row.id,
    type: row.goal_type,
    name: row.exercise_name,
    category: row.category,
    unit: row.unit,
    target: row.target_value,
    period: row.goal_period,
    startDate: row.start_date,
    createdAt: row.created_at,
  });
}

// ---------- Achievements (medals + XP ledger + personal records) ----------
export function achievementsToRows(userId, state) {
  const clean = sanitizeAchievements(state);
  const rows = [];

  for (const [medalId, info] of Object.entries(clean.medals)) {
    if (!medalId || !dateOrNull(info?.unlockedAt)) continue;
    rows.push({
      user_id: userId,
      entry_type: 'medal',
      entry_key: medalId,
      badge_id: medalId,
      badge_name: MEDAL_BY_ID[medalId]?.name || cleanText(medalId, 120),
      unlocked_at: info.unlockedAt,
      payload: { unlockedAt: info.unlockedAt },
    });
  }

  for (const entry of clean.xp.entries) {
    rows.push({
      user_id: userId,
      entry_type: 'xp',
      entry_key: entry.id,
      badge_id: null,
      badge_name: null,
      unlocked_at: dateOrNull(entry.date),
      payload: { ...entry },
    });
  }

  for (const [recordKey, info] of Object.entries(clean.records)) {
    rows.push({
      user_id: userId,
      entry_type: 'record',
      entry_key: recordKey,
      badge_id: null,
      badge_name: null,
      unlocked_at: dateOrNull(info?.dateAchieved),
      payload: { ...info },
    });
  }

  return rows;
}

export function rowsToAchievements(rows) {
  const state = createEmptyAchievements();
  if (!Array.isArray(rows)) return state;

  for (const row of rows) {
    if (!row || !row.entry_key) continue;
    const type = row.entry_type;
    const payload = row.payload && typeof row.payload === 'object' ? row.payload : {};
    if (type === 'medal') {
      const date = dateOrNull(payload.unlockedAt || row.unlocked_at);
      if (date && row.entry_key) state.medals[row.entry_key] = { unlockedAt: date };
    } else if (type === 'xp') {
      state.xp.entries.push({
        id: row.entry_key,
        type: cleanText(payload.type || 'other', 60),
        amount: positiveOrNull(payload.amount) || 0,
        date: dateOrNull(payload.date || row.unlocked_at) || '',
      });
    } else if (type === 'record') {
      const current = Number(payload.current);
      if (Number.isFinite(current) && current >= 0) {
        state.records[row.entry_key] = {
          current,
          previous: Number.isFinite(Number(payload.previous)) ? Number(payload.previous) : 0,
          dateAchieved: dateOrNull(payload.dateAchieved || row.unlocked_at),
          improvement: Number.isFinite(Number(payload.improvement)) ? Number(payload.improvement) : 0,
          isNew: Boolean(payload.isNew),
        };
      }
    }
  }
  return sanitizeAchievements(state);
}

// ---------- User progress ----------
export function progressToRow(userId, achievementsState, streak) {
  if (!userId) return null;
  const clean = sanitizeAchievements(achievementsState);
  const totalXp = sumXp(clean.xp.entries);
  const levelInfo = getLevelInfo(totalXp);
  const dates = Array.isArray(streak?.workoutDates)
    ? [...new Set(streak.workoutDates.filter(dateOrNull))].sort()
    : [];
  return {
    user_id: userId,
    total_xp: totalXp,
    level: levelInfo.level,
    current_streak: Math.max(0, Math.floor(Number(streak?.currentStreak) || 0)),
    longest_streak: Math.max(0, Math.floor(Number(streak?.longestStreak) || 0)),
    last_workout_date: dateOrNull(streak?.lastWorkoutDate),
    workout_dates: dates,
  };
}

// ---------- Profile ----------
export function profileToRow(userId, settings, customExercises) {
  if (!userId) return null;
  const custom = (Array.isArray(customExercises) ? customExercises : [])
    .map(normalizeCustomExercise)
    .filter(Boolean);
  const cleanSettings = settings && typeof settings === 'object' ? settings : {};
  return {
    id: userId,
    settings: cleanSettings,
    custom_exercises: custom,
  };
}
