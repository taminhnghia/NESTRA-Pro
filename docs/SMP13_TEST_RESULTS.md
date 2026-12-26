# SMP 13 — Automated Certification Test Results (V2.3-RC1)

Executed in Linux container (Node `v22.24.0`, PostgreSQL WASM `@electric-sql/pglite`, Chromium headless shell).

| Suite | Scope | Result |
| --- | --- | --- |
| TypeScript | `npm run typecheck` (`tsc --noEmit`) | `PASS` (`0` errors) |
| Vitest Unit + Integration | `20` files (`smp13RealBackend.test.ts` runs real PGlite DB!) | `PASS` (`240/240`) |
| Production Build | `npm run build` | `PASS` (`2.21s`) |
| Build Hygiene | `test ! -e dist/assets/aistudio` | `DIST_CLEAN_OK` |
| Secret Scan | `grep` scan across `dist/` | `DIST_SECRET_SCAN_CLEAN` |
| Chromium E2E: Runtime & Cloud Core V2 | `tests/e2e/runtime-health.spec.ts` (`RT-01`..`RT-09`) | `PASS` (`9/9`) |
| Chromium E2E: Business Acceptance | `tests/e2e/business-e2e.spec.ts` (`BIZ-01`..`BIZ-08`) | `PASS` (`8/8`) |
| Chromium E2E: Smart Map V3.2 | `tests/e2e/map-rendering.spec.ts` (`MAP-01`..`MAP-20`, incl. live OSM `MAP-04`) | `PASS` (`16/16`) |
| Firefox / WebKit E2E | Browser binaries not installed in container | `NOT_EXECUTED` |
| Live GitHub Actions / Vercel | No `.git`/GitHub/Vercel tokens in container | `EXTERNAL_CI_PENDING` / `LIVE_VERIFICATION_PENDING` |

## Highlighted Bug Found & Fixed by Real Tests
- First `PGlite` run caught `inconsistent types deduced for parameter $1` inside `TransactionEngineV4.ts` (`reversePaymentAtomic`). Fixed with explicit `$1::bigint` casts; re-ran cleanly (`8/8 PASS` in `smp13RealBackend.test.ts`, `240/240` total).
