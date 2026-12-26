# SMP 12 — Security Report (V2.2-RC1)

## Controls Implemented & Tested
- **Zero Secrets in Client Bundle:** Verified via automated secret scan (`DIST_SECRET_SCAN_CLEAN`). No `VITE_` prefix is allowed on secret/service-role/checksum keys.
- **Fail-Closed Server Routes:** `/api/v1/diagnostics`, `/api/v1/webhooks/payos`, and `/api/v1/connect/events` return HTTP `503` when server credentials are absent.
- **Cryptographic Webhook Integrity:** Timing-safe hex comparison (`crypto.timingSafeEqual`) for PayOS sorted-key HMAC-SHA256, NESTRA Connect V2 timestamped HMAC-SHA256 (300s replay window), and admin diagnostics bearer token.
- **SSRF & Outbound URL Protection:** `validateExternalHttpsUrl` blocks `http://` (unless explicitly permitted in dev), `localhost`, loopback, RFC1918 private subnets, link-local metadata (`169.254.169.254`), `.local`/`.internal`, and non-allowlisted hosts.
- **Upload Hardening:** `shared/storagePolicy.ts` rejects path traversal (`..`, `/`, `\`, null bytes), enforces MIME allowlists and byte caps, separates `PUBLIC_CDN` from `PRIVATE_SIGNED` buckets with short TTLs (`180s`–`900s`), and flags sensitive docs for malware scanning.
- **Redaction & PII Hygiene:** `redactSensitiveFields` masks secrets/tokens/`cccd`/biometric keys recursively; `NotificationQueueService` masks recipient email/phone before storing outbox previews.
- **Rate Limiting & Build Hygiene:** Bounded `SlidingWindowRateLimiter` on webhook/connect handlers; `dist/assets/aistudio` stripped automatically on every build (`DIST_CLEAN_OK`).
- **Database RLS Architecture:** Migration `004` relies strictly on `auth.uid()` joined against `organization_memberships` via `is_org_member` / `has_org_role`.

## Remaining Security Items Before Commercial Go-Live
- Configure real WAF / distributed rate limiter (Redis/Upstash or Vercel Firewall) — in-memory sliding window is per-warm-instance only.
- Wire real malware scanning hook before promoting `PRIVATE_SIGNED` uploads.
- Execute live Supabase Auth JWT + RLS cross-tenant penetration test (`Gate E`).
- Rotate and store all production credentials exclusively inside Vercel / Supabase secret vaults.
