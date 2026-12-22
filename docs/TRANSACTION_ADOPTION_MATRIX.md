# NESTRA Pro — Transaction Adoption Matrix (MEGA RELEASE 06)

Ghi nhận trung thực **từng handler riêng lẻ** (không gộp nhóm giả). Mọi kiểm soát quyền đều là **Demo Authorization** trên IndexedDB phía client, chưa phải Server-Side RBAC/RLS.

| # | Handler / Entrypoint | File | Domain | Engine | Async `Promise` | Ownership | VN Period | Idempotent |
| - | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `performMoveIn` | `src/contexts/AppContext.tsx` | `MOVE_IN` | V3.1 (`runAppTransaction`) | Yes | Yes | Yes | Yes |
| 2 | `performMoveOut` | `src/contexts/AppContext.tsx` | `MOVE_OUT` | V3.1 (`runAppTransaction`) | Yes | Yes | Yes | Yes |
| 3 | `recordDepositTransaction` | `src/contexts/AppContext.tsx` | `DEPOSIT_RECEIPT`/`REFUND`/`ADJUSTMENT` | V3.1 (`runAppTransaction`) | Yes | Yes | Yes | Yes |
| 4 | `issueInvoice` | `src/contexts/AppContext.tsx` | `INVOICE_ISSUE` | V3.1 (`runAppTransaction`) | Yes | Yes | Yes | Yes |
| 5 | `cancelInvoice` | `src/contexts/AppContext.tsx` | `INVOICE_CANCEL` | V3.1 (`runAppTransaction`) | Yes | Yes | Yes | Yes |
| 6 | `recordInvoicePayment` | `src/contexts/AppContext.tsx` | `PAYMENT_RECEIPT` | V3.1 (`runAppTransaction`) | Yes | Yes | Yes | Yes |
| 7 | `reversePayment` | `src/contexts/AppContext.tsx` | `PAYMENT_REVERSAL` | V3.1 (`runAppTransaction`) | Yes | Yes | Yes | Yes |
| 8 | `addExpense` | `src/contexts/AppContext.tsx` | `EXPENSE_PAYMENT` | V3.1 (`runAppTransaction`) | Yes | Yes | Yes | Yes |
| 9 | `addCashTransaction` | `src/contexts/AppContext.tsx` | `CASH_TRANSACTION` | V3.1 (`runAppTransaction`) | Yes | Yes | Yes | Yes |
| 10 | `renewContract` | `src/contexts/AppContext.tsx` | `CONTRACT_RENEWAL` | V3.1 (`runAppTransaction`) | Yes | Yes | Yes | Yes |
| 11 | `transferRoom` | `src/contexts/AppContext.tsx` | `ROOM_TRANSFER` | V3.1 (`runAppTransaction`) | Yes | Yes | Yes | Yes |
| 12 | `createRoomTransferOrder` | `src/contexts/AppContext.tsx` | `ROOM_TRANSFER` | V3.1 (`runAppTransaction`) | Yes | Yes | Yes | Yes |
| 13 | `executeRoomTransferOrder` | `src/contexts/AppContext.tsx` | `ROOM_TRANSFER` | V3.1 (`runAppTransaction`) | Yes | Yes | Yes | Yes |
| 14 | `recordOwnerDepositTx` | `src/contexts/AppContext.tsx` | `OWNER_DEPOSIT` | V3.1 (`runAppTransaction`) | Yes | Yes | Yes | Yes |
| 15 | `payMasterLeaseSchedule` | `src/contexts/AppContext.tsx` | `MASTER_LEASE_PAYMENT` | V3.1 (`runAppTransaction`) | Yes | Yes | Yes | Yes |
| 16 | `payCommissionEntitlement` | `src/contexts/AppContext.tsx` | `BROKER_COMMISSION` | V3.1 (delegates async) | Yes | Yes | Yes | Yes |
| 17 | `payCommissionEntitlementAsync` | `src/contexts/AppContext.tsx` | `BROKER_COMMISSION` | V3.1 (`runAppTransaction`) | Yes | Yes | Yes | Yes |
| 18 | `reverseCommissionEntitlement` | `src/contexts/AppContext.tsx` | `COMMISSION_REVERSAL` | V3.1 (`runAppTransaction`) | Yes | Yes | Yes | Yes |
| 19 | `recordCommissionClawbackRefund` | `src/contexts/AppContext.tsx` | `COMMISSION_CLAWBACK_REFUND` | V3.1 (`runAppTransaction`) | Yes | Yes | Yes | Yes |
| 20 | `executeOwnerPayoutAsync` | `src/contexts/AppContext.tsx` | `OWNER_PAYOUT` | V3.1 (`runAppTransaction`) | Yes | Yes | Yes | Yes |
| 21 | `payPayable` | `src/contexts/AppContext.tsx` | `MASTER_LEASE_PAYMENT`/`BROKER_COMMISSION`/`SUPPLIER_PAYMENT` | V3.1 (`runAppTransaction`) | Yes | Yes | Yes | Yes |
| 22 | `reverseFinancialPosting` | `src/contexts/AppContext.tsx` | `POSTING_REVERSAL` | V3.1 (`runAppTransaction`) | Yes | Yes | Yes | Yes |
| 23 | `handleFulfillOrder` | `src/features/host/MiniMartPages.tsx` | `RETAIL_FULFILL` | V3.1 (`runAppTransaction`) | Yes | Yes | Yes | Yes |
| 24 | `handleReturnOrder` | `src/features/host/MiniMartPages.tsx` | `RETAIL_RETURN` | V3.1 (`runAppTransaction`) | Yes | Yes | Yes | Yes |
| 25 | `handleStockIn` | `src/features/host/MiniMartPages.tsx` | `STOCK_ADJUSTMENT` | V3.1 (`runAppTransaction`) | Yes | Yes | N/A (non-fin) | Yes |
| 26 | Enterprise Ops transfers/close/reopen/GRN | `src/features/host/EnterpriseOpsPages.tsx` | `INTERNAL_TRANSFER`, `PERIOD_CLOSE`, `POST_LOCK_ADJUSTMENT`, `PROCUREMENT_RECEIPT` | V3.1 (`runAppTransaction`) | Yes | Yes | Yes | Yes |

## Non-Financial / Legacy Sync Helpers (Documented Honestly)
Các thao tác không phát sinh bút toán kế toán trực tiếp vẫn chạy đồng bộ trong `AppContext.tsx` qua `mutateState`/`setState` (giữ nguyên do Feature Freeze):
- `recalculateInvoice` (tính lại bản nháp chưa phát hành)
- `approveRoomTransferOrder` / `cancelRoomTransferOrder` (cập nhật trạng thái lệnh nháp)
- `addContractAppendix`, `addDebtPromise`, `createQRCode`, `revokeQRCode`, `updateAssetStatus`, `addStaffMember`
