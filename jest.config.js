module.exports = {
  testEnvironment: 'node',
  globalSetup: './tests/globalSetup.js',
  setupFiles: ['./tests/env.js'],
  testTimeout: 20000,
  collectCoverageFrom: ['src/**/*.js'],
};