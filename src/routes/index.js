const express = require('express');
const resources = require('../resources');
const resourceRouter = require('./resourceRouter');

const router = express.Router();
router.use('/auth', require('./auth'));
router.use('/tenants', require('./tenants'));
router.use('/users', require('./users'));
for (const r of resources) router.use(`/${r.path}`, resourceRouter(r));
module.exports = router;