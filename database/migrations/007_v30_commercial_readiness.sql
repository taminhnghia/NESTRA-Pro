-- NESTRA PRO V3.0 (SMP15 + SMP16 Consolidated) — Migration 007: Reservations & Contract E-Signatures
-- Safe, additive, zero demo seed data. Compatible with PostgreSQL 15/16 & Supabase.

-- 1. Room reservations (hold/booking prior to contract move-in)
CREATE TABLE IF NOT EXISTS reservations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT,
  tenant_id UUID REFERENCES tenants(id) ON DELETE SET NULL,
  prospect_name TEXT NOT NULL,
  prospect_phone_masked TEXT,
  hold_deposit_vnd BIGINT NOT NULL DEFAULT 0 CHECK (hold_deposit_vnd >= 0),
  move_in_target_date DATE,
  expires_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','CONVERTED','CANCELLED','EXPIRED')),
  idempotency_key TEXT UNIQUE NOT NULL,
  created_by UUID REFERENCES user_profiles(id),
  revision BIGINT NOT NULL DEFAULT 1,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reservations_org_status
  ON reservations(organization_id, status) WHERE deleted_at IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_reservations_unique_active_room
  ON reservations(organization_id, room_id) WHERE status = 'ACTIVE' AND deleted_at IS NULL;

-- 2. Immutable contract e-signature evidence records
CREATE TABLE IF NOT EXISTS contract_signatures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  contract_id UUID NOT NULL REFERENCES contracts(id) ON DELETE RESTRICT,
  signer_user_id UUID REFERENCES user_profiles(id),
  signer_name TEXT NOT NULL,
  signer_role TEXT NOT NULL,
  signer_email TEXT,
  document_sha256 TEXT NOT NULL,
  ip_hash TEXT,
  method TEXT NOT NULL DEFAULT 'AUTHENTICATED_CONSENT' CHECK (method IN ('AUTHENTICATED_CONSENT','OTP_CONFIRMED','WET_INK_UPLOAD')),
  signed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (contract_id, signer_role, signer_email)
);

CREATE INDEX IF NOT EXISTS idx_contract_signatures_org_contract
  ON contract_signatures(organization_id, contract_id);

-- 3. Strict Row-Level Security policies (deny by default unless org membership matches)
ALTER TABLE reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE contract_signatures ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS reservations_org_member_select ON reservations;
CREATE POLICY reservations_org_member_select ON reservations
  FOR SELECT USING (public.is_org_member(organization_id));

DROP POLICY IF EXISTS reservations_org_ops_write ON reservations;
CREATE POLICY reservations_org_ops_write ON reservations
  FOR ALL USING (public.has_org_role(organization_id, ARRAY['org_owner','property_manager','building_manager','receptionist','platform_admin']));

DROP POLICY IF EXISTS contract_signatures_org_member_select ON contract_signatures;
CREATE POLICY contract_signatures_org_member_select ON contract_signatures
  FOR SELECT USING (public.is_org_member(organization_id));

DROP POLICY IF EXISTS contract_signatures_org_write ON contract_signatures;
CREATE POLICY contract_signatures_org_write ON contract_signatures
  FOR INSERT WITH CHECK (public.is_org_member(organization_id));

INSERT INTO schema_migrations (version) VALUES ('007_v30_commercial_readiness') ON CONFLICT (version) DO NOTHING;
