# SMP 11 — Vercel Verification Report (`NESTRA PRO V2.1-RC1`)

- **Target URL:** `https://nestra-pro.vercel.app/`
- **Trạng thái kiểm chứng trực tiếp trên Vercel:** `LIVE_VERIFICATION_PENDING` (môi trường hiện tại không có `.git` hoặc Vercel CLI token).

## Kiểm chứng tương thích cục bộ (Express production preview `dist/`)
| Kiểm tra | Kết quả |
|---|---|
| `GET /api/health` trả `200 OK`, `application/json`, `Cache-Control: no-store`, `version = 2.1.0`, `release = V2.1-RC1` | **PASS** (`RT-01`, `BIZ-08`) |
| Route API không tồn tại trả `404 JSON` (không rơi vào HTML SPA fallback) | **PASS** (`RT-02`) |
| Deep-link SPA `/host/room-transfer` trả `200 text/html` | **PASS** (`RT-03`) |
| Static asset thiếu `/assets/missing-bundle-check.js` trả `404` (không trả `index.html`) | **PASS** (`RT-04`) |
| Header `X-Content-Type-Options: nosniff` | **PASS** (`RT-01`) |
| `dist/assets/aistudio` bị loại bỏ hoàn toàn sau `npm run build` | **PASS** (`DIST_CLEAN_OK`) |
| `vercel.json` rewrites giữ nguyên `/api/(.*)` tách biệt SPA fallback | **PASS** (đã rà soát cấu hình) |
| `api/health.ts` dùng chung `shared/health.ts` & `shared/appMeta.ts` với `server.ts` | **PASS** |

## Các bước xác minh sau khi push & deploy Vercel
1. Kiểm tra `GET https://nestra-pro.vercel.app/api/health` trả `version: "2.1.0"`, `release: "V2.1-RC1"`.
2. Mở `/ban-do` trên desktop & mobile xác nhận tải tile OSM, header không tràn ngang.
3. Mở `/admin/service-setup` xác nhận không lộ giá trị secret nào.
4. Refresh trực tiếp các route sâu (`/host/buildings`, `/host/data-integrity`, `/tenant/dashboard`, `/owner/dashboard`).
