# CI Failure Analysis — MEGA RELEASE 09

## Confirmed Run `51297701784` Failure (`50/51` PASS)

- **Sole failing test:** `tests/e2e/business-e2e.spec.ts:96` (`BIZ-08`)
- **Symptom:** Expected `application/json`, received `text/html` (failed initial run + 2 retries).
- **Exact root cause:** `playwright.config.ts` ran `vite preview`, which serves SPA HTML fallback and does NOT execute `api/health.ts` or `server.ts`.

## Resolution Applied

- Unified health contract in `/shared/appMeta.ts` and `/shared/health.ts`, reused by `api/health.ts` and `server.ts`.
- Added `preview:e2e` script running `NODE_ENV=production HOST=127.0.0.1 tsx server.ts`.
- Switched `playwright.config.ts` to `preview:e2e` with `reuseExistingServer: false` and health-check polling on `/api/health`.
- Isolated `/api/*` (returns HTTP 404 JSON) and missing static assets (returns HTTP 404 plain text, never `index.html`).
- Verified `56/56 PASS` in local single-pass Chromium E2E against `preview:e2e` (plus `5/5 PASS` on `runtime-health.spec.ts` after OpenStreetMap tile update).
- External GitHub Actions re-run after push: `EXTERNAL_CI_PENDING`.
