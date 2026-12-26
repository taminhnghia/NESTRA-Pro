-- NESTRA PRO V2.2 (SMP 12) — Migration 001: Core Multi-Tenant & Property Hierarchy
-- Zero demo seed records. Safe for clean production initialization.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS schema_migrations (
  version TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  org_type TEXT NOT NULL CHECK (org_type IN (
    'landlord','property_management','building_operator','apartment_operator',
    'master_lease_operator','sublease_business','broker_agency','service_provider'
  )),
  city TEXT NOT NULL,
  timezone TEXT NOT NULL DEFAULT 'Asia/Ho_Chi_Minh',
  currency CHAR(3) NOT NULL DEFAULT 'VND',
  verified BOOLEAN NOT NULL DEFAULT FALSE,
  revision BIGINT NOT NULL DEFAULT 1,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_profiles (
  id UUID PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  phone_masked TEXT,
  mfa_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  last_sign_in_at TIMESTAMPTZ,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS organization_memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  user_id UUID NOT NULL REFERENCES user_profiles(id) ON DELETE RESTRICT,
  role TEXT NOT NULL CHECK (role IN (
    'org_owner','property_manager','building_manager','receptionist','accountant',
    'maintenance','sales_staff','broker','property_owner','rental_operator',
    'agency_owner','agency_manager','tenant','service_provider','platform_admin'
  )),
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('INVITED','ACTIVE','SUSPENDED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, user_id)
);

CREATE TABLE IF NOT EXISTS properties (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  owner_user_id UUID REFERENCES user_profiles(id),
  name TEXT NOT NULL,
  property_mode TEXT NOT NULL CHECK (property_mode IN ('DIRECT_OWNED','MANAGED','MASTER_LEASE','SUBLEASE')),
  city TEXT NOT NULL,
  ward TEXT NOT NULL,
  street_address TEXT,
  revision BIGINT NOT NULL DEFAULT 1,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS buildings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  property_id UUID REFERENCES properties(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  city TEXT NOT NULL,
  ward TEXT NOT NULL,
  street_address TEXT,
  lat DOUBLE PRECISION CHECK (lat IS NULL OR (lat >= -90 AND lat <= 90)),
  lng DOUBLE PRECISION CHECK (lng IS NULL OR (lng >= -180 AND lng <= 180)),
  location_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
  location_updated_at TIMESTAMPTZ,
  floors_count INT NOT NULL DEFAULT 1 CHECK (floors_count > 0),
  revision BIGINT NOT NULL DEFAULT 1,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS floors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  building_id UUID NOT NULL REFERENCES buildings(id) ON DELETE RESTRICT,
  floor_number INT NOT NULL,
  label TEXT NOT NULL,
  UNIQUE (building_id, floor_number)
);

CREATE TABLE IF NOT EXISTS rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  building_id UUID NOT NULL REFERENCES buildings(id) ON DELETE RESTRICT,
  floor_id UUID REFERENCES floors(id),
  code TEXT NOT NULL,
  floor_number INT NOT NULL,
  room_type TEXT NOT NULL,
  area_m2 NUMERIC(6,2) NOT NULL CHECK (area_m2 > 0),
  max_occupants INT NOT NULL DEFAULT 2 CHECK (max_occupants > 0),
  base_rent_vnd BIGINT NOT NULL CHECK (base_rent_vnd >= 0),
  deposit_vnd BIGINT NOT NULL CHECK (deposit_vnd >= 0),
  occupancy_status TEXT NOT NULL DEFAULT 'AVAILABLE' CHECK (occupancy_status IN (
    'AVAILABLE','AVAILABLE_SOON','RESERVED','OCCUPIED','MAINTENANCE','INACTIVE','UNCONFIRMED'
  )),
  last_confirmed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revision BIGINT NOT NULL DEFAULT 1,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (building_id, code)
);

CREATE TABLE IF NOT EXISTS beds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT,
  code TEXT NOT NULL,
  monthly_rent_vnd BIGINT NOT NULL CHECK (monthly_rent_vnd >= 0),
  status TEXT NOT NULL DEFAULT 'AVAILABLE' CHECK (status IN ('AVAILABLE','RESERVED','OCCUPIED','MAINTENANCE')),
  UNIQUE (room_id, code)
);

CREATE TABLE IF NOT EXISTS listings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT,
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  location_source TEXT NOT NULL DEFAULT 'BUILDING_INHERITED' CHECK (
    location_source IN ('DEMO','BUILDING_INHERITED','MANUAL_CONFIRMED','GEOCODED')
  ),
  location_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
  location_updated_at TIMESTAMPTZ,
  revision BIGINT NOT NULL DEFAULT 1,
  deleted_at TIMESTAMPTZ,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tenants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  user_id UUID REFERENCES user_profiles(id),
  full_name TEXT NOT NULL,
  email TEXT,
  phone_masked TEXT,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('LEAD','ACTIVE','FORMER','BLOCKED')),
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_memberships_user ON organization_memberships(user_id, status);
CREATE INDEX IF NOT EXISTS idx_properties_org ON properties(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_buildings_org ON buildings(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_rooms_org_status ON rooms(organization_id, occupancy_status) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_listings_org_pub ON listings(organization_id, is_published) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_tenants_org ON tenants(organization_id) WHERE deleted_at IS NULL;

INSERT INTO schema_migrations (version) VALUES ('001_core_multi_tenant') ON CONFLICT (version) DO NOTHING;
