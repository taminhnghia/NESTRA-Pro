# NESTRA PRO V3.0 — Customer Zero Report

Verification report covering end-to-end persistence, financial integrity, tenant isolation, and Smart Map UI flows executed locally for **V3.0-RC1**.

## 1. Full Lifecycle Backend Certification (`src/tests/integration/v30CustomerZero.test.ts`)
Executed against real isolated PostgreSQL (`@electric-sql/pglite`) — **3/3 PASS**:
- **`V30-01` (API & Resource Guardrails):** Confirmed exactly `12/12` serverless files under `api/` and `29` registered resources in `shared/api/businessResourceRouter.ts`.
- **`V30-02` (Customer Zero End-to-End Lifecycle):**
  1. Ran ordered migrations `001`–`007` and confirmed idempotent re-execution.
  2. Verified organization onboarding via `POST /api/v1/auth` rejects unauthenticated requests, creates `user_profiles` + `organizations` + server-assigned `org_owner` membership + `audit_logs`.
  3. Exercised CRUD for `properties`, `buildings`, `rooms`, `listings`, and `tenants`.
  4. Created room reservation + verified duplicate active room reservation is blocked.
  5. Created rental contract, recorded immutable e-signature (`contract_signatures`), and verified duplicate signature prevention.
  6. Recorded `ELECTRICITY` utility meter + reading, issued invoice.
  7. Created PayOS payment intent, processed signed webhook payload, verified duplicate replay returns `DUPLICATE_REFERENCE`, and queried payment history.
  8. Created maintenance ticket (with required description).
  9. Executed resident checkout with deposit liability isolation verified.
  10. Reconciled BI report fields (`cashCollectionsVnd`, `receivablesVnd`, `depositLiabilityHeldVnd`).
  11. Confirmed cross-tenant access denial.
- **`V30-03` (Email Template Safety):** Verified bilingual VI/EN rendering for all 6 notification templates with HTML escaping and `javascript:` URL blocking.

## 2. Full Vitest Suite Summary
- `npx vitest run`: **`22/22` files, `248/248` tests PASS** (`23.06s`), covering unit, transaction engine, cloud core, security, and migrations `001`–`007`.

## 3. Chromium Browser E2E Summary (`tests/e2e/`)
- **Total:** **`35/35` PASS** in Chromium headless shell:
  - `BIZ-01..08`: Core business workflows and `/api/health` JSON contract.
  - `MAP-01..20`: Smart Map V3.3 initialization, clustering, filters, and live OpenStreetMap tiles (`MAP-04`).
  - `RT-01..11`: Runtime health, `/auth` unwrapping of `/api/health` envelope (`RT-10`), and Smart Map location search + OpenStreetMap directions link (`RT-11`).
- **Visual Check:** Verified `MapPage.tsx` single toolbar row layout, unobstructed left list cards, and widened `sm:w-[410px]` preview card preventing VND rent truncation.
- **Not Executed Here:** Firefox and WebKit are `NOT_INSTALLED_IN_CONTAINER`.

## 4. Items Still `PENDING` Live Customer Zero Smoke Run
- Real Supabase Auth email signup/password-reset delivery & PostgreSQL RLS against hosted project.
- Real PayOS checkout QR creation and signed webhook callback over HTTPS.
- Real SMTP/Resend email delivery and S3 private document upload/signed-URL download.
- Live Vercel Preview/Production deployment smoke verification.
