# SMP 14 Database Certification

- **Migrations:** 6 ordered SQL migrations (`001`–`006`), tracked in `schema_migrations`.
- **New Migration `006_smp14_recovery_and_commands.sql`:**
  - `webhook_inbox` crash-recovery state check + lease/retry columns (`worker_id`, `locked_at`, `lease_expires_at`, `next_retry_at`, `max_attempts`) + recovery index.
  - `idempotency_keys` request fingerprint (`request_hash`, `status`, `response_json`) + unique index `(organization_id, domain, key)`.
  - `payment_intents` fingerprint (`request_hash`, `qr_code`, `provider_status`, `cancelled_at`) + unique `(organization_id, idempotency_key)`.
  - `payos_order_code_seq` durable numeric sequence.
  - `organization_invitations` table with strict RLS (`org_owner`, `platform_admin`).
- **Verification Engine:** Real PostgreSQL WASM (`@electric-sql/pglite`) executed `001`–`006` cleanly and idempotently (rerun: `applied=0`, `skipped=6`, `schema_migrations=6`).
- **Live Status:** Native PostgreSQL / live Supabase project verification remains **LIVE_VERIFICATION_PENDING**.
