# CHANGELOG — NESTRA PRO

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
