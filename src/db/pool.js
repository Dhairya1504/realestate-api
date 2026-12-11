const { Pool, types } = require('pg');
const config = require('../config');

// BIGINT (paise) -> JS number (safe up to ~9e13 rupees); NUMERIC -> number; DATE stays 'YYYY-MM-DD' (no timezone shifts)
types.setTypeParser(20, (v) => Number(v));
types.setTypeParser(1700, (v) => Number(v));
types.setTypeParser(1082, (v) => v);

const pool = new Pool({ connectionString: config.databaseUrl, max: 10 });
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Plain query. Use ONLY for tenants/users/auth tables (never for business data). */
const query = (text, params) => pool.query(text, params);

/**
 * Run business queries for ONE tenant.
 * Opens a transaction, drops to the low-privilege app_user role and sets app.tenant_id,
 * so Postgres Row-Level Security filters every statement even if a WHERE clause is forgotten.
 */
async function withTenant(tenantId, fn) {
  if (!UUID_RE.test(String(tenantId))) throw new Error('withTenant: invalid tenant id');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SET LOCAL ROLE app_user');
    await client.query("SELECT set_config('app.tenant_id', $1, true)", [tenantId]);
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try { await client.query('ROLLBACK'); } catch (_) { /* ignore */ }
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { pool, query, withTenant };