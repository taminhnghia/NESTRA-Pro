# NESTRA Pro — Smart Rental & Living Platform

**Tiếng Việt:** Nền tảng tìm thuê và quản lý nhà ở thông minh.  
**Tagline (VI):** Tổ ấm thông minh. Cuộc sống tốt hơn.  
**Tagline (EN):** Smarter Homes. Better Living.  
**Phiên bản hiện tại:** `2.1.0` (**V2.1-RC1 / SMP 11**)  
**Transaction Engine:** `V3.4` (`41` domain giao dịch nguyên tử)  
**Map Engine:** `Smart Map V3.1` (Leaflet + OSM/HOT/Esri miễn phí, tự động chuyển nguồn dự phòng)  
**Schema Logic:** `3.0.0` · **IndexedDB:** `v4`  
**Chế độ mặc định:** `Functional Demo` (không yêu cầu API key trả phí)

## Kiến trúc tổng quan
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, React Router v7, Recharts, Leaflet, Lucide Icons, `qrcode`, `exceljs`.
- **Error Boundary & UX 2.1:** Bọc toàn bộ route trong `ErrorBoundary`, bổ sung Command Palette (`Ctrl+K`) có ghim lối tắt, thao tác nhanh và tìm kiếm tòa nhà/phòng/khách/hợp đồng.
- **Smart Map V3.1:** Hook dùng chung `useLeafletMap.ts` cho cả `/ban-do` và trình chọn vị trí tòa nhà (`LocationPickerModal.tsx`), hỗ trợ clustering, lọc trong vùng bản đồ, lọc giá/loại/diện tích/tiện ích, geoloation có xin quyền, toàn màn hình, dark/light theme, offline fallback và nhập tọa độ thủ công.
- **Transaction Engine V3.4 (41 domains):** Tập trung chính sách tại `TransactionPolicyRegistry.ts`, bảo đảm RBAC, org membership, resource ownership, period lock, idempotency và audit trail — bao gồm domain `BUILDING_LOCATION_UPDATE`.
- **Production Foundation:** Schema PostgreSQL/Supabase (`database/schema.sql`) có `idempotency_keys`, `outbox_events`, indexes và RLS policies; adapter hợp đồng PayOS (`verifyPayOSWebhookContract`), fail-closed guards (`assertProductionFailClosed`) và trung tâm thiết lập dịch vụ một lần (`/admin/service-setup`).
- **Backend Runtime:** Express (`server.ts`) và Vercel Serverless Function (`api/health.ts`) dùng chung hợp đồng `/shared/health.ts` & `/shared/appMeta.ts` kèm bộ security headers tương thích Leaflet.

## Cổng làm việc & đường dẫn chính
- **Public Marketplace:** `/`, `/tim-kiem`, `/ban-do`, `/tim-bang-ai`, `/video`, `/o-ghep`, `/dich-vu`, `/so-sanh`, `/da-luu`, `/bang-gia-thue`, `/tools/rental-business-simulator`, `/demo`, `/qr/:token`.
- **Host / Operations:** `/host/dashboard`, `/host/buildings`, `/host/rooms`, `/host/contracts`, `/host/invoices`, `/host/utilities/quick-entry`, `/host/cashbook`, `/host/reconciliation`, `/host/data-integrity`, `/host/mini-mart`, `/host/nestra-connect`.
- **Portals theo vai trò:** `/owner/dashboard`, `/broker/dashboard`, `/tenant/dashboard`, `/partner/dashboard`, `/provider/dashboard`, `/admin/dashboard`.
- **Admin & Service Setup Center:** `/admin/service-setup`, `/admin/data-quality`, `/admin/permissions`, `/admin/translations`, `/admin/system-health`, `/admin/audit-logs`.

## Lệnh kiểm tra & build
```bash
npm ci
npm run typecheck
npm run test
npm run build
npm run test:e2e
```

## Lưu ý trung thực về trạng thái
- Bản **Functional Demo** lưu dữ liệu cục bộ bằng IndexedDB, sử dụng demo role switcher và mock adapters.
- **Chưa sẵn sàng thương mại** cho đến khi hoàn tất cấu hình Supabase/PostgreSQL, Server Auth, PayOS webhook thật, và xác minh triển khai Vercel/CI thực tế. Xem chi tiết tại `docs/SMP11_RELEASE_STATUS.md` và `docs/PRODUCTION_SETUP_GUIDE.md`.
