const app = require('./app');
const config = require('./config');
const { pool } = require('./db/pool');

const server = app.listen(config.port, () => {
  console.log(`API running:   http://localhost:${config.port}`);
  console.log(`Swagger docs:  http://localhost:${config.port}/docs`);
});
const shutdown = () => server.close(() => pool.end().then(() => process.exit(0)));
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);