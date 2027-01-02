// Supabase workout API. All queries are scoped to the current anonymous user
// and RLS on the server provides a second, independent ownership boundary.

import { fetchAllPages, throwIfError, withUserClient } from './cloudQuery.js';
import { rowToWorkout, workoutToRow } from './cloudMappers.js';
import { normalizeExerciseRecord } from '../utils/storage.js';

export async function getWorkouts(options = {}) {
  return withUserClient(async (client, userId) => {
    const rows = await fetchAllPages(() => {
      let query = client
        .from('workouts')
        .select('*')
        .eq('user_id', userId)
        .order('workout_date', { ascending: false })
        .order('created_at', { ascending: false });
      if (options.startDate) query = query.gte('workout_date', options.startDate);
      if (options.endDate) query = query.lte('workout_date', options.endDate);
      if (options.exerciseName) query = query.eq('exercise_name', options.exerciseName);
      return query;
    });
    const workouts = rows.map(rowToWorkout).filter(Boolean);
    return Number.isFinite(options.limit) && options.limit > 0
      ? workouts.slice(0, options.limit)
      : workouts;
  });
}

export async function getDailyWorkouts(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date || ''))) {
    throw new Error('A valid YYYY-MM-DD date is required.');
  }
  return getWorkouts({ startDate: date, endDate: date });
}

export async function getMonthlyWorkouts(year, month) {
  const y = Number(year);
  const m = Number(month);
  if (!Number.isInteger(y) || !Number.isInteger(m) || m < 1 || m > 12) {
    throw new Error('A valid year and month (1-12) are required.');
  }
  const start = `${y}-${String(m).padStart(2, '0')}-01`;
  const lastDay = new Date(y, m, 0).getDate();
  const end = `${y}-${String(m).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
  return getWorkouts({ startDate: start, endDate: end });
}

export async function addWorkout(record) {
  const clean = normalizeExerciseRecord(record);
  if (!clean) throw new Error('Please enter a valid exercise with a positive value and date.');
  return withUserClient(async (client, userId) => {
    const row = workoutToRow(userId, clean);
    const result = await client.from('workouts').insert([row]).select('*').single();
    throwIfError(result, 'Could not save workout');
    return rowToWorkout(result.data);
  });
}

export async function updateWorkout(id, updates) {
  if (!id) throw new Error('A workout ID is required.');
  return withUserClient(async (client, userId) => {
    const { data: existing, error: readError } = await client
      .from('workouts')
      .select('*')
      .eq('user_id', userId)
      .eq('id', id)
      .maybeSingle();
    throwIfError({ error: readError }, 'Could not load workout');
    if (!existing) throw new Error('Workout record not found.');
    const row = workoutToRow(userId, { ...rowToWorkout(existing), ...updates, id });
    if (!row) throw new Error('Please enter a valid exercise with a positive value and date.');
    const result = await client
      .from('workouts')
      .update(row)
      .eq('user_id', userId)
      .eq('id', id)
      .select('*')
      .single();
    throwIfError(result, 'Could not update workout');
    return rowToWorkout(result.data);
  });
}

export async function deleteWorkout(id) {
  if (!id) throw new Error('A workout ID is required.');
  return withUserClient(async (client, userId) => {
    const result = await client.from('workouts').delete().eq('user_id', userId).eq('id', id);
    throwIfError(result, 'Could not delete workout');
    return true;
  });
}

// Batch helpers used by the offline-first sync engine.
export async function upsertWorkouts(rows) {
  if (!rows?.length) return [];
  return withUserClient(async (client, userId) => {
    const payload = rows.map((row) => ({ ...row, user_id: userId }));
    const result = await client.from('workouts').upsert(payload, { onConflict: 'user_id,id' }).select('*');
    throwIfError(result, 'Could not sync workouts');
    return (result.data || []).map(rowToWorkout).filter(Boolean);
  });
}

export async function deleteWorkouts(ids) {
  if (!ids?.length) return true;
  return withUserClient(async (client, userId) => {
    const result = await client.from('workouts').delete().eq('user_id', userId).in('id', ids);
    throwIfError(result, 'Could not delete workouts');
    return true;
  });
}
