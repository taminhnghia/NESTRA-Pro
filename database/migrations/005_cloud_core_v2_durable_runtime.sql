-- NESTRA PRO V2.3 (SMP 13) — Migration 005: Cloud Core V2 Durable Runtime
-- Adds durable webhook inbox, payment intents, distributed rate limits, replay nonces,
-- background job queue, maintenance/visitors/minimart orders, owner settlements,
-- SaaS billing/usage, storage access logs, security events, and Connect V3 sync logs.
-- Zero demo seed records. Safe for clean production initialization and upgrades.

CREATE TABLE IF NOT EXISTS webhook_inbox (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider TEXT NOT NULL CHECK (provider IN ('PAYOS','NESTRA_CONNECT','N8N','NEXO_ERP','STORAGE_SCAN')),
  external_event_id TEXT NOT NULL,
  organization_id UUID REFERENCES organizations(id) ON DELETE RESTRICT,
  event_type TEXT,
  payload_hash TEXT NOT NULL,
  payload JSONB NOT NULL,
  signature_valid BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'RECEIVED' CHECK (status IN ('RECEIVED','PROCESSING','PROCESSED','DUPLICATE','FAILED','DLQ')),
  attempts INT NOT NULL DEFAULT 0,
  last_error TEXT,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  processed_at TIMESTAMPTZ,
  UNIQUE (provider, external_event_id)
);

CREATE TABLE IF NOT EXISTS payment_intents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE RESTRICT,
  provider TEXT NOT NULL DEFAULT 'PAYOS' CHECK (provider IN ('PAYOS','BANK_TRANSFER')),
  order_code BIGINT UNIQUE NOT NULL,
  amount_vnd BIGINT NOT NULL CHECK (amount_vnd > 0),
  currency CHAR(3) NOT NULL DEFAULT 'VND' CHECK (currency = 'VND'),
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','PAID','CANCELLED','EXPIRED','FAILED')),
  checkout_url TEXT,
  provider_link_id TEXT,
  provider_reference TEXT,
  idempotency_key TEXT UNIQUE NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS rate_limit_buckets (
  bucket_key TEXT PRIMARY KEY,
  window_start TIMESTAMPTZ NOT NULL,
  hit_count INT NOT NULL DEFAULT 0 CHECK (hit_count >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS replay_nonces (
  nonce_key TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS background_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES organizations(id) ON DELETE RESTRICT,
  job_type TEXT NOT NULL CHECK (job_type IN (
    'SEND_NOTIFICATION','DISPATCH_OUTBOX','RENT_REMINDER_SCAN','RECONCILE_CONNECT','EXPIRE_PAYMENT_INTENTS'
  )),
  dedupe_key TEXT UNIQUE,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','PROCESSING','COMPLETED','FAILED','DLQ')),
  attempts INT NOT NULL DEFAULT 0,
  max_attempts INT NOT NULL DEFAULT 3,
  run_after TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  locked_at TIMESTAMPTZ,
  locked_by TEXT,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS connect_credentials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  key_label TEXT NOT NULL,
  key_hash TEXT UNIQUE NOT NULL,
  scopes TEXT[] NOT NULL DEFAULT ARRAY['listings:sync','leads:ingest'],
  active BOOLEAN NOT NULL DEFAULT TRUE,
  last_used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS connect_sync_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  direction TEXT NOT NULL CHECK (direction IN ('INBOUND','OUTBOUND')),
  event_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('SYNCED','DUPLICATE','CONFLICT','FAILED','DLQ')),
  conflict_resolution TEXT,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS maintenance_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  building_id UUID NOT NULL REFERENCES buildings(id) ON DELETE RESTRICT,
  room_id UUID REFERENCES rooms(id) ON DELETE RESTRICT,
  reported_by UUID REFERENCES user_profiles(id),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'MEDIUM' CHECK (priority IN ('LOW','MEDIUM','HIGH','URGENT')),
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','IN_PROGRESS','RESOLVED','CLOSED','CANCELLED')),
  cost_vnd BIGINT NOT NULL DEFAULT 0 CHECK (cost_vnd >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS visitors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  building_id UUID NOT NULL REFERENCES buildings(id) ON DELETE RESTRICT,
  tenant_id UUID REFERENCES tenants(id) ON DELETE RESTRICT,
  visitor_name TEXT NOT NULL,
  visit_date DATE NOT NULL,
  purpose TEXT,
  status TEXT NOT NULL DEFAULT 'REGISTERED' CHECK (status IN ('REGISTERED','CHECKED_IN','CHECKED_OUT','CANCELLED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS minimart_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  tenant_id UUID REFERENCES tenants(id) ON DELETE RESTRICT,
  room_id UUID REFERENCES rooms(id) ON DELETE RESTRICT,
  order_code TEXT UNIQUE NOT NULL,
  total_vnd BIGINT NOT NULL CHECK (total_vnd >= 0),
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','RESERVED','FULFILLED','CANCELLED','REFUNDED')),
  idempotency_key TEXT UNIQUE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS minimart_order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  order_id UUID NOT NULL REFERENCES minimart_orders(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES minimart_products(id) ON DELETE RESTRICT,
  qty INT NOT NULL CHECK (qty > 0),
  unit_price_vnd BIGINT NOT NULL CHECK (unit_price_vnd >= 0),
  line_total_vnd BIGINT NOT NULL CHECK (line_total_vnd >= 0)
);

CREATE TABLE IF NOT EXISTS owner_settlements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  owner_user_id UUID NOT NULL REFERENCES user_profiles(id),
  building_id UUID NOT NULL REFERENCES buildings(id) ON DELETE RESTRICT,
  period CHAR(7) NOT NULL,
  gross_rent_collected_vnd BIGINT NOT NULL CHECK (gross_rent_collected_vnd >= 0),
  operating_expense_vnd BIGINT NOT NULL CHECK (operating_expense_vnd >= 0),
  management_fee_vnd BIGINT NOT NULL CHECK (management_fee_vnd >= 0),
  net_payable_vnd BIGINT NOT NULL,
  status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT','APPROVED','PAID','REVERSED')),
  idempotency_key TEXT UNIQUE NOT NULL,
  UNIQUE (organization_id, owner_user_id, building_id, period),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS subscription_invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  plan_code TEXT NOT NULL REFERENCES subscription_plans(code),
  period CHAR(7) NOT NULL,
  amount_vnd BIGINT CHECK (amount_vnd IS NULL OR amount_vnd >= 0), -- NULL until commercial pricing approved
  status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT','ISSUED','PAID','WAIVED','OVERDUE','CANCELLED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, period)
);

CREATE TABLE IF NOT EXISTS usage_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  metric_key TEXT NOT NULL CHECK (metric_key IN ('buildings','rooms','staff','storage_mb','api_calls')),
  quantity BIGINT NOT NULL CHECK (quantity >= 0),
  period CHAR(7) NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, metric_key, period)
);

CREATE TABLE IF NOT EXISTS storage_access_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  document_id UUID REFERENCES documents(id) ON DELETE SET NULL,
  actor_user_id UUID REFERENCES user_profiles(id),
  action TEXT NOT NULL CHECK (action IN ('UPLOAD_SIGNED','DOWNLOAD_SIGNED','DELETE','SCAN_RESULT','DENIED')),
  object_path TEXT NOT NULL,
  request_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS security_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES organizations(id) ON DELETE RESTRICT,
  actor_user_id UUID REFERENCES user_profiles(id),
  event_type TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('INFO','WARN','HIGH','CRITICAL')),
  request_id TEXT,
  source_ip TEXT,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notification_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  user_id UUID NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  channel TEXT NOT NULL CHECK (channel IN ('EMAIL','SMS','IN_APP','ZALO_OA')),
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, user_id, channel)
);

