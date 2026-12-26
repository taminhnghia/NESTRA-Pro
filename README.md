# NESTRA Pro — Smart Rental & Living Platform

**Tiếng Việt:** Nền tảng tìm thuê và quản lý nhà ở thông minh.  
**Phiên bản hiện tại:** `2.3.0` (**V2.3-RC1 / SMP 13 — Real Backend Completion & Production Certification**)  
**Cloud Core:** `2.0.0` (PostgreSQL `pg.Pool` + `jose` JWT + ACID Transaction Engine `V4.0`)  
**Demo Transaction Engine:** `V3.4` (`41` domain giao dịch nguyên tử)  
**Map Engine:** `Smart Map V3.2` (Leaflet + OSM/HOT/Esri failover + SSRF-safe Geocoding/Routing adapter)  
**Schema Logic:** `3.0.0` · **Migrations:** `001`–`005` (executed & verified on isolated PostgreSQL WASM `@electric-sql/pglite`) · **IndexedDB (Demo):** `v4`

## Kiến trúc thực thi SMP 13
- **Cloud Core V2 (`/shared/db`, `/shared/auth`, `/shared/services`, `/shared/api`, `/shared/cloudHandlersV2.ts`):**
  - Chạy cùng một bộ handler trên Express (`server.ts`) và **11 Vercel Serverless Functions** (`/api/health.ts`, `/api/v1/auth.ts`, `/api/v1/resource.ts`, `/api/v1/payments/intents.ts`, `/api/v1/bi.ts`, `/api/v1/saas.ts`, `/api/v1/jobs.ts`, `/api/v1/diagnostics.ts`, `/api/v1/webhooks/payos.ts`, `/api/v1/connect/events.ts`, `/api/v1/storage/validate-upload.ts`).
  - **Fail-closed:** Thiếu `DATABASE_URL`, JWT secret/JWKS, PayOS key hoặc `CRON_SECRET` sẽ trả HTTP `503` (tuyệt đối không fallback sang dữ liệu Demo).
- **Real Supabase JWT Auth (`/shared/auth/jwtAuth.ts`):** Xác minh chữ ký cryptographic `HS256` hoặc `RS256/ES256` JWKS qua `jose`, kiểm tra `iss`, `aud`, `exp`, `sub`, và đọc `organization_memberships` từ PostgreSQL.
- **PostgreSQL Migrations `001`–`005` (`/database/migrations/`):** `webhook_inbox`, `payment_intents`, `rate_limit_buckets`, `replay_nonces`, `background_jobs`, `connect_credentials`, `connect_sync_logs`, `maintenance_tickets`, `visitors`, `minimart_orders`, `owner_settlements`, `subscription_invoices`, `usage_records`, `storage_access_logs`, `security_events`, `notification_preferences`, cùng RLS trên mọi bảng đa tổ chức.
- **Transaction Engine V4 (`/shared/services/TransactionEngineV4.ts`):** Giao dịch ACID cho hợp đồng, tiền cọc (tách khỏi doanh thu), trả phòng, thu tiền, đảo ngược phiếu thu, khóa kỳ kế toán, hoa hồng môi giới, quyết toán chủ sở hữu và đơn Mini Mart (`stock_qty >= 0`).
- **PayOS Durable Payment Engine & NESTRA Connect V3:** Loại bỏ hoàn toàn `Set` trong RAM — thay bằng `webhook_inbox`, `replay_nonces` và unique constraint trong PostgreSQL, an toàn qua khởi động lại tiến trình.
- **One-Time Service Setup Center V3 (`/admin/service-setup`):** 13 tích hợp ưu tiên rõ ràng, hiển thị tên biến môi trường (không lộ khóa) với trạng thái trung thực (`NOT_CONFIGURED`, `CONFIGURED`, `CONNECTION_FAILED`, `CONNECTED`, `VERIFIED`, `DISABLED`).

## Lệnh kiểm tra
```bash
npm ci
npm run typecheck
npm run test
npm run build
npm run test:e2e
```

## Trạng thái phát hành trung thực
- **Gates A, B, C (isolated PGlite + JWT + E2E):** `PASS` cục bộ.
- **Gates D, E, F (Live Vercel/FF/WebKit, Supabase/PayOS/Storage thật, ký duyệt thương mại):** `LIVE_VERIFICATION_PENDING` / `CONFIGURATION_REQUIRED` / `PENDING_APPROVAL`. Xem chi tiết tại `docs/SMP13_RELEASE_STATUS.md`.
