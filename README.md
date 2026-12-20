# NESTRA — Smart Rental & Living Platform

**Tiếng Việt:** Nền tảng tìm thuê và quản lý nhà ở thông minh.  
**Tagline (VI):** Tổ ấm thông minh. Cuộc sống tốt hơn.  
**Tagline (EN):** Smarter Homes. Better Living.  
**Phiên bản:** 1.3.0 (Rental Business, Broker Network & Financial Operations) · **Chế độ mặc định:** Functional Demo (lưu dữ liệu chính trên **IndexedDB** với optimistic concurrency `revision`, migration idempotent từ V1.0/V1.1/V1.2/`nesta_*`, sẵn sàng nâng cấp lên Supabase/PostgreSQL).

## Kiến trúc V1.3
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Recharts, Lucide Icons, `qrcode`, `exceljs`.
- **Domain Services Layer (`src/services/`):** Toàn bộ service V1.1/V1.2 (`TenantService`, `OrganizationService`, `PermissionService` **22×16**, `AvailabilityService`, `BookingService`, `ContractService`, `DepositService`, `PricingService`, `UtilityService`, `BillingService`, `PaymentService`, `DebtService`, `OccupancyService`, `AnalyticsService`, `DataQualityService`, `AuditService`, `MarketplaceQueryService`, `PropertyService`, `OperationsService`, `ExcelService`, `QRService` nâng cấp CSPRNG) và 6 service V1.3 (`FinancialPostingService`, `RentalBusinessService`, `BrokerNetworkService`, `CommissionService`, `FinanceEngineService`, `FutureFoundationService` — Group F `ARCHITECTURE_ONLY`).
- **Modular Host Features (`src/features/host/` — lazy-loaded):** `SmartBuildingPage`, `PropertyOpsPages`, `OperationsWorkflowPages`, `FinanceOpsPages`, `ManagementToolsPages`, `RentalBusinessPages`, `BrokerCommissionPages`, `FinancialEnginePages`.
- **Contexts:** `AppContext` + `HouseholdContext` (đồng bộ hồ sơ chi phí hộ gia đình trên toàn bộ trang công khai).
- **Sync & Storage:** `IndexedDBRepository` (`SCHEMA_VERSION = "1.3.0"`, `DATA_VERSION = 3`, `DB_VERSION = 3`, `revision`, `lastPersistedAt`), `DomainEventBus` + `BroadcastChannel("nestra_domain_events_v1")`.
- **Backend:** Express (`server.ts`) gắn `vite.middlewares` khi dev, cung cấp `/api/health`, `/api/ai/search` và `/api/ai/host-assistant` (tự động fallback sang rule-based khi chưa có `GEMINI_API_KEY`).

## Các Portal & Đường dẫn nhanh V1.3
- **Public Marketplace (`/`):** Trang chủ (`NESTRA Home`), Tìm kiếm nâng cao tích hợp `HouseholdCostCalculator` (`/tim-kiem`), Bản đồ tọa độ ngoại tuyến (`/ban-do`), Chi tiết phòng + `TrueCostCalculatorWidget` (`/phong/:slug`), `NESTRA AI` (`/tim-bang-ai`), Video Reels 9:16 (`/video`), So sánh (`/so-sanh`), Đã lưu (`/da-luu`), `NESTRA Match` (`/o-ghep`), `NESTRA Services` (`/dich-vu`), `NESTRA Insights` (`/bang-gia-thue`), Cẩm nang (`/cam-nang`), `NESTRA Business` (`/bang-gia`), Website mini chủ nhà (`/chu-nha/:slug`), Đăng tin (`/dang-tin`).
- **Công cụ V1.3:**
  - **QR Resolver:** `/qr/:token` (opaque CSPRNG token, không PII)
  - **Rental Business Simulator:** `/tools/rental-business-simulator` (hòa vốn an toàn, mô phỏng kinh doanh thuê)
- **Owner Portal (`/owner/dashboard`):** Cô lập nghiêm ngặt theo chủ sở hữu, Master Lease, Owner Deposit tách biệt tiền cọc khách, chia sẻ doanh thu (loại trừ tiền cọc).
- **Broker Portal (`/broker/dashboard`):** Mobile-first, giỏ hàng được giao, đăng ký lead chống trùng bằng `hashContactPII` (24h–30 ngày), tranh chấp & hoa hồng.
- **Host Portal (`/host/*`):** Toàn bộ tính năng V1.2 cộng thêm `/host/rental-business`, `/host/brokers-commissions`, `/host/accounts-payable`, và `/host/foundation` (`ARCHITECTURE_ONLY` / `DEMO FOUNDATION`).
- **Tenant Portal (`/tenant/*`):** Cô lập nghiêm ngặt theo tài khoản liên kết, Empty state & gửi yêu cầu liên kết HĐ, bộ chọn đa hợp đồng, biểu đồ điện nước thật, hóa đơn & thanh toán, báo sự cố, chi phí chung, thông báo.
- **Partner Portal (`/partner/*`):** Đơn dịch vụ & hoa hồng động theo chính sách (`CommissionService`, tách 3 nhóm hoa hồng, không còn cứng `0.12`).
- **Super Admin (`/admin/*`):** Thống kê nền tảng, **Data Quality Center V2**, Ma trận phân quyền **22×16**, Master Data CRUD, Kiểm duyệt xác thực, Báo cáo vi phạm, Chỉnh nhận diện thương hiệu, System Health, Nhật ký Audit.

## Kiểm thử & Lệnh hữu ích
- `npm run typecheck` — Kiểm tra TypeScript (`tsc --noEmit`)
- `npm run test` — Chạy **82 bài kiểm thử Vitest** (4 files: 50 `coreServices` + 19 `v12Services` + 12 `v13CoreAndBusiness` + 1 `workflows`) — **82/82 passed**
- `npm run build` — Build production
- CI: `.github/workflows/ci.yml` (`CONFIGURED_NOT_EXECUTED`)
- Browser E2E: Playwright chưa chạy (`NOT EXECUTED`)

## Tài liệu V1.3
Xem thêm tại `/docs/`: `MASTER_MODULE_TRACKER.md` (M01–M65), `V1.3_PRE_UPGRADE_AUDIT.md`, `V1.3_IMPLEMENTATION_STATUS.md`, `V1.3_TEST_RESULTS.md`, `V1.3_BROWSER_TESTS.md` (`NOT EXECUTED`) và `/CHANGELOG.md`.

## Biến môi trường
Xem `.env.example`. Ứng dụng chạy hoàn chỉnh ngay trong chế độ Demo mà không bắt buộc bất kỳ API Key nào.
