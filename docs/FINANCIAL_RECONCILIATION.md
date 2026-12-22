# Quy trình Tài chính & Đối soát (MEGA 02)

1. **Profitability (`ACTUAL_OPERATION` vs `SIMULATION`):**
   - Mặc định `ACTUAL_OPERATION` tính doanh thu từ hợp đồng thực tế còn hiệu lực trong kỳ `YYYY-MM`, trừ chiết khấu/ngày miễn thuê.
   - Không dùng `occupiedRooms × avgRent` cho báo cáo thực tế.
   - Hoa hồng môi giới được lọc theo phòng/hợp đồng/tòa nhà, **không** bị gán `0` khi lọc 1 tòa nhà, và tự động khử trùng với `expense.category === "commission"`.
   - Tiền cọc khách thuê (kể cả bản ghi thiếu `currentBalance` được tính fallback `receivedAmount - refundedAmount - deductionAmount`) luôn tách khỏi doanh thu và quỹ chi tự do.
2. **Chi trả Chủ nhà nguyên tử (`OwnerPayoutCoordinator`):**
   - Một giao dịch duy nhất tạo `OwnerPaymentRecord`, cập nhật `OwnerSettlementRecord`, ghi `FinancialPosting (MASTER_LEASE_PAYMENT)`, `CashTransaction (PAYMENT)` và `AuditLog`.
   - Kiểm tra `requestId` để chống chi trùng; chặn chi vượt số dư khả dụng sau khi trừ tiền cọc đang giữ.
3. **Chi trả Hoa hồng bất đồng bộ:**
   - `BrokerCommissionPages.tsx` dùng `payCommissionEntitlementAsync` với khóa `busyPayId` chống double-click và chỉ báo thành công sau khi IndexedDB hoàn tất transaction.
4. **Chuyển quỹ nội bộ (`INTERNAL_TRANSFER`):**
   - Cập nhật 2 quỹ nguồn/đích nhưng không bao giờ ghi nhận là doanh thu hay chi phí vận hành.
