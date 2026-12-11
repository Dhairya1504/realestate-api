const { api, tokenOf, as, RESOURCES, USERS } = require('./helpers');
const { pool, withTenant } = require('../src/db/pool');

const V = '/api/v1';
let a; let b; // a = Vadodara admin token, b = Ahmedabad admin token

beforeAll(async () => {
  a = await tokenOf(USERS.vadAdmin);
  b = await tokenOf(USERS.amdAdmin);
});
afterAll(() => pool.end());

describe.each(RESOURCES)('tenant isolation: %s', (name) => {
  test('list only returns the caller\'s own branch (and the two branches never overlap)', async () => {
    const ra = await api().get(`${V}/${name}`).set(as(a));
    const rb = await api().get(`${V}/${name}`).set(as(b));
    expect(ra.status).toBe(200);
    expect(rb.status).toBe(200);
    expect(ra.body.data.length).toBeGreaterThan(0);
    const idsA = new Set(ra.body.data.map((x) => x.id));
    for (const row of rb.body.data) expect(idsA.has(row.id)).toBe(false);
  });

  test('a ?tenant_id= query parameter cannot widen the result', async () => {
    const own = await api().get(`${V}/${name}`).set(as(a));
    const other = await api().get(`${V}/${name}?tenant_id=00000000-0000-0000-0000-000000000000`).set(as(b));
    const forged = await api().get(`${V}/${name}`).query({ tenant_id: 'x' }).set(as(a));
    expect(forged.body.meta.total).toBe(own.body.meta.total);
    expect(other.status).toBe(200);
  });

  test('reading another branch\'s record by id returns 404', async () => {
    const id = (await api().get(`${V}/${name}`).set(as(a))).body.data[0].id;
    const res = await api().get(`${V}/${name}/${id}`).set(as(b));
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  test('updating another branch\'s record returns 404 and changes nothing', async () => {
    const row = (await api().get(`${V}/${name}`).set(as(a))).body.data[0];
    const patch = { clients: { notes: 'hacked' }, properties: { title: 'hacked title' }, listings: { status: 'closed' }, inquiries: { message: 'hacked' }, agreements: { status: 'cancelled' }, payments: { reference_no: 'HACKED' } }[name];
    const res = await api().patch(`${V}/${name}/${row.id}`).set(as(b)).send(patch);
    expect(res.status).toBe(404);
    const after = await api().get(`${V}/${name}/${row.id}`).set(as(a));
    expect(after.body.data.updated_at.iso).toBe(row.updated_at.iso);
  });

  test('deleting another branch\'s record returns 404 and the record survives', async () => {
    const id = (await api().get(`${V}/${name}`).set(as(a))).body.data[0].id;
    expect((await api().delete(`${V}/${name}/${id}`).set(as(b))).status).toBe(404);
    expect((await api().get(`${V}/${name}/${id}`).set(as(a))).status).toBe(200);
  });

  test('sending tenant_id in the body is rejected', async () => {
    const res = await api().post(`${V}/${name}`).set(as(a)).send({ tenant_id: '11111111-1111-1111-1111-111111111111' });
    expect(res.status).toBe(400);
    expect(JSON.stringify(res.body.error.details)).toMatch(/tenant_id/);
  });
});

describe('tenant-safe references', () => {
  test('cannot create a listing for another branch\'s property (422)', async () => {
    const foreignProperty = (await api().get(`${V}/properties`).set(as(b))).body.data[0].id;
    const res = await api().post(`${V}/listings`).set(as(a)).send({ property_id: foreignProperty, listing_type: 'rent', price: 25000 });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('INVALID_REFERENCE');
  });

  test('cannot record a payment against another branch\'s agreement (422)', async () => {
    const foreignAgreement = (await api().get(`${V}/agreements`).set(as(b))).body.data[0].id;
    const res = await api().post(`${V}/payments`).set(as(a)).send({ agreement_id: foreignAgreement, payment_type: 'rent', amount: 1000, paid_on: '01/01/2027', method: 'upi' });
    expect(res.status).toBe(422);
  });

  test('cannot assign another branch\'s agent to a listing (422)', async () => {
    const foreignAgent = (await tokenOf(USERS.amdAgent), (await require('./helpers').login(USERS.amdAgent)).user.id);
    const prop = (await api().get(`${V}/properties`).set(as(a))).body.data[0].id;
    const res = await api().post(`${V}/listings`).set(as(a)).send({ property_id: prop, agent_id: foreignAgent, listing_type: 'rent', price: 25000 });
    expect(res.status).toBe(422);
  });
});

describe('users are isolated too', () => {
  test('staff list contains only own branch users', async () => {
    const res = await api().get(`${V}/users?limit=100`).set(as(a));
    expect(res.status).toBe(200);
    expect(res.body.data.every((u) => u.email.endsWith('@vadodara.example.in'))).toBe(true);
  });

  test('other branch\'s user: get/patch/delete all return 404', async () => {
    const other = (await require('./helpers').login(USERS.amdAgent)).user.id;
    expect((await api().get(`${V}/users/${other}`).set(as(a))).status).toBe(404);
    expect((await api().patch(`${V}/users/${other}`).set(as(a)).send({ is_active: false })).status).toBe(404);
    expect((await api().delete(`${V}/users/${other}`).set(as(a))).status).toBe(404);
    expect((await api().post(`${V}/auth/login`).send({ email: USERS.amdAgent, password: 'Password@123' })).status).toBe(200);
  });

  test('super_admin cannot read any branch business data', async () => {
    const s = await tokenOf(USERS.super);
    for (const name of RESOURCES) expect((await api().get(`${V}/${name}`).set(as(s))).status).toBe(403);
  });
});

describe('database-level protection (Row-Level Security)', () => {
  test('even a query WITHOUT a tenant filter only sees the current tenant\'s rows', async () => {
    const tenants = (await pool.query('SELECT id FROM tenants ORDER BY code')).rows;
    const total = (await pool.query('SELECT count(*)::int n FROM properties')).rows[0].n; // owner connection
    expect(total).toBe(9);
    for (const t of tenants) {
      const n = await withTenant(t.id, async (db) => (await db.query('SELECT count(*)::int n FROM properties')).rows[0].n);
      expect(n).toBe(3);
    }
  });

  test('inserting a row for a different tenant is blocked by the database', async () => {
    const [t1, t2] = (await pool.query('SELECT id FROM tenants ORDER BY code LIMIT 2')).rows;
    await expect(withTenant(t1.id, (db) => db.query(
      "INSERT INTO clients (tenant_id, full_name, phone, client_type) VALUES ($1,'Sneaky','9000000001','buyer')", [t2.id]))).rejects.toThrow(/row-level security/i);
  });

  test('with no tenant set the low-privilege role sees nothing', async () => {
    const c = await pool.connect();
    try {
      await c.query('BEGIN');
      await c.query('SET LOCAL ROLE app_user');
      expect((await c.query('SELECT count(*)::int n FROM properties')).rows[0].n).toBe(0);
      await c.query('ROLLBACK');
    } finally { c.release(); }
  });

  test('the low-privilege role cannot read users or tenants tables at all', async () => {
    const t = (await pool.query('SELECT id FROM tenants LIMIT 1')).rows[0];
    await expect(withTenant(t.id, (db) => db.query('SELECT * FROM users'))).rejects.toThrow(/permission denied/i);
  });
});