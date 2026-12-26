# CHANGELOG — NESTRA PRO

## [3.0.0] — V3.0-RC1 (SMP15 + SMP16 Consolidated: Commercial Release Candidate)
### Added
- **Migration `007_v30_commercial_readiness.sql`**: Added `reservations` (partial unique active room hold index, `idempotency_key`, `hold_deposit_vnd >= 0`, soft-delete, strict RLS) and immutable `contract_signatures` (`document_sha256`, `ip_hash`, `method`, unique `(contract_id, signer_role, signer_email)`, strict RLS). Total ordered migrations: **7** (`001`–`007`).
- **Atomic Organization Onboarding (`shared/auth/jwtAuth.ts`, `api/v1/auth.ts`, `server.ts`, `AuthPage.tsx`)**: Added `onboardOrganizationAtomic()` wired to `POST /api/v1/auth` with JWT-only auth, `user_profiles` upsert, server-assigned `org_owner` membership, `audit_logs`, and an onboarding UI flow. Kept **12/12** Vercel Hobby serverless functions with zero new files in `api/`.
- **Commercial Workflows & Business Resources**: Added `createReservationAtomic()`, `signContractAtomic()`, and `getPaymentHistory()` in `TransactionEngineV4.ts`; registered `reservations` and `contract_signatures` in `businessResourceRouter.ts` (**29** total resources); added `RESERVATION_CREATE`, `CONTRACT_SIGN`, `PAYMENT_HISTORY`, `EMAIL_TEMPLATE_PREVIEW` in `handleCommandV2`.
- **HTML-Escaped Bilingual Email Templates (`NotificationProcessorV2.ts`)**: Added `renderEmailTemplate()` for `EMAIL_VERIFY`, `PASSWORD_RESET`, `INVOICE_ISSUED`, `PAYMENT_CONFIRMED`, `MAINTENANCE_UPDATE`, and `OPS_ALERT` with HTML escaping and `javascript:` URL blocking.
- **Smart Map V3.3 Enhancements (`MapPage.tsx`)**: Added location search (area/ward/street/landmarks), active pin click navigating to `/phong/:slug`, list card `scrollIntoView` sync, OpenStreetMap directions link (`rel="noopener noreferrer"`), and widened preview card/single toolbar layout polish.
- **Vercel Env Template & Setup Center V3.0**: Added `.env.vercel.example` (Preview vs Production scopes, placeholders only), updated `ServiceSetupRegistry.ts` and `AdminPortal.tsx` for migrations `001`–`007` and `12/12` function budget.
- **Customer Zero Certification & V3.0 Docs**: Added `src/tests/integration/v30CustomerZero.test.ts` (`V30-01..03`), `RT-11` in `tests/e2e/runtime-health.spec.ts`, and authoritative docs `docs/V30_RELEASE_STATUS.md`, `V30_CUSTOMER_ZERO_REPORT.md`, `V30_DEPLOYMENT_GUIDE.md`, `V30_MIGRATION_GUIDE.md`, `V30_SECURITY_AUDIT.md`.

### Fixed
- **`AuthPage.tsx` health status unwrapping**: Unwrapped `{ success, data }` envelope from `/api/health` (`json.data ?? json`) so backend status renders live version/mode cleanly.
- **`MapPage.tsx` preview truncation & toolbar wrapping**: Adjusted toolbar wrapper and widened floating preview card (`sm:w-[410px]`) with `whitespace-nowrap shrink-0` on price so VND rent never clips.

### Verified
- `npm run typecheck`: `PASS` (0 errors)
- `npx vitest run`: `PASS` (`22/22` files, `248/248` tests incl. real PGlite migrations `001`–`007` & Customer Zero lifecycle)
- `npm run build`: `PASS` (`vite build`)
- Chromium E2E: `PASS` (`35/35` tests: `BIZ-01..08`, `MAP-01..20`, `RT-01..11`)
- Pending / Unavailable: Live Supabase/PayOS/SMTP/Storage & Vercel/CI (`PENDING`), Firefox/WebKit (`NOT_INSTALLED_IN_CONTAINER`). No `.git` directory in container.

