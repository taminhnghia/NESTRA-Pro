# SMP 13 — Critical Source Audit (Resolving SMP 12 Findings)

| # | SMP 12 Critical Finding | Resolution in SMP 13 (V2.3-RC1) | Status |
| --- | --- | --- | --- |
| 1 | PayOS webhook acknowledged without persisting reconciliation | Replaced by `PayOSPaymentEngine.ts` (`payment_intents`, `webhook_inbox`, ACID `postPaymentAtomic`, `ledger_entries`, `notification_outbox`) | `RESOLVED_AND_TESTED` |
| 2 | `seenPayOSReferences` used in-memory `Set` | Replaced by PostgreSQL `UNIQUE (provider, external_event_id)` in `webhook_inbox` + `idempotency_keys` | `RESOLVED_AND_TESTED` |
| 3 | `seenConnectEventIds` used in-memory `Set` | Replaced by PostgreSQL `webhook_inbox` + `replay_nonces` + `connect_sync_logs` | `RESOLVED_AND_TESTED` |
| 4 | Rate limiting relied on process memory | Added `checkDurableRateLimit` backed by PostgreSQL `rate_limit_buckets` | `RESOLVED_AND_TESTED` |
| 5 | Connect ingestion did not persist events | Persists to `webhook_inbox`, `connect_sync_logs`, `background_jobs`, and `dead_letter_events` | `RESOLVED_AND_TESTED` |
| 6 | Migrations never executed against PostgreSQL | Executed `001`–`005` from empty DB on real `@electric-sql/pglite` (PG WASM); caught & fixed `$1::bigint` cast in `reversePaymentAtomic` | `RESOLVED_ISOLATED_PG` (live Supabase pending) |
| 7 | Real Supabase Auth / JWT incomplete | Implemented `jose` HS256/JWKS verification (`iss`/`aud`/`exp`/`sub`) + authoritative DB membership lookup | `RESOLVED_AND_TESTED` (live Supabase project pending) |
| 8 | Business CRUD APIs incomplete | Implemented `businessResourceRouter.ts` covering 27 paginated, filtered, RBAC-protected collections on `/api/v1/resource` | `RESOLVED_AND_TESTED` |
| 9 | Storage validation ≠ secure storage | Built `ObjectStorageEngine.ts` with magic-byte check, server-generated org-scoped paths, Supabase signed upload URL REST hook, `storage_access_logs` | `RESOLVED_ADAPTER` (live bucket pending) |
| 10 | Notification queue demo-only | Built `NotificationProcessorV2.ts` backed by PostgreSQL `notification_outbox`, preferences, retry → DLQ, and `/api/v1/jobs` CRON route | `RESOLVED_OUTBOX` (live SMTP/SMS pending) |
