# CHANGELOG — NESTRA PRO

## [2.0.0] — MEGA RELEASE 06 (Feature Freeze & Release Certification — DEMO_READY)
### Fixed
- **TransactionRunner V3.1 Post-Commit Isolation**: Moved `onCommitted` strictly outside the `persist` callback; UI exceptions after IndexedDB commit keep `ok: true` with `syncError`, never retry persistence, and trigger authoritative state reload.
- **Vietnam Timezone Accounting Period (`resolveAccountingPeriodVN`)**: Replaced UTC `.toISOString().slice(0, 7)` in `TransactionRunner`, `AppContext`, and `MiniMartPages` with `Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" })` and strict validation (rejects invalid dates instead of falling back to UTC).
- **Authoritative Month-End Lock**: `TransactionCoordinator` reads `monthEndClosings` from authoritative storage via `resolveMonthEndClosings`.
- **Migrated Legacy Financial/Lifecycle Handlers**: Routed all 20 critical `AppContext.tsx` handlers (including `transferRoom`) through async `runAppTransaction` V3.1 and updated 7 UI caller files to `await` results properly.

### Added
- **Centralized 40-Domain Policy Registry (`src/services/TransactionPolicyRegistry.ts`)**: Hard-enforces `allowedRoles` intersection (callers cannot widen privileges), `requiresMembership`, `requireResourceOwnership`, `requiresAccountingPeriod`, `requiresAudit`, and `requiresIdempotency`.
- **MEGA 06 Certification Suite (`src/tests/integration/mega06Certification.test.ts`)**: 19 tests covering V3.1 guarantees, VN timezone boundaries, financial scenarios F01–F08, room transfer maintenance guard, and backup JSON validation (**11/11 files, 170/170 tests PASS**).
- **Split E2E Specs & CI Readiness**: Separated `tests/e2e/` into 5 dedicated spec files (40 individual `test(...)` blocks, E01–E40) + 3 focused smoke checks, added Playwright `webServer` preview config, and added `npm run build` before `npm run test:e2e` in `.github/workflows/ci.yml` (`BLOCKED_ENVIRONMENT` for Chromium in this container).
- **Honest Release Docs**: Added/updated `MEGA_06_STATUS.md`, `TRANSACTION_ADOPTION_MATRIX.md`, `FINANCIAL_CERTIFICATION_REPORT.md`, `ROLE_PERMISSION_TEST_MATRIX.md`, `REAL_BUSINESS_E2E_REPORT.md`, `DATA_RECOVERY_REPORT.md`, `VERCEL_VERIFICATION_REPORT.md`, `PILOT_DEMO_GUIDE.md`, `RELEASE_GATE_REPORT.md`, `KNOWN_LIMITATIONS.md`, and `IMPLEMENTATION_RESUME.md`.

## [2.0.0] — 2026-12-21 (MEGA RELEASE 01: V1.3.0 → V2.0.0)
### Fixed (Phase 0 — Critical)
- **Strict Identity Isolation**: Removed fallback to `propertyOwners[0]`, `brokers[0]`, `"own-1"`, and `!broker ||` filter leaks across `OwnerPortal` and `BrokerPortal` via `AccessScopeService`.
- **Atomic & Idempotent Commission Payouts**: Routed approval, partial/full payouts, reversals, clawback receivables (`OPEN` until explicit refund), and disputes through `CommissionCoordinator` with stable `requestId` deduplication and posting-before-balance updates.
- **No Hardcoded Dispute / Reversal Reasons**: Required explicit user-entered reasons in `BrokerCommissionPages` and `BrokerPortal`.

### Added
- **Rental Business OS (Phase 1)**: `OwnerSettlementService` (7 formulas, locked snapshots, owner confirmation & explanation requests), `ProfitabilityService` (P&L, RevPAR, ROI, vacancy loss informational-only, drift-free shared cost allocation), `CashFlowForecastService` (`7D`/`30D`/`90D`/`12M`, `ACTUAL` vs `FORECAST`, deposit-excluded free cash), and 3-scenario **Rental Investment Simulator Pro**.
- **AI Intelligence & Reports (Phase 3)**: Offline rule-based Vietnamese `BusinessCopilotService`, `SmartAlertEngine`, rent pricing suggestions, 30/60/90d occupancy forecast, document draft assistant, and Smart Report Center (CSV/Excel & print PDF).
- **SaaS & Monetization (Phase 4)**: `SAAS_PLANS` (`FREE`..`ENTERPRISE`), `FeatureEntitlementService` quota checks, `SIMULATION` billing/upgrade portal separating Platform Revenue from rental revenue.
- **Enterprise & Ecosystem (Phases 5–6)**: Multi-company consolidation with inter-company elimination, Maker-Checker approval workflow blocking self-approval, HR/Tasks/Document Vault, `ServiceProviderPortal` (`/provider/*`) with staff double-booking protection, and Tenant Community/Visitors tab.
- **Production Foundation, UX & Master Demo (Phases 7–10)**: `adapters.ts` integration catalog, webhook dry-run logs, JSON import preview, idempotent V2.0 migration (`DATA_VERSION = 4`), live Super Admin SaaS KPIs, collapsible grouped Host sidebar, `Ctrl+K` live entity search, Online/Offline status indicator, PWA manifest (`public/manifest.webmanifest`), `vercel.json`, and opt-in idempotent Master Demo V2.0 loader.
- **Tests (Phase 11)**: Added `v20MegaRelease.test.ts` and `v20FinancialAcceptance.test.ts` including all 3 required acceptance tests (**93/93 passing**).
