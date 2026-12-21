# GIỚI HẠN ĐÃ BIẾT (KNOWN LIMITATIONS — V2.0.0)

1. **Lưu trữ cục bộ trình duyệt:** Mọi dữ liệu Demo được lưu trong IndexedDB trên thiết bị hiện tại; xóa dữ liệu trình duyệt sẽ làm mất dữ liệu nếu chưa xuất bản sao lưu JSON.
2. **Không có giao dịch thật:** Thanh toán thuê phòng, chi trả hoa hồng, nâng cấp gói SaaS đều chạy ở chế độ `SIMULATION` (không thu/chi tiền thật).
3. **Không điều khiển IoT thật:** Adapter khóa thông minh/đồng hồ là registry mô phỏng; không hỗ trợ khóa cửa từ xa và tuyệt đối không khóa cửa vì công nợ.
4. **Copilot offline (Rule-based):** `BusinessCopilotService` sử dụng bộ luật bám sát dữ liệu tổ chức (`LOCAL_RULE_BASED`) thay vì gọi LLM trả phí.
5. **Báo cáo hợp nhất nội bộ:** Chức năng loại trừ giao dịch nội bộ ở Enterprise Hub phục vụ quản trị nội bộ, không thay thế báo cáo tài chính hợp nhất kiểm toán.
6. **Không có kiểm thử E2E trình duyệt tự động:** Mới kiểm chứng bằng Vitest (unit + integration), TypeScript `tsc --noEmit` và Vite build.
