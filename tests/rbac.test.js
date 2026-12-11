const { api, tokenOf, as, USERS } = require('./helpers');
const { pool } = require('../src/db/pool');

const V = '/api/v1';
afterAll(() => pool.end());
const client = (n) => ({ full_name: 'Test Person', phone: `98000${String(n).padStart(5, '0')}`, client_type: 'buyer' });

describe('role-based permissions', () => {
  test('viewer can read but not create / update / delete', async () => {
    const t = await tokenOf(USERS.vadViewer);
    expect((await api().get(`${V}/clients`).set(as(t))).status).toBe(200);
    expect((await api().post(`${V}/clients`).set(as(t)).send(client(1))).status).toBe(403);
    const id = (await api().get(`${V}/clients`).set(as(t))).body.data[0].id;
    expect((await api().patch(`${V}/clients/${id}`).set(as(t)).send({ notes: 'x' })).status).toBe(403);
    expect((await api().delete(`${V}/clients/${id}`).set(as(t))).status).toBe(403);
  });

  test('agent can create and update but not delete', async () => {
    const t = await tokenOf(USERS.vadAgent);
    const c = await api().post(`${V}/clients`).set(as(t)).send(client(2));
    expect(c.status).toBe(201);
    expect((await api().patch(`${V}/clients/${c.body.data.id}`).set(as(t)).send({ notes: 'called' })).status).toBe(200);
    expect((await api().delete(`${V}/clients/${c.body.data.id}`).set(as(t))).status).toBe(403);
  });

  test('branch_admin can delete', async () => {
    const t = await tokenOf(USERS.vadAdmin);
    const c = await api().post(`${V}/clients`).set(as(t)).send(client(3));
    expect((await api().delete(`${V}/clients/${c.body.data.id}`).set(as(t))).status).toBe(204);
    expect((await api().get(`${V}/clients/${c.body.data.id}`).set(as(t))).status).toBe(404);
  });

  test('agent and viewer cannot manage users', async () => {
    for (const u of [USERS.vadAgent, USERS.vadViewer]) {
      const t = await tokenOf(u);
      expect((await api().get(`${V}/users`).set(as(t))).status).toBe(403);
      expect((await api().post(`${V}/users`).set(as(t)).send({ name: 'X Y', email: 'x@y.in', password: 'Password@1', role: 'agent' })).status).toBe(403);
    }
  });

  test('branch_admin cannot manage branches', async () => {
    const t = await tokenOf(USERS.vadAdmin);
    expect((await api().get(`${V}/tenants`).set(as(t))).status).toBe(403);
    expect((await api().post(`${V}/tenants`).set(as(t)).send({ code: 'XXX', name: 'Evil', city: 'A', state: 'B' })).status).toBe(403);
  });

  test('branch_admin cannot give a user the super_admin role', async () => {
    const t = await tokenOf(USERS.vadAdmin);
    const r = await api().post(`${V}/users`).set(as(t)).send({ name: 'Root Wannabe', email: 'root@vadodara.example.in', password: 'Password@1', role: 'super_admin' });
    expect(r.status).toBe(400);
  });

  test('super_admin creates a branch and its admin, who can then log in', async () => {
    const s = await tokenOf(USERS.super);
    const code = `T${Date.now().toString(36).slice(-6).toUpperCase()}`;
    const br = await api().post(`${V}/tenants`).set(as(s)).send({ code, name: 'Surat Branch', city: 'Surat', state: 'Gujarat' });
    expect(br.status).toBe(201);
    expect((await api().post(`${V}/tenants`).set(as(s)).send({ code, name: 'Dup', city: 'Surat', state: 'Gujarat' })).status).toBe(409);
    const email = `admin.${code.toLowerCase()}@surat.example.in`;
    expect((await api().post(`${V}/tenants/${br.body.data.id}/users`).set(as(s)).send({ name: 'Surat Admin', email, password: 'Password@123' })).status).toBe(201);
    const login = await api().post(`${V}/auth/login`).send({ email, password: 'Password@123' });
    expect(login.status).toBe(200);
    const mine = await api().get(`${V}/properties`).set(as(login.body.access_token));
    expect(mine.body.meta.total).toBe(0); // brand-new branch starts empty, sees nothing of others
  });
});