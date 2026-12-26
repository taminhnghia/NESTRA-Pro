# NESTRA Pro — Smart Rental & Living Platform

**Tiếng Việt:** Nền tảng tìm thuê và quản lý nhà ở thông minh.  
**Phiên bản hiện tại:** `2.4.0` (**V2.4-RC1 / SMP 14 — Full Stack Completion & One-Time Activation Readiness**)  
**Cloud Core:** `2.1.0` (PostgreSQL `pg.Pool` + `jose` JWT + ACID Transaction Engine `V4.0`)  
**Demo Transaction Engine:** `V3.4` (`41` domain giao dịch nguyên tử)  
**Map Engine:** `Smart Map V3.3` (Leaflet + OSM/HOT/Esri failover + SSRF-safe Geocoding/Routing adapter)  
**Schema Logic:** `3.0.0` · **Migrations:** `001`–`006` (executed & verified on isolated PostgreSQL WASM `@electric-sql/pglite`) · **IndexedDB (Demo):** `v4`

## Điểm mới SMP 14 (V2.4-RC1)
- **Full Stack Production Cutover:** Bổ sung trang `/auth` (`AuthPage.tsx`) kết nối Supabase Auth REST, chọn tổ chức theo membership thực từ máy chủ, xem trạng thái backend trực tiếp, giữ nguyên dữ liệu email nhập dở khi phiên hết hạn và tách biệt hoàn toàn với chế độ Demo.
- **ProductionApiClient & Repository hoàn chỉnh:** Hỗ trợ đầy đủ `GET /:id`, `POST`, `PATCH` (kiểm soát xung đột đồng thời `expectedRevision` → `409 REVISION_CONFLICT`), `DELETE` (soft-archive), `executeCommand` (`/api/v1/commands`), PayOS intent, BI, SaaS, `AbortSignal`, và `SupabaseProductionAdapter.loadPortfolio()`.
- **Unified Command Endpoint (12/12 Vercel Serverless Functions):** Thêm `/api/v1/commands.ts` (đúng hạn mức Vercel Hobby 12 hàm) điều phối toàn bộ lệnh `TransactionEngineV4` & PayOS (`CONTRACT_CREATE`, `CONTRACT_RENEW`, `RESIDENT_CHECKOUT`, `INVOICE_ISSUE`, `PAYMENT_POST`, `PAYMENT_REVERSE`, `PERIOD_CLOSE`, `OWNER_SETTLEMENT`, `BROKER_COMMISSION`, `MINIMART_ORDER`, `PAYOS_STATUS`, `PAYOS_CANCEL`, `CONNECT_RETRY_DLQ`, `EMAIL_DISPATCH`).
- **PayOS v2 REST Provider Client:** Tích hợp client REST chính thức (`/v2/payment-requests`, status, cancel) với header `x-client-id`/`x-api-key`, chữ ký HMAC-SHA256 và danh sách host HTTPS allowlist; tuyệt đối **không tạo URL giả** khi `PAYOS_LIVE_ENABLED !== "true"`.
- **Org-Scoped Idempotency & Webhook Crash Recovery (`006_smp14_recovery_and_commands.sql`):**
  - Idempotency scope theo `(organization_id, domain, key)` kèm SHA-256 `request_hash` (`409 IDEMPOTENCY_KEY_CONFLICT` khi dùng lại key với payload khác).
  - `webhook_inbox` hỗ trợ đầy đủ `RECEIVED | PROCESSING | PROCESSED | RETRY_PENDING | FAILED | DEAD_LETTER` với lease nguyên tử (`worker_id`, `locked_at`, `lease_expires_at`, `next_retry_at`, `max_attempts`), thu hồi lease hết hạn và chặn xử lý song song (`409 CONCURRENT_PROCESSING`).
- **One-Time Service Setup Center V4 (`/admin/service-setup`):** Hiển thị tên biến môi trường (không lộ khóa) và trạng thái trung thực.

## Lệnh kiểm tra
```bash
npm ci
npm run typecheck
npm run test
npm run build
npm run test:e2e
```

## Trạng thái phát hành trung thực (Gates A–G)
- **Gates A, B, C, D:** `PASS` cục bộ (`245/245` Vitest trên PGlite migrations `001`–`006`, `34/34` Chromium E2E, `DIST_CLEAN_OK`, `DIST_SECRET_VALUES_CLEAN`).
- **Gates E, F, G (Live Vercel/FF/WebKit, kích hoạt Supabase/PayOS/SMTP/Storage thật, duyệt thương mại):** `LIVE_VERIFICATION_PENDING` / `PENDING`. Xem chi tiết tại `docs/SMP14_RELEASE_STATUS.md`.
