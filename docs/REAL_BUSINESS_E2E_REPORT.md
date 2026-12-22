# NESTRA PRO — REAL BUSINESS E2E & VERCEL VERIFICATION REPORT

## 1. Real Business E2E (Playwright Chromium)
- **File spec:** `tests/e2e/nestra-smoke.spec.ts` (đã mở rộng tới `E01`–`E40`, bổ sung `/host/room-360`, `/host/executive`, `/host/integrations`).
- **Trạng thái thực thi trong container:** **NOT_EXECUTED**.
- **Nguyên nhân:** `node_modules/@playwright` chưa được cài đặt trong môi trường hiện tại (`package.json` chưa có `@playwright/test` và Chromium binary). Không giả mạo kết quả `PASS`.
- **Cách chạy trong CI / local có internet:**
  1. `npm install -D @playwright/test`
  2. `npx playwright install --with-deps chromium`
  3. `npm run test:e2e`
- **CI Workflow:** `.github/workflows/ci.yml` đã đồng bộ `node-version: 22` khớp với runtime container (`v22.24.0`) và có bước chạy `npm run test:e2e` + upload artifact `playwright-report/`.

## 2. Vercel Readiness (kiểm tra tĩnh)
- `vercel.json` bảo toàn `/api/*` và loại trừ static assets khỏi SPA fallback (có unit/integration test `TEST 13` pass).
- `api/health.ts` và endpoint `/api/health` trong `server.ts` tồn tại, không yêu cầu secret trả phí.
- **Trạng thái live deploy (`https://nestra-pro.vercel.app/`):** **NOT_EXECUTED** (container không có quyền truy cập Vercel/GitHub deployment).
- **Khuyến nghị:** Giữ `package.json` version ở `"2.0.0"` cho đến khi Playwright E2E thật và Vercel live smoke check cùng PASS.
