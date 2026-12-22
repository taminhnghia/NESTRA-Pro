# NESTRA PRO — MEGA RELEASE 06 BASELINE

- **Baseline Commit (per directive):** `826af688e94a6a232d1855d257be459b9b9ea3b9`
- **Git Metadata in Container:** Không có `.git` (`fatal: not a git repository`) — không chạy được `git rev-parse` / `git diff`.
- **Node / npm:** `v22.24.0` / `10.9.9`
- **Package Version:** `2.0.0` (chưa nâng lên `4.5.0` cho đến khi toàn bộ release gates thực sự đạt)
- **Logical Schema Version:** `3.0.0`
- **Physical IndexedDB Version:** `DB_VERSION = 4`

## Kết quả chạy kiểm thử baseline thực tế (TRƯỚC khi sửa MEGA 06)
- `npm run typecheck`: **PASS (0 errors)**
- `npm run test`: **10/10 files, 151/151 tests PASS** (3.91s)
  - `src/tests/unit/coreServices.test.ts`: 50/50
  - `src/tests/unit/v12Services.test.ts`: 19/19
  - `src/tests/unit/v13CoreAndBusiness.test.ts`: 12/12
  - `src/tests/unit/v20MegaRelease.test.ts`: 8/8
  - `src/tests/integration/workflows.test.ts`: 1/1
  - `src/tests/integration/v20FinancialAcceptance.test.ts`: 3/3
  - `src/tests/integration/mega02Acceptance.test.ts`: 7/7
  - `src/tests/integration/mega03Acceptance.test.ts`: 14/14
  - `src/tests/integration/mega04Acceptance.test.ts`: 20/20
  - `src/tests/integration/mega05Regression.test.ts`: 17/17

## Các lỗ hổng P0 xác nhận trước khi sửa MEGA 06
1. **`TransactionRunner.ts` post-commit bug:** `input.onCommitted(...)` đang được gọi **bên trong** `persist` callback. Nếu `onCommitted` throw sau khi IndexedDB đã commit, `TransactionCoordinator.run` bắt lỗi thành `PERSISTENCE_ERROR` dù DB đã ghi xong.
2. **`TransactionRunner.ts` UTC period default:** `new Date().toISOString().slice(0, 7)` dùng UTC thay vì múi giờ `Asia/Ho_Chi_Minh`.
3. **Thiếu Centralized Domain Policy Registry:** Caller tự truyền `allowedRoles` và `requireResourceOwnership`.
4. **Domain tài chính chưa đủ:** Thiếu `MOVE_IN`, `MOVE_OUT`, `PAYMENT_REVERSAL`, `POSTING_REVERSAL`, `MASTER_LEASE_PAYMENT`, `CONTAINER_DEPOSIT`, `CONTAINER_REFUND`, `STOCK_VALUATION_ADJUSTMENT`, `INVOICE_CANCEL`, `CONTRACT_RENEWAL`, `OWNER_DEPOSIT`, `COMMISSION_REVERSAL`, `COMMISSION_CLAWBACK_REFUND`, `CASH_TRANSACTION`.
5. **19 handler legacy trong `AppContext.tsx` chưa chạy qua Transaction Engine V3:** `performMoveIn`, `performMoveOut`, `recordDepositTransaction`, `recalculateInvoice`, `issueInvoice`, `cancelInvoice`, `recordInvoicePayment`, `reversePayment`, `addExpense`, `addCashTransaction`, `renewContract`, `createRoomTransferOrder`, `executeRoomTransferOrder`, `recordOwnerDepositTx`, `payMasterLeaseSchedule`, `reverseCommissionEntitlement`, `recordCommissionClawbackRefund`, `payPayable`, `reverseFinancialPosting`.
6. **Playwright & E2E thật:** Chưa có `@playwright/test` trong `node_modules` / `package.json`; file `tests/e2e/nestra-smoke.spec.ts` chỉ có 7 test blocks gộp nhãn E01–E40.
7. **FEATURE FREEZE:** Không tạo thêm module/dashboard mới trong MEGA 06.
