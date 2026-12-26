# SMP 14 Implementation Matrix

| Gap | Resolution in V2.4-RC1 | Status |
|---|---|---|
| 1. `load()` returned `null` | Added typed `SupabaseProductionAdapter.loadPortfolio()` querying 10 PostgreSQL resources in parallel | DONE (Code + PGlite/Mock Verified) |
| 2. `save()` blob rejection | Replaced with explicit `executeCommand()` (`POST /api/v1/commands`) + resource CRUD | DONE |
| 3. Incomplete `ProductionApiClient` | Added `getResource`, `updateResource` (`PATCH` + `expectedRevision`), `deleteResource`, `executeCommand`, `createPaymentIntent`, `fetchBIReport`, `fetchSaaSStatus`, `fetchAuthSession`, `AbortSignal` | DONE |
| 4. Frontend `/auth` cutover | Added lazy-loaded `src/pages/public/AuthPage.tsx` (`/auth`) with Supabase Auth REST Sign In/Sign Up/Reset/Refresh, org selector, health panel, draft persistence | DONE (E2E `RT-10`) |
| 5. PayOS REST provider client | Implemented `createPayOSProviderLink`, `getPayOSProviderStatus`, `cancelPayOSProviderLink` (official headers + sorted HMAC, zero fake URLs) | DONE (Contract Tested) |
| 6. Scoped idempotency + conflict | Migration `006`, composite scoped key `(organization_id, domain, key)`, SHA-256 `request_hash` returning `409 IDEMPOTENCY_KEY_CONFLICT` | DONE (PGlite Verified) |
| 7. Webhook crash recovery | Full lease state machine (`RECEIVED|PROCESSING|PROCESSED|RETRY_PENDING|FAILED|DEAD_LETTER`), stale-lease reclaim, `409` active lease, payload hash check | DONE (PGlite Verified) |
| 8. Live Supabase / Vercel | Requires external credentials during one-time activation | LIVE_VERIFICATION_PENDING |
