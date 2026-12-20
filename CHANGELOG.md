# Changelog — NESTRA PRO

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
