# MEGA 02 — Ma trận Kiểm thử (TEST A–F)

| Mã | Nội dung kiểm chứng | Phương pháp | Kết quả thực tế |
| --- | --- | --- | --- |
| TEST A | Profitability `ACTUAL_OPERATION`: 10 Standard 3M + 2 Premium 6M đang thuê, 8 Premium trống = **42.000.000 đ** (không phải 54M), giữ hoa hồng khi lọc tòa nhà, tách cọc kể cả khi thiếu `currentBalance` | Vitest (`mega02Acceptance.test.ts`) | **PASS** |
| TEST B | `OwnerPayoutCoordinator`: phải trả 50M, quỹ 100M, trả 20M → còn 80M quỹ & 30M nợ, chặn trùng `requestId`, bảo vệ tiền cọc đang giữ | Vitest (`mega02Acceptance.test.ts`) | **PASS** |
| TEST C | `MiniMartService`: tồn 100, vốn 5k, bán 8k, A101 mua 10 `ROOM_DEBT` → tồn 90, DT 80k, COGS 50k, lãi gộp 30k, hoàn trả phục hồi tồn & đảo bút toán | Vitest (`mega02Acceptance.test.ts`) | **PASS** |
| TEST D | Đối soát tổng hóa đơn phòng mẫu = **4.669.000 đ** | Vitest (`mega02Acceptance.test.ts`) | **PASS** |
| TEST E | Cô lập NCC (`AccessScopeService.resolveAuthorizedProvider`): `prv-1`/`org-2` tách biệt `prv-2`/`org-1`, chặn tài khoản chưa liên kết | Vitest (`mega02Acceptance.test.ts`) | **PASS** |
| TEST F | `CommissionCoordinator`: chặn chi trả vượt mức, chống chi trùng `requestId` | Vitest (`mega02Acceptance.test.ts`) | **PASS** |
| SAFETY | Chặn đăng ký camera trong phòng ngủ/riêng tư (`SmartAccessService`) | Vitest (`mega02Acceptance.test.ts`) | **PASS** |
| ENTERPRISE | Chuyển quỹ nội bộ hạch toán `INTERNAL_TRANSFER` (không vào DT/CP), khóa sổ & mở lại kỳ bắt buộc lý do | Vitest (`mega02Acceptance.test.ts`) | **PASS** |
| E2E-BROWSER | Kiểm thử giao diện trình duyệt tự động bằng Playwright | Playwright | **NOT EXECUTED** |
