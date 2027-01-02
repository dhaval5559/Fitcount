// Supabase goal API.

import { fetchAllPages, throwIfError, withUserClient } from './cloudQuery.js';
import { goalToRow, rowToGoal } from './cloudMappers.js';
import { normalizeGoal } from '../utils/storage.js';

export async function getGoals() {
  return withUserClient(async (client, userId) => {
    const rows = await fetchAllPages(() =>
      client.from('goals').select('*').eq('user_id', userId).order('start_date', { ascending: false })
    );
    return rows.map(rowToGoal).filter(Boolean);
  });
}

export async function createGoal(goal) {
  const clean = normalizeGoal(goal);
  if (!clean) throw new Error('Please enter a valid goal with a positive target and start date.');
  return withUserClient(async (client, userId) => {
    const result = await client.from('goals').insert([goalToRow(userId, clean)]).select('*').single();
    throwIfError(result, 'Could not save goal');
    return rowToGoal(result.data);
  });
}

export async function updateGoal(id, updates) {
  if (!id) throw new Error('A goal ID is required.');
  return withUserClient(async (client, userId) => {
    const { data: existing, error: readError } = await client
      .from('goals')
      .select('*')
      .eq('user_id', userId)
      .eq('id', id)
      .maybeSingle();
    throwIfError({ error: readError }, 'Could not load goal');
    if (!existing) throw new Error('Goal not found.');
    const row = goalToRow(userId, { ...rowToGoal(existing), ...updates, id });
    if (!row) throw new Error('Please enter a valid goal with a positive target and start date.');
    const result = await client
      .from('goals')
      .update(row)
      .eq('user_id', userId)
      .eq('id', id)
      .select('*')
      .single();
    throwIfError(result, 'Could not update goal');
    return rowToGoal(result.data);
  });
}

export async function deleteGoal(id) {
  if (!id) throw new Error('A goal ID is required.');
  return withUserClient(async (client, userId) => {
    const result = await client.from('goals').delete().eq('user_id', userId).eq('id', id);
    throwIfError(result, 'Could not delete goal');
    return true;
  });
}

export async function upsertGoals(rows) {
  if (!rows?.length) return [];
  return withUserClient(async (client, userId) => {
    const payload = rows.map((row) => ({ ...row, user_id: userId }));
    const result = await client.from('goals').upsert(payload, { onConflict: 'user_id,id' }).select('*');
    throwIfError(result, 'Could not sync goals');
    return (result.data || []).map(rowToGoal).filter(Boolean);
  });
}

export async function deleteGoals(ids) {
  if (!ids?.length) return true;
  return withUserClient(async (client, userId) => {
    const result = await client.from('goals').delete().eq('user_id', userId).in('id', ids);
    throwIfError(result, 'Could not delete goals');
    return true;
  });
}
