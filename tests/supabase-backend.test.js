// Supabase backend integration tests using an in-memory Supabase client mock.
// Covers anonymous auth, normalized CRUD services, RLS scoping, one-time
// localStorage migration, hydration, conflict safety, offline handling and
// refresh persistence without requiring live credentials.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const memory = new Map();
globalThis.window = {
  localStorage: {
    getItem: (key) => (memory.has(key) ? memory.get(key) : null),
    setItem: (key, value) => memory.set(key, String(value)),
    removeItem: (key) => memory.delete(key),
    clear: () => memory.clear(),
  },
  setTimeout,
  clearTimeout,
  addEventListener: () => {},
  removeEventListener: () => {},
};
globalThis.document = {
  hidden: false,
  addEventListener: () => {},
  removeEventListener: () => {},
};
Object.defineProperty(globalThis, 'navigator', {
  value: { onLine: true },
  configurable: true,
  writable: true,
});

const USER_ID = '11111111-2222-4333-8444-555555555555';
const OTHER_ID = '99999999-8888-4777-8666-555555555555';

function createMockSupabase() {
  const db = {
    profiles: new Map(),
    workouts: new Map(),
    goals: new Map(),
    achievements: new Map(),
    user_progress: new Map(),
  };
  let session = null;
  let signInCalls = 0;
  let refreshCalls = 0;

  function keyFor(table, row) {
    if (table === 'profiles') return row.id;
    if (table === 'user_progress') return row.user_id;
    if (table === 'achievements') return `${row.user_id}:${row.entry_type}:${row.entry_key}`;
    return `${row.user_id}:${row.id}`;
  }

  function matches(row, filter) {
    const actual = row[filter.col];
    if (filter.op === 'eq') return String(actual) === String(filter.val);
    if (filter.op === 'gte') return String(actual) >= String(filter.val);
    if (filter.op === 'lte') return String(actual) <= String(filter.val);
    if (filter.op === 'in') return filter.val.map(String).includes(String(actual));
    return true;
  }

  function makeQuery(table) {
    const state = { op: 'select', filters: [], orders: [], range: null, payload: null };
    const query = {
      select: () => query,
      eq: (col, val) => { state.filters.push({ op: 'eq', col, val }); return query; },
      gte: (col, val) => { state.filters.push({ op: 'gte', col, val }); return query; },
      lte: (col, val) => { state.filters.push({ op: 'lte', col, val }); return query; },
      in: (col, val) => { state.filters.push({ op: 'in', col, val }); return query; },
      order: (col, opts) => { state.orders.push({ col, ...opts }); return query; },
      range: (from, to) => { state.range = [from, to]; return query; },
      insert: (payload) => { state.op = 'insert'; state.payload = payload; return query; },
      upsert: (payload) => { state.op = 'upsert'; state.payload = payload; return query; },
      update: (payload) => { state.op = 'update'; state.payload = payload; return query; },
      delete: () => { state.op = 'delete'; return query; },
      single: async () => {
        const res = await execute();
        return res.data?.length
          ? { data: res.data[0], error: null }
          : { data: null, error: { message: 'No rows found' } };
      },
      maybeSingle: async () => {
        const res = await execute();
        return { data: res.data?.[0] || null, error: null };
      },
      then: (resolve, reject) => execute().then(resolve, reject),
    };

    async function execute() {
      const map = db[table];
      let rows = [...map.values()].filter((row) => state.filters.every((f) => matches(row, f)));
      for (const order of [...state.orders].reverse()) {
        const factor = order.ascending === false ? -1 : 1;
        rows.sort((a, b) => factor * String(a[order.col] ?? '').localeCompare(String(b[order.col] ?? '')));
      }
      const now = new Date().toISOString();

      if (state.op === 'insert' || state.op === 'upsert') {
        const payload = Array.isArray(state.payload) ? state.payload : [state.payload];
        const affected = [];
        for (const item of payload) {
          const existing = map.get(keyFor(table, item));
          const row = existing
            ? { ...existing, ...item, updated_at: now }
            : { ...item, created_at: item.created_at || now, updated_at: now };
          map.set(keyFor(table, row), row);
          affected.push(row);
        }
        return { data: affected, error: null };
      }

      if (state.op === 'update') {
        const affected = rows.map((row) => {
          const next = { ...row, ...state.payload, updated_at: now };
          map.set(keyFor(table, next), next);
          return next;
        });
        return { data: affected, error: null };
      }

      if (state.op === 'delete') {
        for (const row of rows) map.delete(keyFor(table, row));
        return { data: [], error: null };
      }

      if (state.range) {
        const [from, to] = state.range;
        rows = rows.slice(from, to + 1);
      }
      return { data: rows, error: null };
    }

    return query;
  }

  const client = {
    from: (table) => makeQuery(table),
    auth: {
      getSession: async () => ({ data: { session }, error: null }),
      refreshSession: async () => {
        refreshCalls += 1;
        return { data: { session }, error: session ? null : { message: 'No session' } };
      },
      signInAnonymously: async () => {
        signInCalls += 1;
        session = {
          access_token: 'anon-access-token',
          refresh_token: 'anon-refresh-token',
          user: { id: USER_ID, is_anonymous: true },
        };
        const now = new Date().toISOString();
        if (!db.profiles.has(USER_ID)) {
          db.profiles.set(USER_ID, { id: USER_ID, settings: {}, custom_exercises: [], created_at: now, updated_at: now });
        }
        return { data: { session }, error: null };
      },
    },
    __db: db,
    __stats: () => ({ signInCalls, refreshCalls, session }),
    __setSession: (next) => { session = next; },
    __seed: (table, row) => {
      const now = new Date().toISOString();
      db[table].set(keyFor(table, row), { created_at: now, updated_at: now, ...row });
    },
  };
  return client;
}

