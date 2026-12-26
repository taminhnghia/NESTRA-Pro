# SMP 13 — Implementation Matrix (V2.3-RC1)

| Module / Capability | File(s) | Status | Verification |
| --- | --- | --- | --- |
| PostgreSQL Pool & Tx Manager | `shared/db/database.ts` | `IMPLEMENTED_AND_TESTED` | Interface tested via PGlite (`smp13RealBackend.test.ts`) |
| Ordered Migrations (`001`–`005`) | `database/migrations/*.sql`, `shared/db/migrator.ts` | `IMPLEMENTED_AND_TESTED` | Executed from empty DB + idempotent re-run on PGlite |
| Real JWT Auth & RBAC (`jose`) | `shared/auth/jwtAuth.ts`, `api/v1/auth.ts` | `IMPLEMENTED_AND_TESTED` | Valid/expired/wrong-aud/wrong-iss/tampered + cross-org 403 |
| Durable DB Rate Limit & Replay Guard | `shared/auth/jwtAuth.ts` | `IMPLEMENTED_AND_TESTED` | `rate_limit_buckets` + `replay_nonces` tested on PGlite |
| Business CRUD API (27 resources) | `shared/api/businessResourceRouter.ts`, `api/v1/resource.ts` | `IMPLEMENTED_AND_TESTED` | Spoofed `organization_id` blocked + pagination verified |
| Transaction Engine V4 (ACID) | `shared/services/TransactionEngineV4.ts` | `IMPLEMENTED_AND_TESTED` | Unique occupancy, deposit isolation, reversal, period lock, stock>=0 |
| PayOS Durable Payment Engine | `shared/services/PayOSPaymentEngine.ts`, `api/v1/payments/intents.ts`, `api/v1/webhooks/payos.ts` | `IMPLEMENTED_AND_TESTED` | Bad sig 401, mismatch 409, reconciled 200, retry duplicate 200 |
| NESTRA Connect V3 | `shared/services/ConnectV3Engine.ts`, `api/v1/connect/events.ts` | `IMPLEMENTED_AND_TESTED` | Replay 409, inbox/sync_logs/jobs, DLQ promotion |
| Secure Storage Engine | `shared/services/ObjectStorageEngine.ts` | `IMPLEMENTED_AND_TESTED` | Magic-byte check + `PRIVATE_SIGNED` + `storage_access_logs` |
| Notification Durable Outbox | `shared/services/NotificationProcessorV2.ts`, `api/v1/jobs.ts` | `IMPLEMENTED_AND_TESTED` | Preferences, retry → DLQ, CRON fail-closed |
| SaaS Commercial Server Engine | `shared/services/SaaSServerEngine.ts`, `api/v1/saas.ts` | `IMPLEMENTED_AND_TESTED` | DB plans (`monthly_price_vnd = NULL`), real `COUNT(*)` quotas |
| Real SQL BI Reporting | `shared/services/BIReportingEngine.ts`, `api/v1/bi.ts` | `IMPLEMENTED_AND_TESTED` | Reconciled against ledger; deposit excluded from revenue |
| Geo Provider Adapter (No Fabrication) | `shared/services/GeoProviderAdapter.ts` | `IMPLEMENTED_AND_TESTED` | Returns `NOT_CONFIGURED` cleanly without fake routes |
| Frontend Fail-Closed Repo Cutover | `src/repositories/production/ProductionRepository.ts` | `IMPLEMENTED_AND_TESTED` | Blocks demo fallback in STAGING/PRODUCTION |
| Service Setup Center V3 | `src/services/ServiceSetupRegistry.ts`, `AdminPortal.tsx` | `IMPLEMENTED_AND_TESTED` | Verified via Chromium `RT-06` |
| Live Supabase / PayOS / SMTP / Vercel | External cloud services | `CONFIGURATION_REQUIRED` / `LIVE_VERIFICATION_PENDING` | Zero credentials in container |
