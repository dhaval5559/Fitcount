// Browser API client. Only talks to same-origin Vercel Serverless Functions.
// The Neon connection string is never exposed to this bundle.

export class ApiError extends Error {
  constructor(message, status = 0, data = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

function invalidResponse(status = 502) {
  return new ApiError(
    'The server returned an unexpected response. Check your Vercel deployment and try again.',
    status
  );
}

async function request(path, { method = 'GET', body, signal } = {}) {
  let response;
  try {
    response = await fetch(path, {
      method,
      credentials: 'same-origin',
      signal,
      headers: {
        Accept: 'application/json',
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new ApiError('Could not reach the server. Check your connection and try again.', 0);
  }

  // A 200 HTML page (SPA fallback, deployment protection, proxy error) must never
  // be mistaken for a successful JSON API response or an empty dataset.
  const contentType = String(response.headers?.get?.('content-type') || '');
  if (!contentType.toLowerCase().includes('application/json')) {
    throw invalidResponse(response.status);
  }

  let data;
  try {
    data = await response.json();
  } catch {
    throw invalidResponse(response.status);
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw invalidResponse(response.status);
  }

  if (!response.ok) {
    throw new ApiError(
      data.error || `Request failed (${response.status}).`,
      response.status,
      data
    );
  }
  return data;
}

function expectArray(data, key) {
  if (!Array.isArray(data[key])) throw invalidResponse();
  return data;
}

function expectObject(data, key) {
  if (!data[key] || typeof data[key] !== 'object' || Array.isArray(data[key])) {
    throw invalidResponse();
  }
  return data;
}

// ---------- Owner session ----------
export async function getAuthStatus() {
  const data = await request('/api/auth');
  if (typeof data.configured !== 'boolean' || typeof data.authenticated !== 'boolean') {
    throw invalidResponse();
  }
  return data;
}

export async function signIn(accessKey) {
  const data = await request('/api/auth', { method: 'POST', body: { accessKey } });
  if (data.authenticated !== true) throw invalidResponse();
  return data;
}

export function signOut() {
  return request('/api/auth', { method: 'DELETE' });
}

// ---------- Workouts ----------
export async function fetchWorkouts() {
  return expectArray(await request('/api/workouts'), 'workouts');
}

export async function createWorkouts(records) {
  const body = Array.isArray(records) ? { records } : { record: records };
  return expectArray(await request('/api/workouts', { method: 'POST', body }), 'workouts');
}

export async function replaceWorkouts(records) {
  return expectArray(
    await request('/api/workouts', { method: 'PUT', body: { records } }),
    'workouts'
  );
}

export async function updateWorkout(id, updates) {
  return expectObject(
    await request('/api/workouts', { method: 'PATCH', body: { id, ...updates } }),
    'workout'
  );
}

export function deleteWorkout(id) {
  return request(`/api/workouts?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
}

// ---------- Goals ----------
export async function fetchGoals() {
  return expectArray(await request('/api/goals'), 'goals');
}

export async function createGoals(records) {
  const body = Array.isArray(records) ? { records } : { record: records };
  return expectArray(await request('/api/goals', { method: 'POST', body }), 'goals');
}

export async function replaceGoals(records) {
  return expectArray(await request('/api/goals', { method: 'PUT', body: { records } }), 'goals');
}

export async function updateGoal(id, updates) {
  return expectObject(
    await request('/api/goals', { method: 'PATCH', body: { id, ...updates } }),
    'goal'
  );
}

export function deleteGoal(id) {
  return request(`/api/goals?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
}
