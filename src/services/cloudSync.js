// Offline-first Supabase sync engine for FitCount.
//
// LocalStorage remains the instant, authoritative write target so the existing
// UI stays synchronous and works offline. This engine:
//   1. ensures one persistent anonymous Supabase session (no login screen),
//   2. safely migrates existing LocalStorage data once and verifies it, or
//      hydrates a fresh browser from the cloud,
//   3. reconciles later changes with row-level last-write-wins timestamps,
//   4. retries failed/offline syncs until they succeed.

import { ensureAnonymousSession, getSupabaseClient, isSupabaseConfigured } from '../lib/supabase.js';
import { fetchAllPages, throwIfError } from './cloudQuery.js';
import {
  achievementsToRows,
  goalToRow,
  progressToRow,
  profileToRow,
  rowToGoal,
  rowToWorkout,
  rowsToAchievements,
  workoutToRow,
} from './cloudMappers.js';
import {
  getAchievements,
  getCustomExercises,
  getExercises,
  getFullSettings,
  getGoals,
  removeLegacyLocalBackup,
  saveAchievements,
  saveCustomExercises,
  saveExercises,
  saveGoals,
  saveSettings,
  subscribeLocalChanges,
} from './storageService.js';
import { getStreakData, saveStreakData } from '../utils/streak.js';

export const CLOUD_MIGRATION_KEY = 'fitcount_cloud_migration';
export const CLOUD_SNAPSHOT_KEY = 'fitcount_cloud_snapshot';
export const SYNC_PENDING_KEY = 'fitcount_sync_pending';

const DEBOUNCE_MS = 600;
let applyingRemote = false;

export function isApplyingRemote() {
  return applyingRemote;
}

function readJSON(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeJSON(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.warn(`FitCount: could not save ${key}`, error);
  }
}

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') {
    return Object.keys(value)
      .sort()
      .reduce((acc, key) => {
        acc[key] = canonical(value[key]);
        return acc;
      }, {});
  }
  return value;
}

function contentKey(row) {
  const { updated_at, created_at, user_id, ...content } = row;
  return JSON.stringify(canonical(content));
}

function stripMeta(rows) {
  return (rows || []).map((row) => {
    const { updated_at, created_at, user_id, ...content } = row;
    return content;
  });
}

function applyRemoteSafely(state) {
  applyingRemote = true;
  try {
    applyLocalState(state);
  } finally {
    applyingRemote = false;
  }
}

function deepEqual(a, b) {
  return JSON.stringify(canonical(a)) === JSON.stringify(canonical(b));
}

function uniqueRows(rows, getKey) {
  const map = new Map();
  for (const row of rows || []) {
    const key = getKey(row);
    if (key) map.set(key, row);
  }
  return [...map.values()];
}

// ---------- Local snapshot ----------
export function readLocalState() {
  return {
    exercises: getExercises(),
    goals: getGoals(),
    customExercises: getCustomExercises(),
    settings: getFullSettings(),
    streak: getStreakData(),
    achievements: getAchievements(),
  };
}

export function applyLocalState(state) {
  if (!state) return;
  if (Array.isArray(state.exercises)) saveExercises(state.exercises);
  if (Array.isArray(state.goals)) saveGoals(state.goals);
  if (Array.isArray(state.customExercises)) saveCustomExercises(state.customExercises);
  if (state.settings && Object.keys(state.settings).length) saveSettings(state.settings);
  if (state.streak) saveStreakData(state.streak);
  if (state.achievements) saveAchievements(state.achievements);
}

export function toCloudState(local) {
  const userId = 'local';
  return {
    workouts: stripMeta(
      uniqueRows(
        (local.exercises || []).map((item) => workoutToRow(userId, item)).filter(Boolean),
        (row) => row.id
      )
    ),
    goals: stripMeta(
      uniqueRows(
        (local.goals || []).map((item) => goalToRow(userId, item)).filter(Boolean),
        (row) => row.id
      )
    ),
    achievements: stripMeta(
      uniqueRows(achievementsToRows(userId, local.achievements), (row) => `${row.entry_type}:${row.entry_key}`)
    ),
    profile: { settings: local.settings || {}, custom_exercises: local.customExercises || [] },
    progress: (() => {
      const { user_id, ...rest } = progressToRow(userId, local.achievements, local.streak) || {};
      return rest;
    })(),
  };
}

