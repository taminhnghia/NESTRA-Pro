# NESTRA PRO — TRANSACTION ENGINE V3

## Kiến trúc 12 bước (`src/services/TransactionCoordinator.ts`)

1. **RESOLVE_SESSION:** Bắt buộc `requestId`, `organizationId`, `actorId`, `actorRole` (tuyệt đối không mặc định `"system"`).
2. **AUTHORIZE:** Bắt buộc `allowedRoles` khác rỗng (deny-by-default) HOẶC `systemActorPolicy` tường minh có `policyId`, `approvedBy`, `allowedDomains`.
3. **PERIOD_FORMAT:** Với mọi nghiệp vụ thuộc `FINANCIAL_DOMAINS`, bắt buộc `accountingPeriod` hợp lệ dạng `YYYY-MM`.
4. **LOAD_AUTHORITATIVE_STATE:** Đọc bản mới nhất từ IndexedDB qua `TransactionRunner.ts` (không tin state cũ trên UI).
5. **RESOURCE_OWNERSHIP:** Khi `requireResourceOwnership: true`, ưu tiên `resolveResourceOrgId(authoritativeState)` và ghi đè `resourceOrganizationId` do caller gửi lên.
6. **VALIDATE:** Kiểm tra điều kiện miền trong `try/catch`.
7. **CHECK_IDEMPOTENCY:**
   - Khóa namespace: `${organizationId}::${domain}::${requestId}`.
   - Fingerprint: **FIPS 180-4 SHA-256** (`sha256:<64 hex>`) tính trên JSON canonical `{ domain, organizationId, payload }`.
   - Tái dùng cùng `requestId` khác `organizationId` / `domain` / `actorId` / `payload` → từ chối `IDEMPOTENCY_CONFLICT`.
   - Gửi lại chính xác cùng `organizationId` / `domain` / `requestId` / `actorId` / `payload` → trả về `{ ok: true, duplicate: true }` không chạy lại `execute`/`persist`.
8. **CHECK_PERIOD_LOCK:** Chặn giao dịch trên kỳ kế toán đã khóa.
9. **EXECUTE + MUTATION DETECTION:** Chụp snapshot canonical trước/sau `execute`; nếu code làm biến đổi trực tiếp (in-place mutation) state gốc → từ chối `INVARIANT_ERROR`.
10. **PREPARE_METADATA:** Bắt buộc `attachMetadata` nhúng đồng thời `AuditLog` và `IdempotencyRecord` cho các miền tài chính.
11. **ATOMIC_COMMIT:** `IndexedDBRepository.saveTransactionAtomically(state, expectedRevision, meta)` kiểm tra cả idempotency và `expectedRevision` trong **1 transaction IndexedDB `readwrite`**, đồng bộ `nextRev` lên cả `state.revision` và `IdempotencyRecord.commitRevision`.
12. **NOTIFY:** Thực thi trong `try/catch` cô lập — lỗi thông báo sau commit vẫn trả `ok: true` và **tuyệt đối không retry**.

## Xác minh hồi quy
- Toàn bộ 17 bài kiểm thử trong `src/tests/integration/mega05Regression.test.ts` **PASS**.
- Toàn bộ bộ test tổng thể: **10/10 file, 151/151 test PASS**.
