// Platform administration of branches. Only super_admin; super_admin has NO access to branch business data.
const express = require('express');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const config = require('../config');
const { query } = require('../db/pool');
const { authenticate, authorize } = require('../middleware/auth');
const { buildSchema, UUID } = require('../utils/fields');
const { parseListQuery, pageResponse } = require('../utils/pagination');
const { timestampValue } = require('../utils/india');
const { E } = require('../utils/errors');

const router = express.Router();
const tenantFields = {
  code: { type: 'string', min: 2, max: 10, pattern: /^[A-Z0-9]+$/, patternMessage: 'Use 2-10 uppercase letters/digits', required: true, example: 'VAD' },
  name: { type: 'string', min: 2, max: 150, required: true, example: 'Vadodara Branch' },
  city: { type: 'string', max: 100, required: true, example: 'Vadodara' },
  state: { type: 'string', max: 100, required: true, example: 'Gujarat' },
};
const createSchema = buildSchema(tenantFields);
const updateSchema = z.object({
  name: z.string().trim().min(2).max(150), city: z.string().trim().min(1).max(100),
  state: z.string().trim().min(1).max(100), is_active: z.boolean(),
}).partial().strict();
const adminSchema = z.object({
  name: z.string().trim().min(2).max(120), email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8).max(72),
}).strict();

const out = (t) => ({ id: t.id, code: t.code, name: t.name, city: t.city, state: t.state, is_active: t.is_active, created_at: timestampValue(t.created_at), updated_at: timestampValue(t.updated_at) });
const checkId = (req, _res, next) => (UUID.test(req.params.id) ? next() : next(E.badRequest('Invalid id', [{ field: 'id', message: 'Must be a valid UUID' }])));

router.use(authenticate, authorize('super_admin'));

router.get('/', async (req, res, next) => {
  try {
    const q = parseListQuery(req.query, { sortable: ['created_at', 'name', 'city', 'code'] });
    const where = q.q ? 'WHERE name ILIKE $1 OR code ILIKE $1 OR city ILIKE $1' : '';
    const params = q.q ? [`%${q.q}%`] : [];
    const total = (await query(`SELECT count(*)::int n FROM tenants ${where}`, params)).rows[0].n;
    const rows = (await query(`SELECT * FROM tenants ${where} ORDER BY ${q.sort} ${q.order === 'asc' ? 'ASC' : 'DESC'}, id LIMIT ${q.limit} OFFSET ${(q.page - 1) * q.limit}`, params)).rows;
    res.json(pageResponse(req, rows.map(out), total, q));
  } catch (e) { next(e); }
});

router.post('/', async (req, res, next) => {
  try {
    const d = createSchema.parse(req.body);
    const { rows } = await query('INSERT INTO tenants (code,name,city,state) VALUES ($1,$2,$3,$4) RETURNING *', [d.code, d.name, d.city, d.state]);
    res.status(201).location(`${req.baseUrl}/${rows[0].id}`).json({ data: out(rows[0]) });
  } catch (e) { next(e); }
});

router.get('/:id', checkId, async (req, res, next) => {
  try {
    const t = (await query('SELECT * FROM tenants WHERE id = $1', [req.params.id])).rows[0];
    if (!t) throw E.notFound('Branch not found');
    res.json({ data: out(t) });
  } catch (e) { next(e); }
});

router.patch('/:id', checkId, async (req, res, next) => {
  try {
    const d = updateSchema.parse(req.body);
    const keys = Object.keys(d);
    if (!keys.length) throw E.badRequest('No fields to update');
    const { rows } = await query(`UPDATE tenants SET ${keys.map((k, i) => `${k} = $${i + 2}`).join(', ')} WHERE id = $1 RETURNING *`, [req.params.id, ...keys.map((k) => d[k])]);
    if (!rows[0]) throw E.notFound('Branch not found');
    res.json({ data: out(rows[0]) });
  } catch (e) { next(e); }
});

// Create the first branch_admin of a branch
router.post('/:id/users', checkId, async (req, res, next) => {
  try {
    const d = adminSchema.parse(req.body);
    const t = (await query('SELECT id FROM tenants WHERE id = $1', [req.params.id])).rows[0];
    if (!t) throw E.notFound('Branch not found');
    const hash = await bcrypt.hash(d.password, config.bcryptRounds);
    const { rows } = await query(
      "INSERT INTO users (tenant_id,name,email,password_hash,role) VALUES ($1,$2,$3,$4,'branch_admin') RETURNING id,tenant_id,name,email,role,is_active",
      [t.id, d.name, d.email, hash]);
    res.status(201).json({ data: rows[0] });
  } catch (e) { next(e); }
});

module.exports = router;
module.exports.tenantFields = tenantFields;