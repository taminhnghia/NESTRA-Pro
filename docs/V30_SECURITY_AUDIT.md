# NESTRA PRO V3.0 — Security Audit Summary

Concise security baseline for **NESTRA PRO `3.0.0` (`V3.0-RC1`)**.

## Verified Controls
- **Authentication & Onboarding (`shared/auth/jwtAuth.ts`, `api/v1/auth.ts`):**
  - Supabase JWTs are cryptographically verified via `jose` (`iss`, `aud`, `exp`, `sub`).
  - `POST /api/v1/auth` onboarding requires a valid JWT, upserts `user_profiles`, inserts `organizations`, and **server-assigns** `organization_memberships.role = 'org_owner'` atomically (never trusting client-supplied role fields) with `audit_logs`.
  - Browser `AuthPage.tsx` keeps JWT tokens in memory only (`sessionStorage` stores only draft email text).
- **Tenant Isolation & Row Level Security (`004`–`007`):**
  - RLS policies enforce membership checks on tenant-scoped tables, including V3.0 `reservations` and immutable `contract_signatures`.
  - Cross-tenant reads/writes are denied and logged (verified in `v30CustomerZero.test.ts` and `smp13RealBackend.test.ts`).
- **Database & Financial Integrity:**
  - Parameterized SQL queries across `TransactionEngineV4`, `businessResourceRouter`, and `jwtAuth`.
  - Integer `BIGINT` VND accounting with immutable financial ledgers, reversals, optimistic revision conflict checks (`409`), and org-scoped idempotency (`request_hash`).
  - PayOS webhook handler enforces HMAC-SHA256 verification, replay/duplicate rejection (`DUPLICATE_REFERENCE`), and lease-based crash recovery.
- **Email & Outbound URL Hardening (`NotificationProcessorV2.ts`):**
  - All bilingual VI/EN templates HTML-escape interpolated user fields and reject unsafe schemes (such as `javascript:`) via `safeActionUrl()`.
  - Outbound HTTP adapters apply HTTPS host allowlists to prevent SSRF.
- **Environment & Fail-Closed Production:**
  - No secrets in `dist/`, `metadata.json`, `.env.example`, or `.env.vercel.example`.
  - When `APP_RUNTIME_MODE=PRODUCTION` and `NESTRA_ALLOW_DEMO_FALLBACK=false`, missing DB/auth configuration fails closed instead of falling back to IndexedDB or demo records.
  - External OpenStreetMap links use `rel="noopener noreferrer"`.

## Residual Notes & Hardening Backlog
- **CSP `'unsafe-inline'` (`vercel.json`):** `script-src 'self' 'unsafe-inline'` and `style-src 'self' 'unsafe-inline'` remain to support Vite/Leaflet inline styles. Migrate scripts to nonce-based or strict hash CSP once deployment middleware supports per-request nonces.
- **Live Key Rotation & Pen-Test:** Live Supabase RLS audit, PayOS production HMAC test, rate-limit tuning, and external secret rotation remain `PENDING` one-time activation.
