# NESTRA PRO — Master Module Tracker (M01–M48)

Phiên bản hiện tại: **1.2.0 — Advanced Property Management & Operational Excellence**  
Thương hiệu: **NESTRA** — *Smarter Homes. Better Living.* / *Tổ ấm thông minh. Cuộc sống tốt hơn.*

| ID | Module | Trạng thái | Ghi chú V1.2 |
|---|---|---|---|
| M01 | Public Homepage | DONE | `HomePage.tsx` dùng `MarketplaceQueryService` (A02) & `HouseholdContext` (A03) |
| M02 | Property Categories | DONE | Phân loại căn hộ, phòng trọ, studio, duplex, ở ghép |
| M03 | Advanced Search | DONE | `SearchPage.tsx` tích hợp `HouseholdCostCalculator`, sắp xếp theo tổng chi phí/người/vào ở |
| M04 | Listing Card | DONE | `ListingCard.tsx` đồng bộ `HouseholdProfile` và trạng thái khả dụng thật |
| M05 | Property Detail | DONE | `PropertyDetailPage.tsx` + `TrueCostCalculatorWidget` đồng bộ `useHousehold()` |
| M06 | Live Availability | DONE | `AvailabilityService` (5 chiều) + `MarketplaceQueryService` thống nhất |
| M07 | True Cost Calculator | DONE | `estimateWithHouseholdProfile` + `PricingService` dùng chung toàn bộ public pages |
| M08 | AI Rental Assistant | DONE | `AISearchPage.tsx` + `/api/ai/search` (tự fallback rule-based khi không có key) |
| M09 | Smart Maps | DONE | `MapPage.tsx` tọa độ ngoại tuyến dùng `MarketplaceQueryService` |
| M10 | Compare and Favorites | DONE | `CompareFavoritesPage.tsx` đồng bộ `HouseholdProfile` |
| M11 | Video Reels and Virtual Tour | DONE | `VideoReelsPage.tsx` 9:16 kèm empty guard và chi phí hộ gia đình |
| M12 | Roommate Matching | DONE | `NESTRA Match` (`/o-ghep`) ở chế độ Demo |
| M13 | Booking and Room Tour | DONE | `BookingService` validation & state machine |
| M14 | Trust and Verification | DONE | Kiểm duyệt xác thực trong Admin & freshness 72h/168h |
| M15 | Create and Manage Listings | DONE | Đăng tin (`/dang-tin`) & đồng bộ trạng thái phòng |
| M16 | Host Property Management | DONE | `PropertyOpsPages.tsx` (B01 Properties, B03 Floors + copy, B05 Beds, B06 Room Types, B09 Bulk) |
| M17 | Landlord Dashboard | DONE | Operations Dashboard V3 + Today's Action Strip + 8 KPI |
| M18 | Tenant Management | DONE | `TenantService`, cô lập nghiêm ngặt, duyệt yêu cầu liên kết HĐ |
| M19 | Contract Management | DONE | `ContractService` + `OperationsWorkflowPages.tsx` (chuyển phòng, gia hạn, phụ lục, điều chỉnh giá mô phỏng) |
| M20 | Deposit and Move-in/Move-out | DONE | `DepositService` + `OccupancyService` (không tự hoàn cọc khi trả phòng) |
| M21 | Electricity Water Utilities | DONE | `UtilityService` + Mobile Utility Quick Entry (C08) + cảnh báo đột biến |
| M22 | Billing Payment Debt | DONE | `BillingService` (A01 phục hồi `PENDING_DATA` giữ `invoiceId`) + `PaymentService` + `DebtService` 8 nhóm tuổi nợ |
| M23 | Finance and Profitability | DONE | `FinanceOpsPages.tsx`: Sổ quỹ Cashbook (C09), Chi phí vận hành (C10), Thu hồi nợ (C11) |
| M24 | Asset and Maintenance | DONE | `ManagementToolsPages.tsx` (B11 Tài sản) + `FinanceOpsPages.tsx` (C12 Lịch bảo trì) |
| M25 | CRM and Lead Management | DONE | Lịch xem & quản lý khách tiềm năng trong Host Portal |
| M26 | Tenant Living Portal | DONE | `/tenant/*` cô lập theo tài khoản, đa hợp đồng, empty state + gửi liên kết HĐ |
| M27 | Messaging and Notification | DONE | Thông báo nội bộ & mẫu nhắc nợ lịch sự (`FinanceOpsPages.tsx`) |
| M28 | Verified Reviews | DEMO_READY | Hiển thị đánh giá mẫu trong phạm vi Demo |
| M29 | Living Service Marketplace | DEMO_READY | `NESTRA Services` (`/dich-vu`) trong phạm vi Demo |
| M30 | Broker and Partner | DONE | `/partner/*` theo dõi đơn dịch vụ và hoa hồng |
| M31 | Host Mini Website | DONE | `HostMiniSitePage` (`/chu-nha/:slug`) dùng `MarketplaceQueryService` |
| M32 | SaaS Subscription | DEMO_READY | `NESTRA Business` (`/bang-gia`) hiển thị gói dịch vụ |
| M33 | Market Insights | DONE | `MarketInsightsPage` (`/bang-gia-thue`) dùng dữ liệu khả dụng thống nhất |
| M34 | AI for Landlord | DONE | Host AI + `/api/ai/host-assistant` (fallback rule-based khi chưa có key) |
| M35 | Super Admin | DONE | `/admin/*`: Data Quality V2 (21 mã lỗi), Permissions 17×16, System Health (`revision`, `lastPersistedAt`), Audit |
| M36 | CMS and SEO | DEMO_READY | Meta/Open Graph cơ bản & Cẩm nang (`/cam-nang`) |
| M37 | Marketing and Growth | DEMO_READY | Chia sẻ liên kết & QR marketing trong `QRService` |
| M38 | Master Data | DONE | `/admin/master-data` CRUD trong Admin Portal |
| M39 | Smart Building | DONE | `SmartBuildingPage.tsx` (B07): tầng/lưới/gọn/danh sách, tách badge trạng thái vs công nợ/điện nước/bảo trì |
| M40 | NESTRA QR | DONE | `QRService.ts` dùng thư viện `qrcode` tạo SVG/PNG cục bộ, 10 loại QR, opaque token không chứa PII, thu hồi |
| M41 | NESTRA Budget | PARTIAL | Sẵn tính năng chi phí dự toán hộ gia đình (`HouseholdCostCalculator`) & chi phí chung Tenant; lập ngân sách năm dành cho roadmap |
| M42 | NESTRA Campus | ROADMAP | Ngoài phạm vi V1.2 — sẽ tích hợp tìm phòng theo trường đại học ở phiên bản sau |
| M43 | NESTRA Work | ROADMAP | Ngoài phạm vi V1.2 — quản lý khách thuê doanh nghiệp/nhân sự theo lô |
| M44 | NESTRA Move | ROADMAP | Ngoài phạm vi V1.2 — tích hợp đối tác chuyển nhà trực tiếp |
| M45 | Smart Pricing | PARTIAL | Đã có `PricingService` 5 cấp ưu tiên & mô phỏng điều chỉnh giá thuê (C07, gắn nhãn dự báo); AI dynamic pricing nằm ở roadmap |
| M46 | Digital Handover | DONE | `OperationsWorkflowPages.tsx` (C06) biên bản bàn giao + in A4 trong Document Center (`MẪU DEMO`) |
| M47 | Business Intelligence | PARTIAL | Đã có KPI V3, `AnalyticsService`, tuổi nợ 8 nhóm, Cashbook & Expenses; kho dữ liệu BI chuyên sâu dành cho roadmap |
| M48 | NESTRA Community | PARTIAL | Đã có `NESTRA Match` & Cẩm nang; mạng xã hội cư dân đầy đủ nằm ở roadmap |

Quy ước trạng thái:
- **DONE**: Đã triển khai trong source code và nối vào luồng dữ liệu thật của chế độ Demo.
- **DEMO_READY**: Giao diện và dữ liệu mẫu hoạt động ổn định cho bản Demo, chưa kết nối thanh toán/CMS/đối tác thật.
- **PARTIAL**: Đã triển khai phần nền tảng cốt lõi trong V1.2; phần mở rộng nâng cao nằm ở roadmap.
- **ROADMAP**: Định hướng cho phiên bản sau V1.2.
