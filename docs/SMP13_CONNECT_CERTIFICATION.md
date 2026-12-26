# SMP 13 — NESTRA Connect V3 Certification

- **Implementation:** `shared/services/ConnectV3Engine.ts`, `api/v1/connect/events.ts`
- **Authority Rule:** `NESTRA PRO` remains authoritative for operational room availability (`conflict_resolution = 'NESTRA_PRO_AUTHORITATIVE_AVAILABILITY'`).
- **Separate Marketplace Repo (`NESTRA`):** Untouched per directive.

## Verified Durable Processing (`SMP13-07` on `PGlite`)
- Raw body HMAC-SHA256 + Unix timestamp skew check (`<= 300s`).
- Durable `replay_nonces` table blocks replayed `(signature, timestamp)` with HTTP `409 REPLAY_DETECTED` even across process restarts.
- Validates destination `organization_id` exists in PostgreSQL before accepting events.
- Persists events to `webhook_inbox`, writes `connect_sync_logs`, enqueues `background_jobs` (`RECONCILE_CONNECT`).
- `recordConnectDeliveryFailure` increments retry attempts and routes exhausted events into `dead_letter_events` (`DLQ`).

## Pending Live Verification
- Cross-repository webhook activation between live `NESTRA` and `NESTRA-Pro` once `NESTRA_CONNECT_*` credentials are provisioned.
