# NESTRA PRO — Master Module Tracker (M01–M65)

Phiên bản hiện tại: **1.3.0** (`SCHEMA_VERSION = "1.3.0"`, `DATA_VERSION = 3`).
Mọi trạng thái dưới đây phản ánh đúng thực tế mã nguồn và giới hạn Demo Mode ngoại tuyến.

Quy ước trạng thái:
- `IMPLEMENTED`: Đã hoàn chỉnh logic & UI cục bộ (chạy thật trong IndexedDB Demo Mode).
- `FUNCTIONAL_DEMO`: Chạy luồng nghiệp vụ đầy đủ trên dữ liệu giả lập (chưa kết nối dịch vụ/thanh toán ngoài).
- `PARTIAL`: Đã có service/giao diện nền tảng nhưng chưa hoàn tất toàn bộ workflow phụ.
- `ARCHITECTURE_ONLY`: Chỉ có interface/service/UI nền tảng an toàn, **chưa** kết nối phần cứng/dịch vụ ngoài.

| ID | Mô-đun | Nhóm | Trạng thái | Ghi chú thực tế |
|---|---|---|---|---|
| M01–M48 | Toàn bộ 48 mô-đun cốt lõi V1.0–V1.2 (Marketplace, Household Cost, Tenant/Host/Partner/Admin, PMS, Billing, Deposits, Cashbook, Handover, QR, Excel, AI, Data Quality, VI/EN) | V1.0–V1.2 | `IMPLEMENTED` / `FUNCTIONAL_DEMO` | Bảo toàn đầy đủ 100%, 70/70 test V1.2 tiếp tục chạy. |
| M49 | Future Room Transfer Orders (A01) | A | `IMPLEMENTED` | `OperationsService.createTransferOrder`, giữ nguyên HĐ/phòng cũ khi chuyển tương lai, lifecycle tạo/duyệt/hủy/thực thi. |
| M50 | Deposit Carry Forward Ledger (A02) | A | `IMPLEMENTED` | `DepositService.computeCarryForward` & `executeDepositTransfer` (`TRANSFER_OUT`/`TRANSFER_IN`, không trùng phiếu thu). |
| M51 | Financial Posting Engine & Reconciliation (A03/E05) | A/E | `IMPLEMENTED` | `FinancialPostingService` cân bằng Nợ/Có, idempotencyKey, đảo bút toán, đối soát thanh toán/cọc/chi phí. |
| M52 | Canonical QR Router & CSPRNG Tokens (A04) | A | `IMPLEMENTED` | `QRService` dùng `crypto.getRandomValues`, route `/qr/:token`, audit scan events, revoke/regenerate. |
| M53 | Separated Commission Types (A05) | A | `IMPLEMENTED` | Tách `RENTAL_COMMISSION`, `SERVICE_COMMISSION`, `PRODUCT_COMMISSION`; gỡ bỏ hoàn toàn `0.12` cứng trong `PartnerPortal`. |
| M54 | Property Owners & Ownership Shares (B01–B03) | B | `IMPLEMENTED` | Quản lý chủ sở hữu, tỷ lệ sở hữu/chi trả, cấu hình mô hình kinh doanh (`BusinessModelConfig`). |
| M55 | Master Lease Contracts & Schedules (B04) | B | `IMPLEMENTED` | Hỗ trợ MONTHLY→ANNUAL, rent-free months, tăng giá định kỳ `%` hoặc cố định. |
| M56 | Sublease Rights Guard (B05) | B | `IMPLEMENTED` | Chặn cho thuê lại chưa được phép hoặc vượt ngày hết hạn thuê tổng. |
| M57 | Owner Deposit Ledger (B06) | B | `IMPLEMENTED` | Tách biệt hoàn toàn khỏi sổ tiền cọc khách thuê. |
| M58 | Management Agreements & Revenue Sharing (B08–B09) | B | `FUNCTIONAL_DEMO` | Service đầy đủ (loại tiền cọc khỏi cơ sở chia sẻ), UI cơ bản trong Hub. |
| M59 | Property Investments & Owner Portal `/owner/*` (B10–B11) | B | `IMPLEMENTED` | Cách ly dữ liệu chủ sở hữu nghiêm ngặt, ẩn lợi nhuận nội bộ/hoa hồng/PII khách thuê. |
| M60 | Broker Agencies, Profiles & Inventory (C01–C03) | C | `IMPLEMENTED` | `BrokerNetworkService` + `BrokerPortal` mobile-first `/broker/*`. |
| M61 | Broker CRM, Lead Protection & Disputes (C04–C08) | C | `IMPLEMENTED` | Hash PII phát hiện trùng lead (24h–30d), không lộ thông tin khách gốc, mở tranh chấp. |
| M62 | Commission Engine (D01–D12) | D | `IMPLEMENTED` | 6 chính sách mẫu, ưu tiên 8 cấp, snapshot bất biến, chia tỷ lệ 100%, duyệt/thanh toán/đảo/tranh chấp. |
| M63 | AP, Recurring Bills & Utility Reconciliation (E01–E04/E10) | E | `IMPLEMENTED` | Kẹp ngày an toàn tháng 28/29/30/31, chống sinh trùng, đối soát điện tổng vs phòng loại `SUB_INTERMEDIATE`. |
| M64 | Cash Flow Forecast, Profitability, Break-even & Simulator (E06–E09) | E | `IMPLEMENTED` | 3 kịch bản dòng tiền (loại cọc giữ hộ), guard chia 0/âm, route công khai `/tools/rental-business-simulator`. |
| M65 | Group F Foundation (Smart Access, Camera, Parking, IoT, NESTRA MART, Containers, Automation) | F | `ARCHITECTURE_ONLY` | Không tự động khóa cửa/cắt điện vì công nợ; không lưu mật khẩu camera hay sinh trắc học thô. |
