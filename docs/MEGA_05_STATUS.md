# NESTRA PRO — MEGA RELEASE 05 STATUS

- **Package Version:** `2.0.0` (chưa nâng lên `4.0.0`/`4.5.0` vì Playwright Chromium E2E thật và xác minh Vercel production chưa chạy trong môi trường container này)
- **Logical Schema Version:** `3.0.0`
- **Physical IndexedDB Version:** `DB_VERSION = 4` (không phá hủy dữ liệu)
- **Runtime:** Node `v22.24.0`
- **Git metadata trong container:** Không có `.git` — không chạy được `git rev-parse` / `git diff` / `git push`
- **Kết quả kiểm thử tự động hiện tại:** `npm run typecheck` **0 lỗi**, `npm run test` **10/10 file, 151/151 test PASS**

## Bảng trạng thái theo module (status tags trung thực)

| Module | Route / File chính | Trạng thái |
|---|---|---|
| Transaction Engine V3 (`sha256Hex`, 12-step pipeline, deny-by-default auth, mutation detection, notify isolation) | `src/services/TransactionCoordinator.ts`, `src/services/TransactionRunner.ts`, `src/repositories/indexeddb/IndexedDBRepository.ts` | `INTEGRATION_TESTED` |
| Chi trả hoa hồng môi giới (async + legacy sync delegate) | `src/contexts/AppContext.tsx` (`payCommissionEntitlementAsync`) | `INTEGRATION_TESTED` |
| Chi trả chủ nhà (async atomic) | `src/contexts/AppContext.tsx` (`executeOwnerPayoutAsync`) | `INTEGRATION_TESTED` |
| Chuyển quỹ nội bộ, Khóa/Mở lại kỳ, GRN đơn mua | `src/features/host/EnterpriseOpsPages.tsx` | `INTEGRATION_TESTED` |
| Mini Mart POS, Giao đơn, Hoàn trả, Nhập kho | `src/features/host/MiniMartPages.tsx` | `INTEGRATION_TESTED` |
| Room 360 Workspace | `/host/room-360` (`src/features/host/Room360WorkspacePage.tsx`) | `IMPLEMENTED_NOT_TESTED` (chưa E2E Chromium) |
| Executive Command Center | `/host/executive` (`src/features/host/ExecutiveCommandCenterPage.tsx`) | `IMPLEMENTED_NOT_TESTED` (chưa E2E Chromium) |
| Ecosystem Integration Hub (16 adapters) | `/host/integrations` (`src/features/host/EcosystemIntegrationHubPage.tsx`) | `IMPLEMENTED_NOT_TESTED` (mock/not-configured) |
| Data Integrity Center | `/host/data-integrity` (`src/features/host/DataIntegrityCenterPage.tsx`) | `DEMO_READY` |
| Đối soát 9 cặp | `/host/reconciliation` | `INTEGRATION_TESTED` |
| Các handler đồng bộ còn lại trong `AppContext.tsx` (`recordInvoicePayment`, `reversePayment`, `recordDepositTransaction`, `addExpense`, `performMoveIn`, `performMoveOut`, `payPayable`, `payMasterLeaseSchedule`, `reverseFinancialPosting`) | `src/contexts/AppContext.tsx` | `PARTIALLY_IMPLEMENTED` (chưa route qua `runAppTransaction`) |
| Playwright Chromium E2E (`E01`–`E40`) | `tests/e2e/nestra-smoke.spec.ts` | `NOT_IMPLEMENTED` thực thi trong container (spec đã có, chưa cài `@playwright/test` & Chromium) |
| Production Backend / Auth / Payment / IoT / e-Invoice | `src/services/adapters/ProductionAdapters.ts` | `PRODUCTION_PENDING` |

## Ghi chú trung thực
- Không có API key hoặc dịch vụ trả phí nào bị bắt buộc ở trình duyệt.
- `DEFAULT_BRAND_CONFIG.brandName === "NESTRA"` được giữ nguyên (unit test pass).
- Không có tính năng camera phòng ngủ, khóa cửa theo công nợ, hay tự động thanh toán/sửa hợp đồng.
