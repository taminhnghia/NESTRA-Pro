# NESTRA Pro — Transaction Engine V3.2 Report (MEGA RELEASE 07)

**Lưu ý bảo mật:** Mọi cơ chế phân quyền trong V3.2 là **Client-Side Demo Authorization** trên IndexedDB; không thay thế Server-Side RBAC/RLS trong môi trường thương mại production.

| Hạng mục | Nội dung đã hoàn thiện | Kiểm chứng tự động |
| --- | --- | --- |
| **TX01 — Mandatory Resource Resolution** | Bắt buộc có `resolveResourceOrgId`, `resolveResourceOrgIds` (kiểm tra MỌI tài nguyên trong giao dịch đa tài nguyên), hoặc `isCreation: true` (xác minh tổ chức tồn tại trong authoritative state). Loại bỏ hoàn toàn fallback trả về `input.organizationId`. Đã cập nhật `addExpense`, `addCashTransaction`, `transferRoom`. | `PASS` (`TX01-A`, `TX01-B`, `TX01-C`) |
| **TX02 — Authoritative Actor Resolution** | Đối chiếu tài khoản với `DEMO_ACCOUNTS` / `accountRegistry` trước khi tin vai trò caller. Từ chối tài khoản `DISABLED`/`SUSPENDED` và chặn giả mạo vai trò (role spoofing). | `PASS` (`TX02-A`, `TX02-B`) |
| **TX03 — Post-Commit UI Recovery & `commitStatus`** | Phân biệt 5 trạng thái kết quả: `COMMITTED`, `COMMITTED_WITH_SYNC_ERROR`, `DUPLICATE`, `REJECTED`, `PERSISTENCE_FAILED`. Khi `onCommitted` ném ngoại lệ sau commit, tự reload authoritative state, gọi `onSyncRecovery(reloaded)`, KHÔNG retry ghi. | `PASS` (`TX03`, `TX03-B`) |
| **TX04 — Accounting Period Consistency** | Khi cung cấp đồng thời `accountingPeriod` và `effectiveDate`, tính kỳ từ `effectiveDate` theo `Asia/Ho_Chi_Minh` và từ chối nếu không khớp (ngoại lệ duy nhất: `POST_LOCK_ADJUSTMENT`). | `PASS` (`TX04`) |
| **TX05 — Legacy Mutation Audit** | Bổ sung kiểm tra vai trò, cô lập tổ chức, kiểm tra đầu vào và `withAudit` cho `recalculateInvoice`, `addDebtPromise`, `addContractAppendix`, `approveRoomTransferOrder`, `cancelRoomTransferOrder`. | `PASS` (`tsc --noEmit` + regression suite) |
| **UI Caller Hardening** | Thêm khóa `pending` chống bấm đúp, giữ modal mở & hiện lỗi tiếng Việt, giữ ổn định `requestId` khi retry tại `HostPortal.tsx` và `FinanceOpsPages.tsx`. | `PASS` |
