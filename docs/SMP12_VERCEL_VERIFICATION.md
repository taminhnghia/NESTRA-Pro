# SMP 12 — Vercel Verification Report (V2.2-RC1)

- **Target URL:** `https://nestra-pro.vercel.app/`
- **Local Production Simulation:** `preview:e2e` (`NODE_ENV=production HOST=127.0.0.1 tsx server.ts`) — **PASS**
- **Serverless Function Parity:** `api/health.ts`, `api/v1/diagnostics.ts`, `api/v1/webhooks/payos.ts`, `api/v1/connect/events.ts`, `api/v1/storage/validate-upload.ts` all delegate directly to `/shared/cloudHandlers.ts` and `/shared/health.ts` (zero duplicated Express-only logic).
- **Security Headers:** `vercel.json` and `shared/cloudCore.ts` align `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-XSS-Protection: 0`, `Permissions-Policy`, and Leaflet-compatible CSP.
- **Asset Hygiene:** `dist/assets/aistudio` stripped post-build (`DIST_CLEAN_OK`).
- **Missing Asset & API 404 Handling:** Verified in Chromium `RT-02` & `RT-04`.
- **Live Vercel Status:** `LIVE_VERIFICATION_PENDING` (no Vercel CLI token in this container). After pushing to GitHub/Vercel, smoke-check `GET /api/health` (`version: "2.2.0"`, `release: "V2.2-RC1"`, `cloudCoreVersion: "1.0.0"`), `/api/v1/diagnostics` (expect `503`/`401`), and `/ban-do`.
