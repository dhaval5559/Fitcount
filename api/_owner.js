// Server-only helpers for FitCount's Vercel Serverless Functions.
// Files prefixed with "_" are ignored by Vercel's /api routing.
// Never import this file from browser code: it uses Node crypto and process.env.

import { createHash, createHmac, randomUUID, timingSafeEqual } from 'node:crypto';

export const OWNER_COOKIE = 'fitcount_owner';
const COOKIE_MAX_AGE = 60 * 60 * 24 * 30; // 30 days

export function sendJson(res, status, payload, extraHeaders = {}) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  for (const [key, value] of Object.entries(extraHeaders)) {
    res.setHeader(key, value);
  }
  res.end(JSON.stringify(payload));
}

export function allowMethods(req, res, allowed) {
  if (allowed.includes(req.method)) return true;
  sendJson(res, 405, { error: `Method ${req.method} is not allowed.` }, {
    Allow: allowed.join(', '),
  });
  return false;
}

export function getDatabaseUrl() {
  const value = process.env.DATABASE_URL;
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

export function getAccessKey() {
  const value = process.env.FITCOUNT_ACCESS_KEY;
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

export function isServerConfigured() {
  return Boolean(getDatabaseUrl() && getAccessKey());
}

function getSessionSecret(dbUrl, accessKey) {
  const configured = process.env.FITCOUNT_SESSION_SECRET;
  if (typeof configured === 'string' && configured.length >= 16) return configured;
  // Derive a stable server-only signing key when FITCOUNT_SESSION_SECRET is not set.
  return createHash('sha256').update(`fitcount-owner-v1:${dbUrl}:${accessKey}`).digest('hex');
}

function safeEqual(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

function signToken(payload, secret) {
  const mac = createHmac('sha256', secret).update(payload).digest('hex');
  return `${payload}.${mac}`;
}

function verifyToken(token, secret) {
  const value = String(token || '');
  const dot = value.lastIndexOf('.');
  if (dot <= 0) return false;
  const payload = value.slice(0, dot);
  const mac = value.slice(dot + 1);
  if (!/^\d{10,15}$/.test(payload)) return false;
  if (Number(payload) < Date.now()) return false;
  return safeEqual(mac, createHmac('sha256', secret).update(payload).digest('hex'));
}

export function parseCookies(req) {
  const header = req.headers?.cookie || '';
  return Object.fromEntries(
    header
      .split(';')
      .map((part) => {
        const index = part.indexOf('=');
        if (index === -1) return ['', ''];
        let value = part.slice(index + 1).trim();
        try {
          value = decodeURIComponent(value);
        } catch {
          value = '';
        }
        return [part.slice(0, index).trim(), value];
      })
      .filter(([key]) => Boolean(key))
  );
}

export function isAuthenticated(req) {
  if (!isServerConfigured()) return false;
  const cookies = parseCookies(req);
  return verifyToken(cookies[OWNER_COOKIE], getSessionSecret(getDatabaseUrl(), getAccessKey()));
}

export function hasSameOrigin(req) {
  const origin = req.headers?.origin;
  if (!origin) return true;
  try {
    const host = req.headers?.['x-forwarded-host'] || req.headers?.host;
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export function requireOwner(req, res) {
  if (!isServerConfigured()) {
    sendJson(res, 503, {
      error: 'Server is not configured. Set DATABASE_URL and FITCOUNT_ACCESS_KEY in Vercel.',
      configured: false,
    });
    return false;
  }
  if (!isAuthenticated(req)) {
    sendJson(res, 401, {
      error: 'This FitCount is private. Enter your access key to continue.',
      authRequired: true,
    });
    return false;
  }
  if (!hasSameOrigin(req)) {
    sendJson(res, 403, { error: 'Request origin was not allowed.' });
    return false;
  }
  return true;
}

function isHttpsRequest(req) {
  const proto = String(req.headers?.['x-forwarded-proto'] || '')
    .split(',')[0]
    .trim();
  return proto === 'https' || process.env.NODE_ENV === 'production';
}

export function createOwnerCookie(req) {
  const secret = getSessionSecret(getDatabaseUrl(), getAccessKey());
  const token = signToken(String(Date.now() + COOKIE_MAX_AGE * 1000), secret);
  const attributes = [
    `${OWNER_COOKIE}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
    `Max-Age=${COOKIE_MAX_AGE}`,
    ...(isHttpsRequest(req) ? ['Secure'] : []),
  ];
  return attributes.join('; ');
}

export function clearOwnerCookie(req) {
  return [
    `${OWNER_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`,
    ...(isHttpsRequest(req) ? ['Secure'] : []),
  ].join('; ');
}

export function verifyAccessKey(candidate) {
  const accessKey = getAccessKey();
  if (!accessKey || typeof candidate !== 'string' || !candidate.trim()) return false;
  const left = createHash('sha256').update(candidate.trim()).digest();
  const right = createHash('sha256').update(accessKey).digest();
  return timingSafeEqual(left, right);
}

export async function readJsonBody(req, res) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body);
    } catch {
      sendJson(res, 400, { error: 'Invalid JSON body.' });
      return null;
    }
  }

  if (typeof req[Symbol.asyncIterator] !== 'function') {
    return {};
  }

  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 4 * 1024 * 1024) {
      sendJson(res, 413, { error: 'Request body too large.' });
      return null;
    }
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    sendJson(res, 400, { error: 'Invalid JSON body.' });
    return null;
  }
}

// Stable idempotency key for one-time localStorage migration and backup restore.
// Hashing the original local record ID keeps two genuinely separate entries with
// identical values distinct, while re-sending the same record is safely ignored.
export function makeMigrationKey(kind, sourceId, canonicalFields) {
  return createHash('sha256')
    .update(`fitcount-v1:${kind}:${String(sourceId)}:${JSON.stringify(canonicalFields)}`)
    .digest('hex');
}

export function newClientId() {
  return randomUUID();
}
