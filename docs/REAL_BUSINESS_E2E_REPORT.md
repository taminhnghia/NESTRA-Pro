# NESTRA Pro — Real Business E2E Report (MEGA RELEASE 06)

## Tình trạng thực thi trình duyệt thật (Playwright Chromium)
- **Trạng thái môi trường container:** `BLOCKED_ENVIRONMENT` (`NO_PLAYWRIGHT_PKG`, `NO_BROWSER_BIN`, không có Chromium trong `/root/.cache/ms-playwright`).
- **Không giả mạo PASS:** Toàn bộ 40 bài E2E dưới đây được đánh dấu `IMPLEMENTED_NOT_TESTED` cho đến khi chạy thực tế trên GitHub Actions CI (`npx playwright install --with-deps chromium && npm run test:e2e`) hoặc máy local có Chromium.

## Danh sách file E2E đã tách độc lập (40 `test(...)` blocks rời rạc)
| File | Phạm vi | Số test block | Trạng thái |
| --- | --- | --- | --- |
| `tests/e2e/nestra-smoke.spec.ts` | Smoke checks nhanh (`SMOKE-01`..`SMOKE-03`) | 3 | `IMPLEMENTED_NOT_TESTED` |
| `tests/e2e/rental-lifecycle.spec.ts` | E01–E10: Trang chủ, Marketplace, Demo, Dashboard, Phòng, Room 360, Hợp đồng, Chuyển phòng, Gia hạn, Tenant | 10 | `IMPLEMENTED_NOT_TESTED` |
| `tests/e2e/financial-flows.spec.ts` | E11–E20: Hóa đơn, Cọc, Sổ quỹ, Chi phí, P&L, Financial Engine, Đối soát 9 cặp, Chủ nhà, Khóa sổ, Điện nước | 10 | `IMPLEMENTED_NOT_TESTED` |
| `tests/e2e/business-flows.spec.ts` | E21–E28: Master Lease, Hoa hồng môi giới, Executive Command, Revenue, Automation, AI, Bookings, Integrations | 8 | `IMPLEMENTED_NOT_TESTED` |
| `tests/e2e/commerce-flows.spec.ts` | E29–E34: Mini Mart Dashboard/POS/Kho, Smart Access, Connect API, Bảo trì | 6 | `IMPLEMENTED_NOT_TESTED` |
| `tests/e2e/reliability-responsive.spec.ts` | E35–E40: Data Integrity, F5 Reload, Mobile 390px, Tablet 768px, Fallback deep-link | 6 | `IMPLEMENTED_NOT_TESTED` |
| **Tổng E01–E40** | **Đầy đủ 40 case tách riêng** | **40** (+ 3 smoke) | `IMPLEMENTED_NOT_TESTED` |

## Cải tiến CI/Config trong MEGA 06
- `playwright.config.ts`: Đã thêm `webServer` tự khởi động `npm run preview -- --port 3000 --host 127.0.0.1 --strictPort` và `baseURL: http://127.0.0.1:3000`.
- `.github/workflows/ci.yml`: Đã thêm bước `npm run build` trong job `e2e` trước khi chạy `npm run test:e2e`.
