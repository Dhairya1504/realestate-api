# Multi-tenant Real Estate REST API

A REST API for a property rental and resale agency. Several branches (tenants) share **one PostgreSQL database**, but a branch can **never see another branch's data**.

Built with Node.js, Express, PostgreSQL, JWT, Zod and OpenAPI 3.

## Features

- **Tenant isolation** enforced in three layers:
  1. `tenant_id` comes only from the signed JWT and is never read from the request body or query.
  2. Every repository query filters on `tenant_id`.
  3. PostgreSQL Row-Level Security (RLS) filters rows again at the database level.
- **JWT authentication** with access tokens, rotating refresh tokens and reuse detection.
- **Role-based permissions:** `super_admin`, `branch_admin`, `agent`, `viewer`.
- **Validation** on every request, **pagination**, filters, sorting and search.
- **Consistent error format** on every error.
- **OpenAPI 3 documentation** (Swagger UI at `/docs`) covering every endpoint.
- **India-locale aware:** ₹ with lakh/crore grouping, IST timestamps, DD/MM/YYYY dates.
- **88 automated tests**, including cross-tenant attack tests.

## Tech stack

| Area | Tool |
|---|---|
| Runtime | Node.js 18+ (20 LTS recommended) |
| Framework | Express |
| Database | PostgreSQL 14+ (migrations are plain SQL) |
| Auth | jsonwebtoken, bcryptjs |
| Validation | Zod |
| Docs | OpenAPI 3.0.3, swagger-ui-express |
| Tests | Jest, Supertest |

## Prerequisites

