# Transaction Engine V2 Adoption Matrix

| Luồng giao dịch | Caller hiện tại | TransactionCoordinator V2 | Persisted IdempotencyRegistry | Trạng thái |
|---|---|---|---|---|
| Chi trả chủ nhà (async) | `AppContext.executeOwnerPayoutAsync` | Có (11 bước, deny-by-default) | Có (`idempotencyRegistry`) | ĐÃ ÁP DỤNG |
| Thanh toán hoa hồng môi giới (async) | `AppContext.payCommissionEntitlementAsync` | Có (11 bước, deny-by-default) | Có (`idempotencyRegistry`) | ĐÃ ÁP DỤNG |
| Chuyển quỹ nội bộ | `EnterpriseOpsService.executeInternalCashTransfer` | Kiểm tra tại Domain Service (org/role/period/requestId) | Chưa qua `AppContext` async wrapper | ĐỀ XUẤT BƯỚC TIẾP |
| Mini Mart tạo/giao/trả đơn | `MiniMartPages.tsx` → `MiniMartService` | Kiểm tra RBAC, khoá kỳ, atomic posting-first | Chưa qua `AppContext` async wrapper | ĐỀ XUẤT BƯỚC TIẾP |
| Hoa hồng (sync legacy) | `AppContext.payCommissionEntitlement` | Dùng `CommissionCoordinator` | Không (giữ tương thích cũ) | LEGACY |
| Thu/chi tiền cọc, điều chỉnh hóa đơn | `AppContext` sync handlers | Domain service guard | Chưa qua `AppContext` async wrapper | ĐỀ XUẤT BƯỚC TIẾP |

Ghi chú trung thực: Không tuyên bố 100% mutation đã đi qua `TransactionCoordinator V2`. Hai luồng tiền lớn async (`executeOwnerPayoutAsync`, `payCommissionEntitlementAsync`) đã áp dụng đầy đủ V2 + persisted `idempotencyRegistry`.