export function fromCloudRows(cloud) {
  const workouts = (cloud?.workouts || []).map(rowToWorkout).filter(Boolean);
  const goals = (cloud?.goals || []).map(rowToGoal).filter(Boolean);
  return {
    exercises: uniqueRows(workouts, (item) => item.id),
    goals: uniqueRows(goals, (item) => item.id),
    customExercises: (cloud?.profile?.custom_exercises || [])
      .map((item) => item)
      .filter(Boolean),
    settings: cloud?.profile?.settings || {},
    streak: {
      currentStreak: cloud?.progress?.current_streak || 0,
      longestStreak: cloud?.progress?.longest_streak || 0,
      lastWorkoutDate: cloud?.progress?.last_workout_date || null,
      workoutDates: Array.isArray(cloud?.progress?.workout_dates)
        ? cloud.progress.workout_dates
        : [],
    },
    achievements: rowsToAchievements(cloud?.achievements || []),
  };
}

function hasAnyLocalData(local) {
  return Boolean(
    local.exercises?.length ||
      local.goals?.length ||
      local.customExercises?.length ||
      Object.keys(local.achievements?.medals || {}).length ||
      local.achievements?.xp?.entries?.length ||
      Object.keys(local.achievements?.records || {}).length ||
      local.streak?.workoutDates?.length
  );
}

function hasAnyCloudData(cloud) {
  return Boolean(
    cloud.workouts?.length ||
      cloud.goals?.length ||
      cloud.achievements?.length ||
      cloud.profile?.settings ||
      cloud.profile?.custom_exercises?.length ||
      cloud.progress
  );
}

// ---------- Cloud reads ----------
export async function fetchCloudState(client, userId) {
  const workouts = await fetchAllPages(() =>
    client.from('workouts').select('*').eq('user_id', userId)
  );
  const goals = await fetchAllPages(() =>
    client.from('goals').select('*').eq('user_id', userId)
  );
  const achievements = await fetchAllPages(() =>
    client.from('achievements').select('*').eq('user_id', userId)
  );
  const { data: profile, error: profileError } = await client
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();
  throwIfError({ error: profileError }, 'Could not load profile');
  const { data: progress, error: progressError } = await client
    .from('user_progress')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();
  throwIfError({ error: progressError }, 'Could not load progress');
  return { workouts, goals, achievements, profile, progress };
}

// ---------- Pure row-level merge ----------
// Rule: never overwrite a newer database row with older local data.
export function mergeRows({ local, remote, snapshot, localChangedAt, getKey }) {
  const localMap = new Map((local || []).map((row) => [getKey(row), row]));
  const remoteMap = new Map((remote || []).map((row) => [getKey(row), row]));
  const snapMap = new Map((snapshot || []).map((row) => [getKey(row), row]));
  const merged = new Map(remoteMap);
  const toUpsert = [];
  const toDelete = [];
  const changedAt = Date.parse(localChangedAt || '') || 0;

  for (const [key, localRow] of localMap) {
    const snapRow = snapMap.get(key);
    const remoteRow = remoteMap.get(key);
    const localChanged = !snapRow || contentKey(localRow) !== contentKey(snapRow);
    if (!localChanged) continue;
    const remoteUpdatedAt = Date.parse(remoteRow?.updated_at || '') || 0;
    if (remoteRow && changedAt && remoteUpdatedAt > changedAt) {
      // Database row was written after the local edit: keep the newer DB row.
      continue;
    }
    merged.set(key, localRow);
    toUpsert.push(localRow);
  }

  for (const [key] of snapMap) {
    if (localMap.has(key)) continue;
    const remoteRow = remoteMap.get(key);
    const remoteUpdatedAt = Date.parse(remoteRow?.updated_at || '') || 0;
    if (remoteRow && changedAt && remoteUpdatedAt > changedAt) continue;
    merged.delete(key);
    if (remoteRow) toDelete.push(key);
  }

  return { toUpsert, toDelete, merged: [...merged.values()] };
}

