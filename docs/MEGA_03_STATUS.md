# MEGA RELEASE 03 — Trạng thái Thực tế Baseline (Audit trước khi sửa)

- **Baseline:** `package.json` = `2.0.0` / MEGA 02 đạt thực tế `V2.6.0-demo (RC)`
- **Target:** `V3.5.0` (*Unified Rental Business Platform*) — chỉ nâng version khi đạt release gate thực tế.

| Module | Mức Baseline | Lỗi / Thiếu sót xác thực từ source |
| --- | --- | --- |
| Mini Mart (`MiniMartService.ts`) | LEVEL 3 | Hardcode `WATER_19L`; không gộp SKU trước khi check tồn (âm kho); `returnOrder` nuốt lỗi posting đảo; thiếu org/warehouse check & trả hàng từng phần. |
| Cash Management (`EnterpriseOpsService.ts`) | LEVEL 3 | Thiếu xác minh `fromAccount.organizationId` & `toAccount.organizationId`; thiếu check khóa kỳ tài chính & cọc giữ hộ. |
| Global Transaction Engine | LEVEL 0 | Chưa có `TransactionCoordinator` dùng chung. |
| Global Period Lock | LEVEL 1 | Chỉ check trên UI Month-End Closing, chưa chặn tại domain services. |
| Reconciliation Center | LEVEL 0 | Chưa có service & UI đối chiếu 9 cặp chứng từ. |
| NESTRA Connect (`/host/connect`) | LEVEL 0 | Chưa có shared DTO, event bus, outbox/inbox/DLQ & `LocalMockAdapter`. |
| Revenue Management (`/host/revenue`) | LEVEL 1 | Có calculator cơ bản, chưa có Pricing Engine + Occupancy Intelligence + Master Lease Scenario Simulator. |
| Resident Super App | LEVEL 3 | Có `/tenant/store`, `/tenant/cart`, `/tenant/orders`; thiếu Loyalty demo & bottom nav mobile chuẩn. |
| Automation Studio (`/host/automation`) | LEVEL 1 | Có type `automationRules`, chưa có engine `Trigger → Condition → Action → Approval → Log` & UI. |
| AI Property Intelligence | LEVEL 2 | Có `BusinessCopilotService`, chưa có Provider Adapter (`LocalRuleProvider`/`GeminiProvider`/`FutureExternalProvider`) & Executive Briefing chuẩn. |
| Commercial Readiness & Adapters | LEVEL 1 | Có gói SaaS demo; thiếu interface adapter production & Onboarding Wizard. |
| Playwright Browser E2E & CI | LEVEL 0 | Chưa có `playwright.config.ts`, `tests/e2e/`, `test:e2e`, `.github/workflows/ci.yml`. |
