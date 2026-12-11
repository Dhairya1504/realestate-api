// Runs once before all tests: fresh schema + seed data in the TEST database (never touches your dev database).
const { execFileSync } = require('child_process');
const path = require('path');

module.exports = async () => {
  const url = process.env.TEST_DATABASE_URL || 'postgres://postgres:Dhairya@1585@localhost:5432/realestate_test';
  process.env.NODE_ENV = 'test';
  const { run } = require('../scripts/migrate');
  await run('reset', url);
  execFileSync('node', [path.join(__dirname, '..', 'scripts', 'seed.js')], { env: { ...process.env, DATABASE_URL: url }, stdio: 'ignore' });
};