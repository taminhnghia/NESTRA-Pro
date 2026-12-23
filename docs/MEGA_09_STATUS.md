# NESTRA Pro — MEGA RELEASE 09 Status

- **Release:** MEGA RELEASE 09 — Final Stabilization & Pilot Demo RC
- **Baseline commit (per prompt):** `b075ea01ada4f4a18da0005884a7a06fffa74144`
- **GitHub Actions Run reported:** `51297701784` (`50/51` PASS; sole failure: `BIZ-08` `/api/health` returned `text/html`)
- **Package version:** `2.0.0` (kept intentionally until external GitHub Actions & Vercel live gates pass)
- **Logical schema version:** `3.0.0` (`shared/appMeta.ts`)
- **Physical IndexedDB version:** `DB_VERSION = 4` (`shared/appMeta.ts`)
- **Transaction Engine:** `V3.4` (client-side demo authorization — NOT commercial production security)

## Verified Results

| Hạng mục | Trạng thái | Bằng chứng |
|---|---|---|
| Shared Health Contract (`shared/appMeta.ts`, `shared/health.ts`) | **PASS** | Single source of truth dùng chung giữa `server.ts` và Vercel `api/health.ts`, strict headers `application/json; charset=utf-8` & `Cache-Control: no-store`, không lộ secrets. |
| Production Preview Runtime (`preview:e2e`) | **PASS** | `NODE_ENV=production HOST=127.0.0.1 tsx server.ts`; phục vụ `dist/`, `/api/health` 200 JSON, `/api/*` 404 JSON, static asset 404 (không trả HTML), SPA deep-link 200 HTML; Playwright `reuseExistingServer: false`. |
| Map Page Fix & Free Leaflet OpenStreetMap | **PASS** | Đã sửa root cause `SafeImage.tsx` (`w-full` đẩy tràn text trong flex row), nâng cấp `MapPage.tsx` sang `leaflet` + tile OpenStreetMap miễn phí (không API key, không watermark), xác nhận bằng screenshot `1440x900`. |
| Transaction Engine V3.4 | **PASS** | Bắt buộc `status === "ACTIVE"` tường minh, từ chối xung đột nhiều membership, kiểm tra vai trò membership (hỗ trợ tương đương `landlord`/`org_owner`), kiểm tra tổ chức tồn tại/hoạt động. |
| `npm run typecheck` | **PASS** | `tsc --noEmit` — 0 lỗi. |
| `npm run test` (Vitest) | **PASS** | **15/15 file, 202/202 tests PASS** (thêm `healthRuntime.test.ts` + `mega09V34Auth.test.ts`). |
| Chromium E2E (`preview:e2e`) | **PASS (local Chromium)** | **56/56 PASS trong 1 lượt duy nhất** trước chỉnh sửa tile OpenStreetMap (`MapPage.tsx`), sau đó `runtime-health.spec.ts` (gồm `RT-05`) chạy lại PASS. |
| Repository Hygiene (`.gitignore`) | **PASS (local)** | Đã thêm `test-results/`, `playwright-report/`, `playwright/.cache/`, `blob-report/` và dọn artifact local (không có `.git` trong container để `git rm --cached`). |
| GitHub Actions live run | **EXTERNAL_CI_PENDING** | Container không có `.git`/token để push và chạy CI trực tiếp. |
| Live Vercel (`https://nestra-pro.vercel.app/`) | **LIVE_VERIFICATION_PENDING** | Container không có Vercel CLI token. |
