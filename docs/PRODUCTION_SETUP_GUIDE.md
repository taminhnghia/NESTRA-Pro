# SMP 11 — Production Setup Guide (One-Time Setup)

Tài liệu này hướng dẫn cấu hình **một lần duy nhất** khi bản **NESTRA PRO V2.1-RC1** được duyệt lên môi trường thương mại thật. Bản Functional Demo không cần bất kỳ bước nào dưới đây.

## 1. Supabase / PostgreSQL & Auth
1. Tạo dự án Supabase tại khu vực gần Việt Nam (ví dụ: Singapore).
2. Chạy toàn bộ `database/schema.sql` trong SQL Editor để tạo bảng, ràng buộc, indexes, `outbox_events`, `idempotency_keys` và Row Level Security (RLS).
3. Khai báo trên Vercel Environment Variables:
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` *(chỉ server-side, tuyệt đối không gắn tiền tố `VITE_`)*
   - `DATABASE_URL`

## 2. PayOS (Thanh toán VietQR)
1. Đăng ký kênh thanh toán PayOS và bật webhook HTTPS về endpoint backend.
2. Khai báo server-side:
   - `PAYOS_CLIENT_ID`
   - `PAYOS_API_KEY`
   - `PAYOS_CHECKSUM_KEY`
3. Quy tắc bắt buộc: xác minh chữ ký HMAC-SHA256, khớp số tiền hóa đơn, kiểm tra idempotency theo `reference`, **không bao giờ** xác nhận thanh toán từ redirect URL của trình duyệt.

## 3. Object Storage, Email & SMS
- Object Storage: `OBJECT_STORAGE_ENDPOINT`, `OBJECT_STORAGE_BUCKET`, `OBJECT_STORAGE_ACCESS_KEY`, `OBJECT_STORAGE_SECRET_KEY`.
- Email: `EMAIL_PROVIDER_API_KEY`, `EMAIL_FROM_ADDRESS` (xác thực SPF/DKIM).
- SMS: `SMS_PROVIDER_API_KEY`.

## 4. AI, Maps, Geocoding & Routing
- AI: `GEMINI_API_KEY` (server-side proxy `/api/ai/*`).
- Maps: Demo dùng OSM/HOT/Esri miễn phí. Với lưu lượng thương mại lớn, khai báo `MAP_TILE_URL` từ nhà cung cấp có SLA hoặc tự host.
- Geocoding/Routing: `MAP_GEOCODING_URL`, `MAP_ROUTING_URL`, `MAP_PROVIDER_API_KEY`.

## 5. Hệ sinh thái & Tự động hóa
- `N8N_WEBHOOK_URL`
- `NEXO_ERP_BASE_URL`
- `NESTRA_CONNECT_BASE_URL`, `NESTRA_CONNECT_WEBHOOK_SECRET`
- `SMART_BUILDING_GATEWAY_URL`

## 6. Kiểm tra sau cấu hình
1. Mở `/api/health` xác nhận trả `200 OK`, `application/json`, các cờ trạng thái chuyển sang `configured`/`connected`.
2. Mở `/admin/service-setup` xác nhận không lộ giá trị bí mật.
3. Thực hiện một giao dịch sandbox PayOS trước khi bật tiền thật.
