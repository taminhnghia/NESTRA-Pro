# SMP 14 Test Results (V2.4-RC1)

- **Environment:** Node `v22.24.0`, npm `10.9.9`, `@electric-sql/pglite` (real PostgreSQL WASM), headless Chromium.
- **TypeScript (`npm run typecheck`):** PASS (`0` errors).
- **Unit & Integration (`npx vitest run`):** **21/21 files, 245/245 tests PASS** (including `smp13RealBackend.test.ts` 8/8 and new `smp14Certification.test.ts` 5/5).
- **Production Build (`npm run build`):** PASS (`DIST_CLEAN_OK`, `DIST_SECRET_VALUES_CLEAN`).
- **Chromium E2E (Playwright, port `4195`):** **34/34 tests PASS**
  - `BIZ-01..08`: 8/8 PASS
  - `MAP-01..20`: 20/20 PASS (including live OSM tiles `MAP-04`)
  - `RT-01..10`: 10/10 PASS (including new `RT-10` verifying `/api/v1/commands` fail-closed + `/auth` cutover UI)
- **Not Executed Here:** Live Supabase, native PostgreSQL, live Vercel deployment, GitHub Actions CI, Firefox/WebKit (`LIVE_VERIFICATION_PENDING`).
