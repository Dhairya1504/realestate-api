const express = require('express');
const { authenticate, authorize } = require('../middleware/auth');
const { buildSchema, serializeRow, UUID } = require('../utils/fields');
const { parseListQuery, pageResponse } = require('../utils/pagination');
const { createRepository } = require('../repositories/tenantRepository');
const { E } = require('../utils/errors');

/** Builds the 5 standard endpoints for a resource. Everything is scoped to req.user.tenantId. */
function resourceRouter(resource) {
  const router = express.Router();
  const repo = createRepository(resource);
  const createSchema = buildSchema(resource.fields);
  const updateSchema = buildSchema(resource.fields, { partial: true });
  const out = (row) => serializeRow(resource.fields, row);
  const p = resource.permissions;
  const checkId = (req, _res, next) => (UUID.test(req.params.id) ? next() : next(E.badRequest('Invalid id', [{ field: 'id', message: 'Must be a valid UUID' }])));

  router.use(authenticate);

  router.get('/', authorize(...p.list), async (req, res, next) => {
    try {
      const q = parseListQuery(req.query, resource);
      const { rows, total } = await repo.list(req.user.tenantId, q);
      res.json(pageResponse(req, rows.map(out), total, q));
    } catch (e) { next(e); }
  });

  router.post('/', authorize(...p.create), async (req, res, next) => {
    try {
      const data = createSchema.parse(req.body);
      const row = await repo.create(req.user.tenantId, data);
      res.status(201).location(`${req.baseUrl}/${row.id}`).json({ data: out(row) });
    } catch (e) { next(e); }
  });

  router.get('/:id', authorize(...p.read), checkId, async (req, res, next) => {
    try {
      const row = await repo.get(req.user.tenantId, req.params.id);
      if (!row) throw E.notFound(`${resource.singular} not found`);
      res.json({ data: out(row) });
    } catch (e) { next(e); }
  });

  router.patch('/:id', authorize(...p.update), checkId, async (req, res, next) => {
    try {
      const data = updateSchema.parse(req.body);
      const row = await repo.update(req.user.tenantId, req.params.id, data);
      if (!row) throw E.notFound(`${resource.singular} not found`);
      res.json({ data: out(row) });
    } catch (e) { next(e); }
  });

  router.delete('/:id', authorize(...p.delete), checkId, async (req, res, next) => {
    try {
      if (!(await repo.remove(req.user.tenantId, req.params.id))) throw E.notFound(`${resource.singular} not found`);
      res.status(204).end();
    } catch (e) { next(e); }
  });

  return router;
}
module.exports = resourceRouter;