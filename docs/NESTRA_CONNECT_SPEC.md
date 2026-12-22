# NESTRA Pro — V3.0–V3.4 Unified Platform Specifications

## 1. NESTRA Connect (`src/services/NestraConnectService.ts`, `/host/connect`)
- Hợp đồng API version `1.0.0`, chạy qua `LocalMockAdapter` (không gọi API ngoài, không đẩy vào repo khác).
- `buildPublicListingDTO()` tự động loại bỏ toàn bộ PII cư dân, hợp đồng nội bộ, giá vốn và số dư cọc trước khi publish.
- `ingestLeadCreatedEvent()` idempotent theo `idempotencyKey` và `externalLeadId`.
- Hàng đợi `OUTBOX`/`INBOX` hỗ trợ theo dõi trạng thái `PROCESSED`, `RETRYING`, `DEAD_LETTER` và thao tác `Retry`.

## 2. Revenue Management (`src/services/RevenueManagementService.ts`, `/host/revenue`)
- Động cơ gợi ý giá theo tầng, diện tích, nội thất, kỳ hạn, mùa vụ, cuối tuần, tỷ lệ lấp đầy, số ngày trống và biên môi giới.
- Tuyệt đối không tự động sửa hợp đồng đang hiệu lực (`autoModifiedActiveContract: false`).
- Mô phỏng kịch bản Thuê tổng (Worst 65% / Base 85% / Best 96%) kèm điểm hòa vốn và tháng hoàn vốn.

## 3. Automation Studio (`src/services/AutomationEngineService.ts`, `/host/automation`)
- Pipeline: `Trigger -> Condition -> Action -> Approval -> Log`.
- Chính sách an toàn cấm tuyệt đối: `AUTO_PAY`, `AUTO_CONTRACT_EDIT`, `DEBT_LOCKOUT`, `EXTERNAL_SEND`.
- Hỗ trợ 6 mẫu sẵn có, chạy thử (`DRY_RUN`) và thực thi demo (`LIVE_DEMO`).

## 4. AI Property Intelligence (`src/services/AIPropertyIntelligenceService.ts`, `/host/ai-intelligence`)
- Adapter pattern: `LocalRuleProvider` (mặc định, 0 API key, trích dẫn 100% số liệu thật từ IndexedDB) và `GeminiProxyProvider` (chỉ gọi `/api/ai/host-assistant`, tự động fallback về `LocalRuleProvider`).

## 5. Resident Super App Loyalty Demo (`/tenant/loyalty`)
- Hiển thị điểm thưởng cư dân và voucher nội khu dạng demo — không quy đổi tiền mặt thật, không phát sinh nghĩa vụ tài chính.