// ---------- Cloud writes ----------
async function pushCloudState(client, userId, changes) {
  if (changes.workouts?.toUpsert?.length) {
    const rows = changes.workouts.toUpsert.map((row) => ({ ...row, user_id: userId }));
    const result = await client
      .from('workouts')
      .upsert(rows, { onConflict: 'user_id,id' });
    throwIfError(result, 'Could not sync workouts');
  }
  if (changes.workouts?.toDelete?.length) {
    const result = await client
      .from('workouts')
      .delete()
      .eq('user_id', userId)
      .in('id', changes.workouts.toDelete);
    throwIfError(result, 'Could not delete workouts');
  }

  if (changes.goals?.toUpsert?.length) {
    const rows = changes.goals.toUpsert.map((row) => ({ ...row, user_id: userId }));
    const result = await client.from('goals').upsert(rows, { onConflict: 'user_id,id' });
    throwIfError(result, 'Could not sync goals');
  }
  if (changes.goals?.toDelete?.length) {
    const result = await client
      .from('goals')
      .delete()
      .eq('user_id', userId)
      .in('id', changes.goals.toDelete);
    throwIfError(result, 'Could not delete goals');
  }

  if (changes.achievements?.toUpsert?.length) {
    const rows = changes.achievements.toUpsert.map((row) => ({ ...row, user_id: userId }));
    const result = await client
      .from('achievements')
      .upsert(rows, { onConflict: 'user_id,entry_type,entry_key' });
    throwIfError(result, 'Could not sync achievements');
  }
  if (changes.achievements?.toDelete?.length) {
    for (const key of changes.achievements.toDelete) {
      const [entryType, entryKey] = key.split(':');
      const result = await client
        .from('achievements')
        .delete()
        .eq('user_id', userId)
        .eq('entry_type', entryType)
        .eq('entry_key', entryKey);
      throwIfError(result, 'Could not delete achievement');
    }
  }

  if (changes.profile) {
    const result = await client
      .from('profiles')
      .upsert({ id: userId, ...changes.profile }, { onConflict: 'id' });
    throwIfError(result, 'Could not sync profile');
  }
  if (changes.progress) {
    const result = await client
      .from('user_progress')
      .upsert({ user_id: userId, ...changes.progress }, { onConflict: 'user_id' });
    throwIfError(result, 'Could not sync progress');
  }
}

function saveSnapshot(localState, cloudState, lastSyncedAt) {
  writeJSON(CLOUD_SNAPSHOT_KEY, {
    lastSyncedAt,
    local: toCloudState(localState),
    cloud: toCloudState(fromCloudRows(cloudState)),
  });
}

export function readMigration() {
  return readJSON(CLOUD_MIGRATION_KEY, null);
}

function markMigrated(userId, lastSyncedAt) {
  writeJSON(CLOUD_MIGRATION_KEY, {
    status: 'completed',
    userId,
    lastSyncedAt,
  });
}

function verifyCloudRows(cloud, expected) {
  const check = (actualRows, expectedRows, label, getKey) => {
    const actual = new Map((actualRows || []).map((row) => [getKey(row), contentKey(row)]));
    for (const row of expectedRows || []) {
      const key = getKey(row);
      if (actual.get(key) !== contentKey(row)) {
        throw new Error(`Migration verification failed for ${label}.`);
      }
    }
  };
  check(cloud.workouts, expected.workouts, 'workouts', (row) => row.id);
  check(cloud.goals, expected.goals, 'goals', (row) => row.id);
  check(
    cloud.achievements,
    expected.achievements,
    'achievements',
    (row) => `${row.entry_type}:${row.entry_key}`
  );
}

function shouldPushSingleton({ local, snapshot, remoteRow, localChangedAt }) {
  if (deepEqual(local, snapshot)) return false;
  const remoteUpdatedAt = Date.parse(remoteRow?.updated_at || '') || 0;
  const changedAt = Date.parse(localChangedAt || '') || 0;
  if (remoteRow && changedAt && remoteUpdatedAt > changedAt) return false;
  return true;
}

