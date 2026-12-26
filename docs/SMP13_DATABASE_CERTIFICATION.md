# SMP 13 — Database Certification Report

## Execution Environment
- **Engine Tested:** `@electric-sql/pglite` (real PostgreSQL WASM engine, isolated empty DB per test run)
- **Migrations Executed:** `001_core_multi_tenant.sql` → `002_financial_and_rental_engine.sql` → `003_operations_iot_minimart_connect.sql` → `004_rls_and_security_policies.sql` → `005_cloud_core_v2_durable_runtime.sql`
- **Live Cloud PostgreSQL / Supabase:** `LIVE_VERIFICATION_PENDING` (no external `DATABASE_URL` in container)

## Verified Database Checks
- **Empty DB Bootstrap (`001`–`005`):** `5/5 applied` cleanly inside transactions.
- **Idempotent Re-run:** `0 applied`, `5 skipped`, `schema_migrations` count = `5`.
- **Bug Caught & Fixed by Real Execution:** `reversePaymentAtomic` failed PostgreSQL strict type inference (`inconsistent types deduced for parameter $1`) until cast explicitly to `$1::bigint`.
- **Constraint Enforcement Verified:**
  - `smart_devices` rejects `CAMERA_META` in `ROOM` (`CHECK` violation).
  - `minimart_products` rejects `stock_qty < 0` (`CHECK` violation).
  - `contracts` blocks duplicate active occupancy via `idx_contracts_unique_active_room`.
  - `broker_commissions` blocks duplicate `(contract_id, broker_user_id)`.
  - `webhook_inbox` blocks duplicate `(provider, external_event_id)`.
  - `replay_nonces` blocks replayed signatures.
  - `accounting_periods` blocks postings after `LOCKED`.
- **Backup & Restore:** Runbook documented in `docs/BACKUP_RESTORE_RUNBOOK.md`; live Supabase PITR/restore drill pending staging provisioning.
