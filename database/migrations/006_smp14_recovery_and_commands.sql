-- NESTRA PRO V2.4 (SMP 14) — Migration 006: Durable Recovery, Scoped Idempotency & Invitations
-- Safe, additive, zero demo seed data. Compatible with PostgreSQL 15/16 & Supabase.

-- 1. Upgrade webhook_inbox with crash-recovery lease, retry backoff, and DEAD_LETTER semantics
ALTER TABLE webhook_inbox
  DROP CONSTRAINT IF EXISTS webhook_inbox_status_check;

ALTER TABLE webhook_inbox
  ADD CONSTRAINT webhook_inbox_status_check
  CHECK (status IN ('RECEIVED','PROCESSING','PROCESSED','RETRY_PENDING','FAILED','DEAD_LETTER','DLQ','DUPLICATE'));

ALTER TABLE webhook_inbox
  ADD COLUMN IF NOT EXISTS worker_id TEXT,
  ADD COLUMN IF NOT EXISTS locked_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS lease_expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS next_retry_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS max_attempts INT NOT NULL DEFAULT 5;

CREATE INDEX IF NOT EXISTS idx_webhook_inbox_recoverable
  ON webhook_inbox(status, lease_expires_at, next_retry_at);

-- 2. Upgrade idempotency_keys with org+domain+key scoping and SHA-256 request payload fingerprinting
ALTER TABLE idempotency_keys
  ADD COLUMN IF NOT EXISTS request_hash TEXT,
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'COMPLETED',
  ADD COLUMN IF NOT EXISTS response_json JSONB;

CREATE UNIQUE INDEX IF NOT EXISTS idx_idempotency_org_domain_key
  ON idempotency_keys(organization_id, domain, key);

-- 3. Upgrade payment_intents with request fingerprint, QR payload, provider status & org-scoped idempotency
ALTER TABLE payment_intents
  ADD COLUMN IF NOT EXISTS request_hash TEXT,
  ADD COLUMN IF NOT EXISTS qr_code TEXT,
  ADD COLUMN IF NOT EXISTS provider_status TEXT NOT NULL DEFAULT 'LIVE_DISABLED',
  ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ;

CREATE UNIQUE INDEX IF NOT EXISTS idx_payment_intents_org_idem
  ON payment_intents(organization_id, idempotency_key);

-- 4. Durable numeric sequence for PayOS order_code allocation (collision-free across serverless instances)
CREATE SEQUENCE IF NOT EXISTS payos_order_code_seq START WITH 10000001 INCREMENT BY 1 NO MAXVALUE CACHE 1;

-- 5. Organization member invitations table with strict RLS
CREATE TABLE IF NOT EXISTS organization_invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  email TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN (
    'org_owner','property_manager','building_manager','receptionist','accountant',
    'maintenance','sales_staff','broker','property_owner','rental_operator',
    'agency_owner','agency_manager','tenant','service_provider'
  )),
  token_hash TEXT UNIQUE NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','ACCEPTED','EXPIRED','REVOKED')),
  invited_by UUID REFERENCES user_profiles(id),
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, email)
);

CREATE INDEX IF NOT EXISTS idx_org_invitations_org_status
  ON organization_invitations(organization_id, status);

ALTER TABLE organization_invitations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS org_invitations_admin_all ON organization_invitations;
CREATE POLICY org_invitations_admin_all ON organization_invitations
  USING (public.has_org_role(organization_id, ARRAY['org_owner','platform_admin']));

INSERT INTO schema_migrations (version) VALUES ('006_smp14_recovery_and_commands') ON CONFLICT (version) DO NOTHING;
