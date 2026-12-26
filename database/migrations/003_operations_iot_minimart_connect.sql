-- NESTRA PRO V2.2 (SMP 12) — Migration 003: Operations, IoT, Mini Mart, Storage, Notifications, SaaS & Connect V2
-- Security rule: ZERO raw biometric templates stored anywhere in this database.

CREATE TABLE IF NOT EXISTS utility_meters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT,
  meter_type TEXT NOT NULL CHECK (meter_type IN ('ELECTRICITY','WATER')),
  serial_number TEXT NOT NULL,
  last_reading NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (last_reading >= 0),
  UNIQUE (organization_id, serial_number)
);

CREATE TABLE IF NOT EXISTS meter_readings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  meter_id UUID NOT NULL REFERENCES utility_meters(id) ON DELETE RESTRICT,
  period CHAR(7) NOT NULL,
  previous_value NUMERIC(12,2) NOT NULL CHECK (previous_value >= 0),
  current_value NUMERIC(12,2) NOT NULL CHECK (current_value >= previous_value),
  recorded_by UUID REFERENCES user_profiles(id),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (meter_id, period)
);

CREATE TABLE IF NOT EXISTS smart_devices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  building_id UUID NOT NULL REFERENCES buildings(id) ON DELETE RESTRICT,
  room_id UUID REFERENCES rooms(id),
  device_code TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('SMART_LOCK','QR_READER','RFID','ELECTRIC_METER','WATER_METER','PARKING','INTERCOM','CAMERA_META')),
  zone TEXT NOT NULL CHECK (zone IN ('GATE','LOBBY','CORRIDOR','PARKING','ROOM')),
  credential_ref_only TEXT, -- opaque external ref only; never raw biometric data
  status TEXT NOT NULL DEFAULT 'ONLINE' CHECK (status IN ('ONLINE','OFFLINE','MAINTENANCE','DISABLED')),
  UNIQUE (organization_id, device_code),
  CHECK (NOT (category = 'CAMERA_META' AND zone = 'ROOM'))
);

CREATE TABLE IF NOT EXISTS minimart_products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  sku TEXT NOT NULL,
  name TEXT NOT NULL,
  cost_price_vnd BIGINT NOT NULL CHECK (cost_price_vnd >= 0),
  sale_price_vnd BIGINT NOT NULL CHECK (sale_price_vnd >= 0),
  stock_qty INT NOT NULL DEFAULT 0 CHECK (stock_qty >= 0), -- strictly prevents negative stock
  active BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (organization_id, sku)
);

CREATE TABLE IF NOT EXISTS documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  category TEXT NOT NULL CHECK (category IN (
    'property_image','room_image','contract_document','identity_document',
    'receipt','invoice','maintenance_image','asset_document'
  )),
  bucket_visibility TEXT NOT NULL CHECK (bucket_visibility IN ('PUBLIC_CDN','PRIVATE_SIGNED')),
  object_path TEXT UNIQUE NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes BIGINT NOT NULL CHECK (size_bytes > 0),
  uploaded_by UUID REFERENCES user_profiles(id),
  malware_scan_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (malware_scan_status IN ('PENDING','CLEAN','QUARANTINED')),
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notification_outbox (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  channel TEXT NOT NULL CHECK (channel IN ('EMAIL','SMS','IN_APP','ZALO_OA')),
  template_code TEXT NOT NULL,
  recipient_masked TEXT NOT NULL,
  payload JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','SENT','FAILED','DLQ')),
  attempts INT NOT NULL DEFAULT 0,
  idempotency_key TEXT UNIQUE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS subscription_plans (
  code TEXT PRIMARY KEY CHECK (code IN ('starter','professional','business','enterprise')),
  display_name TEXT NOT NULL,
  monthly_price_vnd BIGINT CHECK (monthly_price_vnd IS NULL OR monthly_price_vnd >= 0), -- NULL = configurable/contact sales
  max_buildings INT,
  max_rooms INT,
  max_staff INT,
  max_storage_mb INT,
  entitlements JSONB NOT NULL DEFAULT '{}'::jsonb,
  active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS org_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID UNIQUE NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  plan_code TEXT NOT NULL REFERENCES subscription_plans(code),
  status TEXT NOT NULL CHECK (status IN ('TRIALING','ACTIVE','PAST_DUE','CANCELLED')),
  trial_ends_at TIMESTAMPTZ,
  current_period_end TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS idempotency_keys (
  key TEXT PRIMARY KEY,
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  domain TEXT NOT NULL,
  response_hash TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS outbox_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id TEXT UNIQUE NOT NULL,
  idempotency_key TEXT UNIQUE NOT NULL,
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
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

CREATE TABLE IF NOT EXISTS dead_letter_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_event_id TEXT NOT NULL,
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  channel TEXT NOT NULL,
  error_message TEXT NOT NULL,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES organizations(id) ON DELETE RESTRICT,
  actor_user_id UUID REFERENCES user_profiles(id),
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT NOT NULL,
  reason TEXT,
  request_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_outbox_pending ON outbox_events(status, created_at);
CREATE INDEX IF NOT EXISTS idx_notif_outbox_pending ON notification_outbox(status, created_at);
CREATE INDEX IF NOT EXISTS idx_documents_org_cat ON documents(organization_id, category) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_audit_org_created ON audit_logs(organization_id, created_at DESC);

INSERT INTO schema_migrations (version) VALUES ('003_operations_iot_minimart_connect') ON CONFLICT (version) DO NOTHING;
