# Transaction Engine V3.3 Report — MEGA RELEASE 08

## Upgrades Implemented (`src/services/TransactionRunner.ts`)

- **TX06 — Unknown Actor Deny-By-Default:** Removed unsafe caller fallback in `resolveAuthoritativeActor`. Any actor ID missing from the authoritative account registry is rejected with `AUTHORIZATION_ERROR`.
- **TX07 — Authoritative Membership Override:** `checkAuthoritativeMembership` inspects `state.organizationMemberships` first so non-`ACTIVE` records (e.g., `SUSPENDED` / `INVITED`) strictly override any stale seed `organizationId`. Enforces `branchId` scoping when provided.
- **TX08 — Creation Allow-List & Multi-Resource Guard:** Added `CREATION_ALLOWED_DOMAINS` (`EXPENSE_PAYMENT`, `CASH_TRANSACTION`, `PAYMENT_RECEIPT`, `DEPOSIT_RECEIPT`, `RETAIL_SALE`, `PROCUREMENT_RECEIPT`, `PERIOD_CLOSE`, `POST_LOCK_ADJUSTMENT`). Rejects `isCreation: true` on non-creation domains, rejects empty `resolveResourceOrgIds()` arrays, and verifies `resolveResourceBranchId` matches actor branch scope.

## Test Updates & Regression Suite

- Updated `src/tests/integration/mega06Certification.test.ts`:
  - `V31-05` uses `resolveResourceOrgId` on `PAYMENT_REVERSAL` so role-widening rejection is verified directly (not masked by TX08).
  - `V31-09` supplies explicit `_deps.accountRegistry`.
- Updated `src/tests/integration/mega07Certification.test.ts`:
  - `TX02-B` uses `resolveResourceOrgId` on `PAYMENT_REVERSAL` so role spoofing is verified directly.
- Added `src/tests/integration/mega08Regression.test.ts` (**15 tests**, `TX09-01`..`TX09-15`):
  - Unknown account, spoofed admin, disabled, suspended, suspended membership override, wrong branch, wrong org, missing resource, empty multi-resource resolver, invalid `isCreation`, duplicate `requestId` conflict, locked period, concurrent revision conflict, post-commit UI recovery, persistence failure.

## Verification

- `npm run typecheck`: **PASS** (`0` errors)
- `npm run test`: **13/13 files, 193/193 tests PASS** (`mega08Regression.test.ts`: 15/15 PASS, `mega06Certification.test.ts`: 19/19 PASS, `mega07Certification.test.ts`: 8/8 PASS).
