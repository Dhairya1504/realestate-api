const jwt = require('jsonwebtoken');
const config = require('../config');
const { E } = require('../utils/errors');

/** Verifies the Bearer JWT. The tenant comes ONLY from here. */
function authenticate(req, _res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) return next(E.unauthorized('Missing or malformed Authorization header (expected: Bearer <token>)'));
  try {
    const p = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
    req.user = { id: p.sub, tenantId: p.tenant_id || null, role: p.role };
    return next();
  } catch (err) {
    return next(E.unauthorized(err.name === 'TokenExpiredError' ? 'Access token expired' : 'Invalid access token'));
  }
}

/** Role-based permission check. */
const authorize = (...roles) => (req, _res, next) =>
  (roles.includes(req.user.role) ? next() : next(E.forbidden(`Role '${req.user.role}' is not allowed to do this`)));

module.exports = { authenticate, authorize };