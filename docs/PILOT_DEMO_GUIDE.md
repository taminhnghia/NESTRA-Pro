# NESTRA Pro — Pilot Demo Guide (5 Hành trình Chuẩn)

Hướng dẫn trình diễn **Functional Demo** (IndexedDB cục bộ, VND, múi giờ `Asia/Ho_Chi_Minh`, không cần dịch vụ trả phí):

1. **Khởi động & Chuyển vai trò (`/demo` → `/host/executive`):**
   Chọn tài khoản Chủ sở hữu tổ chức (`org_owner`) tại `/demo`, xem KPI toàn danh mục tại `/host/executive` và kiểm tra tính nhất quán số liệu.
2. **Vòng đời phòng & Chuyển phòng kết chuyển cọc (`/host/room-360` → `/host/transfers`):**
   Mở hồ sơ hợp nhất `Room 360` để xem hợp đồng, chỉ số điện nước, tài sản và lịch sử cọc. Thử tạo chuyển phòng để xem bảng tính kết chuyển cọc thực giữ (không tạo doanh thu cọc giả).
3. **Thu hóa đơn từng phần & Đối soát sổ cái (`/host/invoices` → `/host/deposits` → `/host/reconciliation`):**
   Thu từng phần hóa đơn (`PARTIALLY_PAID` → `PAID`), ghi nhận thu/khấu trừ/hoàn cọc riêng biệt trong Sổ cọc, và đối chiếu 9 cặp kiểm tra tại Trung tâm Đối soát.
4. **Chi trả chủ nhà & Chuyển quỹ nội bộ + Khóa sổ (`/host/owner-settlements` → `/host/enterprise-ops`):**
   Chi trả một phần cho chủ nhà (kiểm tra chống chi trùng `requestId`), chuyển quỹ nội bộ giữa 2 tài khoản (tổng tiền không đổi, không ghi doanh thu/chi phí), và thử khóa sổ kỳ trước.
5. **Mini Mart POS, Hoàn trả & Kiểm chứng toàn vẹn dữ liệu (`/host/mini-mart` → `/host/data-integrity`):**
   Bán hàng tại quầy/ghi nợ phòng (trừ tồn kho + COGS + doanh thu), thử hoàn trả hàng, sau đó vào `/host/data-integrity` kiểm tra Schema/DB Version, `Idempotency Registry`, Backup JSON và nhấn F5 xác nhận bền vững.
