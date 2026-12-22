# Báo cáo Ổn định Vercel (Functional Demo)

## Các hạng mục đã hoàn thiện

1. **`vercel.json` rewrite rules:**
   - Giữ `/api/(.*)` đi vào Serverless Functions (`/api/$1`).
   - Mở rộng negative lookahead để **không** chuyển hướng các file tĩnh thương hiệu (`assets/`, `manifest.webmanifest`, `favicon.ico`, `favicon.svg`, `nestra-icon.svg`, `nestra-icon-512.png`, `apple-touch-icon.png`, `nestra-avatar.*`, `nestra-thumbnail.*`) về `index.html`.
2. **Serverless Health Endpoint (`/api/health.ts`):**
   - Trả JSON an toàn: `ok`, `service`, `mode`, `dataProvider`, `timezone`, `timestamp` — không lộ secret hay stack trace.
3. **Biến môi trường mẫu (`.env.example`):**
   - Khai báo rõ `VITE_APP_MODE="demo"`, `VITE_DATA_PROVIDER="indexeddb"`, `VITE_ENABLE_DEMO_MODE="true"`, `VITE_TIMEZONE="Asia/Ho_Chi_Minh"`.
4. **Code splitting (Lazy loading):**
   - `HostPortal`, `TenantPortal`, `OwnerPortal`, `BrokerPortal`, `ServiceProviderPortal`, `AdminPortal`, `DemoCenterPage`, `MiniMartHubPage`, `SmartAccessHubPage`, `EnterpriseOpsHubPage` đều được tải động qua `React.lazy`.

## Lưu ý

- Chưa thực hiện deploy trực tiếp lên tài khoản Vercel production trong phiên này.
- Dữ liệu chạy trên IndexedDB phía trình duyệt (phù hợp Functional Demo, chưa đồng bộ đa thiết bị).