// ---------- Single sync pass ----------
export async function syncOnce(options = {}) {
  const client = getSupabaseClient();
  if (!client) return { action: 'disabled' };
  const session = await ensureAnonymousSession();
  const userId = session.user.id;
  const now = new Date().toISOString();
  const local = readLocalState();
  const cloud = await fetchCloudState(client, userId);
  const migration = readMigration();
  const snapshot = readJSON(CLOUD_SNAPSHOT_KEY, null);
  let appliedRemote = false;

  // First visit for this anonymous identity.
  if (!migration || migration.status !== 'completed' || migration.userId !== userId) {
    const localHasData = hasAnyLocalData(local);
    const cloudHasData = hasAnyCloudData(cloud);

    if (cloudHasData && !localHasData) {
      applyRemoteSafely(fromCloudRows(cloud));
      appliedRemote = true;
      const hydratedLocal = readLocalState();
      saveSnapshot(hydratedLocal, cloud, now);
      markMigrated(userId, now);
      return { action: 'hydrated', appliedRemote };
    }

    // Merge union (local wins conflicts) so neither browser data nor cloud data is lost.
    const localCloud = toCloudState(local);
    const workoutMerge = mergeRows({
      local: localCloud.workouts,
      remote: cloud.workouts,
      snapshot: [],
      getKey: (row) => row.id,
    });
    const goalMerge = mergeRows({
      local: localCloud.goals,
      remote: cloud.goals,
      snapshot: [],
      getKey: (row) => row.id,
    });
    const achievementMerge = mergeRows({
      local: localCloud.achievements,
      remote: cloud.achievements,
      snapshot: [],
      getKey: (row) => `${row.entry_type}:${row.entry_key}`,
    });
    const changes = {
      workouts: workoutMerge,
      goals: goalMerge,
      achievements: achievementMerge,
      profile: localCloud.profile,
      progress: localCloud.progress,
    };
    await pushCloudState(client, userId, changes);
    const verified = await fetchCloudState(client, userId);
    verifyCloudRows(verified, {
      workouts: workoutMerge.merged,
      goals: goalMerge.merged,
      achievements: achievementMerge.merged,
    });
    const mergedLocal = {
      exercises: workoutMerge.merged.map((row) => rowToWorkout({ ...row, user_id: userId })).filter(Boolean),
      goals: goalMerge.merged.map((row) => rowToGoal({ ...row, user_id: userId })).filter(Boolean),
      customExercises: local.customExercises,
      settings: local.settings,
      streak: local.streak,
      achievements: rowsToAchievements(achievementMerge.merged),
    };
    if (cloudHasData && !localHasData) {
      applyRemoteSafely(fromCloudRows(verified));
      appliedRemote = true;
    }
    saveSnapshot(mergedLocal, verified, now);
    markMigrated(userId, now);
    writeJSON(SYNC_PENDING_KEY, { pending: false, changedAt: now });
    return { action: 'migrated', appliedRemote };
  }

  // Established identity: reconcile local and remote changes.
  const localCloud = toCloudState(local);
  const remoteCloud = toCloudState(fromCloudRows(cloud));
  const localDirty = !snapshot || JSON.stringify(localCloud) !== JSON.stringify(snapshot.local);
  const remoteDirty = !snapshot || JSON.stringify(remoteCloud) !== JSON.stringify(snapshot.cloud);

  if (!localDirty && !remoteDirty) {
    writeJSON(SYNC_PENDING_KEY, { pending: false, changedAt: now });
    return { action: 'noop', appliedRemote: false };
  }

  if (!localDirty && remoteDirty) {
    applyRemoteSafely(fromCloudRows(cloud));
    const hydratedLocal = readLocalState();
    saveSnapshot(hydratedLocal, cloud, now);
    writeJSON(SYNC_PENDING_KEY, { pending: false, changedAt: now });
    return { action: 'hydrated', appliedRemote: true };
  }

  const pending = readJSON(SYNC_PENDING_KEY, { pending: false, changedAt: now });
  const localChangedAt = pending.changedAt || now;
  const changes = {
    workouts: mergeRows({
      local: localCloud.workouts,
      remote: cloud.workouts,
      snapshot: snapshot?.local?.workouts || [],
      localChangedAt,
      getKey: (row) => row.id,
    }),
    goals: mergeRows({
      local: localCloud.goals,
      remote: cloud.goals,
      snapshot: snapshot?.local?.goals || [],
      localChangedAt,
      getKey: (row) => row.id,
    }),
    achievements: mergeRows({
      local: localCloud.achievements,
      remote: cloud.achievements,
      snapshot: snapshot?.local?.achievements || [],
      localChangedAt,
      getKey: (row) => `${row.entry_type}:${row.entry_key}`,
    }),
    profile: shouldPushSingleton({
      local: localCloud.profile,
      snapshot: snapshot?.local?.profile,
      remoteRow: cloud.profile,
      localChangedAt,
    })
      ? localCloud.profile
      : null,
    progress: shouldPushSingleton({
      local: localCloud.progress,
      snapshot: snapshot?.local?.progress,
      remoteRow: cloud.progress,
      localChangedAt,
    })
      ? localCloud.progress
      : null,
  };

  await pushCloudState(client, userId, changes);
  const verified = await fetchCloudState(client, userId);

  // Converge LocalStorage with the authoritative database state: local pushes
  // already landed above, and any losing conflicting rows are replaced by the
  // newer database rows.
  applyRemoteSafely(fromCloudRows(verified));
  appliedRemote = remoteDirty;

  // An intentional local reset must not resurrect old data from the legacy backup.
  const previousSnapshotHadData = Boolean(
    snapshot?.local?.workouts?.length ||
      snapshot?.local?.goals?.length ||
      snapshot?.local?.achievements?.length ||
      snapshot?.local?.profile?.settings ||
      snapshot?.local?.profile?.custom_exercises?.length ||
      snapshot?.local?.progress
  );
  if (!hasAnyLocalData(local) && previousSnapshotHadData) {
    removeLegacyLocalBackup();
  }

  const finalLocal = readLocalState();
  saveSnapshot(finalLocal, verified, now);
  writeJSON(SYNC_PENDING_KEY, { pending: false, changedAt: now });
  return { action: 'synced', appliedRemote };
}

