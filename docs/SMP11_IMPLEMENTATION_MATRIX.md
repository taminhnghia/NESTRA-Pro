# SMP 11 — Implementation Matrix (`NESTRA PRO V2.1-RC1`)

| Phase | Phạm vi | Trạng thái | Ghi chú thực tế |
|---|---|---|---|
| 01 | Source Audit, Version Sync & Asset Cleanup | `IMPLEMENTED_AND_TESTED` | Đồng bộ `2.1.0` (`V2.1-RC1`), xóa chuỗi cứng `1.3.0`, strip `dist/assets/aistudio` khi build, cập nhật `README.md` |
| 02 | Smart Map V3.1 Stabilization | `IMPLEMENTED_AND_TESTED` | Thêm lọc diện tích (`minAreaM2`) & tiện ích, giữ clustering, failover OSM/HOT/Esri, offline/manual save, Haversine disclosure |
| 03 | Unified UI/UX 2.1 | `IMPLEMENTED_AND_TESTED` | Nâng cấp Command Palette (`Ctrl+K`) có ghim lối tắt, thao tác nhanh, tìm tòa nhà; thêm `ErrorBoundary` toàn cục |
| 04 | Property 360 & Room 360 | `IMPLEMENTED_AND_TESTED` | Giữ nguyên cấu trúc Org→Property→Building→Floor→Room→Bed, kiểm chứng BIZ-02 |
| 05 | Rental Business Engine | `IMPLEMENTED_AND_TESTED` | Giữ nguyên Master Lease/Sublease/Owner Settlement, tách biệt tiền cọc khỏi doanh thu |
| 06 | Broker & Commission Network | `IMPLEMENTED_AND_TESTED` | Chống trùng lead, hoa hồng có policy & audit trail, kiểm chứng BIZ-05 |
| 07 | Financial Operating System | `IMPLEMENTED_AND_TESTED` | AR/AP, billing, deposits, cashbook, reconciliation, period lock, kiểm chứng BIZ-03/04 |
| 08 | Resident Super App | `IMPLEMENTED_AND_TESTED` | Cổng cư dân mobile 390px, hóa đơn/điện nước/bảo trì/thông báo, kiểm chứng BIZ-06 |
| 09 | Smart Building & IoT | `DEMO_ONLY` | Adapter contract & quy tắc an toàn (`DEBT_OVERDUE` bị chặn khóa cửa/cắt điện nước, kiểm chứng SMP11-05) |
| 10 | Mini Mart & Resident Services | `IMPLEMENTED_AND_TESTED` | Quản lý sản phẩm, giỏ hàng, dịch vụ nội khu, chặn tồn kho âm (Vitest) |
| 11 | NESTRA Connect | `MOCK_ONLY` | Hợp đồng `NESTRA_CONNECT_API_CONTRACT.md` & mock adapter, chưa nối backend Marketplace thật |
| 12 | Business Intelligence | `IMPLEMENTED_AND_TESTED` | Executive Command Center, KPIs từ dữ liệu state thật, xuất Excel |
| 13 | Master Data & Functional Demo | `DEMO_ONLY` | Nhiều tổ chức độc lập, backup/restore/reset cục bộ IndexedDB v4 |
| 14 | Production Data Foundation | `PRODUCTION_PENDING` | Đã nâng cấp `database/schema.sql` (`idempotency_keys`, `outbox_events`, indexes, RLS policies) |
| 15 | Authentication & Security | `PRODUCTION_PENDING` | Security headers `vercel.json`/`server.ts`, fail-closed production guards; Supabase Auth thật chờ cấu hình |
| 16 | Payment & Service Adapters | `IMPLEMENTED_AND_TESTED` | Hợp đồng `verifyPayOSWebhookContract` (amount/signature/idempotency/fail-closed); tiền thật chờ cấu hình |
| 17 | One-Time Service Setup Center | `IMPLEMENTED_AND_TESTED` | Route `/admin/service-setup` hiển thị 12 tích hợp, chỉ tên biến môi trường, không lộ secret (RT-06) |
| 18 | Performance & Vercel | `IMPLEMENTED_AND_TESTED` | Route lazy-load, `ErrorBoundary`, `api/health.ts` + `server.ts` dùng chung contract, `DIST_CLEAN_OK` |
| 19 | Full Quality Assurance | `IMPLEMENTED_AND_TESTED` | `221/221` Vitest, `31/31` Chromium E2E mới chạy (`runtime-health` + `business-e2e` + `map-rendering`) |
| 20 | Release Gates | `LIVE_VERIFICATION_PENDING` | Release Candidate đạt cổng local demo; Vercel/GitHub Actions live & commercial services đang chờ |
| 21 | Final Deliverables | `IMPLEMENTED_AND_TESTED` | Đầy đủ 12 tài liệu (`README.md`, `CHANGELOG.md`, 10 docs `SMP11`/`PRODUCTION`) |
