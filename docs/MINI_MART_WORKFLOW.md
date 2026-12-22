# Quy trình NESTRA Mini Mart & Kho Nội Khu

- **Cổng quản trị Host:** `/host/mini-mart` (Tổng quan KPI, Sản phẩm & nhập kho, POS, Đơn hàng, Biến động kho, Sổ vỏ bình & cọc).
- **Cổng cư dân Tenant:** `/tenant/store`, `/tenant/cart`, `/tenant/orders` (duyệt hàng theo danh mục, giỏ hàng, thanh toán `ROOM_DEBT`/`QR_DEMO`/`CASH_DEMO`, theo dõi đơn).
- **Nguyên tắc kế toán:**
  - `ROOM_DEBT` kiểm tra hạn mức công nợ theo hợp đồng và chặn nếu `allowRetailCredit === false`.
  - Tiền cọc vỏ bình nước/gas tách riêng vào `containerDepositTotal` và `containerLedgers` — **không** cộng vào doanh thu bán lẻ.
  - Doanh thu chỉ ghi nhận **1 lần** (`PRODUCT_RECEIPT`) khi xuất kho/giao hàng (`fulfillAndPostOrder`). Hóa đơn tháng chỉ tham chiếu `billedOnInvoiceId`.
  - Hoàn trả hàng (`returnOrder`) cộng lại tồn kho và tạo bút toán đảo (`REVERSAL`).
