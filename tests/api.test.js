// Automated tests for FitCount's serverless validation, owner auth,
// browser API client and one-time localStorage migration.
// These run locally without a live Neon connection or real credentials.
import test from 'node:test';
import assert from 'node:assert/strict';

const memory = new Map();
globalThis.window = {
  localStorage: {
    getItem: (key) => (memory.has(key) ? memory.get(key) : null),
    setItem: (key, value) => memory.set(key, String(value)),
    removeItem: (key) => memory.delete(key),
    clear: () => memory.clear(),
  },
};

const owner = await import('../api/_owner.js');
const validation = await import('../api/_validation.js');
const api = await import('../src/utils/api.js');
const migration = await import('../src/utils/migration.js');
const workoutsHandler = (await import('../api/workouts.js')).default;
const goalsHandler = (await import('../api/goals.js')).default;
const authHandler = (await import('../api/auth.js')).default;

function makeRes() {
  return {
    statusCode: 0,
    headers: {},
    body: '',
    setHeader(key, value) { this.headers[key] = value; },
    end(payload) { this.body = payload; },
    json() { return JSON.parse(this.body); },
  };
}

function resetEnv() {
  const keys = ['DATABASE_URL', 'FITCOUNT_ACCESS_KEY', 'FITCOUNT_SESSION_SECRET'];
  for (const key of keys) delete process.env[key];
}

function resetStorage() {
  memory.clear();
  resetEnv();
}

function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => 'application/json; charset=utf-8' },
    json: async () => body,
  };
}

test('server validation accepts decimal running distance and rejects bad input', () => {
  const workout = validation.normalizeWorkoutInput({
    id: 'local-1',
    name: 'Running',
    category: 'Cardio',
    unit: 'KM',
    value: '2.75',
    date: '2026-12-30',
    notes: 'Easy pace',
    sourceId: 'local-1',
  });
  assert.equal(workout.value, 2.75);
  assert.equal(workout.date, '2026-12-30');
  assert.equal(workout.clientId, 'local-1');
  assert.match(workout.migrationKey, /^[a-f0-9]{64}$/);

  // Same local record re-sent produces the exact same idempotency key.
  const again = validation.normalizeWorkoutInput(
    { ...workout, sourceId: 'local-1' },
    { sourceId: 'local-1' }
  );
  assert.equal(again.migrationKey, workout.migrationKey);
  const distinct = validation.normalizeWorkoutInput({ ...workout }, { sourceId: 'local-2' });
  assert.notEqual(distinct.migrationKey, workout.migrationKey);

  assert.throws(
    () => validation.normalizeWorkoutInput({ name: 'Running', category: 'Cardio', unit: 'KM', value: -1, date: '2026-12-30' }),
    validation.ValidationError
  );
  assert.throws(
    () => validation.normalizeWorkoutInput({ name: 'Running', category: 'Cardio', unit: 'KM', value: 2, date: '2026-02-30' }),
    validation.ValidationError
  );
  assert.throws(
    () => validation.normalizeWorkoutInput({ name: 'Running', category: 'Unknown', unit: 'KM', value: 2, date: '2026-12-30' }),
    validation.ValidationError
  );

  const goal = validation.normalizeGoalInput({
    id: 'goal-1',
    type: 'category',
    name: 'Cardio',
    category: 'Cardio',
    unit: 'kcal',
    target: 500,
    period: 'daily',
    startDate: '2026-12-01',
    sourceId: 'goal-1',
  });
  assert.equal(goal.unit, 'kcal');
  assert.equal(goal.period, 'daily');
  assert.equal(goal.startDate, '2026-12-01');
});

test('owner cookie signs, verifies and expires without exposing credentials', async () => {
  resetEnv();
  process.env.DATABASE_URL = 'postgresql://example.invalid/db';
  process.env.FITCOUNT_ACCESS_KEY = 'test-owner-key-only';

  const req = {
    method: 'POST',
    headers: { 'x-forwarded-proto': 'https' },
    body: { accessKey: 'test-owner-key-only' },
  };
  const res = makeRes();
  await authHandler(req, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.json().authenticated, true);
  const cookie = res.headers['Set-Cookie'];
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /Secure/);
  assert.match(cookie, /SameSite=Lax/);
  assert.doesNotMatch(cookie, /test-owner-key-only/);

  const authedReq = { method: 'GET', headers: { cookie: cookie.split(';')[0] } };
  assert.equal(owner.isAuthenticated(authedReq), true);
  assert.equal(owner.verifyAccessKey('wrong-key'), false);
  assert.equal(owner.verifyAccessKey('test-owner-key-only'), true);

  // Tampered cookie is rejected.
  const [name, value] = cookie.split(';')[0].split('=');
  assert.equal(
    owner.isAuthenticated({ method: 'GET', headers: { cookie: `${name}=${value.slice(0, -2)}aa` } }),
    false
  );

  resetEnv();
});

