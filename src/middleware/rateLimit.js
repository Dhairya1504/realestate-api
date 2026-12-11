const rateLimit = require('express-rate-limit');
const config = require('../config');

const make = (windowMs, max, message) => rateLimit({
  windowMs, max: config.isTest ? 100000 : max, standardHeaders: true, legacyHeaders: false,
  handler: (req, res) => res.status(429).json({ error: { code: 'RATE_LIMITED', message, details: null, requestId: req.id } }),
});
module.exports = {
  general: make(60 * 1000, 300, 'Too many requests, please slow down'),
  login: make(15 * 60 * 1000, 20, 'Too many login attempts, try again in 15 minutes'),
};