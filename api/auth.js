// Single-owner unlock endpoint (no public registration).
// GET    -> { configured, authenticated }
// POST   -> verify FITCOUNT_ACCESS_KEY and set an HttpOnly signed cookie
// DELETE -> clear the owner cookie

import {
  allowMethods,
  clearOwnerCookie,
  createOwnerCookie,
  hasSameOrigin,
  isAuthenticated,
  isServerConfigured,
  readJsonBody,
  sendJson,
  verifyAccessKey,
} from './_owner.js';

const METHODS = ['GET', 'POST', 'DELETE'];

export default async function handler(req, res) {
  if (!allowMethods(req, res, METHODS)) return;

  if (req.method === 'GET') {
    return sendJson(res, 200, {
      configured: isServerConfigured(),
      authenticated: isAuthenticated(req),
    });
  }

  if (!isServerConfigured()) {
    return sendJson(res, 503, {
      error: 'Server is not configured. Set DATABASE_URL and FITCOUNT_ACCESS_KEY in Vercel.',
      configured: false,
    });
  }

  if (!hasSameOrigin(req)) {
    return sendJson(res, 403, { error: 'Request origin was not allowed.' });
  }

  if (req.method === 'DELETE') {
    return sendJson(res, 200, { authenticated: false }, {
      'Set-Cookie': clearOwnerCookie(req),
    });
  }

  const body = await readJsonBody(req, res);
  if (!body) return;

  if (!verifyAccessKey(body.accessKey)) {
    return sendJson(res, 401, {
      error: 'Incorrect access key.',
      authRequired: true,
    });
  }

  return sendJson(res, 200, { authenticated: true }, {
    'Set-Cookie': createOwnerCookie(req),
  });
}