- Node.js 18 or newer: https://nodejs.org
- PostgreSQL 14 or newer (https://www.postgresql.org/download/) **or** Docker Desktop
- Git

## Setup

### 1. Clone and install
```bash
git clone https://github.com/YOUR-USERNAME/realestate-api.git
cd realestate-api
npm install
```

### 2. Configure environment
```bash
cp .env.example .env        # Windows PowerShell: copy .env.example .env
```
Open `.env` and set `DATABASE_URL` (and `TEST_DATABASE_URL`) to match your PostgreSQL password. Set `JWT_SECRET` to a long random string.

### 3. Start PostgreSQL

**Option A: Docker** (creates both databases automatically)
```bash
docker compose up -d
```

**Option B: Installed PostgreSQL**
```sql
CREATE DATABASE realestate;
CREATE DATABASE realestate_test;
```

The database user must be allowed to create roles, because the first migration creates the low-privilege `app_user` role. The default `postgres` user can.

### 4. Create tables and load sample data
```bash
npm run migrate
npm run seed
```

### 5. Run the API
```bash
npm run dev        # development (auto-restart)
npm start          # production
```

- API base URL: `http://localhost:3000/api/v1`
- Swagger UI: `http://localhost:3000/docs`
- OpenAPI JSON: `http://localhost:3000/openapi.json`
- Health check: `http://localhost:3000/health`

## Demo accounts

Password for every seeded user: `Password@123`

| Role | Email | Can do |
|---|---|---|
| super_admin | superadmin@realestate.example.in | Manage branches only (no branch data) |
| branch_admin | admin@vadodara.example.in | Everything inside the Vadodara branch |
| agent | agent@vadodara.example.in | Read, create and update; cannot delete |
| viewer | viewer@vadodara.example.in | Read only |

The same pattern works for `ahmedabad` and `mumbai`, e.g. `admin@ahmedabad.example.in`.

## Roles and permissions

| Action | super_admin | branch_admin | agent | viewer |
|---|:-:|:-:|:-:|:-:|
| Manage branches (`/tenants`) | ✅ | ❌ | ❌ | ❌ |
| Manage staff (`/users`) | ❌ | ✅ | ❌ | ❌ |
| Read business data | ❌ | ✅ | ✅ | ✅ |
| Create / update business data | ❌ | ✅ | ✅ | ❌ |
| Delete business data | ❌ | ✅ | ❌ | ❌ |

Business data means properties, listings, clients, inquiries, agreements and payments.

## API overview

All routes are under `/api/v1`. Full details and request/response examples are in Swagger UI (`/docs`) and `openapi.yaml`.

| Group | Endpoints |
|---|---|
| Auth | `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me` |
| Branches (super_admin) | `GET, POST /tenants`, `GET, PATCH /tenants/{id}`, `POST /tenants/{id}/users` |
| Users (branch_admin) | `GET, POST /users`, `GET, PATCH, DELETE /users/{id}` |
| Properties | `GET, POST /properties`, `GET, PATCH, DELETE /properties/{id}` |
| Listings | `GET, POST /listings`, `GET, PATCH, DELETE /listings/{id}` |
| Clients | `GET, POST /clients`, `GET, PATCH, DELETE /clients/{id}` |
| Inquiries | `GET, POST /inquiries`, `GET, PATCH, DELETE /inquiries/{id}` |
| Agreements | `GET, POST /agreements`, `GET, PATCH, DELETE /agreements/{id}` |
| Payments | `GET, POST /payments`, `GET, PATCH, DELETE /payments/{id}` |

### Query parameters for list endpoints

| Parameter | Meaning |
|---|---|
| `page`, `limit` | Pagination (default 1 and 20, max limit 100) |
| `sort`, `order` | Sort field and `asc` or `desc` |
| `q` | Text search |
| Resource filters | e.g. `city`, `property_type`, `status`, `listing_type`, `min_price`, `max_price` (rupees), `listed_from`, `listed_to` (dates) |

### Example

```bash
# 1. Log in
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@vadodara.example.in","password":"Password@123"}'

# 2. Use the access_token from the response
curl "http://localhost:3000/api/v1/listings?min_price=5000000&sort=price&order=asc" \
  -H "Authorization: Bearer <access_token>"
```

Paginated response shape:
```json
{
  "data": [ { "id": "…", "price": { "paise": 1250000000, "rupees": 12500000, "display": "₹1,25,00,000.00", "short": "₹1.25 Cr" } } ],
  "meta": { "page": 1, "limit": 20, "total": 3, "total_pages": 1, "total_display": "3" },
  "links": { "self": "…", "first": "…", "last": "…", "prev": null, "next": null }
}
```

## Error format

Every error uses the same shape:
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [ { "field": "pincode", "message": "Pincode must be 6 digits" } ],
    "requestId": "b7c1f1e2-…"
  }
}
```

| Status | Code |
|---|---|
| 400 | `VALIDATION_ERROR`, `INVALID_JSON` |
| 401 | `UNAUTHORIZED` |
| 403 | `FORBIDDEN` |
| 404 | `NOT_FOUND` (also returned for another branch's record) |
| 409 | `CONFLICT` |
| 422 | `INVALID_REFERENCE` (referenced record is not in your branch) |
| 429 | `RATE_LIMITED` |
| 500 | `INTERNAL_ERROR` |

## India-locale handling

| Item | Input | Output |
|---|---|---|
| Money | Rupees as a number, max 2 decimals (`12500000`) | `{ paise, rupees, display: "₹1,25,00,000.00", short: "₹1.25 Cr" }` |
| Dates | `DD/MM/YYYY` or `YYYY-MM-DD` (impossible dates like 31/02 are rejected) | `{ iso: "2026-12-11", display: "11/12/2026" }` |
| Timestamps | n/a (set by the server) | `{ iso, display: "11/12/2026, 03:45:30 PM IST" }` |
| Numbers | n/a | Indian grouping, e.g. `1,23,456.5 sq ft` and `total_display: "1,24,350"` |
| Phone | `+91 98765 43210`, `09876543210` or `9876543210` | Stored as 10 digits, must start with 6-9 |
| Pincode | 6 digits, not starting with 0 | Same |

Money is stored as integer **paise** (`BIGINT`), so there are no floating-point errors.

## How tenant isolation works

1. **Token:** the JWT carries `tenant_id` and `role`. The server reads the tenant only from there. A `tenant_id` in a request body is rejected with 400, and one in the query string is ignored.
2. **Query layer:** every statement in `src/repositories/tenantRepository.js` contains `WHERE tenant_id = $1`. Column and sort names come from a whitelist.
3. **Database layer (RLS):** each request runs in a transaction that switches to the low-privilege role `app_user` and sets `app.tenant_id`. Row-Level Security policies on every business table then allow only that tenant's rows. Even a query that forgets the `WHERE` clause returns only the caller's branch.
4. **Tenant-safe foreign keys:** foreign keys include `tenant_id`, so a listing cannot reference another branch's property or agent. The database rejects it, and the API returns 422.
5. **404 instead of 403:** another branch's record looks like it does not exist, so IDs cannot be probed.
6. **Least privilege:** `app_user` has no access to the `users` or `tenants` tables.

## Database schema

Migrations are in `migrations/` and applied in order.

| Table | Purpose |
|---|---|
| `tenants` | Branches |
| `users` | Staff with roles (`tenant_id` is null only for `super_admin`) |
| `refresh_tokens` | Hashed refresh tokens (rotation and revocation) |
| `properties` | Properties |
| `listings` | Rent or sale listings with price in paise |
| `clients` | Buyers, tenants, owners and sellers |
| `inquiries` | Client inquiries about listings |
| `agreements` | Rent or sale agreements |
| `payments` | Payments against agreements |

Every business table has composite indexes starting with `tenant_id`, for example `(tenant_id, created_at DESC)`, `(tenant_id, city)` and `(tenant_id, price_paise)`.

```bash
npm run migrate          # apply new migrations
npm run migrate:down     # roll back the last migration
npm run migrate:reset    # DROP everything and re-apply (development only!)
```

## Tests

```bash
npm test
```

The tests use the separate `realestate_test` database. It is wiped and re-seeded on each run, and your development data is never touched.

| Suite | What it proves |
|---|---|
| `isolation.test.js` | A branch cannot list, read, update or delete another branch's data. Forged `tenant_id` is rejected. Cross-branch references return 422. RLS blocks even unfiltered queries. |
| `auth.test.js` | Login, forged, expired and `alg:none` tokens, refresh rotation, theft detection, deactivated users |
| `rbac.test.js` | Permissions for each role |
| `api.test.js` | Validation, error format, pagination, filters, India formatting |
| `india.test.js` | Lakh/crore, IST and date helpers |

## API documentation

- Interactive: `http://localhost:3000/docs`
- File: [`openapi.yaml`](./openapi.yaml) (also `openapi.json`, which can be imported into Postman via **Import**)
- Regenerate after changes: `npm run docs:export`

