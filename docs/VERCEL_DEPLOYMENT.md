# HƯỚNG DẪN TRIỂN KHAI VERCEL (NESTRA PRO V2.0.0)

- File cấu hình SPA rewrite đã sẵn sàng tại `vercel.json` (mọi route frontend `/host/*`, `/owner/*`, `/broker/*`, `/provider/*`, `/admin/*`, `/tenant/*` fallback về `/index.html`, giữ nguyên `/api/*`).
- PWA manifest sẵn sàng tại `public/manifest.webmanifest` với biểu tượng phẳng `public/nestra-icon.svg`.
- **Lệnh build:** `npm run build`
- **Thư mục output:** `dist`
- **Kiểm tra trước khi deploy:** `npm run typecheck && npm run test && npm run build`
- **Lưu ý:** Chế độ hiện tại là Functional Demo chạy dữ liệu cục bộ IndexedDB trên trình duyệt người dùng.