## [2.4.0] — SMP 14 (V2.4-RC1: Full Stack Completion & One-Time Activation Readiness)
### Added
- **Migration `006_smp14_recovery_and_commands.sql`**: Added `webhook_inbox` crash-recovery lease/retry columns (`worker_id`, `locked_at`, `lease_expires_at`, `next_retry_at`, `max_attempts`), `idempotency_keys` request fingerprinting + `(organization_id, domain, key)` unique index, `payment_intents` QR/status/fingerprint columns, `payos_order_code_seq`, and RLS-protected `organization_invitations`.
- **Transaction Engine V4 Updates**: Added `renewContractAtomic` (`CONTRACT_RENEWAL`), `issueInvoiceAtomic` (`INVOICE_ISSUE`), and canonical SHA-256 `request_hash` conflict detection (`409 IDEMPOTENCY_KEY_CONFLICT`) scoped per `(organization_id, domain, key)`.
- **PayOS v2 REST Provider Client & Webhook Recovery (`shared/services/PayOSPaymentEngine.ts`)**: Implemented real PayOS REST `create`/`status`/`cancel` calls (zero fake URLs when live disabled) and full lease-based webhook crash recovery (`FAILED` / stale `PROCESSING` reclaim, `409` active lease, `DEAD_LETTER`, payload mismatch `409`).
- **Full Business CRUD & Unified Commands (`api/v1/commands.ts` — 12/12 Vercel Hobby functions)**: Added `GET /:id`, `PATCH` (optimistic `expectedRevision` → `409`), `DELETE` (soft-archive), immutable financial write guards (`405`), and unified `POST /api/v1/commands`.
- **Frontend Cutover (`src/pages/public/AuthPage.tsx`, `ProductionRepository.ts`)**: Added lazy-loaded `/auth` UI (Supabase Auth REST sign-in/signup/reset/refresh, org switcher, live health panel, email draft preservation), full `ProductionApiClient` methods + `AbortSignal`, and typed `SupabaseProductionAdapter.loadPortfolio()`.
- **Service Setup Center V4**: Updated `/admin/service-setup` heading and added `RT-10` + `smp14Certification.test.ts`.

### Verified
- `npm run typecheck`: `PASS` (0 errors)
- `npx vitest run`: `PASS` (`21/21` files, `245/245` tests incl. real PGlite migrations `001`–`006`)
- `npm run build`: `PASS` (`DIST_CLEAN_OK`, `DIST_SECRET_VALUES_CLEAN`)
- Chromium E2E: `PASS` (`34/34` tests: `BIZ-01..08`, `MAP-01..20`, `RT-01..10`)
- External/Pending: Gates **E, F, G** (`LIVE_VERIFICATION_PENDING` / `PENDING`).

## [2.3.0] — SMP 13 (V2.3-RC1: Real Backend Completion, Data Integrity & Production Certification)
### Added
- **Cloud Core V2 (`2.0.0`)**: Installed `pg`, `@types/pg`, `jose`, and `@electric-sql/pglite`. Built `/shared/db/database.ts` (`PostgresDatabaseClient` with serverless pooling & transactions), `/shared/db/migrator.ts`, `/shared/services/structuredLogger.ts`, and `/shared/cloudHandlersV2.ts`.
- **SQL Migration `005_cloud_core_v2_durable_runtime.sql`**: Added `webhook_inbox`, `payment_intents`, `rate_limit_buckets`, `replay_nonces`, `background_jobs`, `connect_credentials`, `connect_sync_logs`, `maintenance_tickets`, `visitors`, `minimart_orders`, `minimart_order_items`, `owner_settlements`, `subscription_invoices`, `usage_records`, `storage_access_logs`, `security_events`, `notification_preferences`, plus RLS policies.
- **Real Supabase JWT Auth & Distributed Security (`/shared/auth/jwtAuth.ts`)**: Cryptographic HS256/JWKS verification via `jose` (`iss`/`aud`/`exp`/`sub`), authoritative DB `organization_memberships` lookup, cross-org denial audit logging, PostgreSQL-backed rate limiter, and durable replay nonce protection.
- **Transaction Engine V4.0 (`/shared/services/TransactionEngineV4.ts`)**: Real PostgreSQL ACID transactions for move-in contracts (unique active occupancy, deposit liability isolation), checkout/refund, payment posting, reversals, period locks, broker commissions, owner settlements, and Mini Mart stock reservations.
- **Durable PayOS & NESTRA Connect V3**: Replaced in-memory `Set` dedup with `webhook_inbox`, `payment_intents`, `replay_nonces`, `connect_sync_logs`, and DLQ routing.
- **27-Resource Business API (`/shared/api/businessResourceRouter.ts`), BI, SaaS, Storage, Notifications & Geo**: Added paginated/filtered/RBAC-enforced CRUD (`/api/v1/resource`), SQL-reconciled BI (`/api/v1/bi`), DB quota enforcement (`/api/v1/saas`), magic-byte + signed-URL storage engine, serverless CRON notification processor (`/api/v1/jobs`), and no-fabrication Geo adapter.
- **Vercel Serverless Functions (11 total)**: Added `/api/v1/auth.ts`, `/api/v1/resource.ts`, `/api/v1/payments/intents.ts`, `/api/v1/bi.ts`, `/api/v1/saas.ts`, `/api/v1/jobs.ts`; upgraded PayOS & Connect endpoints and Express `server.ts`.
- **Production Repository Cutover & Setup Center V3**: Upgraded `ProductionRepository.ts` (`ProductionApiClient`, strict `selectActiveRepository` blocking demo fallback in STAGING/PRODUCTION) and `ServiceSetupRegistry.ts` / `AdminPortal.tsx` with `CONNECTION_FAILED` & `DISABLED` statuses.

