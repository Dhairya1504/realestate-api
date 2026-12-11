// Branch staff management. branch_admin only. users has no RLS, so EVERY query below filters on tenant_id explicitly.
const express = require('express');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const config = require('../config');
const { query } = require('../db/pool');
const { authenticate, authorize } = require('../middleware/auth');
const { UUID } = require('../utils/fields');
const { parseListQuery, pageResponse } = require('../utils/pagination');
const { timestampValue } = require('../utils/india');
const { E } = require('../utils/errors');

const router = express.Router();
const ROLES = ['branch_admin', 'agent', 'viewer'];
const createSchema = z.object({
  name: z.string().trim().min(2).max(120), email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(8, 'Password must be at least 8 characters').max(72), role: z.enum(ROLES),
}).strict();
const updateSchema = z.object({
  name: z.string().trim().min(2).max(120), role: z.enum(ROLES), is_active: z.boolean(),
  password: z.string().min(8).max(72),
}).partial().strict();

const out = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, is_active: u.is_active, created_at: timestampValue(u.created_at), updated_at: timestampValue(u.updated_at) });
const checkId = (req, _res, next) => (UUID.test(req.params.id) ? next() : next(E.badRequest('Invalid id', [{ field: 'id', message: 'Must be a valid UUID' }])));

router.use(authenticate, authorize('branch_admin'));

router.get('/', async (req, res, next) => {
  try {
    const q = parseListQuery(req.query, { sortable: ['created_at', 'name', 'role'], filters: { role: { type: 'string', column: 'role' }, is_active: { type: 'string', column: 'is_active' } } });
    const where = ['tenant_id = $1']; const params = [req.user.tenantId];
    for (const f of q.filters) {
      if (f.column === 'is_active') { params.push(f.value === 'true'); } else { params.push(f.value); }
      where.push(`${f.column} = $${params.length}`);
    }
    if (q.q) { params.push(`%${q.q}%`); where.push(`(name ILIKE $${params.length} OR email ILIKE $${params.length})`); }
    const w = where.join(' AND ');
    const total = (await query(`SELECT count(*)::int n FROM users WHERE ${w}`, params)).rows[0].n;
    const rows = (await query(`SELECT * FROM users WHERE ${w} ORDER BY ${q.sort} ${q.order === 'asc' ? 'ASC' : 'DESC'}, id LIMIT ${q.limit} OFFSET ${(q.page - 1) * q.limit}`, params)).rows;
    res.json(pageResponse(req, rows.map(out), total, q));
  } catch (e) { next(e); }
});

router.post('/', async (req, res, next) => {
  try {
    const d = createSchema.parse(req.body);
    const hash = await bcrypt.hash(d.password, config.bcryptRounds);
    const { rows } = await query(
      'INSERT INTO users (tenant_id,name,email,password_hash,role) VALUES ($1,$2,$3,$4,$5) RETURNING *',
      [req.user.tenantId, d.name, d.email, hash, d.role]);
    res.status(201).location(`${req.baseUrl}/${rows[0].id}`).json({ data: out(rows[0]) });
  } catch (e) { next(e); }
});

router.get('/:id', checkId, async (req, res, next) => {
  try {
    const u = (await query('SELECT * FROM users WHERE tenant_id = $1 AND id = $2', [req.user.tenantId, req.params.id])).rows[0];
    if (!u) throw E.notFound('User not found');
    res.json({ data: out(u) });
  } catch (e) { next(e); }
});

router.patch('/:id', checkId, async (req, res, next) => {
  try {
    const d = updateSchema.parse(req.body);
    if (req.params.id === req.user.id && (d.is_active === false || (d.role && d.role !== 'branch_admin'))) throw E.badRequest('You cannot deactivate or demote yourself');
    const sets = []; const params = [req.user.tenantId, req.params.id];
    for (const [k, v] of Object.entries(d)) {
      if (k === 'password') { params.push(await bcrypt.hash(v, config.bcryptRounds)); sets.push(`password_hash = $${params.length}`); } else { params.push(v); sets.push(`${k} = $${params.length}`); }
    }
    if (!sets.length) throw E.badRequest('No fields to update');
    const { rows } = await query(`UPDATE users SET ${sets.join(', ')} WHERE tenant_id = $1 AND id = $2 RETURNING *`, params);
    if (!rows[0]) throw E.notFound('User not found');
    res.json({ data: out(rows[0]) });
  } catch (e) { next(e); }
});

// DELETE deactivates (keeps history intact) and revokes sessions
router.delete('/:id', checkId, async (req, res, next) => {
  try {
    if (req.params.id === req.user.id) throw E.badRequest('You cannot deactivate yourself');
    const { rows } = await query('UPDATE users SET is_active = false WHERE tenant_id = $1 AND id = $2 RETURNING id', [req.user.tenantId, req.params.id]);
    if (!rows[0]) throw E.notFound('User not found');
    await query('UPDATE refresh_tokens SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL', [rows[0].id]);
    res.status(204).end();
  } catch (e) { next(e); }
});

module.exports = router;