const request = require('supertest');
const app = require('../src/app');

const api = () => request(app);
const PASSWORD = 'Password@123';
const cache = {};

async function login(email) {
  if (!cache[email]) {
    const res = await api().post('/api/v1/auth/login').send({ email, password: PASSWORD });
    if (res.status !== 200) throw new Error(`login failed for ${email}: ${res.status}`);
    cache[email] = res.body;
  }
  return cache[email];
}
const tokenOf = async (email) => (await login(email)).access_token;
const as = (token) => ({ Authorization: `Bearer ${token}` });

const RESOURCES = ['properties', 'listings', 'clients', 'inquiries', 'agreements', 'payments'];
const USERS = {
  vadAdmin: 'admin@vadodara.example.in', vadAgent: 'agent@vadodara.example.in', vadViewer: 'viewer@vadodara.example.in',
  amdAdmin: 'admin@ahmedabad.example.in', amdAgent: 'agent@ahmedabad.example.in',
  mumAdmin: 'admin@mumbai.example.in', super: 'superadmin@realestate.example.in',
};

module.exports = { api, login, tokenOf, as, RESOURCES, USERS, PASSWORD };