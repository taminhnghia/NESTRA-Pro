# SMP 12 — Database Migration Guide (PostgreSQL / Supabase)

## Ordered Migration Files
Apply strictly in order against a fresh or staging PostgreSQL 15+ / Supabase database:

1. `database/migrations/001_core_multi_tenant.sql`
   - `schema_migrations`, `organizations`, `user_profiles`, `organization_memberships`
   - `properties`, `buildings`, `floors`, `rooms`, `beds`, `listings`, `tenants`
   - Soft-delete (`deleted_at`), optimistic concurrency (`revision`), zero demo records.
2. `database/migrations/002_financial_and_rental_engine.sql`
   - `accounting_periods`, `contracts` (unique active room occupancy partial index), `master_leases`
   - `deposits` (isolated from revenue), `invoices`, `payments`, `ledger_entries` (reversals), `broker_leads`, `broker_commissions`
   - Integer `BIGINT` VND only (no floating-point currency).
3. `database/migrations/003_operations_iot_minimart_connect.sql`
   - `utility_meters`, `meter_readings`, `smart_devices` (bans `CAMERA_META` in `ROOM`, zero raw biometrics)
   - `minimart_products` (`CHECK (stock_qty >= 0)`), `documents`, `notification_outbox`
   - `subscription_plans` (`monthly_price_vnd` nullable/configurable), `org_subscriptions`
   - `idempotency_keys`, `outbox_events`, `dead_letter_events`, `audit_logs`.
4. `database/migrations/004_rls_and_security_policies.sql`
   - Trusted helpers `is_org_member(org_id)` and `has_org_role(org_id, roles[])` querying `organization_memberships` + `auth.uid()`.
   - Row Level Security enabled across all 29 tenant tables (never trusts client-supplied `organization_id`).

## Cutover Steps (Pending Live Environment)
1. Provision staging PostgreSQL/Supabase instance.
2. Run migrations `001` → `004` inside a deployment pipeline (`psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f ...`).
3. Verify RLS isolation using two test users in separate organizations.
4. Keep `DEMO` IndexedDB backup exportable during pilot migration before switching runtime reads/writes.
5. Status in container: **SQL files audited statically; live DB execution is `LIVE_VERIFICATION_PENDING`.**
