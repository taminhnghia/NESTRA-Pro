# Changelog — NESTRA PRO

## [1.2.0] — 2026-12-20 — Advanced Property Management & Operational Excellence
### Added
- **A01 Pending Invoice Recovery (`BillingService.ts`)**: `getMissingInvoiceData`, `validateInvoiceForIssue`, `recalculateInvoice`, `approveInvoice`, `issueInvoice`, `recalculatePendingBatch`, `refreshPendingInvoicesAfterMeterReading`, `getInvoiceStatusStats`. `generateBatchInvoices` cập nhật hóa đơn `PENDING_DATA`/`DRAFT` tại chỗ, giữ nguyên `invoiceId` và lưu `recalculationHistory`.
- **A02 Unified Marketplace Query (`MarketplaceQueryService.ts`)**: Nguồn sự thật duy nhất gắn `AvailabilityService` cho mọi trang công khai (`Home`, `Search`, `Map`, `AI Search`, `Video Reels`, `Property Detail`, `Compare/Favorites`, `Community`).
- **A03 Dynamic Household Cost Calculator**: `HouseholdContext`, `HouseholdCostControls`, `estimateWithHouseholdProfile`, đồng bộ `TrueCostCalculatorWidget` và sắp xếp theo tổng chi phí/người/vào ở.
- **A04 IndexedDB Primary & Optimistic Concurrency**: `SCHEMA_VERSION = "1.2.0"`, `DATA_VERSION = 2`, trường `revision`, `lastPersistedAt`, migration `migrateStateToV12`, hiển thị tại `/admin/system-health`.
- **Modular Host V1.2 (`src/features/host/` — lazy-loaded)**:
  - `SmartBuildingPage.tsx` (B07): 4 chế độ xem, tách badge trạng thái vs công nợ/điện nước/bảo trì, detail drawer.
  - `PropertyOpsPages.tsx` (B01, B03, B05, B06, B08, B09): Properties, Floors (sao chép cấu trúc tầng an toàn), Beds, Room Types, Occupancy Timeline, Bulk Rooms có preview.
  - `OperationsWorkflowPages.tsx` (C03–C08): Chuyển phòng, gia hạn & phụ lục, bàn giao số in A4, mô phỏng điều chỉnh giá thuê (nhãn dự báo), ghi nhanh điện nước di động.
  - `FinanceOpsPages.tsx` (C09–C12): Cashbook, Chi phí vận hành, Thu hồi nợ **8 nhóm tuổi nợ** + mẫu nhắc nợ lịch sự + lời hứa thanh toán, Lịch bảo trì.
  - `ManagementToolsPages.tsx` (B10–B12, QR, Docs): Nhập/xuất **ExcelJS** (`.xlsx`, `sanitizeSpreadsheetCell`), Tài sản, Nhân sự, **NESTRA QR** (10 loại, SVG/PNG cục bộ bằng `qrcode`, opaque token không PII, thu hồi), Document Center A4 (`MẪU DEMO`).
- **Portal UX (`PortalLayout.tsx`)**: Global Search (`Ctrl+K`/`Cmd+K`), mobile Host bottom nav, Quick Action Sheet.
- **Data Quality Center V2**: Mở rộng lên 21 mã kiểm tra toàn vẹn dữ liệu trong `DataQualityService.ts`.
- **Tests & CI**: Thêm `src/tests/unit/v12Services.test.ts` (19 tests), tổng cộng **70/70 Vitest tests passed** (3 files). Cấu hình `.github/workflows/ci.yml` (`bun.lock`, trạng thái `CONFIGURED_NOT_EXECUTED`).
- **Docs**: `MASTER_MODULE_TRACKER.md` (M01–M48), `V1.2_PRE_UPGRADE_AUDIT.md`, `V1.2_IMPLEMENTATION_STATUS.md`, `V1.2_ARCHITECTURE.md`, `V1.2_TEST_RESULTS.md`, `V1.2_OPERATIONS_AND_ROADMAP.md`, `V1.2_BROWSER_TESTS.md` (`NOT EXECUTED`), `CI_SETUP.md`.

