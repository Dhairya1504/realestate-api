const { ZodError } = require('zod');
const { ApiError } = require('../utils/errors');

const body = (req, status, code, message, details = null) => ({ status, body: { error: { code, message, details, requestId: req.id } } });

function translate(err, req) {
  if (err instanceof ApiError) return body(req, err.status, err.code, err.message, err.details || null);
  if (err instanceof ZodError) {
    return body(req, 400, 'VALIDATION_ERROR', 'Request validation failed',
      err.issues.map((i) => ({ field: i.path.join('.') || '(body)', message: i.message })));
  }
  if (err.type === 'entity.parse.failed') return body(req, 400, 'INVALID_JSON', 'Request body is not valid JSON');
  if (err.type === 'entity.too.large') return body(req, 413, 'PAYLOAD_TOO_LARGE', 'Request body too large');
  // PostgreSQL errors
  switch (err.code) {
    case '23503': {
      const stillUsed = /still referenced/i.test(err.detail || '');
      return stillUsed
        ? body(req, 409, 'CONFLICT', 'This record is referenced by other records and cannot be deleted')
        : body(req, 422, 'INVALID_REFERENCE', 'A referenced record does not exist in your branch');
    }
    case '23505': return body(req, 409, 'CONFLICT', 'A record with the same unique value already exists');
    case '23514': return body(req, 400, 'VALIDATION_ERROR', 'A value violates a database rule (check dates, amounts and formats)');
    case '22P02': case '22007': case '22008': return body(req, 400, 'VALIDATION_ERROR', 'A value has an invalid format');
    default: return null;
  }
}

// eslint-disable-next-line no-unused-vars
module.exports = (err, req, res, _next) => {
  const t = translate(err, req);
  if (t) return res.status(t.status).json(t.body);
  console.error(`[${req.id}]`, err); // never leak internals to the client
  return res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong on our side', details: null, requestId: req.id } });
};