### Fixed
- Real PostgreSQL execution via `@electric-sql/pglite` caught and fixed an untyped `$1` parameter inference bug inside `reversePaymentAtomic` (`$1::bigint`).

### Verified
- `npm run typecheck`: `PASS` (0 errors)
- `npm run test`: `PASS` (`20/20` files, `240/240` tests incl. real PGlite migrations `001`–`005` + JWT + ACID Tx V4 + PayOS + Connect V3)
- `npm run build`: `PASS` (`2.21s`, `DIST_CLEAN_OK`, `DIST_SECRET_SCAN_CLEAN`)
- Chromium E2E: `PASS` (`33/33` tests: `RT-01..09`, `BIZ-01..08`, `MAP-01..20` incl. live OSM `MAP-04`).
- External/Pending: Live Vercel/CI (`LIVE_VERIFICATION_PENDING` / `EXTERNAL_CI_PENDING`), Firefox/WebKit (`NOT_EXECUTED`), live Supabase/PayOS/Storage/SMTP (`CONFIGURATION_REQUIRED`).

## [2.2.0] — SMP 12 (V2.2-RC1: Cloud Core, SaaS & Production Engineering)
### Added
- **Shared Cloud Core V1.0**: Created runtime-agnostic `/shared/cloudCore.ts`, `/shared/cloudHandlers.ts`, and `/shared/storagePolicy.ts` shared identically by Express (`server.ts`) and Vercel Serverless Functions (`api/health.ts`, `api/v1/diagnostics.ts`, `api/v1/webhooks/payos.ts`, `api/v1/connect/events.ts`, `api/v1/storage/validate-upload.ts`).
- **Security & Webhook Contracts**: Official sorted-key HMAC-SHA256 PayOS webhook verification, timestamped HMAC-SHA256 NESTRA Connect V2 event ingestion with replay window, fail-closed admin diagnostics (`NESTRA_ADMIN_DIAGNOSTICS_TOKEN`), SSRF outbound URL validator, recursive sensitive-field redaction, bounded sliding-window rate limiter, and upload policy validator (`PUBLIC_CDN` vs `PRIVATE_SIGNED`, path-traversal & MIME allowlist).
- **Ordered Production SQL Migrations (`database/migrations/001..004.sql`)**: Clean multi-tenant SaaS schema (`organizations`, `organization_memberships`, `properties..tenants`), integer `BIGINT` VND financial ledger with reversals, IoT/MiniMart/Connect/Outbox/DLQ tables (`stock_qty >= 0`, bans `CAMERA_META` in `ROOM`), and membership-verified RLS (`is_org_member` / `has_org_role`).
- **SaaS & Notification Foundations**: Added `src/services/SaaSSubscriptionService.ts` (`monthlyPriceVnd: null` un-hardcoded commercial pricing, quota/entitlement checks) and `src/services/NotificationQueueService.ts` (bilingual templates, PII masking, retry → `DLQ`).
- **One-Time Service Setup Center V2**: Upgraded `src/services/ServiceSetupRegistry.ts` and `src/pages/admin/AdminPortal.tsx` to 13 services with `REQUIRED_FOR_PROD` / `OPTIONAL` filters, official docs links, dependency tags, and strict `CONFIGURED` vs `CONNECTED`/`VERIFIED` status honesty.
- **Verification & Docs**: Added `src/tests/integration/smp12CloudCore.test.ts` (11 tests), `RT-08` in `tests/e2e/runtime-health.spec.ts`, updated `.env.example`, `README.md`, and created/updated all SMP 12 architecture, security, migration, runbook, and release gate documents.