-- Indexes for high-frequency queues and dashboards
CREATE INDEX IF NOT EXISTS idx_webhook_inbox_status ON webhook_inbox(status, received_at);
CREATE INDEX IF NOT EXISTS idx_payment_intents_invoice ON payment_intents(invoice_id, status);
CREATE INDEX IF NOT EXISTS idx_bg_jobs_runnable ON background_jobs(status, run_after);
CREATE INDEX IF NOT EXISTS idx_maintenance_org_status ON maintenance_tickets(organization_id, status);
CREATE INDEX IF NOT EXISTS idx_security_events_created ON security_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_connect_sync_org ON connect_sync_logs(organization_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_replay_nonces_exp ON replay_nonces(expires_at);

-- Enable Row Level Security on every new tenant-scoped table
ALTER TABLE webhook_inbox ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_intents ENABLE ROW LEVEL SECURITY;
ALTER TABLE background_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE connect_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE connect_sync_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE maintenance_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE visitors ENABLE ROW LEVEL SECURITY;
ALTER TABLE minimart_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE minimart_order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE owner_settlements ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscription_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE usage_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE storage_access_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE security_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_preferences ENABLE ROW LEVEL SECURITY;

CREATE POLICY payment_intents_member_all ON payment_intents USING (public.is_org_member(organization_id));
CREATE POLICY connect_creds_admin_only ON connect_credentials USING (public.has_org_role(organization_id, ARRAY['org_owner','platform_admin']));
CREATE POLICY connect_sync_member_select ON connect_sync_logs FOR SELECT USING (public.is_org_member(organization_id));
CREATE POLICY maintenance_member_all ON maintenance_tickets USING (public.is_org_member(organization_id));
CREATE POLICY visitors_member_all ON visitors USING (public.is_org_member(organization_id));
CREATE POLICY minimart_orders_member_all ON minimart_orders USING (public.is_org_member(organization_id));
CREATE POLICY minimart_order_items_member_all ON minimart_order_items USING (public.is_org_member(organization_id));
CREATE POLICY owner_settlements_member_select ON owner_settlements FOR SELECT USING (public.is_org_member(organization_id));
CREATE POLICY sub_invoices_owner_select ON subscription_invoices FOR SELECT USING (public.has_org_role(organization_id, ARRAY['org_owner','accountant','platform_admin']));
CREATE POLICY usage_records_member_select ON usage_records FOR SELECT USING (public.is_org_member(organization_id));
CREATE POLICY storage_logs_admin_select ON storage_access_logs FOR SELECT USING (public.has_org_role(organization_id, ARRAY['org_owner','property_manager','platform_admin']));
CREATE POLICY security_events_admin_select ON security_events FOR SELECT
  USING (organization_id IS NOT NULL AND public.has_org_role(organization_id, ARRAY['org_owner','platform_admin']));
CREATE POLICY notif_prefs_self_all ON notification_preferences USING (user_id = auth.uid() AND public.is_org_member(organization_id));
CREATE POLICY webhook_inbox_admin_select ON webhook_inbox FOR SELECT
  USING (organization_id IS NOT NULL AND public.has_org_role(organization_id, ARRAY['org_owner','accountant','platform_admin']));
CREATE POLICY bg_jobs_admin_select ON background_jobs FOR SELECT
  USING (organization_id IS NOT NULL AND public.has_org_role(organization_id, ARRAY['org_owner','platform_admin']));

INSERT INTO schema_migrations (version) VALUES ('005_cloud_core_v2_durable_runtime') ON CONFLICT (version) DO NOTHING;
