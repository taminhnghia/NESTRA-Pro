# Health API Runtime & Routing — MEGA RELEASE 09

## Root Cause of `BIZ-08` Failure (Run `51297701784`)

- `playwright.config.ts` previously started `npm run preview -- --port 3000 --host 127.0.0.1 --strictPort` (`vite preview`).
- Vite Preview does not execute Vercel Serverless Functions (`api/health.ts`) or Express (`server.ts`).
- `GET /api/health` fell through to the SPA HTML fallback (`Content-Type: text/html`), causing `BIZ-08` to fail across initial run and 2 retries.

## Chosen Single Runtime: Production Express (`server.ts`)

- Added `/shared/appMeta.ts`: single source of truth for `APP_SERVICE_NAME`, `APP_VERSION` (`2.0.0`), `APP_SCHEMA_VERSION` (`3.0.0`), `APP_DB_VERSION` (`4`), `APP_DATA_VERSION` (`4`).
- Added `/shared/health.ts`: shared `buildHealthPayload()`, `HEALTH_HEADERS`, `applyHealthHeaders()`, and `buildApiNotFoundPayload()`.
- Updated `/api/health.ts` (Vercel Serverless Function) and `/server.ts` (Express) to use the exact same shared contract and headers:
  - `Content-Type: application/json; charset=utf-8`
  - `Cache-Control: no-store`
  - Zero secrets, API keys, or environment variable names exposed.
- Enforced route isolation in `/server.ts`:
  1. `GET /api/health` → HTTP `200` JSON.
  2. `app.all("/api/*")` → HTTP `404` JSON (`NOT_FOUND`).
  3. `express.static(distPath, { index: false })` → proper MIME types.
  4. Missing static asset (`/assets/*` or file extension) → HTTP `404` plain text (never `index.html`).
  5. Valid SPA deep-link → HTTP `200` `dist/index.html`.
- Added `"preview:e2e": "NODE_ENV=production HOST=127.0.0.1 tsx server.ts"` to `package.json`.
- Updated `playwright.config.ts` to run `npm run preview:e2e` with `reuseExistingServer: false` and poll `http://127.0.0.1:${PORT}/api/health` (defaults to port `3000`, overridable via `PLAYWRIGHT_PORT`).