### Changed
- Bumped `package.json`, `shared/appMeta.ts` (`APP_CLOUD_CORE_VERSION = "1.0.0"`), `shared/health.ts`, and tests to `2.2.0` (`V2.2-RC1`).
- Updated `server.ts` to capture `rawBody` for HMAC verification and return structured `INVALID_JSON` errors.

### Verified (Local Container)
- `npm run typecheck`: `PASS` (0 errors)
- `npm run test`: `PASS` (19/19 files, 232/232 tests)
- `npm run build`: `PASS` (`2.23s`, `DIST_CLEAN_OK`, `DIST_SECRET_SCAN_CLEAN`)
- Chromium E2E: `32/32 PASS` (`8/8` `runtime-health.spec.ts`, `8/8` `business-e2e.spec.ts`, `16/16` `map-rendering.spec.ts` incl. live OSM `MAP-04`).
- External/Pending: Release Gates C–F (`LIVE_VERIFICATION_PENDING` / `CONFIGURATION_REQUIRED` / `EXTERNAL_CI_PENDING`).

## [2.1.0] — SMP 11 (V2.1-RC1: Unified Release Candidate & Commercial Foundation)
### Changed & Hardened
- **Version & Metadata Sync**: Unified `APP_VERSION = "2.1.0"`, `APP_RELEASE_LABEL = "V2.1-RC1"`, `APP_TRANSACTION_ENGINE = "V3.4"` (`41` domains), `APP_MAP_ENGINE = "Smart Map V3.1"` across `package.json`, `shared/appMeta.ts`, `shared/health.ts`, `api/health.ts`, `server.ts`, `translations.ts`, and `AdminPortal.tsx` (removed stale `1.3.0` strings).
- **Build Hygiene & Security Headers**: Added automatic removal of `dist/assets/aistudio` during `vite build` (`DIST_CLEAN_OK`), updated `api/health.ts` to compute safe boolean env statuses without exposing secrets, and aligned security headers (`X-Content-Type-Options`, `Referrer-Policy`, `X-XSS-Protection`, `Permissions-Policy`, Leaflet-compatible `Content-Security-Policy`) across `vercel.json` and `server.ts`.
- **Smart Map V3.1**: Added minimum area (`minAreaM2`) and multi-amenity filters inside the collapsible filter drawer of `MapPage.tsx` with full reset support.
- **Unified UI/UX 2.1**: Added global `ErrorBoundary` wrapping `<Routes>` in `App.tsx`, and upgraded the `Ctrl+K` Command Palette in `PortalLayout.tsx` with pinned shortcuts, quick actions, and live building search.

### Added
- **One-Time Service Setup Center (`/admin/service-setup`)** backed by `src/services/ServiceSetupRegistry.ts` covering 12 integrations (env var names only, zero secret values stored or displayed).
- **PayOS & Production Guards**: Added `verifyPayOSWebhookContract`, `validatePayOSOrderAmount`, `buildPayOSIdempotencyKey`, and `assertProductionFailClosed` in `src/services/adapters/ProductionAdapters.ts`.
- **PostgreSQL/Supabase Schema Upgrade**: Extended `database/schema.sql` with coordinate confirmation fields, `idempotency_keys`, `outbox_events`, org/performance indexes, `CHECK` constraints, `auth_org_id()`, and baseline RLS policies.
- **Tests & Docs**: Added `src/tests/integration/smp11Certification.test.ts` (6 tests), `RT-06`/`RT-07` in `tests/e2e/runtime-health.spec.ts`, updated `README.md`, and created 10 SMP 11 / commercial readiness docs in `docs/`.

### Verified
- `npm run typecheck`: `PASS` (0 errors)
- `npm run test`: `PASS` (18/18 files, 221/221 tests)
- `npm run build`: `PASS` (`2.43s`, `DIST_CLEAN_OK`)
- Chromium E2E: `15/15 PASS` (`runtime-health.spec.ts` + `business-e2e.spec.ts`) & `16/16 PASS` (`map-rendering.spec.ts`, includes live OSM `MAP-04`).
- External/Pending: Vercel live = `LIVE_VERIFICATION_PENDING`; GitHub Actions live = `EXTERNAL_CI_PENDING`; Firefox/WebKit = `NOT_EXECUTED`; NESTRA Connect = `MOCK_ONLY`; commercial backend/auth/PayOS = `PRODUCTION_PENDING`.

