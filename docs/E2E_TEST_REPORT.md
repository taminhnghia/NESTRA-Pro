# Báo cáo Kiểm thử E2E Trình duyệt (Trung thực)

- **Ngày kiểm tra:** 2026-12-22
- **Công cụ:** Playwright (`npx --no-install playwright --version`)
- **Kết quả kiểm tra môi trường:** `PLAYWRIGHT_NOT_INSTALLED`

## Trạng thái thực tế

- **Playwright Browser E2E:** **NOT EXECUTED** (môi trường container không cài sẵn Playwright/Chromium).
- **Vitest Unit & Integration Tests:** **PASSED — 7/7 files, 100/100 tests** (bao gồm bộ nghiệm thu `src/tests/integration/mega02Acceptance.test.ts` với Test A–F, chính sách an toàn Smart Access và Enterprise Ops).
- **TypeScript Typecheck (`npm run typecheck`):** **PASSED (exit 0)**.

## Danh sách cần chạy trên máy có Playwright trước khi gắn nhãn V2.8.0

1. Đăng nhập qua `/demo` với 10 vai trò, xác nhận reload giữ nguyên trạng thái IndexedDB.
2. Kiểm tra `/provider/dashboard` dưới tài khoản NCC A (`partner@nestra-demo.vn`) và NCC B (`homecare@nestra-demo.vn`) không lộ chéo đơn.
3. Thực hiện đặt hàng Mini Mart tại `/tenant/store`, giao hàng tại `/host/mini-mart`, xác nhận trừ tồn kho và tách cọc vỏ.
4. Thực hiện chi trả chủ nhà tại `/host/owner-settlements` và chi trả hoa hồng tại `/host/brokers-commissions`, reload kiểm chứng dữ liệu bền vững.
