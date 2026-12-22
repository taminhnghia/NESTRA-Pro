# NESTRA PRO — TRANSACTION ENGINE V3 ADOPTION MATRIX

| Nghiệp vụ | File / Hàm | Domain V3 | Trạng thái áp dụng |
|---|---|---|---|
| Chi trả hoa hồng môi giới (async) | `AppContext.tsx#payCommissionEntitlementAsync` | `BROKER_COMMISSION` | **ADOPTED_V3** |
| Chi trả hoa hồng môi giới (legacy sync) | `AppContext.tsx#payCommissionEntitlement` | `BROKER_COMMISSION` (delegate async) | **ADOPTED_V3** |
| Chi trả chủ nhà | `AppContext.tsx#executeOwnerPayoutAsync` | `OWNER_PAYOUT` | **ADOPTED_V3** |
| Chuyển quỹ nội bộ | `EnterpriseOpsPages.tsx#handleTransfer` | `INTERNAL_TRANSFER` | **ADOPTED_V3** |
| Khóa sổ kỳ kế toán | `EnterpriseOpsPages.tsx#handleLock` | `PERIOD_CLOSE` | **ADOPTED_V3** |
| Mở lại kỳ kế toán | `EnterpriseOpsPages.tsx#handleReopen` | `POST_LOCK_ADJUSTMENT` | **ADOPTED_V3** |
| Nhận hàng đơn mua (GRN) | `EnterpriseOpsPages.tsx` PO table | `PROCUREMENT_RECEIPT` | **ADOPTED_V3** |
| Bán hàng POS Mini Mart | `MiniMartPages.tsx#handleCreatePosOrder` | `RETAIL_SALE` | **ADOPTED_V3** |
| Giao đơn Mini Mart | `MiniMartPages.tsx#handleFulfillOrder` | `RETAIL_FULFILL` | **ADOPTED_V3** |
| Hoàn trả đơn Mini Mart | `MiniMartPages.tsx#handleReturnOrder` | `RETAIL_RETURN` | **ADOPTED_V3** |
| Nhập thêm tồn kho Mini Mart | `MiniMartPages.tsx#handleStockIn` | `STOCK_ADJUSTMENT` | **ADOPTED_V3** |
| Thu tiền hóa đơn / Đảo thanh toán | `AppContext.tsx#recordInvoicePayment`, `reversePayment` | — | **PENDING_MIGRATION** (sync `setState`) |
| Giao dịch tiền cọc | `AppContext.tsx#recordDepositTransaction` | — | **PENDING_MIGRATION** (sync `setState`) |
| Chi phí vận hành | `AppContext.tsx#addExpense` | — | **PENDING_MIGRATION** (sync `setState`) |
| Bàn giao nhận/trả phòng | `AppContext.tsx#performMoveIn`, `performMoveOut` | — | **PENDING_MIGRATION** (sync `setState`) |
| Thanh toán khoản phải trả / thuê tổng | `AppContext.tsx#payPayable`, `payMasterLeaseSchedule` | — | **PENDING_MIGRATION** (sync `setState`) |
| Đảo bút toán tài chính | `AppContext.tsx#reverseFinancialPosting` | — | **PENDING_MIGRATION** (sync `setState`) |
| Chuyển phòng | `AppContext.tsx#createRoomTransferOrder`, `executeRoomTransferOrder` | — | **PENDING_MIGRATION** (sync `setState`) |

> **Cam kết trung thực:** Hệ thống chưa đạt 100% adoption cho toàn bộ mutator trong `AppContext.tsx`. 11 luồng trọng yếu đã chạy qua `runAppTransaction` V3 + atomic IndexedDB commit; 8 nhóm handler đồng bộ legacy được ghi nhận rõ là `PENDING_MIGRATION` cho đợt tiếp theo.