// ---------- Controller ----------
export function createCloudSync(options = {}) {
  const { onRemoteApplied = () => {}, onStatusChange = () => {} } = options;
  let status = {
    enabled: isSupabaseConfigured(),
    state: isSupabaseConfigured() ? 'initializing' : 'local',
    pending: false,
    error: null,
    lastSyncedAt: null,
  };
  let unsubscribeLocal = null;
  let timer = null;
  let inFlight = null;
  let needsResync = false;
  let started = false;

  function setStatus(patch) {
    const next = { ...status, ...patch };
    if (JSON.stringify(next) === JSON.stringify(status)) return;
    status = next;
    onStatusChange(status);
  }

  function isOffline() {
    return typeof navigator !== 'undefined' && navigator.onLine === false;
  }

  async function runSync() {
    if (!status.enabled) return;
    if (isOffline()) {
      setStatus({ state: 'offline', pending: true });
      return;
    }
    if (inFlight) {
      needsResync = true;
      return;
    }
    inFlight = (async () => {
      try {
        setStatus({ state: 'syncing', error: null });
        const result = await syncOnce();
        setStatus({
          state: 'synced',
          pending: false,
          error: null,
          lastSyncedAt: readMigration()?.lastSyncedAt || new Date().toISOString(),
        });
        if (result.appliedRemote) onRemoteApplied();
      } catch (error) {
        console.warn('FitCount: cloud sync failed', error);
        writeJSON(SYNC_PENDING_KEY, {
          pending: true,
          changedAt: readJSON(SYNC_PENDING_KEY, {})?.changedAt || new Date().toISOString(),
        });
        setStatus({ state: isOffline() ? 'offline' : 'error', pending: true, error: error.message || 'Sync failed' });
      } finally {
        inFlight = null;
        if (needsResync) {
          needsResync = false;
          scheduleSync();
        }
      }
    })();
    return inFlight;
  }

  function scheduleSync(delay = DEBOUNCE_MS) {
    if (!status.enabled) return;
    writeJSON(SYNC_PENDING_KEY, { pending: true, changedAt: new Date().toISOString() });
    setStatus({ pending: true });
    if (timer) window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      timer = null;
      runSync();
    }, delay);
  }

  function onOnline() {
    if (status.enabled) runSync();
  }

  function onOffline() {
    if (status.enabled) setStatus({ state: 'offline', pending: true });
  }

  function onVisibility() {
    if (!document.hidden && status.enabled) runSync();
  }

  function start() {
    if (started) return;
    started = true;
    if (!status.enabled) {
      onStatusChange(status);
      return;
    }
    unsubscribeLocal = subscribeLocalChanges(() => {
      if (!isApplyingRemote()) scheduleSync();
    });
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    document.addEventListener('visibilitychange', onVisibility);
    runSync();
  }

  function stop() {
    if (!started) return;
    started = false;
    if (timer) window.clearTimeout(timer);
    if (unsubscribeLocal) unsubscribeLocal();
    window.removeEventListener('online', onOnline);
    window.removeEventListener('offline', onOffline);
    document.removeEventListener('visibilitychange', onVisibility);
  }

  return {
    start,
    stop,
    retry: () => runSync(),
    syncNow: () => runSync(),
    getStatus: () => status,
  };
}
