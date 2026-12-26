# NESTRA PRO V3.0 — Release Status (`V3.0-RC1`)

Single source of truth reconciling version metadata, architecture counts, and verification results for the consolidated **SMP15 + SMP16** release.

## Version & Source Baseline
- **Package Version:** `3.0.0` (`V3.0-RC1`)
- **Cloud Core:** `3.0.0`
- **Transaction Engine:** `V4.0` (PostgreSQL ACID) · **Demo Engine:** `V3.4` (`41` atomic domains)
- **Map Engine:** `Smart Map V3.3` (Leaflet + OSM/HOT/Esri failover)
- **Logical Schema:** `3.0.0` · **IndexedDB (Demo):** `v4` · **Migration Version:** `7.0.0`
- **Git Commit SHA:** Unavailable — this container has no `.git` directory, so no commit SHA is recorded or fabricated.

## Reconciled Architecture Counts
Older docs cite earlier milestone counts (4, 5, or 6 SQL migrations; 11 serverless functions; 27 resources; 240/245 tests). Authoritative **V3.0-RC1** counts:
- **Ordered SQL Migrations:** `7` (`database/migrations/001` through `007`)
- **Vercel Hobby Serverless Functions:** `12 / 12` (at the Hobby tier limit; zero new files in `api/`)
  1. `api/health.ts`
  2. `api/v1/auth.ts`
  3. `api/v1/bi.ts`
  4. `api/v1/commands.ts`
  5. `api/v1/connect/events.ts`
  6. `api/v1/diagnostics.ts`
  7. `api/v1/jobs.ts`
  8. `api/v1/payments/intents.ts`
  9. `api/v1/resource.ts`
  10. `api/v1/saas.ts`
  11. `api/v1/storage/validate-upload.ts`
  12. `api/v1/webhooks/payos.ts`
- **Business API Resources (`shared/api/businessResourceRouter.ts`):** `29` (added `reservations`, `contract_signatures`)
- **Demo Transaction Domains:** `41` (preserved)

## Verified Test Results (Executed Locally)
| Check | Result | Details |
| --- | --- | --- |
| `npm run typecheck` (`tsc --noEmit`) | `PASS` | 0 errors |
| `npx vitest run` | `PASS` | `22/22` files, `248/248` tests (incl. PGlite migrations `001`–`007` & `v30CustomerZero.test.ts`) |
| `npm run build` (`vite build`) | `PASS` | Clean production bundle; `dist/` checked free of secret values |
| Chromium E2E (`playwright test`) | `PASS` | `35/35` tests (`BIZ-01..08`, `MAP-01..20` incl. live OSM `MAP-04`, `RT-01..11`) |
| Firefox / WebKit E2E | `NOT_INSTALLED_IN_CONTAINER` | Container provides Chromium headless shell only |

## Release Gates (A–G)
| Gate | Scope | Status |
| --- | --- | --- |
| **A** | Static typecheck, version parity, 12/12 Vercel function cap | `PASS` |
| **B** | Unit & real PostgreSQL (`@electric-sql/pglite`) integration tests (`248/248`) | `PASS` |
| **C** | Production Vite bundle & secret-value hygiene | `PASS` |
| **D** | Chromium E2E (`35/35`) & Smart Map live tile verification | `PASS` |
| **E** | Live Vercel Preview/Production deployment & GitHub Actions CI | `PENDING` |
| **F** | One-time live activation (Supabase `001`–`007`, PayOS, SMTP/Resend, Storage) | `PENDING` |
| **G** | Cross-browser Firefox/WebKit live run & commercial sign-off | `PENDING` |

## Pending Manual One-Time Setup Items
1. Provision Supabase project, apply migrations `001`–`007`, and set server/public env vars from `.env.vercel.example`.
2. Configure PayOS live credentials (`PAYOS_LIVE_ENABLED=true`) and webhook URL `/api/v1/webhooks/payos`.
3. Configure transactional email provider (Resend or SMTP) and `EMAIL_FROM_ADDRESS`.
4. Provision Supabase S3-compatible private bucket (`nestra-private-documents`) and credentials.
5. Import `.env.vercel.example` into Vercel (Preview vs Production scopes), deploy, and run live smoke checks.
