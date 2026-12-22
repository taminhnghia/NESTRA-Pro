# NESTRA Pro — Known Limitations (MEGA RELEASE 06)

1. **Client-Side Persistence Only (`IndexedDB`, `DB_VERSION = 4`):** Dữ liệu chỉ lưu trong trình duyệt của từng thiết bị, chưa đồng bộ server thời gian thực hay đa người dùng thật.
2. **Demo Authorization ≠ Server-Side RBAC:** `TransactionPolicyRegistry` kiểm soát quyền trên IndexedDB phía client để ngăn sai sót nghiệp vụ trong Demo, chưa thay thế xác thực/phân quyền backend (JWT/RLS) khi thương mại hóa.
3. **Playwright E2E Blocked in Container:** Container hiện không có `@playwright/test` và Chromium binary (`BLOCKED_ENVIRONMENT`). 40 case E01–E40 đã tách riêng sẵn sàng chạy trên GitHub Actions CI.
4. **Live Vercel Deploy Not Executed:** Container không có Vercel CLI token để xác minh trực tiếp `https://nestra-pro.vercel.app/`.
5. **No `.git` Metadata:** Workspace không chứa thư mục `.git` nên không thể xác nhận hash commit thực tế qua `git rev-parse HEAD`.
6. **Non-Financial Helper Handlers Remain Sync:** Các thao tác không sinh bút toán trực tiếp (`recalculateInvoice`, `approveRoomTransferOrder`, `cancelRoomTransferOrder`, `addContractAppendix`, `addDebtPromise`, `createQRCode`, `revokeQRCode`) vẫn chạy đồng bộ theo phạm vi Feature Freeze.
7. **Simulated External Integrations:** Thanh toán QR, eSign, IoT khóa cửa/camera, email/SMS/Zalo đều là chế độ Demo mô phỏng, tuân thủ nguyên tắc quyền riêng tư (không lắp camera phòng ngủ, không tự khóa cửa vì nợ tiền).
