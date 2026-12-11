// OpenAPI 3.0 spec generated from the SAME resource definitions the API validates with, so docs never drift.
const resources = require('../resources');
const { openApiBody, openApiRow } = require('../utils/fields');
const { tenantFields } = require('../routes/tenants');

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const errRef = (code) => ({ $ref: `#/components/responses/${code}` });
const ok = (schema, description = 'Success') => ({ description, content: { 'application/json': { schema } } });
const secured = [{ bearerAuth: [] }];
const listParams = [{ $ref: '#/components/parameters/Page' }, { $ref: '#/components/parameters/Limit' }, { $ref: '#/components/parameters/Order' }, { $ref: '#/components/parameters/Q' }];
const idParam = { $ref: '#/components/parameters/Id' };

function filterParams(r) {
  const typeMap = { string: { type: 'string' }, int: { type: 'integer' }, number: { type: 'number' }, money: { type: 'number', description: 'Rupees (₹)' }, date: { type: 'string', description: 'DD/MM/YYYY or YYYY-MM-DD' }, uuid: { type: 'string', format: 'uuid' } };
  const params = Object.entries(r.filters).map(([name, f]) => ({ name, in: 'query', schema: typeMap[f.type], description: `Filter on ${f.column}${f.op ? ` (${f.op})` : ''}` }));
  params.push({ name: 'sort', in: 'query', schema: { type: 'string', enum: r.sortable, default: 'created_at' } });
  return params;
}

function resourcePaths(r) {
  const T = cap(r.singular);
  const rolesNote = (a) => `Allowed roles: ${r.permissions[a].join(', ')}.`;
  const base = `/${r.path}`;
  return {
    [base]: {
      get: { tags: [r.tag], summary: `List ${r.path} (paginated)`, description: `Returns only your own branch's ${r.path}. ${rolesNote('list')}`, security: secured,
        parameters: [...listParams, ...filterParams(r)],
        responses: { 200: ok({ type: 'object', properties: { data: { type: 'array', items: { $ref: `#/components/schemas/${T}` } }, meta: { $ref: '#/components/schemas/PageMeta' }, links: { $ref: '#/components/schemas/PageLinks' } } }), 400: errRef(400), 401: errRef(401), 403: errRef(403), 429: errRef(429) } },
      post: { tags: [r.tag], summary: `Create ${r.singular}`, description: `The branch is taken from your token. Sending tenant_id is rejected with 400. ${rolesNote('create')}`, security: secured,
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: `#/components/schemas/${T}Input` } } } },
        responses: { 201: ok({ type: 'object', properties: { data: { $ref: `#/components/schemas/${T}` } } }, 'Created'), 400: errRef(400), 401: errRef(401), 403: errRef(403), 409: errRef(409), 422: errRef(422) } },
    },
    [`${base}/{id}`]: {
      get: { tags: [r.tag], summary: `Get ${r.singular} by id`, description: `Returns 404 if the record belongs to another branch. ${rolesNote('read')}`, security: secured, parameters: [idParam],
        responses: { 200: ok({ type: 'object', properties: { data: { $ref: `#/components/schemas/${T}` } } }), 400: errRef(400), 401: errRef(401), 403: errRef(403), 404: errRef(404) } },
      patch: { tags: [r.tag], summary: `Update ${r.singular} (partial)`, description: `Returns 404 if the record belongs to another branch. ${rolesNote('update')}`, security: secured, parameters: [idParam],
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: `#/components/schemas/${T}Update` } } } },
        responses: { 200: ok({ type: 'object', properties: { data: { $ref: `#/components/schemas/${T}` } } }), 400: errRef(400), 401: errRef(401), 403: errRef(403), 404: errRef(404), 422: errRef(422) } },
      delete: { tags: [r.tag], summary: `Delete ${r.singular}`, description: `Returns 409 if other records still reference it. ${rolesNote('delete')}`, security: secured, parameters: [idParam],
        responses: { 204: { description: 'Deleted' }, 400: errRef(400), 401: errRef(401), 403: errRef(403), 404: errRef(404), 409: errRef(409) } },
    },
  };
}