### Fixed
- Chuyển `vite.config.ts` từ `__dirname` sang `import.meta.dirname`.
- Loại bỏ `DebtAgingReport` trùng lặp trong `PaymentService.ts` và import `STORAGE_KEY` không dùng trong `AppContext.tsx`.
- Chuẩn hóa `Building.streetAddress`, `Building.image`, `Bed.buildingId`, `Bed.occupancyState` đồng nhất giữa seed, migration và UI.
- Cập nhật `src/tests/integration/workflows.test.ts` theo luồng liên tục `existingInvoices` của A01 và dùng `UtilityService.createReading` trong `v12Services.test.ts`.

## [1.1.0] — 2026-12-20 — Core Business & Data Integrity
### Added
- **Domain Services Layer**: `TenantService`, `OrganizationService`, `PermissionService` (17×16 RBAC), `AvailabilityService` (5 dimensions), `BookingService`, `ContractService`, `DepositService`, `PricingService` (5-level specificity), `UtilityService`, `BillingService`, `PaymentService`, `DebtService`, `OccupancyService`, `AnalyticsService`, `DataQualityService`, `AuditService`.
- **Cross-Portal Sync & Storage**: `DomainEventBus` với `BroadcastChannel("nestra_domain_events_v1")`, `IndexedDBRepository` với migration idempotent từ `1.0.0` / `nesta_*`, `SupabaseProductionAdapter` stub (không fallback Demo khi lỗi auth).
- **Host Portal V1.1**: Onboarding cho host chưa có tổ chức, Org Switcher theo vai trò, 8 KPI Dashboard V2 + tuổi nợ, 4 chế độ xem phòng (`grid`, `list`, `floor`, `timeline`) + drawer chi tiết, `/host/deposits`, `/host/pricing`, quy trình Move-in/Move-out, duyệt liên kết hợp đồng, xuất CSV chỉ số điện nước, hủy hóa đơn & đảo giao dịch.
- **Tenant Portal V1.1**: Empty state + gửi yêu cầu liên kết hợp đồng cho tài khoản chưa gắn HĐ, bộ chọn đa hợp đồng, biểu đồ điện nước từ dữ liệu thật, 5+ tài khoản thuê demo tách biệt theo tổ chức.
- **Admin Portal V1.1**: Data Quality Center (12 quy tắc), ma trận phân quyền 17×16 (`/admin/permissions`), Master Data CRUD (`/admin/master-data`), quản lý sao lưu/nhập/xuất JSON & dung lượng lưu trữ (`/admin/system-health`).
- **Automated Tests**: Vitest (`vitest.config.ts`), 50 unit tests (`T01–T50`) + 1 integration test end-to-end (`51/51 passed`).
- **Documentation**: `docs/V1.1_PRE_UPGRADE_AUDIT.md`, `docs/V1.1_IMPLEMENTATION_STATUS.md`, `docs/V1.1_BUSINESS_RULES.md`, `docs/V1.1_TEST_RESULTS.md`, `docs/V1.1_OPERATIONS_AND_ROADMAP.md`.

### Fixed
- Loại bỏ hoàn toàn fallback `tenants[0]`, `rooms[0]`, `organizations[0]`, `"org-1"`.
- Loại bỏ phí cứng (nước 100.000đ, dịch vụ 150.000đ) trong `BillingService`.
- Sửa lỗi `receivedAmount` tự động bằng `depositAmount` khi tạo hợp đồng mới (khởi tạo về `0`).
- Sửa lỗi `DepositService.computeLedger` kẹp số dư về `0` trước khi cộng `RECEIPT` khi giao dịch `REVERSAL` nằm đầu mảng.
- Loại trừ hóa đơn `CANCELLED`/`DRAFT` và tiền cọc khỏi doanh thu; sửa lỗi chia 0 (`safeDivide`).
- Sửa vị trí hook `floorGroups` (`useMemo`) trong `HostPortal.tsx` lên trước câu lệnh `if (!org) return`.

## [1.0.0] — Initial Rebranded Release
- Nền tảng **NESTRA PRO** (*Smarter Homes. Better Living.*) với 4 cổng: Marketplace, Tenant Portal, Host Portal, Admin Console.
