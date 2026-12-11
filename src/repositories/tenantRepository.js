// Generic tenant-scoped repository.
// RULES that make cross-branch access impossible:
//   1. tenantId always comes from the verified JWT (never from body/query/params).
//   2. EVERY statement below contains "tenant_id = $n".
//   3. Every call runs inside withTenant(), so Postgres RLS also filters rows (defence in depth).
//   4. Column and sort names come from the resource definition whitelist, never from user input.
const { withTenant } = require('../db/pool');
const { column } = require('../utils/fields');

function createRepository(resource) {
  const { table, fields } = resource;
  const colOf = (name) => column(name, fields[name]);

  async function list(tenantId, { page, limit, sort, order, q, filters }) {
    return withTenant(tenantId, async (db) => {
      const where = ['tenant_id = $1'];
      const params = [tenantId];
      for (const f of filters) {
        params.push(f.value);
        where.push(`${f.column} ${f.op} $${params.length}`);
      }
      if (q && resource.search.length) {
        params.push(`%${q.replace(/[%_\\]/g, '\\$&')}%`);
        where.push(`(${resource.search.map((c) => `${c}::text ILIKE $${params.length}`).join(' OR ')})`);
      }
      const whereSql = where.join(' AND ');
      const total = (await db.query(`SELECT count(*)::int AS n FROM ${table} WHERE ${whereSql}`, params)).rows[0].n;
      const rows = (await db.query(
        `SELECT * FROM ${table} WHERE ${whereSql} ORDER BY ${sort} ${order === 'asc' ? 'ASC' : 'DESC'}, id LIMIT ${limit} OFFSET ${(page - 1) * limit}`,
        params,
      )).rows;
      return { rows, total };
    });
  }

  const get = (tenantId, id) => withTenant(tenantId, async (db) =>
    (await db.query(`SELECT * FROM ${table} WHERE tenant_id = $1 AND id = $2`, [tenantId, id])).rows[0] || null);

  const create = (tenantId, data) => withTenant(tenantId, async (db) => {
    const names = Object.keys(data);
    const cols = ['tenant_id', ...names.map(colOf)];
    const params = [tenantId, ...names.map((n) => data[n])];
    const sql = `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING *`;
    return (await db.query(sql, params)).rows[0];
  });

  const update = (tenantId, id, data) => withTenant(tenantId, async (db) => {
    const names = Object.keys(data);
    if (!names.length) return (await db.query(`SELECT * FROM ${table} WHERE tenant_id = $1 AND id = $2`, [tenantId, id])).rows[0] || null;
    const sets = names.map((n, i) => `${colOf(n)} = $${i + 3}`);
    const sql = `UPDATE ${table} SET ${sets.join(', ')} WHERE tenant_id = $1 AND id = $2 RETURNING *`;
    return (await db.query(sql, [tenantId, id, ...names.map((n) => data[n])])).rows[0] || null;
  });

  const remove = (tenantId, id) => withTenant(tenantId, async (db) =>
    (await db.query(`DELETE FROM ${table} WHERE tenant_id = $1 AND id = $2`, [tenantId, id])).rowCount > 0);

  return { list, get, create, update, remove };
}

module.exports = { createRepository };