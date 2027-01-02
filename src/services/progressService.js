// Supabase user progress API (XP, level, streaks).

import { throwIfError, withUserClient } from './cloudQuery.js';
import { progressToRow } from './cloudMappers.js';
import { getAchievements } from './achievementService.js';
import { getLevelInfo } from '../utils/xpEngine.js';
import { getStreakData } from '../utils/streak.js';

export async function getProgress() {
  return withUserClient(async (client, userId) => {
    const { data, error } = await client
      .from('user_progress')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();
    throwIfError({ error }, 'Could not load progress');
    return data || null;
  });
}

export async function saveProgress(achievementsState, streak) {
  return withUserClient(async (client, userId) => {
    const row = progressToRow(userId, achievementsState, streak);
    const result = await client
      .from('user_progress')
      .upsert([row], { onConflict: 'user_id' })
      .select('*')
      .single();
    throwIfError(result, 'Could not sync progress');
    return result.data;
  });
}

export async function updateXP(totalXp) {
  const xp = Math.max(0, Math.floor(Number(totalXp) || 0));
  return withUserClient(async (client, userId) => {
    const result = await client
      .from('user_progress')
      .upsert({ user_id: userId, total_xp: xp, level: getLevelInfo(xp).level }, { onConflict: 'user_id' })
      .select('*')
      .single();
    throwIfError(result, 'Could not update XP');
    return result.data;
  });
}

export async function updateLevel(level) {
  const nextLevel = Math.max(1, Math.floor(Number(level) || 1));
  return withUserClient(async (client, userId) => {
    const result = await client
      .from('user_progress')
      .upsert({ user_id: userId, level: nextLevel }, { onConflict: 'user_id' })
      .select('*')
      .single();
    throwIfError(result, 'Could not update level');
    return result.data;
  });
}

export async function updateStreak(streak) {
  return withUserClient(async (client, userId) => {
    const clean = getStreakData();
    const source = streak && Array.isArray(streak.workoutDates) ? streak : clean;
    const dates = [...new Set(source.workoutDates)].sort();
    const result = await client
      .from('user_progress')
      .upsert(
        {
          user_id: userId,
          current_streak: Math.max(0, Math.floor(Number(source.currentStreak) || 0)),
          longest_streak: Math.max(0, Math.floor(Number(source.longestStreak) || 0)),
          last_workout_date: dates.length ? dates[dates.length - 1] : null,
          workout_dates: dates,
        },
        { onConflict: 'user_id' }
      )
      .select('*')
      .single();
    throwIfError(result, 'Could not update streak');
    return result.data;
  });
}

// Recompute XP and level from the authoritative achievement ledger.
export async function refreshProgressFromAchievements() {
  const achievements = await getAchievements();
  const streak = getStreakData();
  return saveProgress(achievements, streak);
}
