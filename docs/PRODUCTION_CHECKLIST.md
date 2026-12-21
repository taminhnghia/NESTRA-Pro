# CHECKLIST TRIỂN KHAI PRODUCTION & GIỚI HẠN HIỆN TẠI

> **Tuyên bố trung thực:** Bản phát hành **NESTRA PRO V2.0.0** hiện vận hành ở chế độ **`FUNCTIONAL DEMO`** (local-first trên IndexedDB trình duyệt). **Chưa đủ điều kiện gọi là Production-ready** cho dữ liệu khách hàng thật hoặc giao dịch tài chính thật.

## Hạng mục bắt buộc trước khi Go-Live Production
- [ ] Thay thế `LocalIndexedDBAdapter` bằng PostgreSQL/Cloud SQL/Supabase thực sự (xác thực server-side + transaction ACID ở DB).
- [ ] Tắt Demo Account Switcher và bật xác thực thực (Email/OAuth/MFA, RBAC enforcement ở API server).
- [ ] Cấu hình cổng thanh toán thật + xác minh chữ ký webhook (hiện tại toàn bộ đang ở chế độ `SIMULATION`).
- [ ] Cấu hình SMTP/SMS/Zalo OA thật để gửi thông báo ngoài trình duyệt.
- [ ] Cấu hình Object Storage (S3/GCS) cho tệp hợp đồng, hóa đơn và ảnh biên bản bàn giao.
- [ ] Cấu hình nhà cung cấp chữ ký số pháp lý (nếu cần giá trị pháp lý hợp đồng điện tử).
- [ ] Bật backend proxy bảo mật cho Gemini API nếu muốn thay thế `LOCAL_RULE_BASED` Copilot.
- [ ] Thực hiện kiểm thử bảo mật độc lập (pen-test), backup tự động và giám sát lỗi tập trung (Sentry/OTel).
