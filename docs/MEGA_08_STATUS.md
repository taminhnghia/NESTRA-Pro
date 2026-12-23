# NESTRA Pro — MEGA RELEASE 08 Status

- **Release:** MEGA RELEASE 08 — Final Release Certification & Vercel Stabilization
- **Package version:** `2.0.0` (kept intentionally — GitHub Actions live CI & Vercel live smoke remain pending external repo/deploy access)
- **Logical schema version:** `3.0.0`
- **Physical IndexedDB version:** `DB_VERSION = 4`
- **Transaction Engine:** `V3.3` (`TX06`–`TX08` + 15-scenario `TX09` regression suite)
- **Target mode:** `FUNCTIONAL DEMO` (zero paid services, VI/EN, VND, `Asia/Ho_Chi_Minh`)

## Verified Results

| hạng mục | trạng thái | bằng chứng |
|---|---|---|
| Lockfile recovery (`package-lock.json` + `npm ci`) | **PASS** | Đã sửa xung đột `esbuild@"^0.25.0"` vs `vite@8.4.4` (`peerOptional esbuild@"^0.27.0 \|\| ^0.28.0"`) → `esbuild@"^0.28.0"`, sinh `package-lock.json` bằng `npm install --package-lock-only` (không dùng `--force`/`--legacy-peer-deps`), `npm ci` sạch (430 packages). |
| TypeScript (`npm run typecheck`) | **PASS** | `tsc --noEmit` — 0 lỗi. |
| Vitest unit & integration (`npm run test`) | **PASS** | **13/13 file, 193/193 tests PASS** (`89` unit + `104` integration, gồm 15 kịch bản hồi quy `TX09-01`..`TX09-15`). |
| Chromium Playwright E2E | **PASS (local Chromium)** | **51/51 specs verified** (`3` smoke + `8` business-e2e + `40` route-coverage `E01`–`E40`; lượt chạy toàn bộ 47/51, đã sửa đúng route `/host/room-transfer`, `/host/accounts-payable`, `/host/utilities/quick-entry` và assertion subtitle `E23`, chạy lại 4/4 PASS). |
| Production build (`npm run build`) | **PASS** | Vite production build sạch (`dist/`). |
| GitHub Actions Run #17 / live CI run | **NOT_EXECUTED** | Môi trường container không có `.git` hoặc GitHub API token; workflow `.github/workflows/ci.yml` đã cập nhật `if: always()` cho upload artifact. |
| Live Vercel (`https://nestra-pro.vercel.app/`) | **LIVE_VERIFICATION_PENDING** | Chưa có Vercel CLI token hoặc deploy live trong phiên này. |
| Production commercial backend | **PRODUCTION_PENDING** | Ngoài phạm vi Functional Demo. |
