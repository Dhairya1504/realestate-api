CREATE TABLE properties (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id      uuid         NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  title          varchar(200) NOT NULL,
  description    text,
  property_type  varchar(20)  NOT NULL CHECK (property_type IN ('apartment','house','villa','plot','commercial','office')),
  address_line   varchar(255) NOT NULL,
  locality       varchar(120),
  city           varchar(100) NOT NULL,
  state          varchar(100) NOT NULL,
  pincode        char(6)      NOT NULL CHECK (pincode ~ '^[1-9][0-9]{5}$'),
  bedrooms       smallint     CHECK (bedrooms BETWEEN 0 AND 50),
  bathrooms      smallint     CHECK (bathrooms BETWEEN 0 AND 50),
  area_sqft      numeric(10,2) CHECK (area_sqft > 0),
  status         varchar(20)  NOT NULL DEFAULT 'available' CHECK (status IN ('available','rented','sold','inactive')),
  created_at     timestamptz  NOT NULL DEFAULT now(),
  updated_at     timestamptz  NOT NULL DEFAULT now(),
  CONSTRAINT properties_tenant_id_id_uq UNIQUE (tenant_id, id)
);
CREATE INDEX properties_tenant_created_idx ON properties (tenant_id, created_at DESC);
CREATE INDEX properties_tenant_city_idx    ON properties (tenant_id, city);
CREATE INDEX properties_tenant_status_idx  ON properties (tenant_id, status);
CREATE INDEX properties_tenant_type_idx    ON properties (tenant_id, property_type);

CREATE TABLE listings (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id              uuid        NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  property_id            uuid        NOT NULL,
  agent_id               uuid,
  listing_type           varchar(10) NOT NULL CHECK (listing_type IN ('rent','sale')),
  price_paise            bigint      NOT NULL CHECK (price_paise > 0),         -- monthly rent or sale price, in paise
  security_deposit_paise bigint      CHECK (security_deposit_paise >= 0),
  status                 varchar(10) NOT NULL DEFAULT 'active' CHECK (status IN ('active','closed')),
  listed_on              date        NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Kolkata')::date,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT listings_tenant_id_id_uq UNIQUE (tenant_id, id),
  -- tenant-safe foreign keys: a listing can only point at a property/agent of the SAME branch
  CONSTRAINT listings_property_fk FOREIGN KEY (tenant_id, property_id) REFERENCES properties (tenant_id, id) ON DELETE RESTRICT,
  CONSTRAINT listings_agent_fk    FOREIGN KEY (tenant_id, agent_id)    REFERENCES users (tenant_id, id)      ON DELETE RESTRICT
);
CREATE INDEX listings_tenant_created_idx  ON listings (tenant_id, created_at DESC);
CREATE INDEX listings_tenant_type_idx     ON listings (tenant_id, listing_type, status);
CREATE INDEX listings_tenant_price_idx    ON listings (tenant_id, price_paise);
CREATE INDEX listings_tenant_property_idx ON listings (tenant_id, property_id);

CREATE TRIGGER properties_updated BEFORE UPDATE ON properties FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER listings_updated   BEFORE UPDATE ON listings   FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- migrate:down
DROP TABLE IF EXISTS listings;
DROP TABLE IF EXISTS properties;