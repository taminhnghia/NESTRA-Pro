# NESTRA PRO — MEGA 10 IMPLEMENTATION MATRIX

| Phase | Area | Key Files | Policy / Contract | Verification | Status |
| --- | --- | --- | --- | --- | --- |
| 01 | Baseline Audit | `docs/MEGA_10_BASELINE_AUDIT.md`, `docs/MEGA_10_IMPLEMENTATION_MATRIX.md` | Preserve existing features/data | Codebase audit | `DEMO_READY` |
| 02 | Smart Map Engine V3.0 | `src/components/map/useLeafletMap.ts`, `src/services/MapProviderService.ts`, `src/pages/public/MapPage.tsx`, `src/components/map/LocationPickerModal.tsx` | Free OSM/HOT/Esri + policy metadata; CARTO disabled | `MAP-01..MAP-20`, `mapProviderService.test.ts` | `PASS` |
| 03 | Security & Data Integrity | `src/services/BuildingLocationService.ts`, `src/services/TransactionPolicyRegistry.ts`, `src/contexts/AppContext.tsx`, `src/services/DataQualityService.ts`, `src/features/host/DataIntegrityCenterPage.tsx` | `BUILDING_LOCATION_UPDATE` atomic tx, RBAC, org isolation, read-only integrity | `SEC-LOC-01..04`, `DQ-GEO-01`, `V31-01` | `PASS` |
| 04 | Global UI/UX & Responsive | `src/components/common/LanguageToggle.tsx`, `src/index.css` | Zero 360px overflow, dark/light map filters | `MAP-09`, `MAP-10`, `MAP-11`, `E37..E39` | `PASS` |
| 05 | Property 360 & Room 360 | `src/features/host/PropertyOpsPages.tsx`, `Room360WorkspacePage.tsx` | Existing routes preserved | `E05..E09`, `MAP-17` | `PASS` |
| 06 | NESTRA Connect & GEO | `src/services/NestraConnectService.ts`, `src/services/NestraGeoContract.ts` | Mock Connect + `NOT_CONFIGURED` GEO adapters | `GEO-CONTRACT-01` | `MOCK_ONLY` / `PRODUCTION_PENDING` |
| 07–11 | Owner/Broker/Resident/Mart/BI/Automation | Existing modular portals & services | Zero duplication; existing flows reused | Full E2E `72/72` & Vitest `215/215` | `DEMO_READY` |
| 13 | Financial Acceptance (`F01..F10`) | `src/tests/integration/mega10Certification.test.ts`, `mega06Certification.test.ts` | Period lock, idempotency, exact actual rent | `FIN-F01..F08` + `mega06..09` | `PASS` |
| 15 | CI & Vercel | `package-lock.json`, `server.ts`, `api/health.ts` | `preview:e2e` runtime parity | Local `PASS`; Live CI/Vercel pending | `EXTERNAL_CI_PENDING` / `LIVE_VERIFICATION_PENDING` |
