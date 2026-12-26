# SMP 12 — Implementation Matrix (V2.2-RC1)

| Capability | Primary Artifact(s) | Classification | Notes |
| --- | --- | --- | --- |
| Cloud Core envelope, request ID, redaction, rate limiter | `shared/cloudCore.ts` | `IMPLEMENTED_AND_TESTED` | Unit/integration tested in `smp12CloudCore.test.ts` |
| Health API contract (`GET /api/health`) | `shared/health.ts`, `api/health.ts`, `server.ts` | `IMPLEMENTED_AND_TESTED` | Verified via Vitest & Chromium `RT-01` |
| Admin Diagnostics (`GET /api/v1/diagnostics`) | `api/v1/diagnostics.ts`, `shared/cloudHandlers.ts` | `IMPLEMENTED_AND_TESTED` | Fail-closed (`503`/`401`); live token `CONFIGURATION_REQUIRED` |
| PayOS Webhook (`POST /api/v1/webhooks/payos`) | `api/v1/webhooks/payos.ts`, `shared/cloudCore.ts` | `IMPLEMENTED_AND_TESTED` | Official sorted-key HMAC-SHA256 verified; live PayOS `CONFIGURATION_REQUIRED` |
| NESTRA Connect V2 Event Ingestion | `api/v1/connect/events.ts`, `shared/cloudCore.ts` | `IMPLEMENTED_AND_TESTED` | HMAC + replay window + Zod DTO; live marketplace `MOCK_ONLY` |
| Storage Upload Policy Validator | `shared/storagePolicy.ts`, `api/v1/storage/validate-upload.ts` | `IMPLEMENTED_AND_TESTED` | Verified via Vitest & Chromium `RT-08`; live bucket `CONFIGURATION_REQUIRED` |
| Multi-tenant SQL Migrations (`001`–`004`) | `database/migrations/001..004.sql` | `IMPLEMENTED_NOT_TESTED` | Static structure verified by Vitest; execution against live Postgres `LIVE_VERIFICATION_PENDING` |
| SaaS Subscription & Quotas | `src/services/SaaSSubscriptionService.ts` | `IMPLEMENTED_AND_TESTED` | Prices intentionally `null`; live billing `CONFIGURATION_REQUIRED` |
| Notification Outbox & PII Masking | `src/services/NotificationQueueService.ts` | `DEMO_ONLY` | Preview-only local outbox; live SMTP/SMS `CONFIGURATION_REQUIRED` |
| Service Setup Center V2 (13 services) | `src/services/ServiceSetupRegistry.ts`, `AdminPortal.tsx` | `IMPLEMENTED_AND_TESTED` | Verified via Vitest & Chromium `RT-06` |
| Transaction Engine V3.4 (41 domains) | `src/services/TransactionPolicyRegistry.ts` | `IMPLEMENTED_AND_TESTED` | Preserved intact from V2.1 |
| Smart Map V3.1 (OSM/HOT/Esri failover) | `useLeafletMap.ts`, `MapPage.tsx`, `LocationPickerModal.tsx` | `IMPLEMENTED_AND_TESTED` | Chromium `MAP-01..20` (`16/16 PASS` incl. live OSM `MAP-04`) |
| Live Vercel Production Deployment | `vercel.json`, `api/**/*.ts` | `LIVE_VERIFICATION_PENDING` | No Vercel CLI token in container |
| Live GitHub Actions CI | `.github/workflows/ci.yml` | `BLOCKED` | No `.git`/GitHub token in container (`EXTERNAL_CI_PENDING`) |
