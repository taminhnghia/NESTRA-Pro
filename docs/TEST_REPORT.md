# BÁO CÁO KIỂM CHỨNG — NESTRA PRO V2.0.0

- **Công cụ:** Vitest (`v5.1.2`), TypeScript (`tsc --noEmit`), Vite Build.
- **Kết quả kiểm thử tự động:** **6/6 test files passed, 93/93 tests passed**.
  - `src/tests/unit/coreServices.test.ts` (50 tests) — PASS
  - `src/tests/unit/v12Services.test.ts` (19 tests) — PASS
  - `src/tests/unit/v13CoreAndBusiness.test.ts` (12 tests) — PASS
  - `src/tests/unit/v20MegaRelease.test.ts` (8 tests) — PASS
  - `src/tests/integration/workflows.test.ts` (1 test) — PASS
  - `src/tests/integration/v20FinancialAcceptance.test.ts` (3 tests) — PASS

## 3 Bài Kiểm Thử Nghiệm Thu Bắt Buộc
1. **Financial Acceptance**: 120 phòng, 108 thuê, 4M/phòng, 250M thuê tổng, 65M vận hành, 12M hoa hồng (+ 432M tiền cọc bị loại trừ) → `90%`, `432,000,000 đ` DT, `48,000,000 đ` vacancy loss (chỉ tham khảo), `105,000,000 đ` LN, `~24.31%` biên LN — **PASS**.
2. **Master Lease Acceptance**: 30M thuê tổng, 12 phòng, 4M/phòng, 6M cố định → `48,000,000 đ` DT, `36,000,000 đ` chi cố định, `12,000,000 đ` LN, hòa vốn `9` phòng (`75%`) — **PASS**.
3. **Commission Atomic & Idempotency**: 4M đã duyệt → chi `1.5M` (`PARTIALLY_PAID`, còn `2.5M`) → retry cùng `requestId` (không tạo giao dịch trùng, còn `2.5M`) → chi `2.5M` (`PAID`, còn `0`, đúng `2` giao dịch) → thử chi quá hạn mức thất bại nguyên tử → đảo `PAID` tạo clawback `OPEN` với `recoveredAmount = 0` → hoàn trả đủ `4M` (`RECOVERED`) — **PASS**.
