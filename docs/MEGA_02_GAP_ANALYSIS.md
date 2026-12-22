# NESTRA PRO — MEGA 02 GAP ANALYSIS (AUDIT THỰC TẾ SOURCE CODE)

## Các lỗi nghiêm trọng (P0/P1) phát hiện trực tiếp trong Baseline V2.0.0

1. **`src/features/host/V2BusinessPages.tsx:289-318` (CRITICAL — Sai số doanh thu P&L)**
   - `avgRent = sum(baseRent) / scopedRooms.length`, sau đó `ProfitabilityService.calculateKPIs` lấy `occupiedRooms * avgRent`.
   - Ví dụ 10 phòng Standard 3tr (đang thuê) + 10 phòng Premium 6tr (2 đang thuê): tính thành `12 × 4.5tr = 54.000.000 đ` thay vì **42.000.000 đ**.
   - Dòng 314: `brokerCommission: selectedBuildingId === "ALL" ? brokerCommission : 0` — gán hoa hồng bằng `0` khi lọc một tòa nhà.
   - Không lọc chi phí/hoa hồng theo kỳ báo cáo (`YYYY-MM`) và không khử trùng lặp giữa `expense.category === "commission"` với `commissionEntitlements`.

2. **`src/features/host/V2BusinessPages.tsx:111-130` & `src/services/OwnerSettlementService.ts` (CRITICAL — Chi trả chủ nhà thiếu giao dịch sổ quỹ & hạch toán)**
   - `handlePayout` chỉ cập nhật `state.ownerSettlements`. Không tạo `OwnerPaymentRecord`, `CashTransaction`, `FinancialPosting`, `AuditLog`, không kiểm tra số dư quỹ khả dụng (loại trừ cọc khách thuê), và không chống retry trùng bằng `requestId`.

3. **`src/contexts/AppContext.tsx:2413-2460` (CRITICAL — Persistence lạc quan sai sự thật)**
   - `payCommissionEntitlement` gọi `setState()` rồi `notify("Đã thanh toán...")` ngay lập tức trước khi `IndexedDBRepository.saveStateWithRevision()` hoàn thành. Nếu IndexedDB lỗi hoặc bị chặn quota / conflict giữa 2 tab, UI vẫn báo thành công giả.

4. **`src/pages/provider/ServiceProviderPortal.tsx:32, 78-80` (CRITICAL — Lộ dữ liệu chéo & hardcode ID)**
   - Hardcode `organizationId: "org-1"`, `providerId: "prv-1"`, `serviceId: "svc-custom"`.
   - Dùng trực tiếp `state.serviceBookings || []` cho mọi tài khoản provider mà không lọc `organizationId`/`providerId`.
   - `DemoAccount` chưa có trường `providerId` để gắn chặt danh tính nhà cung cấp.

5. **`vercel.json:4` (HIGH — Sai rewrite cho brand assets & thiếu serverless `/api/health`)**
   - Regex loại trừ tĩnh chưa bao gồm `favicon.svg`, `nestra-icon-512.png`, `apple-touch-icon.png`, `nestra-avatar.*`, `nestra-thumbnail.*` → trên Vercel sẽ bị rewrite về `/index.html`.
   - `/api/health` hiện chỉ tồn tại trong `server.ts` (Express local), thiếu handler `/api/health.ts` tương thích Vercel Serverless Functions.

6. **Business logic fallbacks `"org-1"`**
   - Phát hiện ở `V2BusinessPages.tsx`, `V2PlatformPages.tsx`, `RentalBusinessPages.tsx`, `PartnerPortal.tsx`, `BrokerPortal.tsx`, `AppContext.tsx:2363`, `TenantPortal.tsx:712`, `CommunityPages.tsx:375`. Cần thay bằng kiểm tra ngữ cảnh tổ chức/hợp đồng thực tế và hiển thị trạng thái rỗng/từ chối rõ ràng khi thiếu quyền.

7. **Các module nghiệp vụ còn ở mức Foundation (LEVEL 1–2) cần nâng cấp thành module chạy thật (LEVEL 4)**
   - NESTRA Mini Mart (Product Master, multi-warehouse inventory, POS, `/tenant/store`, `/tenant/cart`, `/tenant/orders`, Reusable Containers, retail accounting dedup).
   - Smart Access / Camera / Parking / Visitor / Emergency Center (simulator an toàn, tuyệt đối không lưu sinh trắc học thô và không khóa cửa vì công nợ).
   - Enterprise OS (Procurement PO→GRN→AP, Suppliers, Multi-fund Cash Transfers, Month-End Closing Lock, Budget vs Actual, Owner Investment ROI).
   - Public Demo Experience Center (`/demo`) cho phép chuyển vai trò có kiểm soát (tắt tự động khi `production`).
