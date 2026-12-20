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
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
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
  area_m2 NUMERIC(6,2) NOT NULL,
  max_occupants INT NOT NULL DEFAULT 2,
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
  monthly_rent_vnd BIGINT NOT NULL,
  deposit_vnd BIGINT NOT NULL,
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
  total_vnd BIGINT NOT NULL,
  paid_vnd BIGINT NOT NULL DEFAULT 0,
  status TEXT NOT NULL,
  UNIQUE (contract_id, period)
);

CREATE TABLE payments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  invoice_id UUID NOT NULL REFERENCES invoices(id),
  organization_id UUID NOT NULL REFERENCES organizations(id),
  amount_vnd BIGINT NOT NULL CHECK (amount_vnd > 0),
  method TEXT NOT NULL,
  idempotency_key TEXT UNIQUE NOT NULL,
  paid_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  actor TEXT NOT NULL,
  role TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable Row Level Security for multi-tenant isolation in production
ALTER TABLE buildings ENABLE ROW LEVEL SECURITY;
ALTER TABLE rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE contracts ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
