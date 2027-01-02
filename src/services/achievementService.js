// Supabase achievement API (medals, XP ledger and personal records).

import { fetchAllPages, throwIfError, withUserClient } from './cloudQuery.js';
import { achievementsToRows, rowsToAchievements } from './cloudMappers.js';
import { sanitizeAchievements } from '../utils/achievementEngine.js';
import { MEDAL_BY_ID } from '../data/medals.js';

export async function getAchievements() {
  return withUserClient(async (client, userId) => {
    const rows = await fetchAllPages(() =>
      client.from('achievements').select('*').eq('user_id', userId)
    );
    return rowsToAchievements(rows);
  });
}

export async function checkAchievement(badgeId, date = null) {
  if (!badgeId || !MEDAL_BY_ID[badgeId]) return false;
  return withUserClient(async (client, userId) => {
    const { data, error } = await client
      .from('achievements')
      .select('entry_key')
      .eq('user_id', userId)
      .eq('entry_type', 'medal')
      .eq('entry_key', badgeId)
      .maybeSingle();
    throwIfError({ error }, 'Could not check achievement');
    return Boolean(data);
  });
}

// Idempotent unlock: unique (user_id, entry_type, entry_key) prevents duplicates.
export async function unlockAchievement(badgeId, unlockedAt) {
  if (!badgeId || !MEDAL_BY_ID[badgeId]) {
    throw new Error('Unknown badge ID.');
  }
  return withUserClient(async (client, userId) => {
    const row = {
      user_id: userId,
      entry_type: 'medal',
      entry_key: badgeId,
      badge_id: badgeId,
      badge_name: MEDAL_BY_ID[badgeId].name,
      unlocked_at: unlockedAt || null,
      payload: { unlockedAt: unlockedAt || null },
    };
    const result = await client
      .from('achievements')
      .upsert([row], { onConflict: 'user_id,entry_type,entry_key' })
      .select('*');
    throwIfError(result, 'Could not unlock achievement');
    return { id: badgeId, unlockedAt: unlockedAt || null };
  });
}

export async function saveAchievements(state) {
  const clean = sanitizeAchievements(state);
  const rows = [];
  return withUserClient(async (client, userId) => {
    for (const row of achievementsToRows(userId, clean)) rows.push(row);
    if (rows.length) {
      const result = await client
        .from('achievements')
        .upsert(rows, { onConflict: 'user_id,entry_type,entry_key' })
        .select('*');
      throwIfError(result, 'Could not sync achievements');
    }
    return rowsToAchievements(rows.length ? rows : await fetchAllPages(() =>
      client.from('achievements').select('*').eq('user_id', userId)
    ));
  });
}

export async function deleteAchievements(keys) {
  if (!keys?.length) return true;
  return withUserClient(async (client, userId) => {
    const result = await client
      .from('achievements')
      .delete()
      .eq('user_id', userId)
      .in('entry_key', keys);
    throwIfError(result, 'Could not delete achievements');
    return true;
  });
}
