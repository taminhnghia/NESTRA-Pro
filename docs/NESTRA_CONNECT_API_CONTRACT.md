# NESTRA Connect — API & Sync Contract (`V3.0.0` / `SMP 11`)

- **Trạng thái hiện tại:** `MOCK_ONLY` (adapter mô phỏng cục bộ; chưa kết nối backend thực giữa `NESTRA PRO` và `NESTRA Marketplace`).

## 1. Source of Truth
| Loại dữ liệu | Nguồn gốc (Source of Truth) | Hướng đồng bộ |
|---|---|---|
| Tòa nhà, phòng, giá thuê, trạng thái phòng trống | **NESTRA PRO** | PRO → Marketplace |
| Tọa độ công khai (`BuildingPublicLocation`) | **NESTRA PRO** | PRO → Marketplace |
| Tin đăng hiển thị, hình ảnh, tiện ích công khai | **NESTRA PRO** | PRO → Marketplace |
| Lead, Booking request, lịch xem phòng | **NESTRA Marketplace** | Marketplace → PRO |
| Hợp đồng, công nợ, hóa đơn, tiền cọc, dữ liệu cư dân (PII) | **NESTRA PRO (Nội bộ)** | **CẤM xuất ra Marketplace** |

## 2. Cơ chế tin cậy
- **Versioned DTO:** `schemaVersion: "3.0.0"`
- **External ID & Event ID:** định danh toàn cục chống lặp (`event_id UNIQUE`, `idempotency_key UNIQUE`)
- **Outbox Pattern:** bảng `outbox_events` trong `database/schema.sql` (`PENDING → PROCESSING → SENT | FAILED | DLQ`)
- **Retry Policy:** exponential backoff giới hạn số lần thử; quá ngưỡng đẩy vào `DLQ` để quản trị viên duyệt lại.
- **Conflict Resolution:** từ chối event cũ hơn `updatedAt`/`revision` hiện tại (stale event guard).
- **Bảo mật:** webhook ký HMAC qua `NESTRA_CONNECT_WEBHOOK_SECRET` (server-side only).
