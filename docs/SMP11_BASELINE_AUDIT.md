# SMP 11 — Baseline Audit (`NESTRA PRO V2.1-RC1`)

- **Ngày kiểm toán:** 2026-12-26
- **Baseline commit được báo cáo:** `9a45f62e4b3fdcf0d520f51f4cd59ad2e1bd6212`
- **Phiên bản trước SMP 11:** `package.json = 2.0.0`, `shared/appMeta.ts = 2.0.0`, `schemaVersion = 3.0.0`, `IndexedDB = v4`
- **Transaction Engine:** `V3.4` (`41` domain tại `src/services/TransactionPolicyRegistry.ts`)
- **Map Engine:** `Smart Map V3.0` → nâng lên `Smart Map V3.1`

## Phát hiện kiểm toán thực tế (Phase 01)
1. **Lệch phiên bản hiển thị cũ:** `src/i18n/translations.ts` còn chuỗi cứng `1.3.0` / `V1.3.0` ở footer và admin header; `src/pages/admin/AdminPortal.tsx` còn fallback `"1.3.0"` và tên file backup `v1.3`. Đã đồng bộ về `APP_VERSION` (`2.1.0`), `APP_RELEASE_LABEL` (`V2.1-RC1`), `APP_SCHEMA_VERSION` (`3.0.0`).
2. **Tệp đính kèm prompt nội bộ trong `public/assets/aistudio/`:** Có 7 file `Paste_December_*` không được source code tham chiếu nhưng Vite sẽ sao chép vào `dist/` khi build. Đã thêm bước dọn `dist/assets/aistudio` trong `vite.config.ts` (`closeBundle`).
3. **`api/health.ts`:** Trước đây truyền cứng `hasGeminiKey: false`. Đã cập nhật đọc cờ boolean an toàn từ `process.env` (không bao giờ trả về giá trị bí mật hoặc tên biến môi trường).
4. **Security headers:** `vercel.json` chỉ có 2 header cơ bản và `server.ts` chưa có middleware security headers tương ứng. Đã bổ sung `X-Content-Type-Options`, `Referrer-Policy`, `X-XSS-Protection`, `Permissions-Policy`, và `Content-Security-Policy` tương thích Leaflet + tile OSM/HOT/Esri.
5. **Thiếu Error Boundary toàn cục:** Đã thêm `src/components/common/ErrorBoundary.tsx` bọc quanh `<Routes>` để ngăn màn hình trắng khi phát sinh lỗi render.
6. **README.md lỗi thời (còn V1.3.0):** Đã cập nhật toàn bộ theo kiến trúc thực tế `V2.1-RC1`.

## Ràng buộc môi trường
- Workspace không chứa `.git`, GitHub token, hay Vercel CLI token nên không thể tự đẩy commit hoặc đọc log CI/Vercel trực tiếp.
- Các bài kiểm thử trình duyệt thực tế được chạy trên Chromium headless có sẵn; Firefox và WebKit chưa được cài đặt trong container (`NOT_EXECUTED`).
