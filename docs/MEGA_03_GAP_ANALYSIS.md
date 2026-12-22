# MEGA RELEASE 03 — Phân tích Khoảng cách (Gap Analysis)

## Các lỗi P0 phát hiện trực tiếp trong source code

1. **`src/services/MiniMartService.ts`:**
   - Dòng 202, 216, 228: hardcode `containerType: "WATER_19L"`, gộp sai bình gas và bình nước vào cùng một sổ vỏ.
   - Dòng 52 & 165–170: kiểm tra tồn kho từng dòng riêng lẻ, cho phép 2 dòng cùng SKU × 6 vượt tồn 10 (tồn âm -2).
   - Dòng 346: `if (revRes.ok) reversalPosting = revRes.posting;` — nếu tạo bút toán đảo thất bại vẫn trả `ok: true`, cộng tồn và chuyển `RETURNED`.
   - Thiếu kiểm tra `organizationId`/`warehouseId` khớp giữa đơn hàng và sản phẩm, thiếu trả hàng từng phần, thiếu check khóa kỳ kế toán.
2. **`src/services/EnterpriseOpsService.ts`:**
   - `executeInternalCashTransfer`: chưa chặn chuyển quỹ giữa 2 tài khoản khác `organizationId`.
   - Chưa kiểm tra `isPeriodLocked()`, chưa kiểm tra số dư khả dụng sau tiền cọc giữ hộ, chưa validate tái sử dụng `requestId` khác nội dung.
3. **`src/repositories/indexeddb/IndexedDBRepository.ts`:**
   - Cần tách bạch `SCHEMA_VERSION` logic với `DB_VERSION = 4` vật lý (không tăng `DB_VERSION` vì không đổi object store).
   - Khi nâng cấp từ schema `>= 2.0.0`, các mảng mở rộng bị thiếu phải khởi tạo rỗng `[]` thay vì bơm lại demo records.
4. **Thiếu kiến trúc tích hợp & kiểm thử tự động:**
   - Chưa có `TransactionCoordinator`, `ReconciliationService`, `NestraConnectService`, `RevenueManagementService`, `AutomationEngineService`, `AIPropertyIntelligenceService`, `playwright.config.ts`, `.github/workflows/ci.yml`.
