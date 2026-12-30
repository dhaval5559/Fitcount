// FitCount goals API (Vercel Serverless Function + Neon PostgreSQL).
// GET    /api/goals                        -> { goals: [...] }
// POST   /api/goals  { record } | { records: [...] } -> insert / idempotent import
// PUT    /api/goals  { records: [...] }    -> atomically replace all goals (restore/reset)
// PATCH  /api/goals  { id, ...fields }     -> update one goal
// DELETE /api/goals?id=<client_id>         -> delete one goal

import { neon } from '@neondatabase/serverless';
import {
  allowMethods,
  getDatabaseUrl,
  readJsonBody,
  requireOwner,
  sendJson,
} from './_owner.js';
import {
  GOAL_COLUMNS,
  mapGoalRow,
  normalizeGoalInput,
  prepareBatch,
  ValidationError,
} from './_validation.js';

const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
const INSERT_CHUNK = 100;

function buildInsertQuery(records) {
  const params = [];
  const tuples = records.map((item) => {
    const n = params.length;
    params.push(
      item.clientId,
      item.type,
      item.name,
      item.category,
      item.unit,
      item.target,
      item.period,
      item.startDate,
      item.migrationKey,
      item.createdAt
    );
    return `($${n + 1}, $${n + 2}, $${n + 3}, $${n + 4}, $${n + 5}, $${n + 6}, $${n + 7}, $${n + 8}, $${n + 9}, COALESCE($${n + 10}::timestamp, CURRENT_TIMESTAMP))`;
  });
  return {
    text: `INSERT INTO goals (client_id, type, name, category, unit, target, period, start_date, migration_key, created_at)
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
        `SELECT ${GOAL_COLUMNS} FROM goals ORDER BY start_date DESC, created_at DESC`
      );
      return sendJson(res, 200, { goals: rows.map(mapGoalRow) });
    }

    if (req.method === 'POST') {
      const body = await readJsonBody(req, res);
      if (!body) return;
      const rawRecords = Array.isArray(body.records)
        ? body.records
        : Array.isArray(body.goals)
          ? body.goals
          : [body.record ?? body];
      const records = prepareBatch(rawRecords, normalizeGoalInput);
      if (!records.length) throw new ValidationError('No valid goals provided.');

      await sql.transaction(async (tx) => {
        await insertRecords(tx, records);
      });

      const ids = records.map((item) => item.clientId);
      const rows = await sql.query(
        `SELECT ${GOAL_COLUMNS} FROM goals WHERE client_id = ANY($1::text[])`,
        [ids]
      );
      const byId = new Map(rows.map((row) => [row.client_id, mapGoalRow(row)]));
      const goals = records.map((item) => byId.get(item.clientId)).filter(Boolean);
      return sendJson(res, 201, { goals });
    }

    if (req.method === 'PUT') {
      const body = await readJsonBody(req, res);
      if (!body) return;
      const records = prepareBatch(body.records ?? [], normalizeGoalInput);

      const rows = await sql.transaction(async (tx) => {
        await tx.query('DELETE FROM goals');
        await insertRecords(tx, records);
        return tx.query(
          `SELECT ${GOAL_COLUMNS} FROM goals ORDER BY start_date DESC, created_at DESC`
        );
      });
      return sendJson(res, 200, { goals: rows.map(mapGoalRow) });
    }

    if (req.method === 'PATCH') {
      const body = await readJsonBody(req, res);
      if (!body) return;
      const id = String(body.id ?? body.clientId ?? '').trim();
      if (!id) throw new ValidationError('Goal id is required.');

      const existing = await sql.query(
        `SELECT ${GOAL_COLUMNS} FROM goals WHERE client_id = $1`,
        [id]
      );
      if (!existing.length) {
        return sendJson(res, 404, { error: 'Goal not found.' });
      }
      const merged = {
        ...mapGoalRow(existing[0]),
        ...body,
        id,
        clientId: id,
      };
      delete merged.sourceId;
      const clean = normalizeGoalInput(merged);

      const updated = await sql.query(
        `UPDATE goals
         SET type = $2, name = $3, category = $4, unit = $5, target = $6,
             period = $7, start_date = $8
         WHERE client_id = $1
         RETURNING ${GOAL_COLUMNS}`,
        [
          id,
          clean.type,
          clean.name,
          clean.category,
          clean.unit,
          clean.target,
          clean.period,
          clean.startDate,
        ]
      );
      return sendJson(res, 200, { goal: mapGoalRow(updated[0]) });
    }

    // DELETE
    const id = String(req.query?.id ?? '').trim();
    if (!id) throw new ValidationError('Goal id is required.');
    const deleted = await sql.query(
      'DELETE FROM goals WHERE client_id = $1 RETURNING client_id',
      [id]
    );
    if (!deleted.length) {
      return sendJson(res, 404, { error: 'Goal not found.' });
    }
    return sendJson(res, 200, { deleted: 1, id });
  } catch (error) {
    if (error instanceof ValidationError) {
      return sendJson(res, 400, { error: error.message });
    }
    console.error('FitCount goals API error:', error);
    return sendJson(res, 500, { error: 'Database request failed. Please try again.' });
  }
}
