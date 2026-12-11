const jwt = require('jsonwebtoken');
const { api, as, login, USERS, PASSWORD } = require('./helpers');
const { pool, query } = require('../src/db/pool');

const V = '/api/v1';
afterAll(() => pool.end());

describe('login', () => {
  test('returns JWT with tenant_id and role claims', async () => {
    const r = await api().post(`${V}/auth/login`).send({ email: USERS.vadAgent, password: PASSWORD });
    expect(r.status).toBe(200);
    const claims = jwt.decode(r.body.access_token);
    expect(claims.role).toBe('agent');
    expect(claims.tenant_id).toBe(r.body.user.tenant_id);
    expect(r.body.refresh_token).toBeTruthy();
  });
  test('email is case-insensitive', async () => {
    expect((await api().post(`${V}/auth/login`).send({ email: USERS.vadAgent.toUpperCase(), password: PASSWORD })).status).toBe(200);
  });
  test('wrong password and unknown email give the same 401', async () => {
    const a = await api().post(`${V}/auth/login`).send({ email: USERS.vadAgent, password: 'nope-nope' });
    const b = await api().post(`${V}/auth/login`).send({ email: 'nobody@x.in', password: 'nope-nope' });
    expect(a.status).toBe(401); expect(b.status).toBe(401);
    expect(a.body.error.message).toBe(b.body.error.message);
  });
  test('invalid body gives 400 with details', async () => {
    const r = await api().post(`${V}/auth/login`).send({ email: 'not-an-email' });
    expect(r.status).toBe(400);
    expect(r.body.error.details.length).toBeGreaterThan(0);
  });
});

describe('token checks', () => {
  test('no token -> 401', async () => { expect((await api().get(`${V}/properties`)).status).toBe(401); });
  test('garbage token -> 401', async () => { expect((await api().get(`${V}/properties`).set(as('abc.def.ghi'))).status).toBe(401); });
  test('token signed with another secret -> 401', async () => {
    const { user } = await login(USERS.vadAgent);
    const forged = jwt.sign({ tenant_id: user.tenant_id, role: 'branch_admin' }, 'attacker-secret', { subject: user.id });
    expect((await api().get(`${V}/properties`).set(as(forged))).status).toBe(401);
  });
  test('unsigned (alg: none) token -> 401', async () => {
    const { user } = await login(USERS.vadAgent);
    const none = `${Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url')}.${Buffer.from(JSON.stringify({ sub: user.id, tenant_id: user.tenant_id, role: 'branch_admin' })).toString('base64url')}.`;
    expect((await api().get(`${V}/properties`).set(as(none))).status).toBe(401);
  });
  test('expired token -> 401', async () => {
    const { user } = await login(USERS.vadAgent);
    const old = jwt.sign({ tenant_id: user.tenant_id, role: 'agent' }, process.env.JWT_SECRET, { subject: user.id, expiresIn: -10 });
    const r = await api().get(`${V}/properties`).set(as(old));
    expect(r.status).toBe(401);
    expect(r.body.error.message).toMatch(/expired/i);
  });
  test('/auth/me returns the profile', async () => {
    const { access_token } = await login(USERS.vadAdmin);
    const r = await api().get(`${V}/auth/me`).set(as(access_token));
    expect(r.body.data.branch.code).toBe('VAD');
  });
});

describe('refresh token rotation', () => {
  test('rotate, then reuse of the old token revokes the whole session', async () => {
    const first = (await api().post(`${V}/auth/login`).send({ email: USERS.mumAdmin, password: PASSWORD })).body;
    const second = await api().post(`${V}/auth/refresh`).send({ refresh_token: first.refresh_token });
    expect(second.status).toBe(200);
    expect(second.body.refresh_token).not.toBe(first.refresh_token);
    const reuse = await api().post(`${V}/auth/refresh`).send({ refresh_token: first.refresh_token });
    expect(reuse.status).toBe(401);
    const afterTheft = await api().post(`${V}/auth/refresh`).send({ refresh_token: second.body.refresh_token });
    expect(afterTheft.status).toBe(401);
  });
  test('logout revokes the refresh token', async () => {
    const s = (await api().post(`${V}/auth/login`).send({ email: USERS.vadViewer, password: PASSWORD })).body;
    expect((await api().post(`${V}/auth/logout`).send({ refresh_token: s.refresh_token })).status).toBe(204);
    expect((await api().post(`${V}/auth/refresh`).send({ refresh_token: s.refresh_token })).status).toBe(401);
  });
  test('deactivated user cannot log in or refresh', async () => {
    const { access_token } = await login(USERS.vadAdmin);
    const created = await api().post(`${V}/users`).set(as(access_token)).send({ name: 'Temp Agent', email: 'temp.agent@vadodara.example.in', password: 'Temp@12345', role: 'agent' });
    expect(created.status).toBe(201);
    const s = (await api().post(`${V}/auth/login`).send({ email: 'temp.agent@vadodara.example.in', password: 'Temp@12345' })).body;
    expect((await api().delete(`${V}/users/${created.body.data.id}`).set(as(access_token))).status).toBe(204);
    expect((await api().post(`${V}/auth/login`).send({ email: 'temp.agent@vadodara.example.in', password: 'Temp@12345' })).status).toBe(401);
    expect((await api().post(`${V}/auth/refresh`).send({ refresh_token: s.refresh_token })).status).toBe(401);
    await query("DELETE FROM users WHERE email = 'temp.agent@vadodara.example.in'");
  });
});