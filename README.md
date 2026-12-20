# NESTRA — Smart Rental & Living Platform

**Tiếng Việt:** Nền tảng tìm thuê và quản lý nhà ở thông minh.  
**Tagline (VI):** Tổ ấm thông minh. Cuộc sống tốt hơn.  
**Tagline (EN):** Smarter Homes. Better Living.  
**Phiên bản:** 1.0.0 · **Chế độ mặc định:** Functional Demo (lưu dữ liệu cục bộ trên trình duyệt qua `localStorage` với migration tương thích ngược từ khóa `nesta_*`, sẵn sàng nâng cấp lên Supabase/PostgreSQL).

## Kiến trúc
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Recharts, Lucide Icons.
- **Backend:** Express (`server.ts`) gắn `vite.middlewares` khi dev, cung cấp `/api/health`, `/api/ai/search` và `/api/ai/host-assistant` (dùng `@google/genai` `gemini-helium` phía server và tự động fallback sang rule-based khi chưa có `GEMINI_API_KEY`).
- **Database blueprint:** `/database/schema.sql` (chuẩn PostgreSQL / Supabase, tiền VND dùng `BIGINT`, bật Row Level Security).

## Các Portal hoạt động
- **Public Marketplace (`/`):** Trang chủ (`NESTRA Home`), Tìm kiếm nâng cao (`/tim-kiem`), Bản đồ tọa độ ngoại tuyến (`NESTRA Maps` `/ban-do`), Chi tiết phòng + Tính tổng chi phí thực tế (`/phong/:slug`), Trợ lý `NESTRA AI` (`/tim-bang-ai`), Video Reels 9:16 (`NESTRA Reels` `/video`), So sánh 5 phòng (`/so-sanh`), Đã lưu (`/da-luu`), Ở ghép (`NESTRA Match` `/o-ghep`), Dịch vụ (`NESTRA Services` `/dich-vu`), Dữ liệu giá thuê (`NESTRA Insights` `/bang-gia-thue`), Cẩm nang (`/cam-nang`), Bảng giá SaaS (`NESTRA Business` `/bang-gia`), Website mini chủ nhà (`/chu-nha/:slug`), Đăng tin (`/dang-tin`).
- **Host Portal (`/host/*`):** KPI thực tính từ dữ liệu nghiệp vụ (tách riêng tiền cọc khỏi doanh thu thuê), Quản lý phòng & xác nhận một chạm, Hợp đồng tự chuyển `OCCUPIED` và chống trùng kỳ, Điện nước & hóa đơn hàng loạt chống trùng kỳ, Thu tiền từng phần/đủ, Lịch xem & CRM, Bảo trì, Host AI.
- **Tenant Portal (`/tenant/*`):** Phòng của tôi, biểu đồ điện, hóa đơn & thanh toán QR (Demo), báo sự cố, chia chi phí chung.
- **Partner Portal (`/partner/*`):** Đơn dịch vụ & theo dõi hoa hồng.
- **Super Admin (`/admin/*`):** Thống kê nền tảng, Kiểm duyệt xác thực, Báo cáo vi phạm, Chỉnh nhận diện thương hiệu tập trung, Kiểm tra `/api/health` & Feature Flags, Nhật ký Audit.

## Biến môi trường
Xem `.env.example`. Ứng dụng chạy hoàn chỉnh ngay trong chế độ Demo mà không bắt buộc bất kỳ API Key nào.
