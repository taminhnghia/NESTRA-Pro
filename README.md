# NESTRA Pro — Smart Rental & Living Platform

**Tiếng Việt:** Nền tảng tìm thuê và quản lý nhà ở thông minh.  
**Tagline (VI):** Tổ ấm thông minh. Cuộc sống tốt hơn.  
**Tagline (EN):** Smarter Homes. Better Living.  
**Phiên bản hiện tại:** `2.2.0` (**V2.2-RC1 / SMP 12 — Cloud Core, SaaS & Production Engineering**)  
**Cloud Core:** `1.0.0` (shared runtime-agnostic Express & Vercel Serverless handlers)  
**Transaction Engine:** `V3.4` (`41` domain giao dịch nguyên tử)  
**Map Engine:** `Smart Map V3.1` (Leaflet + OSM/HOT/Esri miễn phí, tự động chuyển nguồn dự phòng)  
**Schema Logic:** `3.0.0` · **IndexedDB:** `v4`  
**Chế độ mặc định:** `Functional Demo` (không yêu cầu API key trả phí)

## Kiến trúc tổng quan
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, React Router v7, Recharts, Leaflet, Lucide Icons, `qrcode`, `exceljs`.
- **Error Boundary & UX 2.2:** Bọc toàn bộ route trong `ErrorBoundary`, `Ctrl+K` Command Palette có ghim lối tắt và tìm kiếm tòa nhà/phòng/khách/hợp đồng.
- **Smart Map V3.1:** Hook dùng chung `useLeafletMap.ts` cho cả `/ban-do` và `LocationPickerModal.tsx` (clustering, lọc vùng bản đồ, diện tích/tiện ích, dark/light, offline fallback, nhập tọa độ thủ công).
- **Transaction Engine V3.4 (41 domains):** Chính sách tập trung tại `TransactionPolicyRegistry.ts` bảo đảm RBAC, membership, ownership, period lock, idempotency và audit trail (`BUILDING_LOCATION_UPDATE` là domain thứ 41).
- **Cloud Core V1.0 (`/shared/cloudCore.ts`, `/shared/cloudHandlers.ts`, `/shared/storagePolicy.ts`):**
  - Dùng chung chính xác giữa Express (`server.ts`) và Vercel Serverless Functions (`/api/health.ts`, `/api/v1/diagnostics.ts`, `/api/v1/webhooks/payos.ts`, `/api/v1/connect/events.ts`, `/api/v1/storage/validate-upload.ts`).
  - Fail-closed diagnostics auth, official sorted-key HMAC-SHA256 PayOS webhook verification, timestamped HMAC-SHA256 NESTRA Connect V2 ingestion with replay protection, SSRF URL blocker, recursive secret/PII redaction, bounded sliding-window rate limiter, và upload policy validator (`PUBLIC_CDN` vs `PRIVATE_SIGNED`).
- **Production SQL Migrations (`database/migrations/001..004.sql`):**
  - Multi-tenant SaaS hierarchy, integer `BIGINT` VND financial ledger, soft-delete + revision, Smart Building safety guards (không lưu sinh trắc học thô, cấm `CAMERA_META` trong `ROOM`), `stock_qty >= 0`, `dead_letter_events`, và RLS dùng `is_org_member` / `has_org_role` (không tin `organization_id` từ client).
- **SaaS & Notification Foundations:** `SaaSSubscriptionService.ts` (không hardcode giá bán — `monthlyPriceVnd: null`) và `NotificationQueueService.ts` (PII masking, demo preview outbox, retry → DLQ).
- **Service Setup Center V2 (`/admin/service-setup`):** Theo dõi 13 tích hợp (`REQUIRED_FOR_PROD` / `OPTIONAL`), chỉ hiển thị tên biến môi trường và phân biệt rõ `CONFIGURED` (có env) vs `CONNECTED`/`VERIFIED` (đã handshake thực tế).

## Cổng làm việc & đường dẫn chính
- **Public Marketplace:** `/`, `/tim-kiem`, `/ban-do`, `/tim-bang-ai`, `/video`, `/o-ghep`, `/dich-vu`, `/so-sanh`, `/da-luu`, `/bang-gia-thue`, `/tools/rental-business-simulator`, `/demo`, `/qr/:token`.
- **Host / Operations:** `/host/dashboard`, `/host/buildings`, `/host/rooms`, `/host/contracts`, `/host/invoices`, `/host/utilities/quick-entry`, `/host/cashbook`, `/host/reconciliation`, `/host/data-integrity`, `/host/mini-mart`, `/host/nestra-connect`.
- **Role Portals:** `/owner/dashboard`, `/broker/dashboard`, `/tenant/dashboard`, `/partner/dashboard`, `/provider/dashboard`, `/admin/dashboard`.
- **Admin & Service Setup Center V2:** `/admin/service-setup`, `/admin/data-quality`, `/admin/permissions`, `/admin/translations`, `/admin/system-health`, `/admin/audit-logs`.

## Lệnh kiểm tra & build
```bash
npm ci
npm run typecheck
npm run test
npm run build
npm run test:e2e
```

## Trạng thái trung thực
- Bản **Functional Demo** chạy hoàn toàn cục bộ bằng IndexedDB, demo role switcher và mock adapters.
- **Chưa sẵn sàng thương mại** cho đến khi hoàn tất các cổng C–F (cấu hình Supabase/PostgreSQL, Server Auth, PayOS webhook thật, storage signed URL, xác minh Vercel/CI thực tế và ký duyệt bảo mật). Xem `docs/SMP12_RELEASE_STATUS.md` và `docs/PRODUCTION_SETUP_GUIDE.md`.
