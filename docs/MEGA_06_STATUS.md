# NESTRA Pro — MEGA RELEASE 06 STATUS

- **Release Focus:** Feature Freeze, Transaction Completion & Vercel Release Certification
- **Package Version:** `2.0.0` (giữ nguyên cho đến khi Playwright Chromium E2E & Vercel Live Deploy đạt)
- **Logical Schema Version:** `3.0.0`
- **Physical IndexedDB Version:** `DB_VERSION = 4`
- **Baseline Verified Before Edits:** `10/10` test files, `151/151` tests PASS (Node `v22.24.0`, npm `10.9.9`)
- **Post-MEGA 06 Verified Automated Tests:** `11/11` test files, `170/170` tests PASS (`npm run test`), `npm run typecheck` PASS (0 errors)
- **Git Metadata:** `.git` không tồn tại trong container hiện tại (`NOT_EXECUTED` cho `git rev-parse HEAD`)
- **Target Grade:** `DEMO_READY` (Functional Demo ổn định trên IndexedDB; `PRODUCTION_PENDING` cho backend thương mại thật)

## Release Blockers Fixed in MEGA 06
1. **Post-Commit Sync Isolation (`TransactionRunner` V3.1):** Đã tách `input.onCommitted(...)` ra hoàn toàn khỏi callback `persist`. Nếu cập nhật UI sau commit ném ngoại lệ, giao dịch vẫn trả `ok: true` kèm `syncError`, không retry `execute`/`persist`, và tự tải lại trạng thái chuẩn từ IndexedDB.
2. **Vietnam Timezone Accounting Period (`resolveAccountingPeriodVN`):** Thay thế cắt chuỗi UTC `.toISOString().slice(0, 7)` bằng `Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit" })`. Từ chối ngày/kỳ không hợp lệ thay vì fallback sang UTC.
3. **Centralized 40-Domain Policy Registry (`TransactionPolicyRegistry.ts`):** Ràng buộc cứng `allowedRoles`, `requiresMembership`, `requireResourceOwnership`, `requiresAccountingPeriod`, `requiresAudit`, `requiresIdempotency` cho toàn bộ 40 domain. Caller chỉ được thu hẹp vai trò, không thể nới quyền hay tắt kiểm tra ownership.
4. **Authoritative Month-End Closing Check:** `TransactionCoordinator` đọc `monthEndClosings` từ authoritative state qua `resolveMonthEndClosings(authState)` thay vì tin vào mảng cũ do caller truyền vào.
5. **100% Critical Financial/Lifecycle Handler Migration:** Toàn bộ **20 handler trọng yếu** trong `AppContext.tsx` (19 legacy + `transferRoom`) đã được chuyển sang `async Promise<{ ok, duplicate?, error? }>` đi qua `runAppTransaction` V3.1, và 7 file UI caller đã được cập nhật `await`.
6. **Playwright E2E Suite Split:** Tách `tests/e2e/nestra-smoke.spec.ts` thành 3 smoke check gọn và 5 spec file độc lập với **40 test case rời rạc (E01–E40)**. Bổ sung `webServer` preview trong `playwright.config.ts` và bước `npm run build` trong `.github/workflows/ci.yml`.

## Honest Status Summary
| Hạng mục | Trạng thái |
| --- | --- |
| TypeScript (`npm run typecheck`) | `PASS` (0 errors) |
| Unit & Integration Tests (`npm run test`) | `PASS` (11/11 files, 170/170 tests) |
| Transaction Engine V3.1 & Policy Registry | `PASS` |
| Financial Certification F01–F08 (Vitest) | `PASS` |
| Playwright `@playwright/test` & Chromium in Container | `BLOCKED_ENVIRONMENT` (`NO_PLAYWRIGHT_PKG`, `NO_BROWSER_BIN`) |
| 40 Split E2E Spec Files (`tests/e2e/*.spec.ts`) | `IMPLEMENTED_NOT_TESTED` (chờ chạy trên CI GitHub Actions / máy có Chromium) |
| Live Vercel Deployment (`https://nestra-pro.vercel.app/`) | `NOT_EXECUTED` (container không có Vercel CLI/token) |
| Commercial Production Backend / Server RBAC / Real Payment | `PRODUCTION_PENDING` |