const supabaseModule = await import('../src/lib/supabase.js');
const storage = await import('../src/services/storageService.js');
const workouts = await import('../src/services/workoutService.js');
const goals = await import('../src/services/goalService.js');
const achievementsApi = await import('../src/services/achievementService.js');
const progressApi = await import('../src/services/progressService.js');
const cloudSync = await import('../src/services/cloudSync.js');
const { getLocalDate, shiftLocalDate } = await import('../src/utils/dateUtils.js');
const { syncAchievements, createEmptyAchievements } = await import('../src/utils/achievementEngine.js');
const { getStreakData } = await import('../src/utils/streak.js');

function reset(client = null) {
  memory.clear();
  globalThis.navigator.onLine = true;
  supabaseModule.setSupabaseClient(client);
}

function sampleExercise(overrides = {}) {
  return {
    name: 'Normal Push-ups',
    category: 'Push-ups',
    unit: 'Reps',
    value: 20,
    date: getLocalDate(),
    notes: '',
    ...overrides,
  };
}

// 1 & 2. Anonymous auth: first visit creates one identity; refresh restores it.
test('1-2. Anonymous session is created once and restored on refresh', async () => {
  const client = createMockSupabase();
  reset(client);

  const first = await supabaseModule.ensureAnonymousSession();
  assert.equal(first.user.id, USER_ID);
  assert.equal(first.user.is_anonymous, true);
  assert.equal(client.__stats().signInCalls, 1);

  const restored = await supabaseModule.ensureAnonymousSession();
  assert.equal(restored.access_token, first.access_token);
  assert.equal(client.__stats().signInCalls, 1);

  // Simulate app reload with a persisted session in the browser.
  supabaseModule.resetAuthPromise();
  const reloaded = await supabaseModule.ensureAnonymousSession();
  assert.equal(reloaded.user.id, USER_ID);
  assert.equal(client.__stats().signInCalls, 1);
});

