const express = require('express');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const { query } = require('../db/pool');
const { tokenPair, sha256 } = require('../services/tokens');
const { authenticate } = require('../middleware/auth');
const rate = require('../middleware/rateLimit');
const { E } = require('../utils/errors');

const router = express.Router();
const loginSchema = z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1).max(72) }).strict();
const refreshSchema = z.object({ refresh_token: z.string().min(20).max(200) }).strict();
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 4); // equalises timing for unknown emails

const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, tenant_id: u.tenant_id, branch: u.tenant_name ? { code: u.tenant_code, name: u.tenant_name } : null });

router.post('/login', rate.login, async (req, res, next) => {
  try {
    const { email, password } = loginSchema.parse(req.body);
    const { rows } = await query(
      `SELECT u.*, t.name AS tenant_name, t.code AS tenant_code, t.is_active AS tenant_active
         FROM users u LEFT JOIN tenants t ON t.id = u.tenant_id WHERE lower(u.email) = $1`, [email]);
    const user = rows[0];
    const ok = await bcrypt.compare(password, user ? user.password_hash : DUMMY_HASH);
    if (!user || !ok || !user.is_active || (user.tenant_id && !user.tenant_active)) throw E.unauthorized('Invalid email or password');
    res.json({ ...(await tokenPair(user)), user: publicUser(user) });
  } catch (e) { next(e); }
});

// Refresh-token rotation with reuse detection.
router.post('/refresh', async (req, res, next) => {
  try {
    const { refresh_token: raw } = refreshSchema.parse(req.body);
    const hash = sha256(raw);
    const { rows } = await query('SELECT * FROM refresh_tokens WHERE token_hash = $1', [hash]);
    const rt = rows[0];
    if (!rt) throw E.unauthorized('Invalid refresh token');
    if (rt.revoked_at) { // a used token came back: assume theft, kill every session of that user
      await query('UPDATE refresh_tokens SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL', [rt.user_id]);
      throw E.unauthorized('Refresh token already used; please log in again');
    }
    if (new Date(rt.expires_at) < new Date()) throw E.unauthorized('Refresh token expired');
    const u = (await query(
      `SELECT u.*, t.is_active AS tenant_active FROM users u LEFT JOIN tenants t ON t.id = u.tenant_id WHERE u.id = $1`, [rt.user_id])).rows[0];
    if (!u || !u.is_active || (u.tenant_id && !u.tenant_active)) throw E.unauthorized('Account is disabled');
    await query('UPDATE refresh_tokens SET revoked_at = now() WHERE id = $1', [rt.id]);
    res.json(await tokenPair(u));
  } catch (e) { next(e); }
});

router.post('/logout', async (req, res, next) => {
  try {
    const { refresh_token: raw } = refreshSchema.parse(req.body);
    await query('UPDATE refresh_tokens SET revoked_at = now() WHERE token_hash = $1 AND revoked_at IS NULL', [sha256(raw)]);
    res.status(204).end();
  } catch (e) { next(e); }
});

router.get('/me', authenticate, async (req, res, next) => {
  try {
    const u = (await query(
      `SELECT u.*, t.name AS tenant_name, t.code AS tenant_code FROM users u LEFT JOIN tenants t ON t.id = u.tenant_id WHERE u.id = $1`, [req.user.id])).rows[0];
    if (!u) throw E.unauthorized('User no longer exists');
    res.json({ data: publicUser(u) });
  } catch (e) { next(e); }
});

module.exports = router;