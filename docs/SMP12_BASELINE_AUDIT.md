# SMP 12 — Baseline Audit (V2.1-RC1 → V2.2-RC1)

- **Reported Baseline Commit:** `4d714e4ced455709e995e7374e3bf11c07d01f40`
- **Target Release:** `2.2.0` (`V2.2-RC1` — Cloud Core, SaaS & Production Engineering)
- **Prior Verified State:** `2.1.0` (`V2.1-RC1`), Transaction Engine `V3.4` (`41` domains), Smart Map `V3.1`, Schema `3.0.0`, IndexedDB `v4`, `221/221` Vitest, `31/31` SMP11 Chromium E2E.

## Findings Addressed in SMP 12
1. **Shared serverless backend missing `/api/v1/*` contracts** → Added `/shared/cloudCore.ts`, `/shared/cloudHandlers.ts`, `/shared/storagePolicy.ts`, and 4 Vercel-compatible `/api/v1/*` routes mirrored identically in `server.ts`.
2. **Webhook signature verification was contract-level only** → Upgraded to real sorted-key HMAC-SHA256 for PayOS (`computePayOSSignature` / `verifyPayOSWebhookSignature`) and timestamped HMAC-SHA256 with replay protection for NESTRA Connect V2.
3. **Single SQL schema file lacked ordered migrations** → Added `database/migrations/001..004.sql` with clean multi-tenant hierarchy, `BIGINT` VND financial ledger, safety constraints, and membership-verified RLS.
4. **Hardcoded/ambiguous SaaS pricing & notification stubs** → Added `SaaSSubscriptionService.ts` (`monthlyPriceVnd: null`) and `NotificationQueueService.ts` (PII masking + DLQ).
5. **Service status ambiguity (`configured` mapped to `CONNECTED`)** → Enforced strict `NOT_CONFIGURED | DEMO_ONLY | CONFIGURED | CONNECTED | VERIFIED | ERROR` progression across `ServiceSetupRegistry.ts` V2, `shared/health.ts`, and `AdminPortal.tsx`.

## Environment Constraints
- No `.git` metadata, no GitHub Actions token, no Vercel CLI token, and no live Supabase/PayOS credentials in this container.
- Only headless Chromium is installed (`Firefox`/`WebKit` = `NOT_EXECUTED`).
- All external/commercial capabilities remain explicitly marked `CONFIGURATION_REQUIRED`, `MOCK_ONLY`, or `LIVE_VERIFICATION_PENDING`.