// 3-5. Workout CRUD against Supabase.
test('3-5. Workout add, edit, delete and daily/monthly queries', async () => {
  const client = createMockSupabase();
  reset(client);
  await supabaseModule.ensureAnonymousSession();

  const created = await workouts.addWorkout(sampleExercise({ value: 25, notes: 'set 1' }));
  assert.ok(created.id);
  assert.equal(created.value, 25);
  let rows = [...client.__db.workouts.values()];
  assert.equal(rows.length, 1);
  assert.equal(rows[0].reps, 25);
  assert.equal(rows[0].distance, null);
  assert.equal(rows[0].user_id, USER_ID);

  const edited = await workouts.updateWorkout(created.id, { value: 35 });
  assert.equal(edited.value, 35);
  assert.equal([...client.__db.workouts.values()][0].value, 35);

  const today = getLocalDate();
  const daily = await workouts.getDailyWorkouts(today);
  assert.equal(daily.length, 1);
  const monthly = await workouts.getMonthlyWorkouts(Number(today.slice(0, 4)), Number(today.slice(5, 7)));
  assert.equal(monthly.length, 1);
  const otherMonth = await workouts.getMonthlyWorkouts(2020, 1);
  assert.equal(otherMonth.length, 0);

  await workouts.deleteWorkout(created.id);
  assert.equal([...client.__db.workouts.values()].length, 0);
});

// 6. Goal CRUD.
test('6. Goal create, update, delete and list', async () => {
  const client = createMockSupabase();
  reset(client);
  await supabaseModule.ensureAnonymousSession();

  const created = await goals.createGoal({
    name: 'Push-ups',
    category: 'Push-ups',
    type: 'category',
    unit: 'Reps',
    target: 100,
    period: 'monthly',
    startDate: getLocalDate(),
  });
  assert.ok(created.id);
  assert.equal([...client.__db.goals.values()][0].target_value, 100);

  await goals.updateGoal(created.id, { target: 150 });
  assert.equal((await goals.getGoals())[0].target, 150);

  await goals.deleteGoal(created.id);
  assert.equal((await goals.getGoals()).length, 0);
});

// 7. Achievement unlocking and dedupe.
test('7. Achievements unlock idempotently and checkAchievement reports state', async () => {
  const client = createMockSupabase();
  reset(client);
  await supabaseModule.ensureAnonymousSession();

  assert.equal(await achievementsApi.checkAchievement('first-step'), false);
  await achievementsApi.unlockAchievement('first-step', getLocalDate());
  await achievementsApi.unlockAchievement('first-step', getLocalDate());
  assert.equal(await achievementsApi.checkAchievement('first-step'), true);
  assert.equal([...client.__db.achievements.values()].length, 1);
  const state = await achievementsApi.getAchievements();
  assert.deepEqual(state.medals['first-step'], { unlockedAt: getLocalDate() });
});

// 8 & 9. XP, level and streak persistence.
test('8-9. XP, level and streak rows persist and round-trip', async () => {
  const client = createMockSupabase();
  reset(client);
  await supabaseModule.ensureAnonymousSession();

  await progressApi.updateXP(600);
  await progressApi.updateLevel(4);
  await progressApi.updateStreak({
    currentStreak: 3,
    longestStreak: 5,
    workoutDates: [shiftLocalDate(getLocalDate(), -2), shiftLocalDate(getLocalDate(), -1), getLocalDate()],
  });
  const row = [...client.__db.user_progress.values()][0];
  assert.equal(row.total_xp, 600);
  assert.equal(row.level, 4);
  assert.equal(row.current_streak, 3);
  assert.equal(row.longest_streak, 5);
  assert.equal(row.workout_dates.length, 3);

  const achievements = createEmptyAchievements();
  achievements.xp.entries = [
    { id: 'workout:a', type: 'workout', amount: 10, date: getLocalDate() },
    { id: 'medal:first-step', type: 'medal', amount: 30, date: getLocalDate() },
  ];
  await achievementsApi.saveAchievements(achievements);
  await progressApi.saveProgress(achievements, getStreakData());
  const refreshed = await progressApi.getProgress();
  assert.equal(refreshed.total_xp, 40);
  assert.equal(refreshed.level, 1);
});

