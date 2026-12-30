// Server-side validation and row mapping for FitCount's Neon tables.
// Categories/units are shared with the browser catalog so the API accepts
// exactly the same exercise types and measurement units as the UI.

import { CATEGORIES, GOAL_UNITS, UNITS } from '../src/utils/exerciseData.js';
import { makeMigrationKey, newClientId } from './_owner.js';

const MAX_AMOUNT = 1_000_000_000;

export class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ValidationError';
  }
}

// Static column lists used with sql.query() so every value stays parameterized.
export const WORKOUT_COLUMNS = `
  client_id,
  exercise,
  category,
  unit,
  quantity,
  to_char(workout_date, 'YYYY-MM-DD') AS workout_date,
  notes,
  to_char(created_at, 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS created_at
`;

export const GOAL_COLUMNS = `
  client_id,
  type,
  name,
  category,
  unit,
  target,
  period,
  to_char(start_date, 'YYYY-MM-DD') AS start_date,
  to_char(created_at, 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS created_at
`;

export function isValidLocalDateString(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

function cleanText(value, maxLength, fallback = '') {
  if (value === undefined || value === null) return fallback;
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (trimmed.length > maxLength) return null;
  return trimmed;
}

function cleanNumber(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function cleanCreatedAt(value) {
  if (value === undefined || value === null || value === '') return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function cleanClientId(value) {
  const text = cleanText(value, 80, null);
  if (!text) return newClientId();
  return /^[A-Za-z0-9_-]{1,80}$/.test(text) ? text : newClientId();
}

export function normalizeWorkoutInput(raw, { sourceId } = {}) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new ValidationError('Each workout must be an object.');
  }
  const name = cleanText(raw.name ?? raw.exercise, 100);
  const category = cleanText(raw.category, 100);
  const unit = cleanText(raw.unit, 20);
  const value = cleanNumber(raw.value ?? raw.quantity);
  const date = cleanText(raw.date ?? raw.workout_date, 10);
  const notes = cleanText(raw.notes, 1000, '');

  if (!name) throw new ValidationError('Exercise name is required.');
  if (!category || !CATEGORIES.includes(category)) {
    throw new ValidationError('Invalid exercise category.');
  }
  if (!unit || !UNITS.includes(unit)) throw new ValidationError('Invalid exercise unit.');
  if (value === null || value <= 0 || value > MAX_AMOUNT) {
    throw new ValidationError('Workout value must be greater than 0.');
  }
  if (!isValidLocalDateString(date)) {
    throw new ValidationError('Invalid workout date. Use YYYY-MM-DD.');
  }
  if (notes === null) throw new ValidationError('Notes must be 1000 characters or fewer.');

  const src = cleanText(sourceId ?? raw.sourceId, 120, null);
  const canonical = [name, category, unit, value, date, notes];
  return {
    clientId: cleanClientId(raw.clientId ?? raw.id),
    name,
    category,
    unit,
    value,
    date,
    notes,
    createdAt: cleanCreatedAt(raw.createdAt),
    migrationKey: src ? makeMigrationKey('workout', src, canonical) : null,
  };
}

export function normalizeGoalInput(raw, { sourceId } = {}) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new ValidationError('Each goal must be an object.');
  }
  const type = raw.type === 'category' ? 'category' : 'exercise';
  const name = cleanText(raw.name ?? raw.exercise, 100);
  const category = cleanText(raw.category, 100);
  const unit = cleanText(raw.unit, 20);
  const target = cleanNumber(raw.target);
  const period = raw.period === 'daily' ? 'daily' : 'monthly';
  const startDate = cleanText(raw.startDate ?? raw.start_date, 10);

  if (!name) throw new ValidationError('Goal name is required.');
  if (!category || !CATEGORIES.includes(category)) {
    throw new ValidationError('Invalid goal category.');
  }
  if (!unit || !GOAL_UNITS.includes(unit)) throw new ValidationError('Invalid goal unit.');
  if (target === null || target <= 0 || target > MAX_AMOUNT) {
    throw new ValidationError('Goal target must be greater than 0.');
  }
  if (!isValidLocalDateString(startDate)) {
    throw new ValidationError('Invalid goal start date. Use YYYY-MM-DD.');
  }

  const src = cleanText(sourceId ?? raw.sourceId, 120, null);
  const canonical = [type, name, category, unit, target, period, startDate];
  return {
    clientId: cleanClientId(raw.clientId ?? raw.id),
    type,
    name,
    category,
    unit,
    target,
    period,
    startDate,
    createdAt: cleanCreatedAt(raw.createdAt),
    migrationKey: src ? makeMigrationKey('goal', src, canonical) : null,
  };
}

export function mapWorkoutRow(row) {
  return {
    id: row.client_id,
    name: row.exercise,
    category: row.category,
    unit: row.unit,
    value: Number(row.quantity),
    date: row.workout_date,
    notes: row.notes || '',
    createdAt: row.created_at,
  };
}

export function mapGoalRow(row) {
  return {
    id: row.client_id,
    type: row.type,
    name: row.name,
    category: row.category,
    unit: row.unit,
    target: Number(row.target),
    period: row.period,
    startDate: row.start_date,
    createdAt: row.created_at,
  };
}

// Return unique records by clientId (keeps the last occurrence) and cap payload size.
// 4000 records x 10 params = 40,000 (< PostgreSQL 65,535 parameter limit)
// and at most 40 INSERT chunks + DELETE + SELECT (< Neon's 50-query transaction limit).
export function prepareBatch(rawRecords, normalizer, limit = 4000) {
  if (!Array.isArray(rawRecords)) throw new ValidationError('Expected a records array.');
  if (rawRecords.length > limit) {
    throw new ValidationError(`Too many records in one request (maximum ${limit}).`);
  }
  const byId = new Map();
  for (const raw of rawRecords) {
    const item = normalizer(raw);
    byId.set(item.clientId, item);
  }
  return [...byId.values()];
}
