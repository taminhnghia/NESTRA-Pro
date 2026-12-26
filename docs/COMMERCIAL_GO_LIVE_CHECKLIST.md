# Commercial Go-Live Checklist (`NESTRA PRO V2.1-RC1`)

Chỉ đánh dấu **Commercial Production Ready** khi toàn bộ các mục bắt buộc bên dưới hoàn tất và được kiểm chứng trực tiếp:

- [ ] Provision Supabase / PostgreSQL và chạy `database/schema.sql` (kèm RLS & role policies đầy đủ).
- [ ] Tích hợp Supabase Auth thật, xác minh JWT phía server, bật MFA cho tài khoản quản trị.
- [ ] Tắt `VITE_ENABLE_DEMO_MODE="false"`, đặt `VITE_APP_MODE="production_strict"`, gỡ toàn bộ demo account switcher ở production (`assertProductionFailClosed`).
- [ ] Khởi tạo dữ liệu sạch (không chuyển dữ liệu mẫu/hợp đồng demo/công nợ demo sang production).
- [ ] Cấu hình PayOS server-side (`PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`), bật HMAC-SHA256 webhook verification và kiểm thử sandbox.
- [ ] Cấu hình Object Storage riêng tư cho hợp đồng, Email SMTP/API xác thực SPF/DKIM, SMS OTP nếu bật.
- [ ] Chuyển bản đồ sang tile server có SLA thương mại hoặc tự host khi lưu lượng tăng; cấu hình Geocoding/Routing nếu cần dẫn đường thực.
- [ ] Kết nối backend thật cho `NESTRA Connect` qua `outbox_events` + `DLQ` + HMAC webhook.
- [ ] Chạy toàn bộ CI (GitHub Actions) xanh trên đúng commit phát hành, xác minh trực tiếp `https://nestra-pro.vercel.app/` (bao gồm `/api/health`, refresh deep-link, CSP & security headers).
- [ ] Hoàn tất kiểm thử Firefox & WebKit và kiểm thử bảo mật/pentest cơ bản trước khi mở bán.