## [2.0.0] — MEGA RELEASE 10 (Unified Property & Living OS — Smart Map V3.0 & Atomic Location Security)
### Consolidated & Fixed
- **Smart Map Engine V3.0 (`useLeafletMap`)**: Extracted shared Leaflet hook reused by both `MapPage.tsx` and `LocationPickerModal.tsx` (~260 lines deduplicated; `MapPage` bundle reduced from `36.69 kB` to `31.99 kB`). Enriched `MapProviderService` with `usagePolicyUrl`, `lastVerifiedDate`, and `availabilityStatus`.
- **Location Picker Integrity**: Added `parseStrictCoordinateInput` (never coerces empty `""` to `0`), rejected `NaN`/`Infinity`/out-of-range inputs, guarded unconfirmed demo defaults, supported manual entry when tile providers are offline/unavailable, showed saving state, and only closed modal after persistence confirmation.
- **Atomic Building Location Security (`BUILDING_LOCATION_UPDATE`)**: Registered 41st transaction domain in `TransactionPolicyRegistry.ts`, created `BuildingLocationService.ts`, and routed `AppContext.updateBuildingLocation` through `TransactionRunner` with authoritative actor validation, org isolation, idempotency, audit logging, and protection of manually confirmed listing coordinates.
- **Data Quality & Integrity Center**: Added checks `BLD_INVALID_COORD`, `LST_INVALID_COORD`, and `LST_CROSS_ORG` to both `DataQualityService` and read-only `DataIntegrityCenterPage`.

### Added
- `src/components/map/useLeafletMap.ts`, `src/services/BuildingLocationService.ts`, `src/services/NestraGeoContract.ts`.
- `src/tests/integration/mega10Certification.test.ts` (`SEC-LOC-01..04`, `DQ-GEO-01`, `GEO-CONTRACT-01`, `FIN-F01..F08`).
- `MAP-19` & `MAP-20` in `tests/e2e/map-rendering.spec.ts`.
- `docs/MEGA_10_BASELINE_AUDIT.md`, `docs/MEGA_10_IMPLEMENTATION_MATRIX.md`, `docs/MAP_ENGINE_V3_REPORT.md`, `docs/NESTRA_GEO_ENGINE_SPEC.md`, `docs/MEGA_10_STATUS.md`.

### Verified
- `npm run typecheck`: `PASS` (0 errors)
- `npm run test`: `PASS` (17/17 files, 215/215 tests)
- `npm run build`: `PASS` (`1.71s`)
- Chromium E2E (`preview:e2e`): `72/72 PASS` (`3.4m`, includes live OSM `MAP-04`, mocked failover/offline `MAP-12`/`MAP-18`/`MAP-20`, picker guards `MAP-19`).
- Live Vercel: `LIVE_VERIFICATION_PENDING`; GitHub Actions live CI: `EXTERNAL_CI_PENDING`.

