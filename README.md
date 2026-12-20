# NESTRA — Smart Rental & Living Platform

**Tiếng Việt:** Nền tảng tìm thuê và quản lý nhà ở thông minh.  
**Tagline (VI):** Tổ ấm thông minh. Cuộc sống tốt hơn.  
**Tagline (EN):** Smarter Homes. Better Living.  
**Phiên bản:** 1.1.0 (Core Business & Data Integrity) · **Chế độ mặc định:** Functional Demo (lưu dữ liệu cục bộ trên trình duyệt qua **IndexedDB** + sync mirror `localStorage`, migration idempotent từ V1.0/`nesta_*`, sẵn sàng nâng cấp lên Supabase/PostgreSQL).

## Kiến trúc V1.1
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Recharts, Lucide Icons.
- **Domain Services Layer (`src/services/`):** `TenantService`, `OrganizationService`, `PermissionService` (17×16 RBAC), `AvailabilityService`, `BookingService`, `ContractService`, `DepositService`, `PricingService`, `UtilityService`, `BillingService`, `PaymentService`, `DebtService`, `OccupancyService`, `AnalyticsService`, `DataQualityService`, `AuditService`.
- **Sync & Storage:** `DomainEventBus` + `BroadcastChannel("nestra_domain_events_v1")`, `IndexedDBRepository`, `SupabaseProductionAdapter` (stub không fallback Demo khi lỗi auth).
- **Backend:** Express (`server.ts`) gắn `vite.middlewares` khi dev, cung cấp `/api/health`, `/api/ai/search` và `/api/ai/host-assistant` (dùng `@google/genai` `gemini-helium` phía server và tự động fallback sang rule-based khi chưa có `GEMINI_API_KEY`).
- **Database blueprint:** `/database/schema.sql` (chuẩn PostgreSQL / Supabase, tiền VND dùng `BIGINT`, bật Row Level Security).

## Các Portal hoạt động
- **Public Marketplace (`/`):** Trang chủ (`NESTRA Home`), Tìm kiếm nâng cao (`/tim-kiem`), Bản đồ tọa độ ngoại tuyến (`NESTRA Maps` `/ban-do`), Chi tiết phòng + True Cost Calculator V2 dùng chung `PricingService` (`/phong/:slug`), Trợ lý `NESTRA AI` (`/tim-bang-ai`), Video Reels 9:16 (`NESTRA Reels` `/video`), So sánh 5 phòng (`/so-sanh`), Đã lưu (`/da-luu`), Ở ghép (`NESTRA Match` `/o-ghep`), Dịch vụ (`NESTRA Services` `/dich-vu`), Dữ liệu giá thuê (`NESTRA Insights` `/bang-gia-thue`), Cẩm nang (`/cam-nang`), Bảng giá SaaS (`NESTRA Business` `/bang-gia`), Website mini chủ nhà (`/chu-nha/:slug`), Đăng tin (`/dang-tin`).
- **Host Portal (`/host/*`):** Onboarding cho host chưa có tổ chức, Org Switcher theo vai trò, 8 KPI Dashboard V2 + tuổi nợ, 4 chế độ xem phòng (`grid`, `list`, `floor`, `timeline`) + drawer chi tiết, Hợp đồng & Move-in/Move-out (`/host/contracts`), Sổ tiền cọc (`/host/deposits`), Bảng phí & Gói DV (`/host/pricing`), Điện nước & Hóa đơn `PENDING_DATA`/chống trùng kỳ (`/host/invoices`), Lịch xem & CRM, Bảo trì, Host AI.
- **Tenant Portal (`/tenant/*`):** Cô lập nghiêm ngặt theo tài khoản liên kết (zero fallback), Empty state & gửi yêu cầu liên kết HĐ, bộ chọn đa hợp đồng, biểu đồ điện nước thật, hóa đơn & thanh toán, báo sự cố, chi phí chung, thông báo.
- **Partner Portal (`/partner/*`):** Đơn dịch vụ & theo dõi hoa hồng.
- **Super Admin (`/admin/*`):** Thống kê nền tảng, Data Quality Center 12 quy tắc (`/admin/data-quality`), Ma trận phân quyền 17×16 (`/admin/permissions`), Master Data CRUD (`/admin/master-data`), Kiểm duyệt xác thực, Báo cáo vi phạm, Chỉnh nhận diện thương hiệu, Tình trạng & Sao lưu/Khôi phục JSON (`/admin/system-health`), Nhật ký Audit (ẩn secret/PII).

## Kiểm thử & Lệnh hữu ích
- `npm run typecheck` — Kiểm tra TypeScript (`tsc --noEmit`)
- `npm run test` — Chạy 51 bài kiểm thử Vitest (50 unit tests T01–T50 + 1 integration E2E)
- `npm run build` — Build production

## Tài liệu V1.1
Xem thêm tại `/docs/` (`V1.1_PRE_UPGRADE_AUDIT.md`, `V1.1_IMPLEMENTATION_STATUS.md`, `V1.1_BUSINESS_RULES.md`, `V1.1_TEST_RESULTS.md`, `V1.1_OPERATIONS_AND_ROADMAP.md`) và `/CHANGELOG.md`.

## Biến môi trường
Xem `.env.example`. Ứng dụng chạy hoàn chỉnh ngay trong chế độ Demo mà không bắt buộc bất kỳ API Key nào.
