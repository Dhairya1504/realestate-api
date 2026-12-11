// A tiny field DSL. One definition drives: request validation (zod), DB column mapping,
// response formatting and the OpenAPI schema, so they can never drift apart.
const { z } = require('zod');
const india = require('./india');

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** DB column for an API field (money fields are stored as <name>_paise). */
const column = (name, def) => (def.type === 'money' ? `${name}_paise` : name);

function zodFor(def) {
  let s;
  switch (def.type) {
    case 'string': {
      s = z.string().trim().min(def.min ?? 1).max(def.max ?? 255);
      if (def.pattern) s = s.regex(def.pattern, def.patternMessage || 'Invalid format');
      break;
    }
    case 'text': s = z.string().trim().max(def.max ?? 5000); break;
    case 'email': s = z.string().trim().toLowerCase().email().max(254); break;
    case 'uuid': s = z.string().regex(UUID, 'Must be a valid UUID'); break;
    case 'enum': s = z.enum(def.values); break;
    case 'int': s = z.number().int(); if (def.min != null) s = s.min(def.min); if (def.max != null) s = s.max(def.max); break;
    case 'number': s = z.number().finite(); if (def.min != null) s = s.min(def.min); if (def.max != null) s = s.max(def.max); break;
    case 'money':
      s = z.number({ invalid_type_error: 'Amount must be a number in rupees' }).positive('Amount must be greater than 0').max(99999999999, 'Amount too large')
        .refine((v) => india.rupeesToPaise(v) !== null, 'Amount in rupees may have at most 2 decimal places')
        .transform((v) => india.rupeesToPaise(v));
      break;
    case 'date':
      s = z.string().transform((v, ctx) => {
        const iso = india.parseIndianDate(v);
        if (!iso) ctx.addIssue({ code: 'custom', message: 'Use DD/MM/YYYY (or YYYY-MM-DD) and a real calendar date' });
        return iso;
      });
      break;
    case 'phone':
      s = z.string().transform((v, ctx) => {
        const p = india.normalizePhone(v);
        if (!p) ctx.addIssue({ code: 'custom', message: 'Enter a valid 10-digit Indian mobile number (optionally with +91)' });
        return p;
      });
      break;
    default: throw new Error(`Unknown field type ${def.type}`);
  }
  if (def.nullable) s = s.nullable();
  return s;
}

/** Build a strict zod object (unknown keys such as tenant_id are rejected). */
function buildSchema(fields, { partial = false } = {}) {
  const shape = {};
  for (const [name, def] of Object.entries(fields)) {
    const base = zodFor(def);
    shape[name] = def.required && !partial ? base : base.optional();
  }
  return z.object(shape).strict();
}

/** OpenAPI 3.0 JSON schema for a request body. */
function jsonSchemaFor(def) {
  const base = {
    string: { type: 'string', minLength: def.min ?? 1, maxLength: def.max ?? 255 },
    text: { type: 'string', maxLength: def.max ?? 5000 },
    email: { type: 'string', format: 'email' },
    uuid: { type: 'string', format: 'uuid' },
    enum: { type: 'string', enum: def.values },
    int: { type: 'integer', ...(def.min != null && { minimum: def.min }), ...(def.max != null && { maximum: def.max }) },
    number: { type: 'number', ...(def.min != null && { minimum: def.min }) },
    money: { type: 'number', minimum: 0.01, description: 'Amount in rupees (₹), max 2 decimals. Stored as paise.', example: 12500000 },
    date: { type: 'string', description: 'DD/MM/YYYY or YYYY-MM-DD (IST calendar date)', example: '25/12/2026' },
    phone: { type: 'string', description: '10-digit Indian mobile, optional +91 prefix', example: '+91 98765 43210' },
  }[def.type];
  const out = { ...base };
  if (def.pattern) out.pattern = def.pattern.source;
  if (def.description) out.description = def.description;
  if (def.example !== undefined) out.example = def.example;
  if (def.nullable) out.nullable = true;
  return out;
}

function openApiBody(fields, { partial = false } = {}) {
  const properties = {};
  const required = [];
  for (const [name, def] of Object.entries(fields)) {
    properties[name] = jsonSchemaFor(def);
    if (def.required && !partial) required.push(name);
  }
  return { type: 'object', additionalProperties: false, properties, ...(required.length && { required }) };
}

/** OpenAPI schema of a response row: money/date/timestamp become formatted objects. */
function openApiRow(fields) {
  const properties = {
    id: { type: 'string', format: 'uuid' },
    created_at: { $ref: '#/components/schemas/Timestamp' },
    updated_at: { $ref: '#/components/schemas/Timestamp' },
  };
  for (const [name, def] of Object.entries(fields)) {
    if (def.type === 'money') properties[name] = { $ref: '#/components/schemas/Money' };
    else if (def.type === 'date') properties[name] = { $ref: '#/components/schemas/IndianDate' };
    else properties[name] = jsonSchemaFor(def);
    if (def.type === 'number' && def.display) properties[`${name}_display`] = { type: 'string', example: '1,250.5 sq ft' };
  }
  return { type: 'object', properties };
}

/** DB row -> API object (tenant_id hidden, money/date/timestamps formatted for India). */
function serializeRow(fields, row) {
  const out = { id: row.id };
  for (const [name, def] of Object.entries(fields)) {
    const v = row[column(name, def)];
    if (def.type === 'money') out[name] = india.money(v);
    else if (def.type === 'date') out[name] = india.dateValue(v);
    else out[name] = v === undefined ? null : v;
    if (def.type === 'number' && def.display && v != null) out[`${name}_display`] = `${india.formatNumber(v)} ${def.display}`;
  }
  out.created_at = india.timestampValue(row.created_at);
  out.updated_at = india.timestampValue(row.updated_at);
  return out;
}

module.exports = { column, buildSchema, openApiBody, openApiRow, serializeRow, zodFor, UUID };
