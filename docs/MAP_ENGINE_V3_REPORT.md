# NESTRA PRO — SMART MAP ENGINE V3.0 REPORT

**Date:** 2026-12-23  
**Replaces / Consolidates:** Smart Map Engine V2.0 (`docs/MAP_ENGINE_V2_REPORT.md`)

## 1. Key V3.0 Upgrades

- **Shared Hook Consolidation (`src/components/map/useLeafletMap.ts`):** Eliminated ~260 lines of duplicated Leaflet lifecycle, `ResizeObserver`, debounced `invalidateSize()`, online/offline listeners, tile watchdog, zero-loop failover, dark/light filter toggle, and diagnostics logic. Both **`MapPage.tsx`** and **`LocationPickerModal.tsx`** now consume the **same** hook and provider registry.
- **Provider Policy & Verification Metadata (`src/services/MapProviderService.ts`):** Every provider now carries `usagePolicyUrl`, `lastVerifiedDate` (`2026-12-23`), and `availabilityStatus` (`AVAILABLE`, `DISABLED_POLICY`, `CUSTOM`). CARTO light/dark remain disabled due to 2 KB `"API KEY REQUIRED"` watermark responses.
- **Location Picker Integrity (`src/components/map/LocationPickerModal.tsx`):**
  - Added `MapProviderService.parseStrictCoordinateInput` — empty/whitespace input **never** coerces to `0`.
  - Rejects `NaN`, `Infinity`, malformed text, and out-of-range coordinates.
  - Guards unconfirmed demo defaults (requires explicit pin drag, edit, or confirm checkbox).
  - Supports **manual coordinate entry & save even when all tile providers are offline/unavailable** (`MAP-20`).
  - Displays saving spinner (`Đang lưu...`) and **only closes modal when atomic persistence returns `ok: true`**.
  - Added optional `"Ghi đè tin đăng đã xác nhận thủ công"` checkbox (default OFF) when syncing related listings.
- **Production Bundle Result:** `MapPage` chunk reduced from `36.69 kB` to `31.99 kB` via shared `useLeafletMap` chunk (`153.84 kB` incl. Leaflet library).

## 2. Verified Test Results

- Unit tests (`mapProviderService.test.ts`): **6/6 PASS** (incl. `parseStrictCoordinateInput`).
- Chromium E2E (`tests/e2e/map-rendering.spec.ts` `MAP-01..MAP-20`):
  - `MAP-04` **[LIVE SMOKE]**: Real `tile.openstreetmap.org` HTTP 200 PNG > 5 KB, `naturalWidth > 0`, zero CARTO requests — **PASS**.
  - `MAP-12` **[MOCKED]**: Primary OSM abort auto-fails over to `osm-hot`/`esri-world-street` — **PASS**.
  - `MAP-18` **[MOCKED]**: All tile hosts aborted -> `ERROR` banner + Retry + usable room list — **PASS**.
  - `MAP-19`: Empty input, out-of-range coords, and unconfirmed demo default rejected — **PASS**.
  - `MAP-20` **[MOCKED]**: Offline/failed tile providers still allow manual coordinate entry & atomic save — **PASS**.
- Visual inspection: Fresh desktop (`1440x900`) and mobile (`390x844`) screenshots verified real Ho Chi Minh City streets, crisp cards, header alignment, and attribution.
- Live Vercel (`https://nestra-pro.vercel.app/`): **`LIVE_VERIFICATION_PENDING`**.
