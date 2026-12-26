# SMP 14 Baseline Audit (V2.3.0 → V2.4-RC1)

- **Baseline:** NESTRA PRO `V2.3.0` (`V2.3-RC1`, Cloud Core `2.0.0`, Transaction Engine `V4.0`, Smart Map `V3.2`, 5 SQL migrations `001`–`005`, 11 Vercel functions, `240/240` Vitest, `33/33` Chromium E2E).
- **8 Confirmed SMP 13 Gaps:**
  1. `SupabaseProductionAdapter.load()` verified auth and returned `null`.
  2. `SupabaseProductionAdapter.save()` threw without replacement command/CRUD workflows.
  3. `ProductionApiClient` lacked `GET /:id`, `PATCH` (optimistic `expectedRevision`), `DELETE` (soft-archive), `executeCommand`, `createPaymentIntent`, BI, SaaS, and `AbortSignal`.
  4. Frontend lacked a dedicated `/auth` production cutover UI.
  5. `PayOSPaymentEngine` lacked real PayOS v2 REST provider client methods.
  6. Idempotency keys were not scoped by `(organization_id, domain, key)` with SHA-256 `request_hash` conflict detection.
  7. `webhook_inbox` did not reclaim `FAILED` or stale `PROCESSING` leases or enforce `DEAD_LETTER`.
  8. Live Supabase / native PostgreSQL / live Vercel remain `LIVE_VERIFICATION_PENDING` (no external credentials provisioned in code-first stage).
