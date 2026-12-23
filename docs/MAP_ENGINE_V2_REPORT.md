# NESTRA PRO — HOTFIX 09.1: SMART MAP ENGINE V2.0 REPORT

**Project:** NESTRA Pro (`FUNCTIONAL DEMO`)  
**Package Version:** `2.0.0` | **Logical Schema:** `3.0.0` | **IndexedDB:** `DB_VERSION = 4`  
**Baseline Commit (reported):** `cfc69ff602aa10b0888dc453225dd22081c5c4c7`  
**Date:** 2026-12-23  

---

## 1. Root Cause Analysis (Why the map failed to render properly before HOTFIX 09.1)

1. **CARTO watermark tiles (2 KB PNG):** Requests to `basemaps.cartocdn.com` returned HTTP `200 image/png` payloads (~2,049 bytes) stamped with `"API KEY REQUIRED"`, causing users to see blank/watermarked tiles instead of real maps.
2. **Missing Leaflet resilience & container safeguards:** Earlier builds lacked scoped `.nestra-leaflet-host` CSS safeguards (`max-width: none !important; max-height: none !important` against Tailwind img resets), pane z-index rules, `ResizeObserver` + debounced `invalidateSize()` on tab/fullscreen/viewport changes, and React StrictMode-safe teardown.
3. **No multi-provider failover or watchdog:** A single tile provider outage/timeout left the map blank with no fallback provider, no `OFFLINE`/`ERROR` state machine, and no Retry action.
4. **Unisolated invalid listing coordinates:** A single listing with `NaN`, `Infinity`, or out-of-range coordinates could break Leaflet bounds/marker rendering.
5. **Tile layer tear-down on filter/theme changes:** Coupling `syncDiagnostics` and `mapDark` into the tile layer `useEffect` caused unnecessary reloads when changing filters or toggling light/dark theme (fixed in this hotfix).
6. **Header overflow at `360x740`:** `LanguageToggle.tsx` unconditionally appended `inline-flex`, overriding `hidden sm:inline-flex` and pushing the hamburger button 26px off-screen on 360px mobile viewports.

---

## 2. Live HTTP Tile Provider Probe Results (Zero API Key)

