# NESTRA PRO — REGRESSION CHECKLIST (V1.3.0 → V2.0.0)

## A. Data Isolation
- [ ] 01. Owner A không xem dữ liệu Owner B
- [ ] 02. Broker A không xem dữ liệu Broker B
- [ ] 03. Tenant A không xem dữ liệu Tenant B
- [ ] 04. Organization A không truy cập Organization B
- [ ] 05. Tài khoản chưa liên kết không fallback (`propertyOwners[0]`, `brokers[0]`, `own-1`)
- [ ] 06. Nhân viên chỉ xem chi nhánh được cấp quyền

## B. Financial Integrity
- [ ] 07. Không thanh toán hoa hồng chưa duyệt
- [ ] 08. Không thanh toán khoản đang tranh chấp
- [ ] 09. Không thanh toán vượt mức còn lại / số âm / NaN / Infinity
- [ ] 10. Thanh toán từng phần chính xác
- [ ] 11. Retry cùng request ID không tạo giao dịch trùng
- [ ] 12. Posting thất bại không sửa số dư
- [ ] 13. Xung đột revision đa tab bị chặn
- [ ] 14. Tiền cọc không tính vào doanh thu
- [ ] 15. Cọc chủ nhà và cọc khách thuê độc lập
- [ ] 16. Không tạo trùng nghĩa vụ thuê đầu vào
- [ ] 17. Revenue sharing đúng công thức
- [ ] 18. Profit sharing đúng công thức
- [ ] 19. Kỳ đối soát đã khóa không sửa trực tiếp
- [ ] 20. Báo cáo đối chiếu được chứng từ gốc

## C. Rental Operations
- [ ] 21. Không booking trùng phòng
- [ ] 22. Không trùng nguyên căn và phòng
- [ ] 23. Không trùng phòng và giường
- [ ] 24. Hợp đồng không vượt quyền khai thác thuê tổng
- [ ] 25. Trả phòng cập nhật trạng thái
- [ ] 26. Gia hạn không tạo trùng hợp đồng
- [ ] 27. Bảo trì khóa đúng khoảng thời gian
- [ ] 28. Không tạo trùng hóa đơn điện nước
- [ ] 29. Thay đồng hồ không làm sai mức tiêu thụ
- [ ] 30. Bàn giao cập nhật đúng tài sản

## D. SaaS & Enterprise
- [ ] 31. Kiểm tra giới hạn gói trong domain logic
- [ ] 32. Hạ gói không mất dữ liệu
- [ ] 33. Hết hạn không xóa dữ liệu
- [ ] 34. Phê duyệt đúng hạn mức & ngăn tự duyệt
- [ ] 35. Hợp nhất không cộng trùng giao dịch nội bộ
- [ ] 36. Doanh thu nền tảng độc lập doanh thu cho thuê

## E. AI & Service
- [ ] 37. AI không truy cập ngoài phạm vi
- [ ] 38. AI hoạt động fallback khi không có API
- [ ] 39. Dự báo thiếu dữ liệu hiển thị giả định
- [ ] 40. Đặt dịch vụ không trùng lịch nhân viên
- [ ] 41. Hoa hồng dịch vụ không tạo trùng

## F. Data & Deployment
- [ ] 42. Migration bảo toàn dữ liệu cũ
- [ ] 43. Seed idempotent
- [ ] 44. Export và import đối chiếu được
- [ ] 45. Restore lỗi không phá dữ liệu hiện có
- [ ] 46. Refresh route không lỗi (SPA fallback)
- [ ] 47. Không có API key vẫn chạy demo
- [ ] 48. Mobile không tràn màn hình (360px+)
- [ ] 49. Build production thành công
- [ ] 50. Không có lỗi runtime nghiêm trọng trong luồng kiểm thử chính

## Acceptance Scenarios
- [ ] Financial Acceptance: 120 phòng / 108 thuê / 4M → 90%, 432M, 105M, ~24.31%
- [ ] Master Lease Acceptance: 30M thuê tổng / 12 phòng / 4M / 6M opex → 48M / 36M / 12M / 9 phòng / 75%
- [ ] Commission Acceptance: 4M duyệt → trả 1.5M + retry cùng requestId + trả 2.5M → PAID, remaining 0, đúng 2 giao dịch
