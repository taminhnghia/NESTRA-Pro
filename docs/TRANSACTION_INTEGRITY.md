# NESTRA Pro — MEGA RELEASE 03 Transaction Integrity & Migration Guide

## 1. Global Transaction Coordinator (`src/services/TransactionCoordinator.ts`)
Chuẩn hóa pipeline 8 bước dùng chung:
`Validate -> Authorize -> Check Revision -> Period Lock -> Execute -> Persist -> Verify -> Notify`.

- Khóa concurrency theo `requestId` để chống double-click / race condition.
- Kiểm tra `expectedRevision` chống ghi đè giữa nhiều tab.
- Chặn giao dịch vào kỳ đã khóa (`MonthEndClosingRecord.status === "LOCKED"`).
- Không báo thành công giả nếu bước `execute` hoặc `persist` trả `ok: false`.

## 2. Hardening Mini Mart (`src/services/MiniMartService.ts`)
- Tổng hợp số lượng theo `(productId, warehouseId)` trước khi kiểm tra tồn kho (chặn âm kho).
- Đọc `containerType` động từ Product Master (`WATER_19L`, `WATER_20L`, `GAS_CYLINDER`, `CRATE`, `LOANED_ASSET`).
- Tách sổ vỏ theo `(organizationId, roomId, tenantId?, containerType)`.
- `returnOrder` hỗ trợ trả toàn bộ và từng phần, thực hiện bút toán đảo TRƯỚC; nếu lỗi sẽ hủy hoàn toàn (không sửa tồn kho, trạng thái, công nợ, cọc vỏ).

## 3. Hardening Cash Management (`src/services/EnterpriseOpsService.ts`)
- Bắt buộc cả tài khoản nguồn và đích thuộc cùng `organizationId`.
- Chặn chuyển quỹ vào kỳ kế toán đã khóa.
- Chặn tái sử dụng `requestId` cho payload khác số tiền/tài khoản.
- Bảo vệ khoản tiền cọc giữ hộ và tiền hạn chế sử dụng.

## 4. Data Migration (`src/repositories/indexeddb/IndexedDBRepository.ts`)
- Giữ nguyên `DB_VERSION = 4` vật lý (không xóa database IndexedDB của người dùng).
- Tách riêng `SCHEMA_VERSION = "3.0.0"` logic.
- `migrateStateToV30()` hoàn toàn idempotent: với state `>= "2.0.0"`, các mảng V3.5 mới được khởi tạo `[]`, tuyệt đối không bơm lại dữ liệu demo đã bị người dùng xóa.
