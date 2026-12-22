# NESTRA Pro — MEGA RELEASE 03 Test Matrix

Ngày cập nhật: 2026-12-22
Kết quả tự động: **8/8 file test — 114/114 tests PASS** (`vitest run`), `tsc --noEmit`: **PASS**.
Kiểm thử trình duyệt Playwright E2E: **NOT EXECUTED** (chưa cài `@playwright/test` trong môi trường container; đã tạo sẵn `playwright.config.ts`, `tests/e2e/nestra-smoke.spec.ts` và `.github/workflows/ci.yml`).

| Test ID | Mô tả | Loại | Trạng thái |
|---|---|---|---|
| TEST 01 | Mini Mart chặn 2 dòng × 6 cùng SKU khi tồn 10 (không âm kho) | Integration | PASS |
| TEST 02 | Tách sổ vỏ bình nước (`WATER_19L`) và bình gas (`GAS_CYLINDER`) | Integration | PASS |
| TEST 03 | `returnOrder` abort nguyên tử khi reversal posting thất bại | Integration | PASS |
| TEST 04 | Chuyển quỹ nội bộ chặn khác tổ chức | Integration | PASS |
| TEST 05 | Chặn ghi sổ / chuyển quỹ vào kỳ đã khóa tại domain service | Integration | PASS |
| TEST 06 | `migrateStateToV30` chạy 3 lần idempotent, không bơm lại seed | Integration | PASS |
| TEST 07 | `LeadCreated` gửi 3 lần cùng key chỉ tạo 1 lead | Integration | PASS |
| TEST 08 | `ContractActivated` cập nhật listing sang `OCCUPIED` (mock adapter) | Integration | PASS |
| TEST 09 | `TransactionCoordinator` trả `ok: false` khi persist lỗi | Integration | PASS |
| TEST 10 | `TransactionCoordinator` chặn stale revision (xung đột tab) | Integration | PASS |
| TEST 11 | Cách ly nhà cung cấp dịch vụ (`ORG_FORBIDDEN`) | Integration | PASS |
| TEST 12 | AI `LocalRuleProvider` hoạt động với 0 API key | Integration | PASS |
| TEST 13 | `vercel.json` giữ `/api/*` và loại trừ static assets | Integration | PASS |
| TEST 14 | Liên thông hợp đồng, hóa đơn, cọc, P&L, đối soát 9 cặp, pricing, automation | Integration | PASS |
| E2E Smoke | Playwright desktop & mobile viewport | E2E Browser | NOT EXECUTED |
