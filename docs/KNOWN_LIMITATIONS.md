# NESTRA Pro — Known Limitations (MEGA RELEASE 07)

1. **`package-lock.json` chưa có trong container:** Môi trường hiện không sinh `package-lock.json`, cần chạy `npm install` và commit lockfile trên máy local trước khi đẩy lên GitHub để `npm ci` PASS.
2. **GitHub Actions & Vercel live chưa kiểm chứng trực tiếp:** Không có `.git`, GitHub token hay Vercel CLI token trong container (`NOT_EXECUTED` / `LIVE_VERIFICATION_PENDING`).
3. **40 route-coverage specs (`E01–E40`) chưa chạy lại với role-switcher:** Đã kiểm chứng thực tế `11/11 PASS` trên Chromium thật (`SMOKE-01..03`, `BIZ-01..08`); 5 file `E01–E40` còn lại cần bổ sung `switchDemoAccount` trước khi bật đầy đủ trên CI.
4. **Client-Side Persistence & Demo Authorization:** Dữ liệu lưu trong IndexedDB (`DB_VERSION = 4`); phân quyền trong `TransactionPolicyRegistry` + `TransactionRunner` V3.2 là Demo Authorization, chưa thay thế Server-Side RBAC/RLS.
5. **External Integrations Simulation:** Thanh toán QR, eSign, IoT khóa cửa/camera, Email/SMS/Zalo đều mô phỏng Demo (`demo_simulated` / `not_configured`), không lắp camera phòng ngủ và không tự khóa cửa/cắt điện nước vì nợ.
