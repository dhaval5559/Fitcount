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

  let data = {};
  try {
    data = await response.json();
  } catch {
    // Non-JSON response: fall back to a generic safe error below.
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

// ---------- Owner session ----------
export function getAuthStatus() {
  return request('/api/auth');
}

export function signIn(accessKey) {
  return request('/api/auth', { method: 'POST', body: { accessKey } });
}

export function signOut() {
  return request('/api/auth', { method: 'DELETE' });
}

// ---------- Workouts ----------
export function fetchWorkouts() {
  return request('/api/workouts');
}

export function createWorkouts(records) {
  const body = Array.isArray(records) ? { records } : { record: records };
  return request('/api/workouts', { method: 'POST', body });
}

export function replaceWorkouts(records) {
  return request('/api/workouts', { method: 'PUT', body: { records } });
}

export function updateWorkout(id, updates) {
  return request('/api/workouts', { method: 'PATCH', body: { id, ...updates } });
}

export function deleteWorkout(id) {
  return request(`/api/workouts?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
}

// ---------- Goals ----------
export function fetchGoals() {
  return request('/api/goals');
}

export function createGoals(records) {
  const body = Array.isArray(records) ? { records } : { record: records };
  return request('/api/goals', { method: 'POST', body });
}

export function replaceGoals(records) {
  return request('/api/goals', { method: 'PUT', body: { records } });
}

export function updateGoal(id, updates) {
  return request('/api/goals', { method: 'PATCH', body: { id, ...updates } });
}

export function deleteGoal(id) {
  return request(`/api/goals?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
}
