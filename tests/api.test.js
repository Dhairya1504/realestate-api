const { api, tokenOf, as, USERS } = require('./helpers');
const { pool } = require('../src/db/pool');

const V = '/api/v1';
let t;
beforeAll(async () => { t = await tokenOf(USERS.vadAdmin); });
afterAll(() => pool.end());

describe('validation and error format', () => {
  test('every error has code, message, details, requestId', async () => {
    const r = await api().post(`${V}/properties`).set(as(t)).send({ title: 'x' });
    expect(r.status).toBe(400);
    expect(Object.keys(r.body.error).sort()).toEqual(['code', 'details', 'message', 'requestId']);
    expect(r.body.error.requestId).toBe(r.headers['x-request-id']);
    expect(r.body.error.details.some((d) => d.field === 'pincode')).toBe(true);
  });
  test('bad pincode rejected', async () => {
    const r = await api().post(`${V}/properties`).set(as(t)).send({ title: 'Plot near Waghodia', property_type: 'plot', address_line: 'x', city: 'Vadodara', state: 'Gujarat', pincode: '12345' });
    expect(r.status).toBe(400);
  });
  test('malformed JSON -> 400 INVALID_JSON', async () => {
    const r = await api().post(`${V}/properties`).set(as(t)).set('Content-Type', 'application/json').send('{bad json');
    expect(r.status).toBe(400); expect(r.body.error.code).toBe('INVALID_JSON');
  });
  test('malformed id -> 400, unknown route -> 404 in the same format', async () => {
    expect((await api().get(`${V}/properties/not-a-uuid`).set(as(t))).status).toBe(400);
    const r = await api().get(`${V}/nothing-here`);
    expect(r.status).toBe(404); expect(r.body.error.code).toBe('NOT_FOUND');
  });
  test('unknown filter value types are rejected', async () => {
    expect((await api().get(`${V}/listings?min_price=abc`).set(as(t))).status).toBe(400);
    expect((await api().get(`${V}/listings?sort=password`).set(as(t))).status).toBe(400);
  });
});

describe('pagination, filters, search', () => {
  test('page/limit/meta/links', async () => {
    const r = await api().get(`${V}/properties?limit=2&page=1&sort=title&order=asc`).set(as(t));
    expect(r.body.data).toHaveLength(2);
    expect(r.body.meta).toMatchObject({ page: 1, limit: 2, total: 3, total_pages: 2 });
    expect(r.body.links.next).toContain('page=2');
    expect(r.body.links.prev).toBeNull();
    const p2 = await api().get(r.body.links.next).set(as(t));
    expect(p2.body.data).toHaveLength(1);
    expect(p2.body.links.next).toBeNull();
  });
  test('limit above 100 -> 400', async () => { expect((await api().get(`${V}/properties?limit=101`).set(as(t))).status).toBe(400); });
  test('filter and search', async () => {
    expect((await api().get(`${V}/properties?property_type=villa`).set(as(t))).body.data).toHaveLength(1);
    expect((await api().get(`${V}/properties?q=alkapuri`).set(as(t))).body.data).toHaveLength(1);
    expect((await api().get(`${V}/properties?q=%25`).set(as(t))).body.data).toHaveLength(0); // wildcard is escaped
  });
  test('price filter takes rupees; sort by price', async () => {
    const r = await api().get(`${V}/listings?min_price=10000000`).set(as(t));
    expect(r.status).toBe(200);
    expect(r.body.data.every((l) => l.price.rupees >= 10000000)).toBe(true);
    const s = await api().get(`${V}/listings?sort=price&order=asc`).set(as(t));
    const prices = s.body.data.map((l) => l.price.paise);
    expect(prices).toEqual([...prices].sort((x, y) => x - y));
  });
});

describe('India locale', () => {
  let property;
  beforeAll(async () => {
    property = (await api().post(`${V}/properties`).set(as(t)).send({ title: 'Plot, Waghodia Road', property_type: 'plot', address_line: 'Survey 44', city: 'Vadodara', state: 'Gujarat', pincode: '390019', area_sqft: 123456.5 })).body.data;
  });
  test('money in rupees -> paise + lakh/crore display', async () => {
    const r = await api().post(`${V}/listings`).set(as(t)).send({ property_id: property.id, listing_type: 'sale', price: 123456789.5, listed_on: '25/12/2026' });
    expect(r.status).toBe(201);
    expect(r.body.data.price).toEqual({ paise: 12345678950, rupees: 123456789.5, display: '₹12,34,56,789.50', short: '₹12.35 Cr' });
    expect(r.body.data.listed_on).toEqual({ iso: '2026-12-25', display: '25/12/2026' });
  });
  test('lakh short form', async () => {
    const r = await api().post(`${V}/listings`).set(as(t)).send({ property_id: property.id, listing_type: 'rent', price: 4500000 });
    expect(r.body.data.price.short).toBe('₹45 Lakh');
  });
  test('more than 2 decimals in rupees is rejected', async () => {
    const r = await api().post(`${V}/listings`).set(as(t)).send({ property_id: property.id, listing_type: 'rent', price: 100.555 });
    expect(r.status).toBe(400);
  });
  test('dates accept DD/MM/YYYY and ISO, reject impossible dates', async () => {
    const mk = (d) => api().post(`${V}/listings`).set(as(t)).send({ property_id: property.id, listing_type: 'rent', price: 9999, listed_on: d });
    expect((await mk('05/01/2027')).body.data.listed_on.display).toBe('05/01/2027');
    expect((await mk('2027-01-05')).body.data.listed_on.display).toBe('05/01/2027');
    expect((await mk('31/02/2027')).status).toBe(400);
    expect((await mk('2027-13-01')).status).toBe(400);
  });
  test('timestamps are shown in IST', async () => {
    expect(property.created_at.display).toMatch(/^\d{2}\/\d{2}\/\d{4}, \d{2}:\d{2}:\d{2} (AM|PM) IST$/);
  });
  test('area uses Indian digit grouping', () => { expect(property.area_sqft_display).toBe('1,23,456.5 sq ft'); });
  test('Indian phone numbers are normalised; invalid ones rejected; duplicates conflict', async () => {
    const ok = await api().post(`${V}/clients`).set(as(t)).send({ full_name: 'Neha Shah', phone: '+91 98765-43210', client_type: 'buyer' });
    expect(ok.status).toBe(201); expect(ok.body.data.phone).toBe('9876543210');
    expect((await api().post(`${V}/clients`).set(as(t)).send({ full_name: 'Neha Shah', phone: '1234567890', client_type: 'buyer' })).status).toBe(400);
    expect((await api().post(`${V}/clients`).set(as(t)).send({ full_name: 'Neha Again', phone: '9876543210', client_type: 'buyer' })).status).toBe(409);
  });
  test('agreement end date before start date rejected', async () => {
    const lst = (await api().get(`${V}/listings`).set(as(t))).body.data[0].id;
    const cl = (await api().get(`${V}/clients`).set(as(t))).body.data[0].id;
    const r = await api().post(`${V}/agreements`).set(as(t)).send({ listing_id: lst, client_id: cl, agreement_type: 'rent', start_date: '01/06/2027', end_date: '01/05/2027', amount: 20000 });
    expect(r.status).toBe(400);
  });
});