export type FeatureFlagKey =
  | "ENABLE_AI"
  | "ENABLE_MAPS"
  | "ENABLE_REALTIME"
  | "ENABLE_PAYMENTS"
  | "ENABLE_SMS"
  | "ENABLE_EMAIL"
  | "ENABLE_SOCIAL_LOGIN"
  | "ENABLE_EKYC"
  | "ENABLE_ESIGNATURE"
  | "ENABLE_VIDEO"
  | "ENABLE_360_TOUR"
  | "ENABLE_ERP"
  | "ENABLE_ANALYTICS"
  | "ENABLE_SERVICES"
  | "ENABLE_ROOMMATE"
  | "ENABLE_DEMO_MODE";

export const DEFAULT_FEATURE_FLAGS: Record<FeatureFlagKey, boolean> = {
  ENABLE_AI: true,
  ENABLE_MAPS: true,
  ENABLE_REALTIME: false,
  ENABLE_PAYMENTS: true,
  ENABLE_SMS: false,
  ENABLE_EMAIL: false,
  ENABLE_SOCIAL_LOGIN: false,
  ENABLE_EKYC: false,
  ENABLE_ESIGNATURE: false,
  ENABLE_VIDEO: true,
  ENABLE_360_TOUR: true,
  ENABLE_ERP: true,
  ENABLE_ANALYTICS: true,
  ENABLE_SERVICES: true,
  ENABLE_ROOMMATE: true,
  ENABLE_DEMO_MODE: true,
};

export const FEATURE_FLAG_META: Record<
  FeatureFlagKey,
  { label: string; description: string; envHint: string }
> = {
  ENABLE_AI: { label: "Trợ lý NESTRA AI", description: "Tìm phòng hội thoại và hỗ trợ chủ nhà bằng Gemini hoặc rule-based", envHint: "GEMINI_API_KEY" },
  ENABLE_MAPS: { label: "Bản đồ thông minh", description: "Hiển thị marker giá, lọc khu vực và khoảng cách đường chim bay", envHint: "MAP_TILE_URL" },
  ENABLE_REALTIME: { label: "Đồng bộ realtime", description: "Cập nhật phòng trống và tin nhắn tức thời qua Supabase Realtime", envHint: "SUPABASE_URL" },
  ENABLE_PAYMENTS: { label: "Thanh toán & đối soát", description: "Mô phỏng QR/chuyển khoản ở Demo, kết nối cổng thanh toán ở Production", envHint: "PAYMENT_GATEWAY_WEBHOOK_SECRET" },
  ENABLE_SMS: { label: "Thông báo SMS OTP", description: "Gửi mã xác thực và nhắc lịch xem qua SMS Gateway", envHint: "SMS_PROVIDER_API_KEY" },
  ENABLE_EMAIL: { label: "Email tự động", description: "Gửi hóa đơn, hợp đồng và thông báo hệ thống qua SMTP/API", envHint: "EMAIL_PROVIDER_API_KEY" },
  ENABLE_SOCIAL_LOGIN: { label: "Đăng nhập Google / OAuth", description: "Xác thực bằng tài khoản Google khi lên Production", envHint: "OAUTH_CLIENT_ID" },
  ENABLE_EKYC: { label: "Xác thực danh tính eKYC", description: "Đối chiếu giấy tờ định danh riêng tư cho chủ nhà", envHint: "EKYC_PROVIDER_KEY" },
  ENABLE_ESIGNATURE: { label: "Ký điện tử pháp lý", description: "Hợp đồng điện tử thông qua nhà cung cấp CA/eSign", envHint: "ESIGN_PROVIDER_KEY" },
  ENABLE_VIDEO: { label: "Video Reels 9:16", description: "Khám phá không gian sống qua video ngắn", envHint: "STORAGE_BUCKET_URL" },
  ENABLE_360_TOUR: { label: "Tour tham quan 360°", description: "Trình xem ảnh panorama khi tin đăng có dữ liệu hợp lệ", envHint: "STORAGE_BUCKET_URL" },
  ENABLE_ERP: { label: "Kết nối NEXO ERP", description: "Adapter đồng bộ khách hàng, hóa đơn, tài sản và bút toán", envHint: "NEXO_ERP_BASE_URL" },
  ENABLE_ANALYTICS: { label: "Phân tích thị trường", description: "Biểu đồ xu hướng giá trung vị và hiệu suất danh mục", envHint: "Nội bộ" },
  ENABLE_SERVICES: { label: "Chợ dịch vụ sinh hoạt", description: "Đặt chuyển nhà, vệ sinh, giặt ủi, sửa điện nước", envHint: "Nội bộ" },
  ENABLE_ROOMMATE: { label: "Ghép người ở cùng", description: "Tìm roommate tương thích và chia chi phí sinh hoạt", envHint: "Nội bộ" },
  ENABLE_DEMO_MODE: { label: "Chế độ Demo dữ liệu mẫu", description: "Chạy ngay với dữ liệu lưu cục bộ trên trình duyệt (IndexedDB/LocalStorage)", envHint: "Chỉ dành cho Demo" },
};
