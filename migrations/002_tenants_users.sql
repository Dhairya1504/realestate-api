CREATE TABLE tenants (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code        varchar(10)  NOT NULL UNIQUE,
  name        varchar(150) NOT NULL,
  city        varchar(100) NOT NULL,
  state       varchar(100) NOT NULL,
  is_active   boolean      NOT NULL DEFAULT true,
  created_at  timestamptz  NOT NULL DEFAULT now(),
  updated_at  timestamptz  NOT NULL DEFAULT now()
);

CREATE TABLE users (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id      uuid REFERENCES tenants(id) ON DELETE RESTRICT,
  name           varchar(120) NOT NULL,
  email          varchar(254) NOT NULL,
  password_hash  text         NOT NULL,
  role           varchar(20)  NOT NULL CHECK (role IN ('super_admin','branch_admin','agent','viewer')),
  is_active      boolean      NOT NULL DEFAULT true,
  created_at     timestamptz  NOT NULL DEFAULT now(),
  updated_at     timestamptz  NOT NULL DEFAULT now(),
  -- only the platform super admin may exist without a branch
  CONSTRAINT users_tenant_role_chk CHECK ((role = 'super_admin' AND tenant_id IS NULL) OR (role <> 'super_admin' AND tenant_id IS NOT NULL)),
  -- target for composite (tenant_id, id) foreign keys from business tables
  CONSTRAINT users_tenant_id_id_uq UNIQUE (tenant_id, id)
);
CREATE UNIQUE INDEX users_email_uq ON users (lower(email));
CREATE INDEX users_tenant_role_idx ON users (tenant_id, role);

CREATE TRIGGER tenants_updated BEFORE UPDATE ON tenants FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER users_updated   BEFORE UPDATE ON users   FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- migrate:down
DROP TABLE IF EXISTS users;
DROP TABLE IF EXISTS tenants;