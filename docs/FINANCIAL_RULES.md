# QUY TẮC TÀI CHÍNH & HOA HỒNG — NESTRA PRO V2.0.0

1. **Loại trừ tiền cọc:** Tiền cọc khách thuê đang giữ (`deposits.currentBalance`) tuyệt đối **không** được tính vào doanh thu, lợi nhuận hay tiền mặt khả dụng.
2. **Không trừ kép phòng trống:** `vacancyLoss = potentialRevenue - rentalIncome` chỉ mang tính tham khảo; tuyệt đối không trừ tiếp vào `rentalIncome`.
3. **Phân bổ chi phí chung:** `ProfitabilityService.allocateSharedCost` dồn sai số làm tròn vào phần tử cuối để tổng phân bổ luôn khớp 100%.
4. **Đối soát chủ nhà:** 7 công thức (`FIXED`, `PERCENT_REVENUE`, `PERCENT_PROFIT`, `MGMT_FIXED`, `MGMT_PERCENT_REVENUE`, `MIN_GUARANTEE`, `HYBRID`). Khi duyệt, `lockedSnapshot = true` chặn mọi chỉnh sửa trực tiếp.
5. **Hoa hồng nguyên tử & idempotent:** Mọi lần chi trả phải dùng `requestId` ổn định; `FinancialPostingService` chạy trước khi cập nhật số dư; đảo khoản đã chi tạo `CommissionClawbackReceivable` (`status = OPEN`, `recoveredAmount = 0`).
6. **Tách doanh thu nền tảng:** `platformRevenues` (phí SaaS/dịch vụ nền tảng) tách biệt hoàn toàn khỏi doanh thu tiền thuê phòng của khách hàng.
