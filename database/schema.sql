-- NESTRA PropTech SaaS — PostgreSQL / Supabase-ready Core Schema (v1.0.0)
-- Money fields use BIGINT (VND integer) — never floating point.

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE organizations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  org_type TEXT NOT NULL CHECK (org_type IN ('landlord', 'company', 'agency')),
  city TEXT NOT NULL,
  verified BOOLEAN NOT NULL DEFAULT FALSE,
  plan_id TEXT NOT NULL DEFAULT 'host-free',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE buildings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID NOT NULL REFERENCES organizations(id),
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  city TEXT NOT NULL,
  ward TEXT NOT NULL,
  legacy_area TEXT,
  street_address TEXT,
  lat DOUBLE PRECISION CHECK (lat IS NULL OR (lat >= -90 AND lat <= 90)),
  lng DOUBLE PRECISION CHECK (lng IS NULL OR (lng >= -180 AND lng <= 180)),
  location_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
  location_updated_at TIMESTAMPTZ,
  floors INT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE rooms (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  building_id UUID NOT NULL REFERENCES buildings(id),
  organization_id UUID NOT NULL REFERENCES organizations(id),
  code TEXT NOT NULL,
  floor INT NOT NULL,
  room_type TEXT NOT NULL,
  area_m2 NUMERIC(6,2) NOT NULL CHECK (area_m2 > 0),
  max_occupants INT NOT NULL DEFAULT 2 CHECK (max_occupants > 0),
  base_rent_vnd BIGINT NOT NULL CHECK (base_rent_vnd >= 0),
  deposit_vnd BIGINT NOT NULL CHECK (deposit_vnd >= 0),
  occupancy_status TEXT NOT NULL DEFAULT 'AVAILABLE'
    CHECK (occupancy_status IN ('AVAILABLE','AVAILABLE_SOON','RESERVED','OCCUPIED','MAINTENANCE','INACTIVE','UNCONFIRMED')),
  last_confirmed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (building_id, code)
);

CREATE TABLE listings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  room_id UUID NOT NULL REFERENCES rooms(id),
  organization_id UUID NOT NULL REFERENCES organizations(id),
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  is_sponsored BOOLEAN NOT NULL DEFAULT FALSE,
  location_source TEXT NOT NULL DEFAULT 'DEMO'
    CHECK (location_source IN ('DEMO','BUILDING_INHERITED','MANUAL_CONFIRMED','GEOCODED')),
  location_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
  location_updated_at TIMESTAMPTZ,
  published_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE tenants (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID NOT NULL REFERENCES organizations(id),
  full_name TEXT NOT NULL,
  email TEXT,
  phone_masked TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE contracts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code TEXT UNIQUE NOT NULL,
  organization_id UUID NOT NULL REFERENCES organizations(id),
  room_id UUID NOT NULL REFERENCES rooms(id),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  monthly_rent_vnd BIGINT NOT NULL CHECK (monthly_rent_vnd >= 0),
  deposit_vnd BIGINT NOT NULL CHECK (deposit_vnd >= 0),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('DRAFT','PENDING_REVIEW','PENDING_SIGNATURE','ACTIVE','EXPIRING_SOON','RENEWED','TERMINATED','EXPIRED','SETTLED')),
  CHECK (end_date > start_date)
);

CREATE TABLE invoices (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code TEXT UNIQUE NOT NULL,
  organization_id UUID NOT NULL REFERENCES organizations(id),
  contract_id UUID NOT NULL REFERENCES contracts(id),
  room_id UUID NOT NULL REFERENCES rooms(id),
  period CHAR(7) NOT NULL,
  due_date DATE NOT NULL,
  total_vnd BIGINT NOT NULL CHECK (total_vnd >= 0),
  paid_vnd BIGINT NOT NULL DEFAULT 0 CHECK (paid_vnd >= 0),
  status TEXT NOT NULL,
  UNIQUE (contract_id, period)
);

CREATE TABLE payments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  invoice_id UUID NOT NULL REFERENCES invoices(id),
  organization_id UUID NOT NULL REFERENCES organizations(id),
  amount_vnd BIGINT NOT NULL CHECK (amount_vnd > 0),
  method TEXT NOT NULL,
  order_reference TEXT,
  webhook_verified BOOLEAN NOT NULL DEFAULT FALSE,
  idempotency_key TEXT UNIQUE NOT NULL,
  paid_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE idempotency_keys (
  key TEXT PRIMARY KEY,
  organization_id UUID NOT NULL REFERENCES organizations(id),
  domain TEXT NOT NULL,
  response_hash TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE outbox_events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  event_id TEXT UNIQUE NOT NULL,
  idempotency_key TEXT UNIQUE NOT NULL,
  organization_id UUID NOT NULL REFERENCES organizations(id),
  aggregate_type TEXT NOT NULL,
  aggregate_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  schema_version TEXT NOT NULL DEFAULT '3.0.0',
  payload JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','PROCESSING','SENT','FAILED','DLQ')),
  attempts INT NOT NULL DEFAULT 0,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID REFERENCES organizations(id),
  actor TEXT NOT NULL,
  role TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT NOT NULL,
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Organization isolation & query performance indexes
CREATE INDEX idx_buildings_org ON buildings(organization_id);
CREATE INDEX idx_rooms_org_status ON rooms(organization_id, occupancy_status);
CREATE INDEX idx_listings_org_room ON listings(organization_id, room_id);
CREATE INDEX idx_contracts_org_status ON contracts(organization_id, status);
CREATE INDEX idx_invoices_org_status ON invoices(organization_id, status, due_date);
CREATE INDEX idx_payments_org_invoice ON payments(organization_id, invoice_id);
CREATE INDEX idx_outbox_status ON outbox_events(status, created_at);
CREATE INDEX idx_audit_org_time ON audit_logs(organization_id, created_at DESC);

-- Helper for JWT organization claim isolation (Supabase Auth)
CREATE OR REPLACE FUNCTION auth_org_id() RETURNS UUID AS $$
  SELECT NULLIF(current_setting('request.jwt.claims', true)::jsonb ->> 'organization_id', '')::UUID;
$$ LANGUAGE SQL STABLE;

-- Enable Row Level Security for strict multi-tenant isolation in production
ALTER TABLE buildings ENABLE ROW LEVEL SECURITY;
ALTER TABLE rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE contracts ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE idempotency_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE outbox_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Baseline tenant isolation policies (apply alongside role/membership table in production migrations)
CREATE POLICY buildings_org_isolation ON buildings USING (organization_id = auth_org_id());
CREATE POLICY rooms_org_isolation ON rooms USING (organization_id = auth_org_id());
CREATE POLICY tenants_org_isolation ON tenants USING (organization_id = auth_org_id());
CREATE POLICY contracts_org_isolation ON contracts USING (organization_id = auth_org_id());
CREATE POLICY invoices_org_isolation ON invoices USING (organization_id = auth_org_id());
CREATE POLICY payments_org_isolation ON payments USING (organization_id = auth_org_id());
CREATE POLICY idempotency_org_isolation ON idempotency_keys USING (organization_id = auth_org_id());
CREATE POLICY outbox_org_isolation ON outbox_events USING (organization_id = auth_org_id());
CREATE POLICY audit_org_isolation ON audit_logs USING (organization_id = auth_org_id());
