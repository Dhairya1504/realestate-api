const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const swaggerUi = require('swagger-ui-express');
const config = require('./config');
const requestId = require('./middleware/requestId');
const errorHandler = require('./middleware/errorHandler');
const rate = require('./middleware/rateLimit');
const { buildOpenApi } = require('./docs/openapi');
const { pool } = require('./db/pool');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(requestId);
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: config.corsOrigin }));
app.use(express.json({ limit: '100kb' }));
app.use(rate.general);

const spec = buildOpenApi();
app.get('/', (_req, res) => res.json({ name: 'Real Estate Multi-tenant API', version: '1.0.0', docs: '/docs', openapi: '/openapi.json', health: '/health' }));
app.get('/health', async (_req, res) => {
  try { await pool.query('SELECT 1'); res.json({ status: 'ok' }); } catch { res.status(503).json({ status: 'db_unavailable' }); }
});
app.get('/openapi.json', (_req, res) => res.json(spec));
app.use('/docs', swaggerUi.serve, swaggerUi.setup(spec, { customSiteTitle: 'Real Estate API Docs' }));
app.use('/api/v1', require('./routes'));

app.use((req, res) => res.status(404).json({ error: { code: 'NOT_FOUND', message: `Route ${req.method} ${req.path} not found`, details: null, requestId: req.id } }));
app.use(errorHandler);
module.exports = app;