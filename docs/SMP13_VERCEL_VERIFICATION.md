# SMP 13 — Vercel Verification Report (V2.3-RC1)

- **Target URL:** `https://nestra-pro.vercel.app/`
- **Serverless Function Count:** `11` functions (fits safely within Vercel Hobby `<= 12` limit).
- **Local Production Runtime Simulation:** `preview:e2e` (`NODE_ENV=production HOST=127.0.0.1 tsx server.ts`) — **PASS (`33/33` Chromium E2E)**.
- **Verified Runtime Endpoints:**
  - `GET /api/health` → `200 JSON` (`version: "2.3.0"`, `release: "V2.3-RC1"`, `cloudCoreVersion: "2.0.0"`, `mapEngine: "Smart Map V3.2"`).
  - `/api/v1/auth`, `/api/v1/resource`, `/api/v1/bi`, `/api/v1/saas`, `/api/v1/payments/intents`, `/api/v1/jobs` → fail-closed `503`/`401` JSON without DB/JWT/CRON secrets (`RT-09`).
  - `/api/v1/diagnostics`, `/api/v1/webhooks/payos`, `/api/v1/connect/events`, `/api/v1/storage/validate-upload` → verified (`RT-08`).
- **Live Vercel Status:** `LIVE_VERIFICATION_PENDING` (no Vercel CLI token in container).
