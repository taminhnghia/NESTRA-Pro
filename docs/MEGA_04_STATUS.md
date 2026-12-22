# MEGA 04 Baseline & Status (NESTRA Pro)

- **Baseline:** `V2.0.0` (`package.json`) / Schema logical `3.0.0` / IndexedDB physical `DB_VERSION = 4`
- **Target:** `V4.0 Pilot Demo RC` (Chưa nâng version trong `package.json` vì Gate C/D E2E trình duyệt & live Vercel chưa thực thi được trong container)
- **Date:** 2026-12-22
- **Mode:** Functional Demo (IndexedDB local persistence, VI/EN, VND, `Asia/Ho_Chi_Minh`, zero paid services)

## Mức độ hoàn thiện thực tế (Level 0–5)

| Module | Mức độ | Ghi chú thực tế |
|---|---|---|
| Transaction Engine V2 & Idempotency Registry | LEVEL 4 | 11 bước, deny-by-default, `payloadFingerprint` conflict check, đã nối vào `executeOwnerPayoutAsync` & `payCommissionEntitlementAsync` |
| Data Integrity Center (`/host/data-integrity`) | LEVEL 4 | Chỉ đọc, hiển thị schema/revision, 7 kiểm tra toàn vẹn, tóm tắt đối soát 9 cặp, nhật ký Idempotency Registry |
| Mini Mart 2.0 | LEVEL 4 | Bỏ suy đoán `containerType` từ tên, bắt buộc hợp đồng hiệu lực + `debtLimitAmount > 0` cho `ROOM_DEBT`, atomic full/partial return |
| Automation Studio 2.0 | LEVEL 4 | Sửa `ROOM_VACANT_LONG` tính đúng số ngày trống (`vacantSince`/`statusHistory`/`lastConfirmedAt`), thêm `executionId`/`triggerFingerprint`/cooldown |
| NESTRA Connect 2.0 | LEVEL 4 | `contentFingerprint` tăng `version` khi đổi ảnh dù giữ giá, chặn sự kiện cũ/lệch thứ tự (`staleIgnored`), tách `propertyId`/`buildingId` |
| Profitability & Owner Payout | LEVEL 4 | `ACTUAL_OPERATION` 42M/60%, tách tiền cọc khỏi doanh thu, đối soát chủ nhà nguyên tử |
| Room Transfer Scheduling | LEVEL 4 | Chuyển phòng tương lai giữ phòng cũ `OCCUPIED` và HĐ cũ `ACTIVE` |
| Production Adapters (`ProductionAdapters.ts`) | LEVEL 2 | 13 interface chuẩn + mock an toàn không gọi mạng ngoài |
| Playwright Browser E2E | NOT EXECUTED | Đã mở rộng `tests/e2e/nestra-smoke.spec.ts` (E01–E35) và `.github/workflows/ci.yml`, chưa cài `@playwright/test`/Chromium trong container |
| Vercel Live Verification | PENDING | Chưa có quyền deploy/kiểm chứng URL live `https://nestra-pro.vercel.app/` từ container |
