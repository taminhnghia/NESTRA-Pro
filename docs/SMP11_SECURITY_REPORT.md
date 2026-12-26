# SMP 11 — Security Report (`NESTRA PRO V2.1-RC1`)

## Các biện pháp bảo vệ đã xác minh
1. **Không lộ bí mật ở frontend/health:**
   - `/api/health` (`server.ts` & `api/health.ts`) chỉ trả cờ trạng thái boolean (`connected`/`configured`/`demo_fallback`), không trả giá trị secret hay tên biến môi trường.
   - `/admin/service-setup` (`ServiceSetupRegistry.ts`) chỉ liệt kê tên biến môi trường bắt buộc, kèm hàm `sanitizeEnvDisplay()` che mọi giá trị bí mật; không ghi secret vào `localStorage`/`IndexedDB`.
   - `.env.example` đã xác minh bằng test tự động (`SMP11-06`) không gắn tiền tố `VITE_` cho khóa riêng tư (`PAYOS_CHECKSUM_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, v.v.).
2. **Loại trừ tài liệu nội bộ khỏi production build:**
   - Plugin build trong `vite.config.ts` tự động xóa `dist/assets/aistudio` sau mỗi lần `npm run build` (`DIST_CLEAN_OK`), ngăn file prompt nội bộ bị phát hành công khai.
3. **Security Headers đồng nhất (`vercel.json` & `server.ts`):**
   - `X-Content-Type-Options: nosniff`
   - `Referrer-Policy: strict-origin-when-cross-origin`
   - `X-XSS-Protection: 0`
   - `Permissions-Policy: camera=(), microphone=(), geolocation=(self)`
   - `Content-Security-Policy` tương thích Leaflet, tile OSM/HOT/Esri, Google Fonts, `data:`/`blob:` QR/export.
4. **Hợp đồng thanh toán PayOS fail-closed:**
   - `verifyPayOSWebhookContract` kiểm tra bắt buộc `PAYOS_CHECKSUM_KEY` ở production strict, khớp số tiền hóa đơn, kiểm tra chữ ký, và chặn trùng lặp bằng `reference`/`idempotencyKey`. Không bao giờ xác nhận thanh toán chỉ dựa vào redirect URL trình duyệt.
5. **Cô lập tổ chức & nguyên tắc an toàn Smart Building:**
   - `database/schema.sql` bổ sung `auth_org_id()`, `idempotency_keys`, `outbox_events`, indexes, `CHECK` constraints và RLS policies cho toàn bộ bảng nghiệp vụ chính.
   - `assertProductionFailClosed` chặn tuyệt đối việc bật chuyển tài khoản demo hoặc thiếu DB/Auth trong chế độ production strict.
   - `FutureFoundationService.canRevokeAccessGrant("DEBT_OVERDUE")` tiếp tục chặn tự động khóa cửa / cắt điện nước vì lý do công nợ quá hạn.

## Hạng mục chờ triển khai thương mại (`PRODUCTION_PENDING`)
- Xác thực người dùng thực (Supabase Auth + server-side JWT verification & MFA).
- Xác minh chữ ký HMAC-SHA256 thực tế trên endpoint webhook PayOS backend.
- Kiểm thử xâm nhập (pentest) & rate-limiting phía edge/WAF khi lên production.
