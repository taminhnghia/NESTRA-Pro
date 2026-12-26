# NESTRA PRO V3.0 — Database Migration Guide (`001`–`007`)

Authoritative ordered guide for PostgreSQL / Supabase migrations. This supersedes earlier docs that listed 4, 5, or 6 migrations.

## Ordered Migration Manifest
Registered in `shared/db/migrator.ts` (`MIGRATION_FILES`):

| # | File | Purpose |
| --- | --- | --- |
| 1 | `database/migrations/001_core_multi_tenant.sql` | Core orgs, memberships, properties, buildings, floors, rooms, beds, listings, tenants |
| 2 | `database/migrations/002_financial_and_rental_engine.sql` | Integer `BIGINT` VND ledger, contracts, deposits, invoices, payments, reversals |
| 3 | `database/migrations/003_operations_iot_minimart_connect.sql` | Utility meters/readings, Mini Mart, outbox, DLQ, Connect primitives |
| 4 | `database/migrations/004_rls_and_security_policies.sql` | Membership-based Row Level Security (`is_org_member` / `has_org_role`) |
| 5 | `database/migrations/005_cloud_core_v2_durable_runtime.sql` | `webhook_inbox`, `payment_intents`, rate limits, replay nonces, background jobs, maintenance, visitors, owner settlements, SaaS metering, security events + RLS |
| 6 | `database/migrations/006_smp14_recovery_and_commands.sql` | Webhook crash-recovery leases/retries, org-scoped `idempotency_keys` w/ `request_hash`, `payos_order_code_seq`, `organization_invitations` + RLS |
| 7 | `database/migrations/007_v30_commercial_readiness.sql` | `reservations` (partial unique active room hold, idempotency, soft-delete, RLS) and immutable `contract_signatures` (`document_sha256`, `ip_hash`, RLS) |

## Execution & Idempotency
- Apply strictly in numerical order `001` → `007` using the project migrator (`shared/db/migrator.ts`) or Supabase SQL Editor.
- Every migration is designed to be idempotent (`IF NOT EXISTS` / guarded constraints/policies).
- Re-running `001`–`007` was verified in `src/tests/integration/v30CustomerZero.test.ts` on isolated PostgreSQL (`@electric-sql/pglite`).

## Backward Compatibility
- Demo mode continues using browser **IndexedDB v4** (`APP_DB_VERSION = 4`, logical schema `3.0.0`). Existing demo data is preserved.
- `007_v30_commercial_readiness.sql` is purely additive (new tables + indexes + RLS policies) and does not alter or drop existing financial or rental records.

## Live Database Status
- **Local PGlite (`001`–`007`):** `PASS`
- **Hosted Supabase Production DB:** `PENDING` (run during one-time activation)
