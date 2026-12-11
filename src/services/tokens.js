const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const config = require('../config');
const { query } = require('../db/pool');

const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
const ttlSeconds = () => {
  const m = /^(\d+)([smhd])$/.exec(config.accessTtl);
  return m ? Number(m[1]) * { s: 1, m: 60, h: 3600, d: 86400 }[m[2]] : 900;
};

/** JWT claims: sub (user id), tenant_id (branch), role. tenant_id is what every query is scoped by. */
const signAccessToken = (user) => jwt.sign(
  { tenant_id: user.tenant_id, role: user.role },
  config.jwtSecret,
  { subject: user.id, expiresIn: config.accessTtl, algorithm: 'HS256' },
);

async function issueRefreshToken(userId) {
  const raw = crypto.randomBytes(48).toString('hex');
  const expires = new Date(Date.now() + config.refreshTtlDays * 86400000);
  await query('INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1,$2,$3)', [userId, sha256(raw), expires]);
  return raw;
}

async function tokenPair(user) {
  return {
    token_type: 'Bearer',
    access_token: signAccessToken(user),
    expires_in: ttlSeconds(),
    refresh_token: await issueRefreshToken(user.id),
  };
}

module.exports = { sha256, tokenPair, ttlSeconds };