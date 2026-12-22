# NESTRA Pro — Financial Certification Report (MEGA RELEASE 06)

Tất cả các kịch bản F01–F08 dưới đây đã được thực thi tự động trong `src/tests/integration/mega06Certification.test.ts` bằng domain service thật (`DepositService`, `OwnerPayoutCoordinator`, `MiniMartService`, `EnterpriseOpsService`, `TransactionRunner` V3.1).

| Kịch bản | Nội dung kiểm chứng | Kết quả |
| --- | --- | --- |
| **F01** | Hóa đơn 5.000.000 đ → thu 2.000.000 đ (`PARTIALLY_PAID`, còn 3.000.000 đ) → thu 3.000.000 đ (`PAID`, còn 0, tổng tiền +5.000.000 đ) | `PASS` |
| **F02** | Cọc 6.000.000 đ (công nợ, không tính doanh thu) → khấu trừ 500.000 đ → hoàn 5.500.000 đ (số dư = 0, trạng thái `SETTLED`) | `PASS` |
| **F03** | Chuyển phòng kết chuyển cọc thực giữ 4.000.000 đ sang yêu cầu 5.000.000 đ (cần thu thêm 1.000.000 đ, không ghi nhận doanh thu cọc trùng) | `PASS` |
| **F04** | Phải trả chủ nhà 50.000.000 đ, quỹ 100.000.000 đ → chi 20.000.000 đ (phải trả còn 30.000.000 đ, quỹ còn 80.000.000 đ; replay cùng `requestId` trả bản ghi cũ, không chi trùng) | `PASS` |
| **F05** | Mini Mart tồn 100, vốn 5.000 đ, bán 8.000 đ → bán 10 `ROOM_DEBT` (tồn 90, doanh thu 80.000 đ, COGS 50.000 đ, lãi gộp 30.000 đ, posting `PRODUCT_RECEIPT`) | `PASS` |
| **F06** | Chuyển quỹ nội bộ 5.000.000 đ từ Quỹ A (20M) sang Quỹ B (10M) → A=15M, B=15M, tổng không đổi 30M, posting `INTERNAL_TRANSFER` (không tính doanh thu/chi phí) | `PASS` |
| **F07** | Khóa sổ kỳ `2026-11` chặn giao dịch có ngày hiệu lực trong `2026-11` (kể cả khi caller gửi mảng `monthEndClosings` rỗng) | `PASS` |
| **F08** | Replay `requestId` trùng qua `runAppTransaction` chỉ commit 1 lần; lỗi lưu trữ trả `ok: false`; ngoại lệ ở `onCommitted` sau khi commit giữ `ok: true` + `syncError`, không retry | `PASS` |

## Ghi chú Múi giờ Kế toán (`Asia/Ho_Chi_Minh`)
- `"2026-12-31T18:30:00Z"` (= 01:30 sáng 01/01/2027 giờ Việt Nam) → `"2027-01"` (`PASS`).
- `"2026-02-28T17:00:00Z"` (= 00:00 01/03/2026 giờ Việt Nam) → `"2026-03"` (`PASS`).
- Chuỗi sai định dạng (`""`, `"bad-date"`, `"2026-02-30"`, `"2026-13"`) → `null` và chặn giao dịch tài chính (`PASS`).