// 11. One-time localStorage migration with verification and no duplicates.
test('11. Existing localStorage data migrates once, is verified and never duplicated', async () => {
  const client = createMockSupabase();
  reset(client);
  const today = getLocalDate();

  storage.addExercise(sampleExercise({ value: 40 }));
  storage.addGoal({
    name: 'Push-ups',
    category: 'Push-ups',
    type: 'category',
    unit: 'Reps',
    target: 100,
    period: 'monthly',
    startDate: today,
  });
  const synced = syncAchievements({
    exercises: storage.getExercises(),
    goals: storage.getGoals(),
    streak: getStreakData(),
    previous: storage.getAchievements(),
  });
  storage.saveAchievements(synced.state);

  const first = await cloudSync.syncOnce();
  assert.equal(first.action, 'migrated');
  assert.equal([...client.__db.workouts.values()].length, 1);
  assert.equal([...client.__db.goals.values()].length, 1);
  assert.ok([...client.__db.achievements.values()].length >= 3);
  assert.equal(JSON.parse(memory.get(cloudSync.CLOUD_MIGRATION_KEY)).status, 'completed');

  // Refresh: identical session and data must not create new anonymous users or rows.
  const second = await cloudSync.syncOnce();
  assert.equal(second.action, 'noop');
  assert.equal(client.__stats().signInCalls, 1);
  assert.equal([...client.__db.workouts.values()].length, 1);
});

// 11b. Fresh browser hydrates from cloud without uploading empty data.
test('11b. Fresh device hydrates from Supabase and keeps one anonymous identity', async () => {
  const client = createMockSupabase();
  reset(client);
  await supabaseModule.ensureAnonymousSession();
  client.__seed('workouts', {
    user_id: USER_ID,
    id: 'cloud-w1',
    exercise_name: 'Running',
    exercise_type: 'Cardio',
    exercise_unit: 'KM',
    value: 3.5,
    reps: null,
    distance: 3.5,
    duration: null,
    workout_date: getLocalDate(),
    notes: 'park',
  });
  client.__seed('achievements', {
    user_id: USER_ID,
    entry_type: 'medal',
    entry_key: 'first-step',
    badge_id: 'first-step',
    badge_name: 'First Step',
    unlocked_at: getLocalDate(),
    payload: { unlockedAt: getLocalDate() },
  });

  const result = await cloudSync.syncOnce();
  assert.equal(result.action, 'hydrated');
  assert.equal(result.appliedRemote, true);
  assert.equal(storage.getExercises().length, 1);
  assert.equal(storage.getExercises()[0].value, 3.5);
  assert.equal(storage.getAchievements().medals['first-step'].unlockedAt, getLocalDate());

  // A reload with the same persisted session does not call signInAnonymously.
  supabaseModule.resetAuthPromise();
  await cloudSync.syncOnce();
  assert.equal(client.__stats().signInCalls, 1);
});

// 10 & 13. Daily/monthly statistics and refresh persistence.
test('10 & 13. Daily/monthly stats and refresh persistence stay consistent', async () => {
  const client = createMockSupabase();
  reset(client);
  await supabaseModule.ensureAnonymousSession();
  const today = getLocalDate();
  const workout = await workouts.addWorkout(sampleExercise({ value: 30 }));

  // Simulate a browser refresh: memory localStorage mock persists, new sync controller.
  supabaseModule.resetAuthPromise();
  await cloudSync.syncOnce();
  assert.equal(storage.getExercises().length, 1);
  assert.equal((await workouts.getDailyWorkouts(today))[0].id, workout.id);
  const [y, m] = today.split('-').map(Number);
  assert.equal((await workouts.getMonthlyWorkouts(y, m)).length, 1);
});

// 12. RLS policies and user scoping.
test('12. SQL migration enables RLS with auth.uid() policies on all five tables', () => {
  const sql = readFileSync('supabase/migrations/initial_schema.sql', 'utf8');
  for (const table of ['profiles', 'workouts', 'goals', 'achievements', 'user_progress']) {
    assert.ok(sql.includes(`alter table public.${table} enable row level security;`), `RLS missing on ${table}`);
    assert.ok(sql.includes(`create policy "${table}_select_own"`), `select policy missing on ${table}`);
    assert.ok(sql.includes(`create policy "${table}_insert_own"`), `insert policy missing on ${table}`);
    assert.ok(sql.includes(`create policy "${table}_update_own"`), `update policy missing on ${table}`);
    assert.ok(sql.includes(`create policy "${table}_delete_own"`), `delete policy missing on ${table}`);
  }
  assert.ok(!sql.includes('using (true)'), 'unrestricted public policy found');
  assert.ok(sql.includes('auth.uid() = user_id'));
  assert.ok(sql.includes('auth.uid() = id'));
});

