# NESTRA Pro — CI Failure Analysis (MEGA RELEASE 07)

- **Baseline commit (theo yêu cầu):** `c72461bcf9e0a57bbfb9ea3a8257dc9e58c8aa2c`
- **GitHub Actions live logs:** `NOT_EXECUTED` — môi trường hiện tại không có `.git` hay GitHub API token để đọc logs thực tế từ GitHub.

## Các nguyên nhân CI FAILURE cụ thể đã xác minh trực tiếp trong mã nguồn
1. **Thiếu `@playwright/test` trong `package.json` `devDependencies`:** Script `"test:e2e": "playwright test"` và các file `tests/e2e/*.spec.ts` import `@playwright/test`, nhưng trước MEGA 07 gói này chưa được cài. **Đã sửa:** cài `@playwright/test` (`1.66.1`) vào `devDependencies`.
2. **Thiếu `package-lock.json`:** Workflow gọi `npm ci` và `cache: npm`; khi thiếu hoặc lệch `package-lock.json`, `npm ci` sẽ thoát lỗi ngay ở bước cài dependencies. **Hành động bắt buộc trên máy local/GitHub:** chạy `npm install` để sinh và commit `package-lock.json` đồng bộ với `package.json`.
3. **E2E tests không chuyển sang vai trò Host trước khi mở route `/host/*`:** Khi chạy Chromium thật với phiên mới, mặc định tài khoản là `Người tìm nhà` nên màn hình hiển thị bảo mật `"Bạn chưa thuộc tổ chức quản lý nào"`. **Đã sửa:** thêm helper `tests/e2e/helpers/auth.ts` (`switchDemoAccount`) và cập nhật `nestra-smoke.spec.ts` + `business-e2e.spec.ts` — đã chạy đạt **11/11 PASS** trên Chromium thật!
4. **Cấu hình Node chưa đồng bộ (`.nvmrc`):** Đã thêm `.nvmrc` (`22`) và chuyển `.github/workflows/ci.yml` sang `node-version-file: .nvmrc`.
5. **Thiếu Vercel serverless `/api/health.ts`:** `vercel.json` rewrite `/api/*` nhưng repo trước đó chỉ có Express route trong `server.ts`, dẫn tới rủi ro 404/HTML fallback trên Vercel. **Đã sửa:** thêm `api/health.ts` khớp schema `{ success: true, data: { status: "ok", mode: "demo", ... } }`.
6. **Cảnh báo Vite 8 native config (`__dirname`):** Đã đổi sang `import.meta.dirname` trong `vite.config.ts`.
7. **Artifact upload CI:** Đã bổ sung `test-results/` (screenshot + trace khi lỗi) cùng `playwright-report/` trong `.github/workflows/ci.yml`.

## Lệnh chạy kiểm chứng đầy đủ bên ngoài AI Studio
```bash
npm install        # cập nhật package-lock.json đồng bộ
npm ci
npm run typecheck
npm run test
npm run build
npx playwright install --with-deps chromium
npm run test:e2e -- --project=chromium
```