const userSchema = { type: 'object', properties: { id: { type: 'string', format: 'uuid' }, name: { type: 'string' }, email: { type: 'string', format: 'email' }, role: { type: 'string', enum: ['branch_admin', 'agent', 'viewer'] }, is_active: { type: 'boolean' }, created_at: { $ref: '#/components/schemas/Timestamp' }, updated_at: { $ref: '#/components/schemas/Timestamp' } } };
const tenantSchema = { type: 'object', properties: { id: { type: 'string', format: 'uuid' }, code: { type: 'string', example: 'VAD' }, name: { type: 'string' }, city: { type: 'string' }, state: { type: 'string' }, is_active: { type: 'boolean' }, created_at: { $ref: '#/components/schemas/Timestamp' }, updated_at: { $ref: '#/components/schemas/Timestamp' } } };
const wrap = (name) => ({ type: 'object', properties: { data: { $ref: `#/components/schemas/${name}` } } });
const page = (name) => ({ type: 'object', properties: { data: { type: 'array', items: { $ref: `#/components/schemas/${name}` } }, meta: { $ref: '#/components/schemas/PageMeta' }, links: { $ref: '#/components/schemas/PageLinks' } } });
const jsonBody = (name) => ({ required: true, content: { 'application/json': { schema: { $ref: `#/components/schemas/${name}` } } } });

