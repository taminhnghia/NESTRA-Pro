# NESTRA PRO V3.0 — Deployment Guide (Vercel Hobby 12-Function Budget)

Guide for deploying **NESTRA PRO `3.0.0` (`V3.0-RC1`)** to Vercel while respecting the **12-function Hobby plan cap**.

## 1. Serverless Function Budget (`12 / 12`)
Do not add additional files under `api/`. All V3.0 actions route through existing endpoints (`api/v1/auth.ts`, `api/v1/commands.ts`, `api/v1/resource.ts`, etc.).

## 2. Environment Variable Setup (`.env.vercel.example`)
Import `.env.vercel.example` into **Vercel Project Settings → Environment Variables** and replace every placeholder before enabling live traffic.

| Variable Group | Preview / Staging | Production |
| --- | --- | --- |
| `APP_RUNTIME_MODE` | `STAGING` | `PRODUCTION` |
| `NESTRA_ALLOW_DEMO_FALLBACK` | `true` (optional for pilot demo) | `false` (strict fail-closed) |
| `VITE_APP_MODE` | `staging` | `production` |
| `VITE_ENABLE_DEMO_MODE` | `true` (pilot demo) | `false` |
| `VITE_DATA_PROVIDER` | `supabase` (or demo for pilot) | `supabase` |
| `PAYOS_LIVE_ENABLED` | `false` (until sandbox/live keys ready) | `true` (only after webhook test) |

**Rule:** Never put `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, `SUPABASE_JWT_SECRET`, PayOS keys, SMTP credentials, or `CRON_SECRET` in any `VITE_*` variable.

## 3. One-Time Activation Sequence
1. **Database:** Create a Supabase PostgreSQL project and run migrations `001`–`007` in order (see `docs/V30_MIGRATION_GUIDE.md`).
2. **Auth:** Configure Supabase Auth site URL and redirect URLs to match `APP_URL` and `/auth`.
3. **Storage:** Create private S3-compatible bucket (`nestra-private-documents`) and populate `OBJECT_STORAGE_*`.
4. **Email:** Configure Resend (`EMAIL_PROVIDER_API_KEY`) or SMTP (`SMTP_*`) plus `EMAIL_FROM_ADDRESS`.
5. **Payments:** Register PayOS webhook pointing to `https://<your-domain>/api/v1/webhooks/payos` and set `PAYOS_*` variables.
6. **Admin Secrets:** Generate unique 32+ character random values for `NESTRA_ADMIN_DIAGNOSTICS_TOKEN` and `CRON_SECRET`.
7. **Deploy:** Push or deploy via Vercel, verify build command `npm run build` succeeds.

## 4. Post-Deploy Smoke Checks
1. `GET /api/health` returns HTTP `200` with `application/json`, `version: "3.0.0"`, `cloudCoreVersion: "3.0.0"`.
2. Open `/auth`, verify live backend status panel displays green/ok values and test org onboarding with a fresh account.
3. Open `/ban-do` (Smart Map V3.3), verify tiles load, search filters results, clicking an active pin opens `/phong/:slug`, and directions link opens OpenStreetMap.
4. Confirm unauthenticated `POST /api/v1/auth` and `POST /api/v1/commands` return `401`.
5. Confirm Production mode never falls back to IndexedDB or demo data if DB credentials are missing.

## 5. Rollback Note
- Use Vercel **Instant Rollback** to revert application code to the previous green deployment.
- Keep migrations `001`–`007` forward-compatible; `reservations` and `contract_signatures` are additive tables and do not break older schemas.
