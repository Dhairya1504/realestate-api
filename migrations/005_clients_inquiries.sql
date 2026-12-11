CREATE TABLE clients (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid         NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  full_name    varchar(150) NOT NULL,
  email        varchar(254),
  phone        char(10)     NOT NULL CHECK (phone ~ '^[6-9][0-9]{9}$'),   -- Indian mobile, stored without +91
  client_type  varchar(10)  NOT NULL CHECK (client_type IN ('buyer','tenant','owner','seller')),
  city         varchar(100),
  notes        text,
  created_at   timestamptz  NOT NULL DEFAULT now(),
  updated_at   timestamptz  NOT NULL DEFAULT now(),
  CONSTRAINT clients_tenant_id_id_uq UNIQUE (tenant_id, id),
  CONSTRAINT clients_tenant_phone_uq UNIQUE (tenant_id, phone)
);
CREATE INDEX clients_tenant_created_idx ON clients (tenant_id, created_at DESC);
CREATE INDEX clients_tenant_name_idx    ON clients (tenant_id, lower(full_name));

CREATE TABLE inquiries (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid        NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  client_id          uuid        NOT NULL,
  listing_id         uuid        NOT NULL,
  assigned_agent_id  uuid,
  message            text,
  status             varchar(20) NOT NULL DEFAULT 'new' CHECK (status IN ('new','contacted','visit_scheduled','closed')),
  visit_on           date,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT inquiries_tenant_id_id_uq UNIQUE (tenant_id, id),
  CONSTRAINT inquiries_client_fk  FOREIGN KEY (tenant_id, client_id)         REFERENCES clients  (tenant_id, id) ON DELETE RESTRICT,
  CONSTRAINT inquiries_listing_fk FOREIGN KEY (tenant_id, listing_id)        REFERENCES listings (tenant_id, id) ON DELETE RESTRICT,
  CONSTRAINT inquiries_agent_fk   FOREIGN KEY (tenant_id, assigned_agent_id) REFERENCES users    (tenant_id, id) ON DELETE RESTRICT
);
CREATE INDEX inquiries_tenant_created_idx ON inquiries (tenant_id, created_at DESC);
CREATE INDEX inquiries_tenant_status_idx  ON inquiries (tenant_id, status);
CREATE INDEX inquiries_tenant_client_idx  ON inquiries (tenant_id, client_id);
CREATE INDEX inquiries_tenant_listing_idx ON inquiries (tenant_id, listing_id);

CREATE TRIGGER clients_updated   BEFORE UPDATE ON clients   FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER inquiries_updated BEFORE UPDATE ON inquiries FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- migrate:down
DROP TABLE IF EXISTS inquiries;
DROP TABLE IF EXISTS clients;