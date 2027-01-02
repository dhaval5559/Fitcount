// Small Supabase query helpers: consistent error handling and pagination.

import { getCurrentUserId, getSupabaseClient, isSupabaseConfigured } from '../lib/supabase.js';

export const PAGE_SIZE = 500;

export async function withUserClient(operation) {
  if (!isSupabaseConfigured()) return null;
  const userId = await getCurrentUserId();
  if (!userId) throw new Error('No anonymous FitCount session is available.');
  return operation(getSupabaseClient(), userId);
}

// Page through a Supabase select query instead of relying on the default 1000-row cap.
export async function fetchAllPages(buildQuery) {
  const rows = [];
  let offset = 0;
  for (;;) {
    const { data, error } = await buildQuery().range(offset, offset + PAGE_SIZE - 1);
    if (error) throw error;
    const batch = Array.isArray(data) ? data : [];
    rows.push(...batch);
    if (batch.length < PAGE_SIZE) return rows;
    offset += PAGE_SIZE;
  }
}

export function throwIfError(result, message) {
  if (result?.error) {
    const error = new Error(`${message}: ${result.error.message || 'unknown error'}`);
    error.cause = result.error;
    throw error;
  }
  return result;
}
