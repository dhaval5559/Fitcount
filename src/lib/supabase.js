// Supabase client and anonymous session bootstrap.
// When VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY are absent, FitCount runs
// unchanged in localStorage-only mode (no login screen, no network calls).

import { createClient } from '@supabase/supabase-js';

const env = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : {};

export const SUPABASE_URL = String(env.VITE_SUPABASE_URL || '').trim();
// New Supabase projects use a "Publishable Key"; older projects use the anon key.
export const SUPABASE_ANON_KEY = String(
  env.VITE_SUPABASE_ANON_KEY || env.VITE_SUPABASE_PUBLISHABLE_KEY || ''
).trim();

let client = null;
let authPromise = null;

if (SUPABASE_URL && SUPABASE_ANON_KEY) {
  client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
      storageKey: 'fitcount_supabase_auth',
    },
  });
}

export function getSupabaseClient() {
  return client;
}

export function isSupabaseConfigured() {
  return Boolean(client);
}

// Test / advanced override: pass a client mock (or null to reset).
export function setSupabaseClient(nextClient) {
  client = nextClient || null;
  authPromise = null;
  return client;
}

export function resetAuthPromise() {
  authPromise = null;
}

// No login UI: silently create one anonymous user on first visit and restore
// the persisted session on every subsequent visit (including refreshes).
export function ensureAnonymousSession() {
  if (!client) return Promise.resolve(null);
  if (authPromise) return authPromise;

  authPromise = (async () => {
    const { data: existing, error: sessionError } = await client.auth.getSession();
    if (!sessionError && existing?.session?.access_token && existing.session.user?.id) {
      return existing.session;
    }

    // Expired or broken session: try refreshing before creating a new identity.
    if (existing?.session?.refresh_token) {
      const { data: refreshed, error: refreshError } = await client.auth.refreshSession({
        refresh_token: existing.session.refresh_token,
      });
      if (!refreshError && refreshed?.session?.access_token && refreshed.session.user?.id) {
        return refreshed.session;
      }
    }

    const { data: created, error: signInError } = await client.auth.signInAnonymously();
    if (signInError) throw signInError;
    if (!created?.session?.access_token || !created.session.user?.id) {
      throw new Error('Supabase did not return an anonymous session.');
    }
    return created.session;
  })().catch((error) => {
    authPromise = null;
    throw error;
  });

  return authPromise;
}

export async function getCurrentUserId() {
  const session = await ensureAnonymousSession();
  return session?.user?.id || null;
}