| Provider ID | URL Template | Status | Content-Type | Sample Size | Decision |
| --- | --- | --- | --- | --- | --- |
| `osm-standard` | `https://tile.openstreetmap.org/{z}/{x}/{y}.png` | `HTTP 200` | `image/png` | `38,354 B` | **ENABLED (Primary #1)** |
| `osm-hot` | `https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png` | `HTTP 200` | `image/png` | `36,115 B` | **ENABLED (Backup #1)** |
| `esri-world-street` | `https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}` | `HTTP 200` | `image/jpeg` | `36,948 B` | **ENABLED (Backup #2)** |
| `carto-positron` | `https://basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png` | `HTTP 200` | `image/png` | `2,049 B` | **DISABLED** (watermark `"API KEY REQUIRED"`) |
| `carto-dark-matter` | `https://basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png` | — | — | — | **DISABLED** (requires key) |

> **Fair-Use & Attribution Note:** All enabled free public tile layers preserve full provider attribution (`OpenStreetMap contributors`, `Humanitarian OSM Team`, `Esri`). No tile bulk-downloading or proxy circumvention is performed.

---

## 3. Architecture & Changed Files

- **`/src/services/MapProviderService.ts`** (new): Provider registry, `CITY_PRESETS` (`HO_CHI_MINH`, `HA_NOI`, `DA_NANG`), `DEMO_REFERENCE_POIS` (clearly flagged `isDemo: true`), `isValidCoordinate`, `normalizeCityId`, `validateListingsCoordinates`, zero-loop `getNextProvider`, and deterministic proximity clustering (`clusterListings`).
- **`/src/pages/public/MapPage.tsx`** (upgraded to Smart Map Engine V2.0): StrictMode-safe Leaflet lifecycle, `ResizeObserver` + debounced `invalidateSize()`, engine state machine (`INITIALIZING | LOADING | READY | DEGRADED | SWITCHING_PROVIDER | ERROR | OFFLINE`), watchdog + automatic failover across free providers, Retry button, online/offline listeners, stable `syncDiagnosticsRef`, in-place light/dark tile filter toggle (`nestra-tiles-dark`/`nestra-tiles-light`), clustering, "Trong vùng này", fit view, fullscreen, permission-gated geolocation, collapsible filter drawer (radius `1/3/5/10/20 km`, type, max price, verified, available, reset), demo POI layer, Mobile List/Map switcher, floating preview card, and admin/`?mapDebug=1`-only diagnostics overlay.
- **`/src/components/map/LocationPickerModal.tsx`** (new): Interactive draggable Leaflet pin modal with lat/lng inputs, validation, and default-off checkbox for syncing related listings.
- **`/src/features/host/PropertyOpsPages.tsx`**: Added `"Vị trí tòa nhà trên bản đồ"` section showing `locationConfirmed` vs `"Demo / chưa xác nhận"` badges, current coordinates (`streetAddress · legacyArea`), related listing count, and `"Chọn vị trí trên bản đồ"` button calling `updateBuildingLocation`.
- **`/src/types/domain.ts`** & **`/src/contexts/AppContext.tsx`**: Added optional `locationConfirmed` / `locationUpdatedAt` on `Building` and implemented `updateBuildingLocation` with strict coordinate validation, audit logging, and opt-in listing sync.
- **`/src/index.css`**: Scoped `.nestra-leaflet-host` safeguards, tile theme filters, pane z-indexes, zoom control & attribution dark/light styles.
- **`/src/components/common/LanguageToggle.tsx`**: Fixed responsive `hidden` class override preventing 26px overflow at `360x740`.
- **Tests Added:**
  - `/src/tests/unit/mapProviderService.test.ts` (5 unit tests)
  - `/tests/e2e/map-rendering.spec.ts` (`MAP-01`..`MAP-18`, separating **live-provider smoke** `MAP-04` from **mocked failover/offline tests** `MAP-12` and `MAP-18`)

---

## 4. Verification Summary (Exact Final Source Revision)

| Gate | Command / Scope | Result |
| --- | --- | --- |
| TypeScript Check | `npm run typecheck` (`tsc --noEmit`) | **PASS** (0 errors) |
| Unit & Integration | `npm run test` (Vitest) | **PASS** (16/16 files, **207/207 tests**) |
| Production Build | `npm run build` (Vite) | **PASS** (Leaflet CSS/JS bundled cleanly) |
| Chromium E2E (All Specs) | `PLAYWRIGHT_PORT=4193 ... npx playwright test --project=chromium --workers=3` | **PASS** (**70/70 tests**, 3.2m) |
| Live Tile Smoke (`MAP-04`) | Real `tile.openstreetmap.org` HTTP 200 PNG, `naturalWidth > 0`, `> 5 KB`, zero CARTO requests | **PASS** |
| Mocked Failover (`MAP-12`) | Aborted `tile.openstreetmap.org` -> auto-switched to `osm-hot`/`esri-world-street` | **PASS** |
| Mocked All-Down (`MAP-18`) | All tile hosts aborted -> `ERROR` banner + Retry + usable room list | **PASS** |
| Responsive Resize (`MAP-09`) | `360/390/768/1024/1440/1920` -> `<= 2px` overflow, real visible map box | **PASS** |
| Host Location Picker (`MAP-17`) | `/host/properties` -> edit coords -> save -> F5 reload persistence | **PASS** |
| Visual Inspection | Inspected `map-v2-desktop.png`, `map-v2-mobile.png`, `map-v2-dark.png` | **PASS** (real HCMC street tiles, clean cards, crisp header/controls, dark mode works) |
| Vercel Live Deployment | `https://nestra-pro.vercel.app/` | **`LIVE_VERIFICATION_PENDING`** (no Vercel CLI token in sandbox) |
| GitHub Actions Live CI | External repo workflow | **`EXTERNAL_CI_PENDING`** (no `.git` / GitHub token in sandbox) |

---

## 5. Known Notes & Limitations

- Free public OSM / OSM HOT / Esri tile endpoints are suitable for Functional Demo & Pilot traffic; commercial production scale should configure a dedicated/self-hosted or paid SLA tile provider via `MapProviderConfig`.
- Reference POIs (`DEMO_REFERENCE_POIS`) are demo fixtures and distances are straight-line Haversine estimates.
- Existing non-blocking Vite chunk size warning remains for `ManagementToolsPages` / `index` (unrelated to HOTFIX 09.1).
