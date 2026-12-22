# MEGA RELEASE 02 — Trạng thái thực tế (NESTRA Pro)

- **Baseline:** V2.0.0 (`package.json` giữ nguyên `2.0.0` để không khai khống phát hành)
- **Mức đạt thực tế:** **V2.6.0-demo (RC)** — *Functional Demo / IndexedDB*
- **Lý do chưa gắn nhãn V2.8.0:** Môi trường hiện tại không có Playwright để chạy kiểm thử trình duyệt E2E tự động (`NOT EXECUTED`), và các kết nối production thật (Supabase/PostgreSQL, cổng thanh toán, thiết bị khóa/camera thật) chưa thuộc phạm vi bản demo này.

## Ma trận mức độ hoàn thiện (LEVEL 0–5)

| Module | Trước MEGA 02 | Sau MEGA 02 | Ghi chú trung thực |
| --- | --- | --- | --- |
| Profitability (`ACTUAL_OPERATION` vs `SIMULATION`) | LEVEL 2 (lỗi dùng giá TB & gán HH=0) | **LEVEL 5** | Test A passed: 42M thay vì 54M, giữ HH khi lọc tòa nhà, tách cọc kể cả khi thiếu `currentBalance`. |
| Owner Payout Coordinator | LEVEL 1 | **LEVEL 5** | Test B passed: nguyên tử `OwnerPaymentRecord` + `FinancialPosting` + `CashTransaction` + `AuditLog`, chống trùng `requestId`, bảo vệ tiền cọc. |
| Commission Async Persistence | LEVEL 3 (toast sớm) | **LEVEL 4** | `payCommissionEntitlementAsync` chờ IndexedDB `oncomplete`, khóa double-click trong `BrokerCommissionPages.tsx`. Chưa có E2E đa tab trên trình duyệt thật. |
| Service Provider Isolation | LEVEL 1 (hardcode `org-1`/`prv-1`) | **LEVEL 5** | Test E passed: `AccessScopeService.resolveAuthorizedProvider()` cô lập hoàn toàn `prv-1`/`org-2` vs `prv-2`/`org-1`, chặn tài khoản chưa liên kết. |
| Remove `"org-1"` business fallbacks | LEVEL 2 | **LEVEL 4** | Đã gỡ khỏi `V2PlatformPages`, `RentalBusinessPages`, `PartnerPortal`, `BrokerPortal`, `TenantPortal`, `CommunityPages`, `V2BusinessPages`. |
| NESTRA Mini Mart & Kho | LEVEL 1 | **LEVEL 5 (Domain) / LEVEL 4 (UI)** | `MiniMartService` + `/host/mini-mart` + `/tenant/store`, `/tenant/cart`, `/tenant/orders`; tách cọc vỏ, Test C passed. |
| Smart Access, Camera & Parking (SIMULATOR) | LEVEL 1 | **LEVEL 4 (SIM)** | `SmartAccessService` + `/host/smart-access`; chặn khóa cửa vì nợ & cấm camera phòng riêng. Mô phỏng 100%, không nối phần cứng. |
| Enterprise OS (Procurement, Quỹ, Khóa sổ, ROI) | LEVEL 1 | **LEVEL 4** | `EnterpriseOpsService` + `/host/enterprise-ops`; chuyển quỹ nội bộ không tính DT/CP, khóa/mở sổ có lý do. |
| Demo Experience Center (`/demo`) | LEVEL 0 | **LEVEL 4** | 10 vai trò mẫu, chặn chuyển vai trò khi `ENABLE_DEMO_MODE=false`. |
| Vercel Stabilization | LEVEL 2 | **LEVEL 4** | `vercel.json` loại trừ đầy đủ file tĩnh; thêm `/api/health.ts`; cập nhật `.env.example`. Chưa deploy production thực tế. |
