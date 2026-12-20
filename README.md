# NESTRA — Smart Rental & Living Platform

**Tiếng Việt:** Nền tảng tìm thuê và quản lý nhà ở thông minh.  
**Tagline (VI):** Tổ ấm thông minh. Cuộc sống tốt hơn.  
**Tagline (EN):** Smarter Homes. Better Living.  
**Phiên bản:** 1.2.0 (Advanced Property Management & Operational Excellence) · **Chế độ mặc định:** Functional Demo (lưu dữ liệu chính trên **IndexedDB** với optimistic concurrency `revision`, migration idempotent từ V1.0/V1.1/`nesta_*`, sẵn sàng nâng cấp lên Supabase/PostgreSQL).

## Kiến trúc V1.2
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Recharts, Lucide Icons, `qrcode`, `exceljs`.
- **Domain Services Layer (`src/services/` — 20 services):** 15 service cốt lõi từ V1.1 (`TenantService`, `OrganizationService`, `PermissionService` 17×16, `AvailabilityService`, `BookingService`, `ContractService`, `DepositService`, `PricingService`, `UtilityService`, `BillingService`, `PaymentService`, `DebtService`, `OccupancyService`, `AnalyticsService`, `DataQualityService`, `AuditService`) và 5 service V1.2 (`MarketplaceQueryService`, `PropertyService`, `OperationsService`, `ExcelService`, `QRService`).
- **Modular Host Features (`src/features/host/` — lazy-loaded):** `SmartBuildingPage`, `PropertyOpsPages`, `OperationsWorkflowPages`, `FinanceOpsPages`, `ManagementToolsPages`.
- **Contexts:** `AppContext` + `HouseholdContext` (đồng bộ hồ sơ chi phí hộ gia đình trên toàn bộ trang công khai).
- **Sync & Storage:** `IndexedDBRepository` (`SCHEMA_VERSION = "1.2.0"`, `DATA_VERSION = 2`, `revision`, `lastPersistedAt`), `DomainEventBus` + `BroadcastChannel("nestra_domain_events_v1")`.
- **Backend:** Express (`server.ts`) gắn `vite.middlewares` khi dev, cung cấp `/api/health`, `/api/ai/search` và `/api/ai/host-assistant` (tự động fallback sang rule-based khi chưa có `GEMINI_API_KEY`).

## Các Portal hoạt động
- **Public Marketplace (`/`):** Trang chủ (`NESTRA Home`), Tìm kiếm nâng cao tích hợp `HouseholdCostCalculator` (`/tim-kiem`), Bản đồ tọa độ ngoại tuyến (`/ban-do`), Chi tiết phòng + `TrueCostCalculatorWidget` đồng bộ `HouseholdContext` (`/phong/:slug`), `NESTRA AI` (`/tim-bang-ai`), Video Reels 9:16 (`/video`), So sánh (`/so-sanh`), Đã lưu (`/da-luu`), `NESTRA Match` (`/o-ghep`), `NESTRA Services` (`/dich-vu`), `NESTRA Insights` (`/bang-gia-thue`), Cẩm nang (`/cam-nang`), `NESTRA Business` (`/bang-gia`), Website mini chủ nhà (`/chu-nha/:slug`), Đăng tin (`/dang-tin`).
- **Host Portal (`/host/*`):** Global Search (`Ctrl+K`/`Cmd+K`) + Mobile Bottom Nav + Quick Action Sheet, Operations Dashboard V3 + Today's Action Strip, **Smart Building** (4 chế độ xem), Properties/Floors (sao chép cấu trúc tầng)/Beds/Room Types/Occupancy Timeline/Bulk Rooms có preview, Chuyển phòng, Gia hạn & Phụ lục, Bàn giao số in A4, Mô phỏng điều chỉnh giá thuê (nhãn dự báo), Ghi nhanh điện nước di động, Hóa đơn **A01 Pending Recovery** (tính lại tại chỗ giữ `invoiceId`), Sổ quỹ Cashbook, Chi phí vận hành, Thu hồi nợ **8 nhóm tuổi nợ** + mẫu nhắc nợ lịch sự, Lịch bảo trì, Nhập/Xuất **ExcelJS** (`.xlsx`, khử formula injection), Tài sản, Nhân sự, **NESTRA QR** (10 loại, SVG/PNG cục bộ, opaque token), Document Center in A4 (`MẪU DEMO`).
- **Tenant Portal (`/tenant/*`):** Cô lập nghiêm ngặt theo tài khoản liên kết, Empty state & gửi yêu cầu liên kết HĐ, bộ chọn đa hợp đồng, biểu đồ điện nước thật, hóa đơn & thanh toán, báo sự cố, chi phí chung, thông báo.
- **Partner Portal (`/partner/*`):** Đơn dịch vụ & theo dõi hoa hồng.
- **Super Admin (`/admin/*`):** Thống kê nền tảng, **Data Quality Center V2** (21 mã kiểm tra toàn vẹn), Ma trận phân quyền 17×16, Master Data CRUD, Kiểm duyệt xác thực, Báo cáo vi phạm, Chỉnh nhận diện thương hiệu, System Health hiển thị `revision` & `lastPersistedAt` + sao lưu/khôi phục JSON, Nhật ký Audit.

## Kiểm thử & Lệnh hữu ích
- `npm run typecheck` — Kiểm tra TypeScript (`tsc --noEmit`)
- `npm run test` — Chạy 70 bài kiểm thử Vitest (3 files: 19 `v12Services` + 50 `coreServices` + 1 `workflows`) — **70/70 passed**
- `npm run build` — Build production
- CI: `.github/workflows/ci.yml` (`CONFIGURED_NOT_EXECUTED`)
- Browser E2E: Playwright chưa cài đặt (`NOT EXECUTED`)

## Tài liệu V1.2
Xem thêm tại `/docs/`: `MASTER_MODULE_TRACKER.md` (M01–M48), `V1.2_PRE_UPGRADE_AUDIT.md`, `V1.2_IMPLEMENTATION_STATUS.md`, `V1.2_ARCHITECTURE.md`, `V1.2_TEST_RESULTS.md`, `V1.2_OPERATIONS_AND_ROADMAP.md`, `V1.2_BROWSER_TESTS.md`, `CI_SETUP.md` và `/CHANGELOG.md`.

## Biến môi trường
Xem `.env.example`. Ứng dụng chạy hoàn chỉnh ngay trong chế độ Demo mà không bắt buộc bất kỳ API Key nào.
