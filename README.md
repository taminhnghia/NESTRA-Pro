# NESTRA Pro — Smart Rental & Living Platform

**Tiếng Việt:** Nền tảng tìm thuê và quản lý nhà ở thông minh.  
**Phiên bản hiện tại:** `3.0.0` (**V3.0-RC1 / SMP15 + SMP16 Consolidated — Commercial Release Candidate**)  
**Cloud Core:** `3.0.0` (PostgreSQL `pg.Pool` + `jose` JWT + ACID Transaction Engine `V4.0`)  
**Demo Transaction Engine:** `V3.4` (`41` domain giao dịch nguyên tử)  
**Map Engine:** `Smart Map V3.3` (Leaflet + OSM/HOT/Esri failover + tìm kiếm khu vực + chỉ đường OSM)  
**Schema Logic:** `3.0.0` · **Migrations:** `001`–`007` (`7` file SQL tuần tự, xác minh trên PostgreSQL WASM `@electric-sql/pglite`) · **IndexedDB (Demo):** `v4`  
**Backend API:** `12/12` Vercel Hobby Serverless Functions · `29` Business API Resources

## Điểm mới V3.0 (`V3.0-RC1`)
- **Organization Onboarding (`/auth` → `POST /api/v1/auth`):** Tạo tổ chức nguyên tử (`user_profiles` + `organizations` + gán quyền máy chủ `org_owner` + `audit_logs`) chỉ sau khi xác minh JWT hợp lệ; sửa lỗi đọc envelope `/api/health`.
- **Giữ chỗ & Ký hợp đồng điện tử (`007_v30_commercial_readiness.sql`):** Bổ sung bảng `reservations` (ràng buộc giữ chỗ hoạt động duy nhất, idempotency, soft-delete, RLS) và `contract_signatures` (bản ghi bất biến kèm `document_sha256`, `ip_hash`, RLS).
- **Lệnh & Lịch sử thanh toán (`shared/cloudHandlersV2.ts`):** Bổ sung `RESERVATION_CREATE`, `CONTRACT_SIGN`, `PAYMENT_HISTORY`, `EMAIL_TEMPLATE_PREVIEW` trong `/api/v1/commands` mà vẫn giữ đúng trần `12/12` Vercel Hobby functions.
- **Mẫu Email song ngữ VI/EN an toàn XSS (`NotificationProcessorV2.ts`):** Escape HTML đầy đủ và chặn URL nguy hiểm (`javascript:`) cho `EMAIL_VERIFY`, `PASSWORD_RESET`, `INVOICE_ISSUED`, `PAYMENT_CONFIRMED`, `MAINTENANCE_UPDATE`, `OPS_ALERT`.
- **Smart Map V3.3 nâng cấp (`MapPage.tsx`):** Bổ sung tìm kiếm khu vực/phường/đường, đồng bộ danh sách (`scrollIntoView`), bấm pin đang chọn mở `/phong/:slug`, liên kết chỉ đường OpenStreetMap (`rel="noopener noreferrer"`), và bố cục thanh công cụ/thẻ xem trước rõ nét.
- **Mẫu biến môi trường Vercel (`.env.vercel.example`):** Phân tách rõ phạm vi Preview/Staging và Production (chỉ chứa placeholder, không chứa khóa thật).
- **One-Time Service Setup Center V3.0 (`/admin/service-setup`):** Đồng bộ hướng dẫn migrations `001`–`007`, Smart Map `V3.3`, và giới hạn `12/12` Vercel Hobby functions.

## Lệnh kiểm tra
```bash
npm ci
npm run typecheck
npx vitest run
npm run build
npm run test:e2e
```

## Tài liệu V3.0 chính thức
- `docs/V30_RELEASE_STATUS.md` — Trạng thái phát hành hợp nhất, đối chiếu số liệu & Gates A–G
- `docs/V30_CUSTOMER_ZERO_REPORT.md` — Báo cáo kiểm thử Customer Zero (PGlite + Chromium E2E)
- `docs/V30_DEPLOYMENT_GUIDE.md` — Hướng dẫn triển khai Vercel Preview vs Production (`.env.vercel.example`)
- `docs/V30_MIGRATION_GUIDE.md` — Thứ tự migration PostgreSQL `001`–`007` & idempotency
- `docs/V30_SECURITY_AUDIT.md` — Tổng kết bảo mật RLS, JWT, PayOS HMAC, XSS & CSP

## Trạng thái phát hành trung thực (Gates A–G)
- **Gates A, B, C, D (Cục bộ):** `PASS` (`typecheck` 0 lỗi, `22/22` Vitest / `248/248` tests, `vite build`, `35/35` Chromium E2E gồm `BIZ-01..08`, `MAP-01..20`, `RT-01..11`).
- **Môi trường chưa có / Đang chờ kích hoạt ngoài:** Firefox/WebKit `NOT_INSTALLED_IN_CONTAINER`; Supabase/PayOS/SMTP/Storage thật & triển khai Vercel/GitHub Actions live `PENDING`. Container hiện tại không có thư mục `.git` nên không ghi nhận commit SHA cục bộ.

