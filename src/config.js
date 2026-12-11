require('dotenv').config();
const isTest = process.env.NODE_ENV === 'test';

const config = {
  env: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 3000,
  databaseUrl: isTest && process.env.TEST_DATABASE_URL ? process.env.TEST_DATABASE_URL : process.env.DATABASE_URL,
  jwtSecret: process.env.JWT_SECRET || (isTest ? 'test-secret' : ''),
  accessTtl: process.env.ACCESS_TOKEN_TTL || '15m',
  refreshTtlDays: Number(process.env.REFRESH_TOKEN_TTL_DAYS) || 7,
  bcryptRounds: isTest ? 4 : Number(process.env.BCRYPT_ROUNDS) || 10,
  corsOrigin: process.env.CORS_ORIGIN || '*',
  isTest,
};

if (!config.databaseUrl) throw new Error('DATABASE_URL is not set (copy .env.example to .env)');
if (!config.jwtSecret) throw new Error('JWT_SECRET is not set (copy .env.example to .env)');
module.exports = config;