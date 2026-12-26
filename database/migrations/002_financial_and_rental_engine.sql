-- NESTRA PRO V2.2 (SMP 12) — Migration 002: Financial OS, Rental Business V4 & Broker Network
-- All monetary amounts stored as BIGINT (integer VND). Never floating point.
-- Refundable deposits are strictly separated from recognized revenue.

CREATE TABLE IF NOT EXISTS accounting_periods (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  period CHAR(7) NOT NULL, -- YYYY-MM
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','CLOSED','LOCKED')),
  closed_by UUID REFERENCES user_profiles(id),
  closed_at TIMESTAMPTZ,
  UNIQUE (organization_id, period)
);

CREATE TABLE IF NOT EXISTS contracts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  code TEXT UNIQUE NOT NULL,
  room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT,
  bed_id UUID REFERENCES beds(id) ON DELETE RESTRICT,
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  monthly_rent_vnd BIGINT NOT NULL CHECK (monthly_rent_vnd >= 0),
  deposit_vnd BIGINT NOT NULL CHECK (deposit_vnd >= 0),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  status TEXT NOT NULL CHECK (status IN (
    'DRAFT','PENDING_REVIEW','PENDING_SIGNATURE','ACTIVE','EXPIRING_SOON',
    'RENEWED','TERMINATED','EXPIRED','SETTLED'
  )),
  revision BIGINT NOT NULL DEFAULT 1,
  CHECK (end_date > start_date),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Prevent duplicate active occupancy on the same room
CREATE UNIQUE INDEX IF NOT EXISTS idx_contracts_unique_active_room
  ON contracts(room_id)
  WHERE bed_id IS NULL AND status IN ('ACTIVE','EXPIRING_SOON');

CREATE TABLE IF NOT EXISTS master_leases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  owner_user_id UUID REFERENCES user_profiles(id),
  building_id UUID NOT NULL REFERENCES buildings(id) ON DELETE RESTRICT,
  code TEXT UNIQUE NOT NULL,
  monthly_payable_vnd BIGINT NOT NULL CHECK (monthly_payable_vnd >= 0),
  owner_deposit_vnd BIGINT NOT NULL CHECK (owner_deposit_vnd >= 0),
  revenue_share_percent NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (revenue_share_percent >= 0 AND revenue_share_percent <= 100),
  management_fee_percent NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (management_fee_percent >= 0 AND management_fee_percent <= 100),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('DRAFT','ACTIVE','EXPIRING_SOON','TERMINATED','EXPIRED')),
  CHECK (end_date > start_date),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS deposits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  contract_id UUID NOT NULL REFERENCES contracts(id) ON DELETE RESTRICT,
  deposit_type TEXT NOT NULL CHECK (deposit_type IN ('TENANT_SECURITY','HOLDING_BOOKING','OWNER_MASTER_LEASE')),
  amount_vnd BIGINT NOT NULL CHECK (amount_vnd > 0),
  refunded_vnd BIGINT NOT NULL DEFAULT 0 CHECK (refunded_vnd >= 0),
  forfeited_vnd BIGINT NOT NULL DEFAULT 0 CHECK (forfeited_vnd >= 0),
  status TEXT NOT NULL CHECK (status IN ('HELD','PARTIALLY_REFUNDED','REFUNDED','CONVERTED_TO_CONTRACT','FORFEITED')),
  CHECK (refunded_vnd + forfeited_vnd <= amount_vnd),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  code TEXT UNIQUE NOT NULL,
  contract_id UUID NOT NULL REFERENCES contracts(id) ON DELETE RESTRICT,
  room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT,
  period CHAR(7) NOT NULL,
  due_date DATE NOT NULL,
  total_vnd BIGINT NOT NULL CHECK (total_vnd >= 0),
  paid_vnd BIGINT NOT NULL DEFAULT 0 CHECK (paid_vnd >= 0),
  discount_vnd BIGINT NOT NULL DEFAULT 0 CHECK (discount_vnd >= 0),
  status TEXT NOT NULL CHECK (status IN ('DRAFT','ISSUED','PARTIALLY_PAID','PAID','OVERDUE','CANCELLED','REVERSED')),
  revision BIGINT NOT NULL DEFAULT 1,
  CHECK (paid_vnd <= total_vnd),
  UNIQUE (contract_id, period),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE RESTRICT,
  amount_vnd BIGINT NOT NULL CHECK (amount_vnd > 0),
  currency CHAR(3) NOT NULL DEFAULT 'VND' CHECK (currency = 'VND'),
  provider TEXT NOT NULL CHECK (provider IN ('CASH','BANK_TRANSFER','PAYOS','MANUAL_ADJUSTMENT','REVERSAL')),
  order_code TEXT,
  provider_reference TEXT,
  webhook_verified BOOLEAN NOT NULL DEFAULT FALSE,
  idempotency_key TEXT UNIQUE NOT NULL,
  reversal_of_payment_id UUID REFERENCES payments(id),
  paid_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ledger_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  period CHAR(7) NOT NULL,
  entry_type TEXT NOT NULL CHECK (entry_type IN (
    'RENT_REVENUE','UTILITY_REVENUE','SERVICE_REVENUE','DEPOSIT_LIABILITY',
    'DEPOSIT_REFUND','OPERATING_EXPENSE','OWNER_PAYABLE','BROKER_COMMISSION','REVERSAL'
  )),
  debit_vnd BIGINT NOT NULL DEFAULT 0 CHECK (debit_vnd >= 0),
  credit_vnd BIGINT NOT NULL DEFAULT 0 CHECK (credit_vnd >= 0),
  reference_type TEXT NOT NULL,
  reference_id TEXT NOT NULL,
  reversal_of_entry_id UUID REFERENCES ledger_entries(id),
  idempotency_key TEXT UNIQUE NOT NULL,
  posted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS broker_leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  broker_user_id UUID NOT NULL REFERENCES user_profiles(id),
  contact_hash TEXT NOT NULL,
  target_room_id UUID REFERENCES rooms(id),
  status TEXT NOT NULL DEFAULT 'REGISTERED' CHECK (status IN ('REGISTERED','VIEWING','RESERVED','CONVERTED','EXPIRED','DISPUTED')),
  protected_until TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, contact_hash, target_room_id)
);

CREATE TABLE IF NOT EXISTS broker_commissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  contract_id UUID NOT NULL REFERENCES contracts(id) ON DELETE RESTRICT,
  broker_user_id UUID NOT NULL REFERENCES user_profiles(id),
  amount_vnd BIGINT NOT NULL CHECK (amount_vnd >= 0),
  policy_ref TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('ESTIMATED','ELIGIBLE','APPROVED','PAID','REVERSED','DISPUTED')),
  idempotency_key TEXT UNIQUE NOT NULL,
  UNIQUE (contract_id, broker_user_id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_invoices_org_due ON invoices(organization_id, status, due_date);
CREATE INDEX IF NOT EXISTS idx_payments_org_ref ON payments(organization_id, provider_reference);
CREATE INDEX IF NOT EXISTS idx_ledger_org_period ON ledger_entries(organization_id, period);
CREATE INDEX IF NOT EXISTS idx_broker_comm_org_status ON broker_commissions(organization_id, status);

INSERT INTO schema_migrations (version) VALUES ('002_financial_and_rental_engine') ON CONFLICT (version) DO NOTHING;