The spec is generated from the same field definitions used for validation, so it cannot drift from the code.

## Project structure

```
migrations/            SQL migrations (schema, indexes, RLS)
scripts/               migrate, seed, export-openapi
src/
  app.js, server.js, config.js
  db/pool.js           pool + withTenant() (RLS transaction)
  resources/           one definition per business table
  repositories/        tenant-scoped data access
  routes/              auth, tenants, users, generic resource router
  middleware/          auth, error handler, rate limit, request id
  utils/               india.js, fields.js, pagination.js, errors.js
  services/tokens.js   JWT and refresh token logic
  docs/openapi.js      OpenAPI generator
tests/                 Jest + Supertest suites
```

## NPM scripts

| Script | Description |
|---|---|
| `npm run dev` | Start with auto-reload |
| `npm start` | Start the server |
| `npm run migrate` / `migrate:down` / `migrate:reset` | Database migrations |
| `npm run seed` | Load sample branches and data |
| `npm test` | Run all tests |
| `npm run docs:export` | Write `openapi.yaml` and `openapi.json` |
| `npm run lint` | Lint the code |

## Security notes

- Passwords are hashed with bcrypt, and login responses do not reveal whether an email exists.
- Refresh tokens are stored only as SHA-256 hashes. Reusing an old refresh token revokes all of that user's sessions.
- Rate limiting is on (300 requests/min per IP, 20 login attempts per 15 min). Helmet and CORS are enabled.
- Request bodies are limited to 100 KB, and unknown fields are rejected.
- Set a strong `JWT_SECRET` and a restrictive `CORS_ORIGIN` before deploying.

## Known limitations

- Access tokens (15 min) are not checked against the database on each request. A deactivated user's current token works until it expires, but their refresh tokens are revoked immediately.
- Delete is a hard delete for business data. A record that is still referenced returns 409.
- Sample data uses `example.in` addresses and is for demonstration only.

## License

For educational use.