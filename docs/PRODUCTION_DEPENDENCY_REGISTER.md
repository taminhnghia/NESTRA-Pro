# Production Dependency Register (NESTRA Pro)

| Adapter / Hạ tầng | Interface (`ProductionAdapters.ts`) | Chế độ hiện tại | Phụ thuộc khi lên Production |
|---|---|---|---|
| Database | `DatabaseAdapter` | `LOCAL_MOCK` (IndexedDB) | PostgreSQL / Supabase + Migration SQL |
| Server Auth & RBAC | `ServerAuthAdapter` | `LOCAL_MOCK` | JWT/Session + OAuth server-side |
| Tenant Isolation | `TenantIsolationAdapter` | `LOCAL_MOCK` | Postgres RLS + server scope check |
| Object Storage | `ObjectStorageAdapter` | `NOT_CONFIGURED` | S3 / Cloudflare R2 / Supabase Storage |
| Payment Gateway | `PaymentGatewayAdapter` | `NOT_CONFIGURED` | VietQR / PayOS / VNPay webhook verified |
| Email / SMS / Zalo OA | `MessagingAdapter` | `NOT_CONFIGURED` | SMTP / SMS provider / Zalo OA token |
| Smart Lock | `SmartLockAdapter` | `NOT_CONFIGURED` | Vendor API (chính sách cấm khóa vì nợ) |
| Camera Gateway | `CameraGatewayAdapter` | `NOT_CONFIGURED` | RTSP/WebRTC (cấm camera phòng ngủ) |
| E-Invoice | `EInvoiceAdapter` | `NOT_CONFIGURED` | VNPT / Viettel / MISA e-Invoice API |
| Monitoring | `MonitoringAdapter` | `LOCAL_MOCK` | Sentry / OpenTelemetry |
| Background Scheduler | `BackgroundSchedulerAdapter` | `LOCAL_MOCK` | Cron / Queue worker |
| AI Provider | `AIProviderAdapter` | `LOCAL_MOCK` (`LocalRuleProvider`) | Server-side Gemini proxy route |
| NESTRA Connect API | `NestraConnectApiAdapter` | `LOCAL_MOCK` | Signed webhook + queue + API gateway |
