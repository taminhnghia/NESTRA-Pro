# SMP 11 — Production Environment Matrix

| Biến môi trường | Phạm vi | Bắt buộc cho Demo? | Mục đích | Nhóm |
|---|---|---|---|---|
| `GEMINI_API_KEY` | Server | Không (có rule fallback) | NESTRA AI proxy (`/api/ai/*`) | AI |
| `APP_URL` | Server | Không | Public base URL cho webhook/callback | Core |
| `SUPABASE_URL` | Hybrid | Không | Endpoint Supabase | DB & Auth |
| `SUPABASE_ANON_KEY` | Client/Hybrid | Không | Public anon key (kết hợp RLS) | DB & Auth |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server-only** | Không | Quyền quản trị server (CẤM `VITE_`) | DB & Auth |
| `DATABASE_URL` | **Server-only** | Không | Kết nối PostgreSQL migration | DB & Auth |
| `OBJECT_STORAGE_ENDPOINT` | **Server-only** | Không | Endpoint S3/R2/Supabase Storage | Storage |
| `OBJECT_STORAGE_BUCKET` | **Server-only** | Không | Tên bucket lưu media & hợp đồng | Storage |
| `OBJECT_STORAGE_ACCESS_KEY` | **Server-only** | Không | Khóa truy cập storage | Storage |
| `OBJECT_STORAGE_SECRET_KEY` | **Server-only** | Không | Khóa bí mật storage | Storage |
| `PAYOS_CLIENT_ID` | **Server-only** | Không | Client ID PayOS | Payments |
| `PAYOS_API_KEY` | **Server-only** | Không | API key PayOS | Payments |
| `PAYOS_CHECKSUM_KEY` | **Server-only** | Không | Khóa HMAC-SHA256 webhook PayOS | Payments |
| `PAYMENT_GATEWAY_WEBHOOK_SECRET` | **Server-only** | Không | Secret webhook dự phòng | Payments |
| `MAP_TILE_URL` | Client | Không | URL tile server có SLA thương mại | Maps |
| `MAP_GEOCODING_URL` | **Server-only** | Không | Endpoint geocoding thương mại | Maps |
| `MAP_ROUTING_URL` | **Server-only** | Không | Endpoint routing/distance matrix | Maps |
| `MAP_PROVIDER_API_KEY` | **Server-only** | Không | Khóa API provider bản đồ | Maps |
| `EMAIL_PROVIDER_API_KEY` | **Server-only** | Không | Khóa gửi email SMTP/API | Messaging |
| `EMAIL_FROM_ADDRESS` | Server | Không | Địa chỉ gửi đã xác thực | Messaging |
| `SMS_PROVIDER_API_KEY` | **Server-only** | Không | Khóa gửi SMS OTP | Messaging |
| `N8N_WEBHOOK_URL` | **Server-only** | Không | Webhook tự động hóa n8n | Automation |
| `NEXO_ERP_BASE_URL` | **Server-only** | Không | Base URL đồng bộ NEXO ERP | Ecosystem |
| `NESTRA_CONNECT_BASE_URL` | **Server-only** | Không | Base URL NESTRA Marketplace | Connect |
| `NESTRA_CONNECT_WEBHOOK_SECRET` | **Server-only** | Không | Secret xác thực sự kiện Connect | Connect |
| `SMART_BUILDING_GATEWAY_URL` | **Server-only** | Không | Endpoint gateway IoT tòa nhà | IoT |
| `VITE_APP_MODE` | Client | Mặc định `demo` | Chế độ runtime (`demo`/`production_strict`) | Runtime |
| `VITE_DATA_PROVIDER` | Client | Mặc định `indexeddb` | Nguồn dữ liệu (`indexeddb`/`supabase`) | Runtime |
| `VITE_ENABLE_DEMO_MODE` | Client | Mặc định `true` | Bật/tắt công cụ demo (tắt ở prod) | Runtime |
| `VITE_TIMEZONE` | Client | Mặc định `Asia/Ho_Chi_Minh` | Múi giờ mặc định | Runtime |
