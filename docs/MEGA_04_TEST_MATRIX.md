# MEGA 04 Test Matrix & Evidence

## Tự động hóa (Vitest — Đã chạy thực tế)
- **Kết quả:** `9/9` test files, **`134/134` tests PASSED** (`npm run typecheck && npm run test`).
- **Bộ nghiệm thu mới:** `src/tests/integration/mega04Acceptance.test.ts` (**20/20 PASS**):
  - `TEST 01`: 2 dòng × 6 cùng SKU trên tồn 10 → từ chối, tồn giữ nguyên 10 — PASS
  - `TEST 02`: 2 vỏ nước + 1 vỏ gas → 2 sổ riêng theo `containerType` Product Master; thiếu `containerType` → từ chối — PASS
  - `TEST 03`: Không có HĐ hiệu lực hoặc thiếu `debtLimitAmount` → từ chối `ROOM_DEBT` — PASS
  - `TEST 04`: Giả lập lỗi ghi IndexedDB → không báo thành công giả — PASS
  - `TEST 05`: 2 caller mua cùng lúc món hàng cuối → chỉ 1 thành công (revision conflict) — PASS
  - `TEST 06`: Trùng `requestId` khác payload → từ chối `conflict`; trùng payload (khác thứ tự key) → idempotent skip — PASS
  - `TEST 07`: Chuyển quỹ chéo tổ chức → từ chối — PASS
  - `TEST 08`: Giao dịch trong kỳ đã khóa → từ chối `periodLocked` — PASS
  - `TEST 09`: Cọc req 5M / thu 4M / phòng mới 7M → nộp thêm 3M — PASS
  - `TEST 10`: 10×3M + 2×6M đang thuê + 8×6M trống → doanh thu thực tế 42M, lấp đầy 60% — PASS
  - `TEST 11`: Nợ chủ nhà 50M, quỹ 100M, chi 20M → nợ 30M, quỹ 80M — PASS
  - `TEST 12`: Tồn 100, vốn 5k, bán 8k, mua 10 `ROOM_DEBT` → tồn 90, DT 80k, GV 50k, LG 30k, nợ 80k; gắn hóa đơn không tính trùng DT — PASS
  - `TEST 13`: Phòng trống 1 ngày không kích hoạt rule 30 ngày — PASS
  - `TEST 14`: Đổi ảnh giữ nguyên giá → tăng `version` tin đăng Connect — PASS
  - `TEST 15`: Sự kiện cũ đến sau sự kiện mới → không ghi đè bản mới — PASS
  - `TEST 16`: Migration chạy 3 lần liên tiếp → không mất/nhân đôi dữ liệu — PASS
  - `TEST 17`: Lỗi bút toán đảo khi trả hàng → hủy nguyên tử, không đổi tồn/trạng thái — PASS
  - `TEST 18`: Provider A truy cập Provider B khác tổ chức → từ chối — PASS
  - `TEST 19`: Lên lịch chuyển phòng tương lai → phòng cũ giữ `OCCUPIED`, HĐ cũ giữ `ACTIVE` — PASS
  - `TEST 20`: Không có API key → `LocalRuleProvider` vẫn tạo báo cáo từ dữ liệu local — PASS

## Playwright Browser E2E (Gate C)
- **File:** `tests/e2e/nestra-smoke.spec.ts` (E01–E35 logical checks), `.github/workflows/ci.yml`
- **Trạng thái:** **NOT EXECUTED** trong container (thiếu `@playwright/test` và Chromium). Không đánh dấu `PASS` giả.

## Vercel Live Verification (Gate D)
- **Target URL:** `https://nestra-pro.vercel.app/`
- **Trạng thái:** **LIVE VERIFICATION PENDING** (không có quyền push GitHub / truy cập deploy live từ container).
