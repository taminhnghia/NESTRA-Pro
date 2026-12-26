# SMP 11 — Release Status (`NESTRA PRO V2.1-RC1`)

- **Phiên bản mục tiêu:** `NESTRA PRO V2.1-RC1` (`package.json = 2.1.0`, `schemaVersion = 3.0.0`, `IndexedDB = v4`)
- **Transaction Engine:** `V3.4` (`41` domain giao dịch nguyên tử)
- **Map Engine:** `Smart Map V3.1` (Leaflet + OSM/HOT/Esri miễn phí)
- **Tình trạng tổng thể:** **Functional Demo Release Candidate — Đạt cổng cục bộ** (chưa sẵn sàng thương mại).

## Phân loại trạng thái từng phân hệ
- `IMPLEMENTED_AND_TESTED`:
  - Đồng bộ version `2.1.0` / `V2.1-RC1` (`package.json`, `shared/appMeta.ts`, `shared/health.ts`, UI footer, admin header, backup filename)
  - Loại bỏ `dist/assets/aistudio` khỏi public build (`vite.config.ts`)
  - Security headers đồng nhất (`vercel.json` & `server.ts`)
  - Smart Map V3.1 (lọc diện tích, tiện ích, clustering, failover, offline/manual save, atomic `BUILDING_LOCATION_UPDATE`)
  - Global `ErrorBoundary` & Command Palette (`Ctrl+K`) có ghim lối tắt và thao tác nhanh
  - One-Time Service Setup Center (`/admin/service-setup`, 12 dịch vụ, không lộ secret)
  - Hợp đồng PayOS fail-closed (`verifyPayOSWebhookContract`) & production fail-closed guard (`assertProductionFailClosed`)
  - Property/Room 360, Contracts, Deposits, Billing, Cashbook, Reconciliation, Data Integrity, Resident Portal mobile, Broker/Owner portals
- `DEMO_ONLY`:
  - Smart Building & IoT simulator (khóa an toàn cấm tự khóa cửa/cắt điện nước vì công nợ)
  - IndexedDB local persistence, demo role switcher, demo master seed, backup/restore/reset cục bộ
- `MOCK_ONLY`:
  - `NESTRA Connect` (chưa kết nối backend thật với `NESTRA Marketplace`)
- `PRODUCTION_PENDING`:
  - Supabase/PostgreSQL live database & Auth JWT + MFA
  - PayOS live payment/HMAC webhook endpoint
  - Object Storage, Email SMTP/API, SMS OTP, Geocoding/Routing thương mại, NEXO ERP, n8n
- `LIVE_VERIFICATION_PENDING`:
  - Vercel live (`https://nestra-pro.vercel.app/`) — thiếu Vercel token trong môi trường cục bộ
  - GitHub Actions live run (`EXTERNAL_CI_PENDING`) — thiếu `.git`/GitHub token trong môi trường cục bộ
- `NOT_EXECUTED`:
  - Firefox & WebKit E2E (container chỉ cài Chromium headless)
  - `npm ci` fresh wipe (giữ `node_modules` sẵn có)
