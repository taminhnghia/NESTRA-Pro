# KIẾN TRÚC NESTRA PRO V2.0.0

- **Frontend:** React SPA (Vite, TypeScript, Tailwind CSS), lazy-loaded modular portals & Host features.
- **Portals:** Public Marketplace (`/`), Host Portal (`/host/*`), Tenant Portal (`/tenant/*`), Owner Portal (`/owner/*`), Broker Portal (`/broker/*`), Service Provider Portal (`/provider/*`), Partner Portal (`/partner/*`), Admin Portal (`/admin/*`).
- **Persistence & Migration:** `LocalIndexedDBAdapter` (`IndexedDBRepository`, `SCHEMA_VERSION = "2.0.0"`, `DATA_VERSION = 4`), idempotent additive migration preserving all V1.0–V1.3.0 data.
- **Domain Services (Source of Truth):** `AccessScopeService`, `CommissionCoordinator`, `OwnerSettlementService`, `ProfitabilityService`, `CashFlowForecastService`, `V2PlatformServices` (Copilot, Smart Alerts, SaaS Entitlements, Enterprise Consolidation/Approvals, Service Booking Engine).
- **Integration Boundary:** `src/repositories/adapters.ts` defines `CloudRepositoryInterface` and catalog of 11 adapters (DB, Auth, Storage, Notification, Payment, AI, Maps, IoT, E-Sign, OCR).
