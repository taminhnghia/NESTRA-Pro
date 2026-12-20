# CI Setup — NESTRA PRO V1.2

Trạng thái: **CONFIGURED_NOT_EXECUTED** (đã cấu hình workflow, chưa kích hoạt chạy trên GitHub Actions từ môi trường cục bộ).

## File cấu hình
- `.github/workflows/ci.yml`

## Công cụ & Lockfile
- Kho mã nguồn sử dụng `bun.lock`, nên CI sử dụng `oven-sh/setup-bun@v2` và `bun install --frozen-lockfile`.
- Các bước kiểm tra tuần tự:
  1. `bun run typecheck`
  2. `bun run test` (Vitest unit + integration)
  3. `bun run build` (Vite production build)

## Kích hoạt khi đưa lên GitHub
1. Push nhánh `main`/`master` hoặc tạo Pull Request.
2. Mở tab **Actions** trên GitHub repository để xác nhận lần chạy đầu tiên.
