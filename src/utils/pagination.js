const { z } = require('zod');
const india = require('./india');
const { UUID } = require('./fields');
const { E } = require('./errors');

const base = z.object({
  page: z.coerce.number().int().min(1).max(1000000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  order: z.enum(['asc', 'desc']).default('desc'),
  q: z.string().trim().max(100).optional(),
});

/** Parse ?page&limit&sort&order&q&<filters> using the resource whitelist. */
function parseListQuery(query, { sortable = ['created_at'], sortAlias = {}, filters = {} } = {}) {
  const clean = {};
  for (const [k, v] of Object.entries(query)) clean[k] = Array.isArray(v) ? v[v.length - 1] : v;
  const paging = base.extend({ sort: z.enum(sortable).default('created_at') }).parse(clean);

  const parsed = [];
  const issues = [];
  for (const [name, f] of Object.entries(filters)) {
    const raw = clean[name];
    if (raw === undefined || raw === '') continue;
    let value = null;
    switch (f.type) {
      case 'string': value = String(raw).slice(0, 100); break;
      case 'int': value = /^-?\d+$/.test(raw) ? Number(raw) : null; break;
      case 'number': value = raw !== '' && Number.isFinite(Number(raw)) ? Number(raw) : null; break;
      case 'money': value = india.rupeesToPaise(Number(raw)); break;
      case 'date': value = india.parseIndianDate(String(raw)); break;
      case 'uuid': value = UUID.test(raw) ? raw : null; break;
      default: break;
    }
    if (value === null) issues.push({ field: name, message: `Invalid value for filter '${name}'` });
    else parsed.push({ column: f.column, op: f.op || '=', value });
  }
  if (issues.length) throw E.badRequest('Invalid filter value', issues);
  return { page: paging.page, limit: paging.limit, order: paging.order, q: paging.q, sort: sortAlias[paging.sort] || paging.sort, filters: parsed };
}

function pageResponse(req, items, total, { page, limit }) {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const link = (p) => {
    const u = new URLSearchParams(req.query);
    u.set('page', p); u.set('limit', limit);
    return `${req.baseUrl}${req.path === '/' ? '' : req.path}?${u.toString()}`;
  };
  return {
    data: items,
    meta: { page, limit, total, total_pages: totalPages, total_display: india.formatNumber(total) },
    links: { self: link(page), first: link(1), last: link(totalPages), prev: page > 1 ? link(page - 1) : null, next: page < totalPages ? link(page + 1) : null },
  };
}

module.exports = { parseListQuery, pageResponse };