test('12b. Cross-user reads are scoped by user_id', async () => {
  const client = createMockSupabase();
  reset(client);
  client.__setSession({ access_token: 'x', user: { id: OTHER_ID, is_anonymous: true } });
  client.__seed('workouts', {
    user_id: USER_ID,
    id: 'private-1',
    exercise_name: 'Push-ups',
    exercise_type: 'Push-ups',
    exercise_unit: 'Reps',
    value: 10,
    workout_date: getLocalDate(),
  });
  const rows = await workouts.getWorkouts();
  assert.equal(rows.length, 0);
});

// 14. Conflict safety and offline retry.
test('14. Newer cloud row is never overwritten by older local data; offline retries safely', async () => {
  const client = createMockSupabase();
  reset(client);
  await supabaseModule.ensureAnonymousSession();
  const today = getLocalDate();

  storage.addExercise(sampleExercise({ value: 20 }));
  await cloudSync.syncOnce();
  const localId = storage.getExercises()[0].id;

  // Simulate another device updating the same row after our local change time.
  const future = new Date(Date.now() + 60000).toISOString();
  const existing = client.__db.workouts.get(`${USER_ID}:${localId}`);
  client.__db.workouts.set(`${USER_ID}:${localId}`, {
    ...existing,
    value: 99,
    reps: 99,
    updated_at: future,
  });

  // Older local edit should NOT overwrite the newer database row.
  memory.set(cloudSync.SYNC_PENDING_KEY, JSON.stringify({ pending: true, changedAt: new Date().toISOString() }));
  storage.saveExercises([{ ...storage.getExercises()[0], value: 21 }]);
  await cloudSync.syncOnce();
  assert.equal(client.__db.workouts.get(`${USER_ID}:${localId}`).value, 99);
  assert.equal(storage.getExercises()[0].value, 99);

  // Newer database settings/progress also win over older local values.
  client.__db.profiles.get(USER_ID).updated_at = future;
  client.__db.profiles.get(USER_ID).settings = { theme: 'light', weightKg: 82 };
  client.__db.user_progress.set(USER_ID, {
    user_id: USER_ID,
    total_xp: 250,
    level: 3,
    current_streak: 0,
    longest_streak: 0,
    last_workout_date: null,
    workout_dates: [],
    created_at: future,
    updated_at: future,
  });
  memory.set(cloudSync.SYNC_PENDING_KEY, JSON.stringify({ pending: true, changedAt: new Date().toISOString() }));
  storage.saveSettings({ theme: 'dark', weightKg: 60 });
  await cloudSync.syncOnce();
  assert.equal(client.__db.profiles.get(USER_ID).settings.weightKg, 82);
  assert.equal(client.__db.user_progress.get(USER_ID).total_xp, 250);

  // Offline: queued local changes stay in localStorage and sync after reconnect.
  globalThis.navigator.onLine = false;
  const controller = cloudSync.createCloudSync();
  controller.start();
  assert.equal(storage.getExercises().length, 1);
  storage.addExercise(sampleExercise({ value: 45, date: today }));
  assert.equal(JSON.parse(memory.get(cloudSync.SYNC_PENDING_KEY)).pending, true);
  assert.equal(storage.getExercises().length, 2);
  assert.equal(controller.getStatus().state, 'offline');

  globalThis.navigator.onLine = true;
  await controller.retry();
  controller.stop();
  assert.equal([...client.__db.workouts.values()].length, 2);
  assert.equal(JSON.parse(memory.get(cloudSync.SYNC_PENDING_KEY)).pending, false);
  assert.equal(controller.getStatus().state, 'synced');
});
