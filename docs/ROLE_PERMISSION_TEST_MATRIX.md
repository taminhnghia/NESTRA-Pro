# NESTRA Pro — Role & Permission Test Matrix (Demo Authorization)

**Lưu ý bảo mật quan trọng:** Hệ thống hiện là **Functional Demo** lưu trữ trên IndexedDB phía client. Mọi kiểm tra quyền dưới đây được thực thi bởi `TransactionPolicyRegistry` + `TransactionRunner` V3.1 trong trình duyệt (chống thao tác nhầm và sai quyền trong Demo), **KHÔNG thay thế Server-Side RBAC/RLS trong môi trường thương mại**.

| Test ID | Quy tắc kiểm chứng | Domain | Kết quả |
| --- | --- | --- | --- |
| V31-01 | Đủ 40/40 domain có chính sách tập trung (`requiresAudit`, `requiresIdempotency`, `requiresMembership`, `requireResourceOwnership`) | All 40 | `PASS` |
| V31-05 | Caller cố nới quyền (`allowedRoles: ["tenant"]` trên `PAYMENT_REVERSAL`) bị từ chối với `AUTHORIZATION_ERROR` | `PAYMENT_REVERSAL` | `PASS` |
| V31-06 | Caller cố tắt `requireResourceOwnership: false` trên domain tài chính vẫn bị kiểm tra và chặn cross-org | `CASH_TRANSACTION` | `PASS` |
| V31-07 | Tài khoản ngoài tổ chức (không có `organizationId` khớp & không có `organizationMemberships` `ACTIVE`) bị chặn | `CASH_TRANSACTION` | `PASS` |
| T02–T04 | Thiếu `actorId`, thiếu `actorRole`, hoặc `allowedRoles` rỗng bị từ chối mặc định (deny-by-default) | All | `PASS` |
| T05 | Thiếu `resourceOrganizationId` khi `requireResourceOwnership: true` bị từ chối | All | `PASS` |
| T10 | Tái sử dụng `requestId` khác org/actor/domain/payload bị chặn `IDEMPOTENCY_CONFLICT` | All | `PASS` |
