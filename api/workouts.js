// FitCount workouts API (Vercel Serverless Function + Neon PostgreSQL).
// GET    /api/workouts                     -> { workouts: [...] }
// POST   /api/workouts  { record } | { records: [...] } -> insert / idempotent import
// PUT    /api/workouts  { records: [...] } -> atomically replace all workouts (restore/reset)
// PATCH  /api/workouts  { id, ...fields }  -> update one workout
// DELETE /api/workouts?id=<client_id>      -> delete one workout

import { neon } from '@neondatabase/serverless';
import {
  allowMethods,
  getDatabaseUrl,
  readJsonBody,
  requireOwner,
  sendJson,
} from './_owner.js';
import {
  mapWorkoutRow,
  normalizeWorkoutInput,
  prepareBatch,
  ValidationError,
  WORKOUT_COLUMNS,
} from './_validation.js';

const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
const INSERT_CHUNK = 100;

function buildInsertQuery(records) {
  const params = [];
  const tuples = records.map((item) => {
    const n = params.length;
    params.push(
      item.clientId,
      item.name,
      item.category,
      item.unit,
      item.value,
      item.date,
      item.notes,
      item.migrationKey,
      item.createdAt
    );
    return `($${n + 1}, $${n + 2}, $${n + 3}, $${n + 4}, $${n + 5}, $${n + 6}, $${n + 7}, $${n + 8}, COALESCE($${n + 9}::timestamp, CURRENT_TIMESTAMP))`;
  });
  return {
    text: `INSERT INTO workouts (client_id, exercise, category, unit, quantity, workout_date, notes, migration_key, created_at)
      VALUES ${tuples.join(', ')}
      ON CONFLICT (migration_key) DO NOTHING`,
    params,
  };
}

async function insertRecords(runner, records) {
  for (let index = 0; index < records.length; index += INSERT_CHUNK) {
    const { text, params } = buildInsertQuery(records.slice(index, index + INSERT_CHUNK));
    await runner.query(text, params);
  }
}

export default async function handler(req, res) {
  if (!allowMethods(req, res, METHODS)) return;
  if (!requireOwner(req, res)) return;

  const sql = neon(getDatabaseUrl());

  try {
    if (req.method === 'GET') {
      const rows = await sql.query(
        `SELECT ${WORKOUT_COLUMNS} FROM workouts ORDER BY workout_date DESC, created_at DESC`
      );
      return sendJson(res, 200, { workouts: rows.map(mapWorkoutRow) });
    }

    if (req.method === 'POST') {
      const body = await readJsonBody(req, res);
      if (!body) return;
      const rawRecords = Array.isArray(body.records)
        ? body.records
        : Array.isArray(body.workouts)
          ? body.workouts
          : [body.record ?? body];
      const records = prepareBatch(rawRecords, normalizeWorkoutInput);
      if (!records.length) throw new ValidationError('No valid workouts provided.');

      await sql.transaction(async (tx) => {
        await insertRecords(tx, records);
      });

      const ids = records.map((item) => item.clientId);
      const rows = await sql.query(
        `SELECT ${WORKOUT_COLUMNS} FROM workouts WHERE client_id = ANY($1::text[])`,
        [ids]
      );
      const byId = new Map(rows.map((row) => [row.client_id, mapWorkoutRow(row)]));
      const workouts = records.map((item) => byId.get(item.clientId)).filter(Boolean);
      return sendJson(res, 201, { workouts });
    }

    if (req.method === 'PUT') {
      const body = await readJsonBody(req, res);
      if (!body) return;
      const records = prepareBatch(body.records ?? [], normalizeWorkoutInput);

      const rows = await sql.transaction(async (tx) => {
        await tx.query('DELETE FROM workouts');
        await insertRecords(tx, records);
        return tx.query(
          `SELECT ${WORKOUT_COLUMNS} FROM workouts ORDER BY workout_date DESC, created_at DESC`
        );
      });
      return sendJson(res, 200, { workouts: rows.map(mapWorkoutRow) });
    }

    if (req.method === 'PATCH') {
      const body = await readJsonBody(req, res);
      if (!body) return;
      const id = String(body.id ?? body.clientId ?? '').trim();
      if (!id) throw new ValidationError('Workout id is required.');

      const existing = await sql.query(
        `SELECT ${WORKOUT_COLUMNS} FROM workouts WHERE client_id = $1`,
        [id]
      );
      if (!existing.length) {
        return sendJson(res, 404, { error: 'Workout not found.' });
      }
      const merged = {
        ...mapWorkoutRow(existing[0]),
        ...body,
        id,
        clientId: id,
      };
      delete merged.sourceId;
      const clean = normalizeWorkoutInput(merged);

      const updated = await sql.query(
        `UPDATE workouts
         SET exercise = $2, category = $3, unit = $4, quantity = $5,
             workout_date = $6, notes = $7
         WHERE client_id = $1
         RETURNING ${WORKOUT_COLUMNS}`,
        [id, clean.name, clean.category, clean.unit, clean.value, clean.date, clean.notes]
      );
      return sendJson(res, 200, { workout: mapWorkoutRow(updated[0]) });
    }

    // DELETE
    const id = String(req.query?.id ?? '').trim();
    if (!id) throw new ValidationError('Workout id is required.');
    const deleted = await sql.query(
      'DELETE FROM workouts WHERE client_id = $1 RETURNING client_id',
      [id]
    );
    if (!deleted.length) {
      return sendJson(res, 404, { error: 'Workout not found.' });
    }
    return sendJson(res, 200, { deleted: 1, id });
  } catch (error) {
    if (error instanceof ValidationError) {
      return sendJson(res, 400, { error: error.message });
    }
    console.error('FitCount workouts API error:', error);
    return sendJson(res, 500, { error: 'Database request failed. Please try again.' });
  }
}
