# NESTRA Pro — Data Recovery & Persistence Report (MEGA RELEASE 06)

- **Physical IndexedDB Version:** `DB_VERSION = 4`
- **Logical Schema Version:** `3.0.0`
- **Atomic Persistence:** `IndexedDBRepository.saveTransactionAtomically(nextState, expectedRevision, meta)` ghi đồng thời state + `auditLog` + `idempotencyRecord` kèm kiểm soát optimistic concurrency `revision`.

## Kiểm chứng khôi phục & lỗi lưu trữ (Vitest)
| Hạng mục | Cơ chế | Kết quả |
| --- | --- | --- |
| Backup JSON hợp lệ | `IndexedDBRepository.validateBackupJson(json)` | `PASS` (`DR-01`) |
| Backup thiếu mảng bắt buộc (`organizations`, `rooms`, `listings`) | `validateBackupJson` từ chối an toàn | `PASS` (`DR-01`) |
| Backup JSON bị hỏng cú pháp | `validateBackupJson` bắt lỗi & trả `{ ok: false }` | `PASS` (`DR-01`) |
| Storage lỗi (`QuotaExceededError`) | `runAppTransaction` trả `{ ok: false }`, không gọi `onCommitted` | `PASS` (`V31-04`) |
| Lỗi đồng bộ UI sau commit | `runAppTransaction` giữ `{ ok: true, syncError }`, không retry ghi, gọi `loadState` để đồng bộ lại | `PASS` (`V31-03`) |
| F5 Reload trên trình duyệt thật | Kiểm chứng qua `tests/e2e/reliability-responsive.spec.ts` (`E36`) | `IMPLEMENTED_NOT_TESTED` |