## [2.0.0] — HOTFIX 09.1 (Smart Map Engine V2.0)
### Fixed
- **CARTO Watermark Removal & Free Tile Failover**: Disabled CARTO light/dark providers (returned 2 KB `"API KEY REQUIRED"` watermark) and implemented `/src/services/MapProviderService.ts` with verified free OpenStreetMap Standard (primary), OSM HOT (backup #1), and Esri World Street Map (backup #2), complete with watchdog and zero-loop auto-failover.
- **Map Lifecycle & UX Reliability**: Upgraded `MapPage.tsx` with StrictMode-safe Leaflet lifecycle, `ResizeObserver` + debounced `invalidateSize()`, stable `syncDiagnosticsRef`, in-place dark/light tile class toggle (no tile reload flicker), deterministic proximity clustering, coordinate validation isolating bad listings, Mobile List/Map switcher, `"Trong vùng này"`, fullscreen, filter drawer, demo POIs, and admin/`?mapDebug=1` diagnostics overlay.
- **360px Header Overflow**: Fixed `LanguageToggle.tsx` unconditionally forcing `inline-flex` over `hidden sm:inline-flex`, eliminating the 26px horizontal overflow at `360x740`.

### Added
- `LocationPickerModal.tsx`, `updateBuildingLocation`, and `"Vị trí tòa nhà trên bản đồ"` section in `/host/properties` (`PropertyOpsPages.tsx`) with default-off listing sync and `locationConfirmed` audit status.
- `src/tests/unit/mapProviderService.test.ts` (5 unit tests) and `tests/e2e/map-rendering.spec.ts` (`MAP-01`..`MAP-18`).
- `docs/MAP_ENGINE_V2_REPORT.md`.

### Verified
- `npm run typecheck`: `PASS` (0 errors)
- `npm run test`: `PASS` (16/16 files, 207/207 tests)
- `npm run build`: `PASS`
- Chromium Playwright E2E (`preview:e2e`): `70/70 PASS` (includes live OSM tile smoke `MAP-04`, mocked failover `MAP-12`, mocked offline `MAP-18`, 6-breakpoint resize `MAP-09`, and Host picker persistence `MAP-17`).
- Live Vercel: `LIVE_VERIFICATION_PENDING`; GitHub Actions live CI: `EXTERNAL_CI_PENDING`.

## [2.0.0] — MEGA RELEASE 09 (Final Stabilization, Health API Runtime, V3.4 Auth & Leaflet Map)
### Fixed
- **P0 Health API Runtime (`BIZ-08` in Run `51297701784`)**: Created shared `/shared/appMeta.ts` and `/shared/health.ts` used by both `server.ts` and Vercel `api/health.ts` (`Content-Type: application/json; charset=utf-8`, `Cache-Control: no-store`, zero secrets). Added `preview:e2e` (`NODE_ENV=production HOST=127.0.0.1 tsx server.ts`), switched `playwright.config.ts` to `preview:e2e` with `reuseExistingServer: false` polling `/api/health`, added strict JSON 404 for unknown `/api/*` routes, and blocked SPA HTML fallback for missing static assets.
- **Map Page Overflow & Free OpenStreetMap**: Fixed root-cause `SafeImage.tsx` flex overflow bug (`w-full` wrapper pushing card text off-screen in `MapPage.tsx`) and upgraded `/ban-do` to interactive **Leaflet + free OpenStreetMap street tiles** (zero API key, zero watermark, dark-mode filter, NESTRA emerald/navy price pills, offset landmark badges, search radius ring).
- **Transaction Engine V3.4**: Enforced explicit `status === "ACTIVE"` on actor registry and membership rows, rejected conflicting `ACTIVE` + non-`ACTIVE` membership rows, verified target organization existence, and permitted explicit `landlord`/`org_owner` seed equivalence while blocking incompatible role drift.
- **Executive Subtitle Copy**: Removed literal `"NaN / Infinity"` words from `ExecutiveCommandCenterPage.tsx` subtitle so `SMOKE-03` and `E23` validate cleanly.
- **Repository Hygiene**: Added `test-results/`, `playwright-report/`, `playwright/.cache/`, and `blob-report/` to `.gitignore`.

### Added
- `src/tests/integration/healthRuntime.test.ts` (4 tests) and `src/tests/integration/mega09V34Auth.test.ts` (5 tests).
- `tests/e2e/runtime-health.spec.ts` (`RT-01`..`RT-05`).
- `docs/MEGA_09_STATUS.md`, `docs/HEALTH_API_RUNTIME.md`, `docs/TRANSACTION_V34_REPORT.md`, and updated `RELEASE_GATE_REPORT.md`, `CI_FAILURE_ANALYSIS.md`, `KNOWN_LIMITATIONS.md`, `IMPLEMENTATION_RESUME.md`.

### Verified
- `npm run typecheck`: `PASS` (0 errors)
- `npm run test`: `PASS` (15/15 files, 202/202 tests)
- `npm run build`: `PASS`
- Chromium Playwright E2E (`preview:e2e`): `56/56 PASS` in a single clean pass (`RT-01`..`RT-05` re-verified `5/5 PASS` after final OpenStreetMap tile switch).
- GitHub Actions live run: `EXTERNAL_CI_PENDING`; live Vercel: `LIVE_VERIFICATION_PENDING`.

## [2.0.0] — MEGA RELEASE 08 (Final Release Certification & Vercel Stabilization — DEMO_READY)
### Fixed
- **Package Lockfile Recovery (P0 Blocker)**: Resolved `ERESOLVE` peer dependency conflict (`esbuild@^0.25.0` vs `vite@8.4.4` `peerOptional esbuild@"^0.27.0 || ^0.28.0"`) by bumping `esbuild` to `^0.28.0`, adding `"engines": { "node": ">=22.0.0" }`, generating official `package-lock.json` via `npm install --package-lock-only` (no `--force` / `--legacy-peer-deps`), and verifying strict `npm ci` (430 packages).
- **Transaction Engine V3.3 (TX06–TX08)**: Enforced unknown-actor deny-by-default in `resolveAuthoritativeActor`, authoritative membership checks honoring non-`ACTIVE` (`SUSPENDED`/`INVITED`) records over seed `organizationId` plus `branchId` scoping, and `CREATION_ALLOWED_DOMAINS` allow-list + non-empty multi-resource resolver guards.
- **Route-Coverage E2E Specs (`E01`–`E40`)**: Added `switchDemoAccount` role switching across all 5 route-coverage spec files, fixed 3 route path mismatches (`/host/room-transfer`, `/host/accounts-payable`, `/host/utilities/quick-entry`), fixed `E23` subtitle assertion, and updated `.github/workflows/ci.yml` artifact upload to `if: always()`.

### Added
- **TX09 Regression Suite (`src/tests/integration/mega08Regression.test.ts`)**: 15 scenarios verifying unknown actors, spoofed roles, disabled/suspended accounts, suspended membership overrides, wrong branch/org, missing/empty multi-resource resolvers, invalid `isCreation`, duplicate `requestId` conflicts, locked periods, concurrent revision conflicts, post-commit UI recovery, and persistence failures.
- **MEGA 08 Docs**: Added/updated `MEGA_08_STATUS.md`, `CI_FAILURE_ANALYSIS.md`, `TRANSACTION_V33_REPORT.md`, `REAL_BUSINESS_E2E_REPORT.md`, `VERCEL_VERIFICATION_REPORT.md`, `RELEASE_GATE_REPORT.md`, `KNOWN_LIMITATIONS.md`, and `IMPLEMENTATION_RESUME.md`.

### Verified
- `npm ci`: `PASS` (430 packages, Node 22)
- `npm run typecheck`: `PASS` (0 errors)
- `npm run test`: `PASS` (13/13 files, 193/193 tests: 89 unit + 104 integration)
- Chromium Playwright E2E: `PASS` (51/51 specs verified: `47/51` initial full pass + `4/4` re-run after 4 spec fixes)
- Live GitHub Actions CI: `NOT_EXECUTED` (no `.git`/GitHub token in container); live Vercel: `LIVE_VERIFICATION_PENDING`.

## [2.0.0] — MEGA RELEASE 07 (Final Stabilization, CI Recovery & V3.2 Engine — DEMO_READY)
### Fixed
- **CI & Vercel Parity**: Installed `@playwright/test` (`1.66.1`) in `devDependencies`, added `.nvmrc` (`22`), switched `vite.config.ts` to `import.meta.dirname`, added Vercel serverless `api/health.ts` matching `server.ts` JSON contract, and updated `.github/workflows/ci.yml` to use `.nvmrc` and upload `test-results/`.
- **Transaction Engine V3.2 (TX01–TX05)**: Enforced mandatory resource ownership resolution (single/multi-resource/`isCreation`), authoritative actor registry check (blocking disabled accounts and spoofed roles), real post-commit UI recovery (`onSyncRecovery` + 5-value `commitStatus`), VN timezone period consistency (`accountingPeriod` vs `effectiveDate`), and role/org/audit guards on 5 legacy helpers.
- **UI Caller Hardening**: Added pending submit locks, inline Vietnamese errors, and stable `requestId` retries to `HostPortal.tsx` and `FinanceOpsPages.tsx`.
- **Real Chromium E2E**: Added `tests/e2e/helpers/auth.ts` (`switchDemoAccount`) and `tests/e2e/business-e2e.spec.ts` (**11/11 PASS** in real Chromium including F5 reload persistence & `/api/health` JSON contract).

### Verified
- `npm run typecheck`: `PASS` (0 errors)
- `npm run test`: `PASS` (12/12 files, 178/178 tests: 89 unit + 89 integration)
- Chromium Playwright (`nestra-smoke.spec.ts` + `business-e2e.spec.ts`): `11/11 PASS` (46.8s)
- Package version kept at `"2.0.0"` pending `package-lock.json` commit, GitHub Actions CI run, and live Vercel verification.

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
