CREATE TABLE agreements (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid        NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  listing_id      uuid        NOT NULL,
  client_id       uuid        NOT NULL,
  agreement_type  varchar(10) NOT NULL CHECK (agreement_type IN ('rent','sale')),
  start_date      date        NOT NULL,
  end_date        date,
  amount_paise    bigint      NOT NULL CHECK (amount_paise > 0),
  status          varchar(10) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','active','completed','cancelled')),
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT agreements_dates_chk CHECK (end_date IS NULL OR end_date >= start_date),
  CONSTRAINT agreements_tenant_id_id_uq UNIQUE (tenant_id, id),
  CONSTRAINT agreements_listing_fk FOREIGN KEY (tenant_id, listing_id) REFERENCES listings (tenant_id, id) ON DELETE RESTRICT,
  CONSTRAINT agreements_client_fk  FOREIGN KEY (tenant_id, client_id)  REFERENCES clients  (tenant_id, id) ON DELETE RESTRICT
);
CREATE INDEX agreements_tenant_created_idx ON agreements (tenant_id, created_at DESC);
CREATE INDEX agreements_tenant_status_idx  ON agreements (tenant_id, status);
CREATE INDEX agreements_tenant_client_idx  ON agreements (tenant_id, client_id);

CREATE TABLE payments (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id      uuid        NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  agreement_id   uuid        NOT NULL,
  payment_type   varchar(20) NOT NULL CHECK (payment_type IN ('rent','deposit','token','installment','brokerage')),
  amount_paise   bigint      NOT NULL CHECK (amount_paise > 0),
  paid_on        date        NOT NULL,
  method         varchar(20) NOT NULL CHECK (method IN ('upi','bank_transfer','cheque','cash')),
  reference_no   varchar(60),
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT payments_tenant_id_id_uq UNIQUE (tenant_id, id),
  CONSTRAINT payments_agreement_fk FOREIGN KEY (tenant_id, agreement_id) REFERENCES agreements (tenant_id, id) ON DELETE RESTRICT
);
CREATE INDEX payments_tenant_created_idx   ON payments (tenant_id, created_at DESC);
CREATE INDEX payments_tenant_paid_on_idx   ON payments (tenant_id, paid_on DESC);
CREATE INDEX payments_tenant_agreement_idx ON payments (tenant_id, agreement_id);

CREATE TRIGGER agreements_updated BEFORE UPDATE ON agreements FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER payments_updated   BEFORE UPDATE ON payments   FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- migrate:down
DROP TABLE IF EXISTS payments;
DROP TABLE IF EXISTS agreements;