test('serverless handlers enforce methods and owner authentication before touching Neon', async () => {
  resetEnv();
  process.env.DATABASE_URL = 'postgresql://example.invalid/db';
  process.env.FITCOUNT_ACCESS_KEY = 'test-owner-key-only';

  const methodRes = makeRes();
  await workoutsHandler({ method: 'OPTIONS', headers: {} }, methodRes);
  assert.equal(methodRes.statusCode, 405);
  assert.match(methodRes.headers.Allow, /GET/);

  const unauthedRes = makeRes();
  await workoutsHandler({ method: 'GET', headers: {} }, unauthedRes);
  assert.equal(unauthedRes.statusCode, 401);
  assert.equal(unauthedRes.json().authRequired, true);

  const unauthedGoals = makeRes();
  await goalsHandler({ method: 'POST', headers: {} }, unauthedGoals);
  assert.equal(unauthedGoals.statusCode, 401);

  // Same-origin check rejects cross-site origin on authenticated requests.
  const cookie = owner.createOwnerCookie({ headers: { 'x-forwarded-proto': 'https' } }).split(';')[0];
  const crossSite = makeRes();
  await workoutsHandler(
    {
      method: 'POST',
      headers: { cookie, origin: 'https://evil.example', host: 'fitcount.example' },
    },
    crossSite
  );
  assert.equal(crossSite.statusCode, 403);

  resetEnv();
});

test('API client uses same-origin fetch and surfaces safe errors', async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (path, options) => {
    calls.push({ path, options });
    if (path === '/api/workouts' && options.method === 'GET') {
      return jsonResponse({ workouts: [{ id: 'w1', name: 'Running', value: 2.5, unit: 'KM' }] });
    }
    if (path === '/api/goals' && options.method === 'POST') {
      return jsonResponse({ error: 'This FitCount is private.', authRequired: true }, 401);
    }
    return jsonResponse({});
  };

  try {
    const data = await api.fetchWorkouts();
    assert.equal(data.workouts[0].value, 2.5);
    assert.equal(calls[0].options.credentials, 'same-origin');

    await assert.rejects(
      () => api.createGoals([{ name: 'Running', target: 10 }]),
      (err) => err instanceof api.ApiError && err.status === 401 && err.message === 'This FitCount is private.'
    );
    assert.equal(JSON.parse(calls[1].options.body).records.length, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('API client rejects HTML or malformed responses instead of silently unlocking', async () => {
  const originalFetch = globalThis.fetch;
  try {
    // A 200 HTML page (SPA fallback / Vercel protection / error page) must never be
    // treated as a valid auth or data response.
    globalThis.fetch = async () => ({
      ok: true,
      status: 200,
      headers: { get: () => 'text/html; charset=utf-8' },
      json: async () => { throw new SyntaxError('Unexpected token <'); },
    });
    await assert.rejects(() => api.getAuthStatus(), api.ApiError);
    await assert.rejects(() => api.signIn('anything'), api.ApiError);
    await assert.rejects(() => api.fetchWorkouts(), api.ApiError);

    // JSON with unexpected shape must not be treated as authenticated or empty data.
    globalThis.fetch = async () => jsonResponse({});
    await assert.rejects(() => api.getAuthStatus(), api.ApiError);
    await assert.rejects(() => api.signIn('anything'), api.ApiError);
    await assert.rejects(() => api.fetchWorkouts(), api.ApiError);
    await assert.rejects(() => api.fetchGoals(), api.ApiError);

    // Valid unauthenticated / unconfigured status passes through unchanged.
    globalThis.fetch = async () => jsonResponse({ configured: false, authenticated: false });
    const status = await api.getAuthStatus();
    assert.equal(status.configured, false);
    assert.equal(status.authenticated, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('one-time migration keeps local data, writes a backup, and avoids duplicate marker on failure', async () => {
  resetStorage();
  const originalFetch = globalThis.fetch;
  const today = '2026-12-30';
  memory.set('fitcount_exercises', JSON.stringify([
    {
      id: 'local-workout-1',
      name: 'Running',
      category: 'Cardio',
      unit: 'KM',
      value: 2.5,
      date: today,
      notes: '',
      createdAt: '2026-12-30T10:00:00.000Z',
    },
  ]));
  memory.set('fitcount_goals', JSON.stringify([
    {
      id: 'local-goal-1',
      type: 'category',
      name: 'Cardio',
      category: 'Cardio',
      unit: 'KM',
      target: 50,
      period: 'monthly',
      startDate: '2026-12-01',
      createdAt: '2026-12-01T10:00:00.000Z',
    },
  ]));

  assert.equal(migration.isMigrationPending(), true);

  let fail = true;
  globalThis.fetch = async (path, options) => {
    if (fail) return jsonResponse({ error: 'Database unavailable.' }, 500);
    const payload = JSON.parse(options.body);
    if (path === '/api/workouts') return jsonResponse({ workouts: payload.records }, 201);
    if (path === '/api/goals') return jsonResponse({ goals: payload.records }, 201);
    throw new Error(`Unexpected path ${path}`);
  };

  try {
    await assert.rejects(() => migration.migrateLocalData(), /Database unavailable/);
    assert.equal(memory.has('fitcount_migration_backup'), true);
    assert.equal(memory.has('fitcount_cloud_migration'), false);
    assert.equal(migration.isMigrationPending(), true);

    fail = false;
    const result = await migration.migrateLocalData();
    assert.equal(result.exercises, 1);
    assert.equal(result.goals, 1);
    assert.equal(migration.isMigrationPending(), false);
    // Original LocalStorage keys are never deleted.
    assert.equal(JSON.parse(memory.get('fitcount_exercises')).length, 1);
    assert.equal(JSON.parse(memory.get('fitcount_goals')).length, 1);
    const backup = JSON.parse(memory.get('fitcount_migration_backup'));
    assert.equal(backup.exercises[0].id, 'local-workout-1');
    assert.equal(backup.goals[0].id, 'local-goal-1');
  } finally {
    globalThis.fetch = originalFetch;
    resetStorage();
  }
});