function buildOpenApi() {
  const schemas = {
    Error: { type: 'object', properties: { error: { type: 'object', properties: { code: { type: 'string', example: 'VALIDATION_ERROR' }, message: { type: 'string' }, details: { nullable: true, description: 'Array of {field,message} for validation errors', type: 'array', items: { type: 'object', properties: { field: { type: 'string' }, message: { type: 'string' } } } }, requestId: { type: 'string', format: 'uuid' } } } } },
    Money: { type: 'object', description: 'All money is stored as integer paise and returned in Indian format', properties: { paise: { type: 'integer', example: 1250000000 }, rupees: { type: 'number', example: 12500000 }, display: { type: 'string', example: '₹1,25,00,000.00' }, short: { type: 'string', example: '₹1.25 Cr' } } },
    IndianDate: { type: 'object', description: 'Calendar date (IST)', properties: { iso: { type: 'string', example: '2026-12-11' }, display: { type: 'string', example: '11/12/2026' } } },
    Timestamp: { type: 'object', description: 'Instant in time shown in Indian Standard Time', properties: { iso: { type: 'string', format: 'date-time', example: '2026-12-11T10:15:30.000Z' }, display: { type: 'string', example: '11/12/2026, 03:45:30 PM IST' } } },
    PageMeta: { type: 'object', properties: { page: { type: 'integer' }, limit: { type: 'integer' }, total: { type: 'integer' }, total_pages: { type: 'integer' }, total_display: { type: 'string', example: '1,24,350' } } },
    PageLinks: { type: 'object', properties: { self: { type: 'string' }, first: { type: 'string' }, last: { type: 'string' }, prev: { type: 'string', nullable: true }, next: { type: 'string', nullable: true } } },
    LoginRequest: { type: 'object', required: ['email', 'password'], additionalProperties: false, properties: { email: { type: 'string', format: 'email', example: 'admin@vadodara.example.in' }, password: { type: 'string', example: 'Password@123' } } },
    RefreshRequest: { type: 'object', required: ['refresh_token'], properties: { refresh_token: { type: 'string' } } },
    TokenResponse: { type: 'object', properties: { token_type: { type: 'string', example: 'Bearer' }, access_token: { type: 'string' }, expires_in: { type: 'integer', example: 900 }, refresh_token: { type: 'string' }, user: { $ref: '#/components/schemas/Me' } } },
    Me: { type: 'object', properties: { id: { type: 'string', format: 'uuid' }, name: { type: 'string' }, email: { type: 'string' }, role: { type: 'string', enum: ['super_admin', 'branch_admin', 'agent', 'viewer'] }, tenant_id: { type: 'string', format: 'uuid', nullable: true }, branch: { type: 'object', nullable: true, properties: { code: { type: 'string' }, name: { type: 'string' } } } } },
    User: userSchema,
    UserInput: { type: 'object', additionalProperties: false, required: ['name', 'email', 'password', 'role'], properties: { name: { type: 'string' }, email: { type: 'string', format: 'email' }, password: { type: 'string', minLength: 8, maxLength: 72 }, role: { type: 'string', enum: ['branch_admin', 'agent', 'viewer'] } } },
    UserUpdate: { type: 'object', additionalProperties: false, properties: { name: { type: 'string' }, role: { type: 'string', enum: ['branch_admin', 'agent', 'viewer'] }, is_active: { type: 'boolean' }, password: { type: 'string', minLength: 8 } } },
    Branch: tenantSchema,
    BranchInput: openApiBody(tenantFields),
    BranchUpdate: { type: 'object', additionalProperties: false, properties: { name: { type: 'string' }, city: { type: 'string' }, state: { type: 'string' }, is_active: { type: 'boolean' } } },
    BranchAdminInput: { type: 'object', additionalProperties: false, required: ['name', 'email', 'password'], properties: { name: { type: 'string' }, email: { type: 'string', format: 'email' }, password: { type: 'string', minLength: 8 } } },
  };
  const paths = {
    '/auth/login': { post: { tags: ['Auth'], summary: 'Log in and get JWT + refresh token', requestBody: jsonBody('LoginRequest'), responses: { 200: ok({ $ref: '#/components/schemas/TokenResponse' }), 400: errRef(400), 401: errRef(401), 429: errRef(429) } } },
    '/auth/refresh': { post: { tags: ['Auth'], summary: 'Rotate refresh token (old one stops working)', requestBody: jsonBody('RefreshRequest'), responses: { 200: ok({ $ref: '#/components/schemas/TokenResponse' }), 400: errRef(400), 401: errRef(401) } } },
    '/auth/logout': { post: { tags: ['Auth'], summary: 'Revoke a refresh token', requestBody: jsonBody('RefreshRequest'), responses: { 204: { description: 'Logged out' }, 400: errRef(400) } } },
    '/auth/me': { get: { tags: ['Auth'], summary: 'Current user', security: secured, responses: { 200: ok(wrap('Me')), 401: errRef(401) } } },
    '/tenants': {
      get: { tags: ['Branches'], summary: 'List branches (super_admin only)', security: secured, parameters: listParams, responses: { 200: ok(page('Branch')), 401: errRef(401), 403: errRef(403) } },
      post: { tags: ['Branches'], summary: 'Create a branch (super_admin only)', security: secured, requestBody: jsonBody('BranchInput'), responses: { 201: ok(wrap('Branch'), 'Created'), 400: errRef(400), 401: errRef(401), 403: errRef(403), 409: errRef(409) } },
    },
    '/tenants/{id}': {
      get: { tags: ['Branches'], summary: 'Get a branch (super_admin only)', security: secured, parameters: [idParam], responses: { 200: ok(wrap('Branch')), 401: errRef(401), 403: errRef(403), 404: errRef(404) } },
      patch: { tags: ['Branches'], summary: 'Update / deactivate a branch (super_admin only)', security: secured, parameters: [idParam], requestBody: jsonBody('BranchUpdate'), responses: { 200: ok(wrap('Branch')), 400: errRef(400), 401: errRef(401), 403: errRef(403), 404: errRef(404) } },
    },
    '/tenants/{id}/users': { post: { tags: ['Branches'], summary: 'Create the branch_admin of a branch (super_admin only)', security: secured, parameters: [idParam], requestBody: jsonBody('BranchAdminInput'), responses: { 201: ok(wrap('User'), 'Created'), 400: errRef(400), 401: errRef(401), 403: errRef(403), 404: errRef(404), 409: errRef(409) } } },
    '/users': {
      get: { tags: ['Users'], summary: 'List staff of your branch (branch_admin only)', security: secured, parameters: [...listParams, { name: 'role', in: 'query', schema: { type: 'string' } }, { name: 'sort', in: 'query', schema: { type: 'string', enum: ['created_at', 'name', 'role'] } }], responses: { 200: ok(page('User')), 401: errRef(401), 403: errRef(403) } },
      post: { tags: ['Users'], summary: 'Create staff user in your branch (branch_admin only)', security: secured, requestBody: jsonBody('UserInput'), responses: { 201: ok(wrap('User'), 'Created'), 400: errRef(400), 401: errRef(401), 403: errRef(403), 409: errRef(409) } },
    },
    '/users/{id}': {
      get: { tags: ['Users'], summary: 'Get staff user (branch_admin only)', security: secured, parameters: [idParam], responses: { 200: ok(wrap('User')), 401: errRef(401), 403: errRef(403), 404: errRef(404) } },
      patch: { tags: ['Users'], summary: 'Update staff user (branch_admin only)', security: secured, parameters: [idParam], requestBody: jsonBody('UserUpdate'), responses: { 200: ok(wrap('User')), 400: errRef(400), 401: errRef(401), 403: errRef(403), 404: errRef(404) } },
      delete: { tags: ['Users'], summary: 'Deactivate staff user (branch_admin only)', security: secured, parameters: [idParam], responses: { 204: { description: 'Deactivated' }, 401: errRef(401), 403: errRef(403), 404: errRef(404) } },
    },
  };
  const tags = [{ name: 'Auth' }, { name: 'Branches', description: 'Platform admin (super_admin) only' }, { name: 'Users' }];
  for (const r of resources) {
    const T = cap(r.singular);
    schemas[`${T}Input`] = openApiBody(r.fields);
    schemas[`${T}Update`] = openApiBody(r.fields, { partial: true });
    schemas[T] = openApiRow(r.fields);
    Object.assign(paths, resourcePaths(r));
    tags.push({ name: r.tag });
  }
  const err = (description) => ({ description, content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } });
  return {
    openapi: '3.0.3',
    info: {
      title: 'Real Estate Multi-tenant REST API', version: '1.0.0',
      description: [
        'Property rental & resale agency API. Several branches share one database but can never see each other\'s data.',
        '',
        '**Tenant isolation:** the branch (tenant) comes only from the JWT. Every query filters on tenant_id and PostgreSQL Row-Level Security enforces it again. Another branch\'s record always looks like 404.',
        '',
        '**India locale:** money is entered in rupees and returned as `{paise, rupees, display: "₹1,25,00,000.00", short: "₹1.25 Cr"}`. Dates are entered as DD/MM/YYYY (or YYYY-MM-DD) and returned as `{iso, display}`. Timestamps are shown in IST.',
        '',
        '**Roles:** super_admin (manages branches only), branch_admin (full access in own branch), agent (read/create/update), viewer (read only).',
      ].join('\n'),
    },
    servers: [{ url: '/api/v1', description: 'This server' }],
    tags, paths,
    components: {
      securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
      parameters: {
        Id: { name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } },
        Page: { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1, default: 1 } },
        Limit: { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 } },
        Order: { name: 'order', in: 'query', schema: { type: 'string', enum: ['asc', 'desc'], default: 'desc' } },
        Q: { name: 'q', in: 'query', schema: { type: 'string', maxLength: 100 }, description: 'Text search' },
      },
      responses: { 400: err('Validation error'), 401: err('Missing/invalid/expired token'), 403: err('Role not allowed'), 404: err('Not found (also returned for other branches\' records)'), 409: err('Conflict (duplicate or still referenced)'), 422: err('Referenced record does not exist in your branch'), 429: err('Rate limited') },
      schemas,
    },
  };
}
module.exports = { buildOpenApi };