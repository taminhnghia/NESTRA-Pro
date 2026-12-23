import type { FeatureFlagKey } from "@/src/config/featureFlags";
import type { Language, PermissionAction, UserRole } from "@/src/types/domain";
import { ROLE_LABELS_EN } from "./translations";

export interface BilingualText {
  vi: string;
  en: string;
}

export function pickLang(lang: Language, vi: string, en: string): string {
  return lang === "en" ? en : vi;
}

/** 100% pure Vietnamese role labels (no stray English like "Super Admin"). */
export const ROLE_LABELS_PURE_VI: Record<UserRole, string> = {
  guest: "Khách vãng lai",
  seeker: "Người tìm nhà",
  tenant: "Người thuê",
  landlord: "Chủ nhà",
  org_owner: "Chủ tổ chức",
  property_manager: "Quản lý tài sản",
  building_manager: "Quản lý tòa nhà",
  receptionist: "Lễ tân",
  accountant: "Kế toán",
  maintenance: "Kỹ thuật bảo trì",
  sales_staff: "Nhân viên kinh doanh",
  broker: "Môi giới",
  service_provider: "Đối tác dịch vụ",
  verification_staff: "Kiểm duyệt xác thực",
  customer_support: "Hỗ trợ khách hàng",
  admin: "Quản trị viên",
  super_admin: "Quản trị cấp cao",
  property_owner: "Chủ sở hữu bất động sản",
  rental_operator: "Đơn vị vận hành thuê - cho thuê lại",
  agency_owner: "Chủ sàn môi giới",
  agency_manager: "Quản lý nhóm môi giới",
  referrer: "Cộng tác viên giới thiệu",
};

export function getRoleLabel(role: UserRole, lang: Language): string {
  if (lang === "en") return ROLE_LABELS_EN[role] || role;
  return ROLE_LABELS_PURE_VI[role] || role;
}

/** Pure VI / EN labels for all 16 RBAC permission actions. */
export const PERMISSION_ACTION_LABELS: Record<PermissionAction, BilingualText> = {
  VIEW: { vi: "Xem", en: "View" },
  CREATE: { vi: "Tạo mới", en: "Create" },
  UPDATE: { vi: "Cập nhật", en: "Update" },
  DELETE: { vi: "Xóa", en: "Delete" },
  APPROVE: { vi: "Phê duyệt", en: "Approve" },
  CANCEL: { vi: "Hủy", en: "Cancel" },
  ASSIGN: { vi: "Phân công", en: "Assign" },
  EXPORT: { vi: "Xuất dữ liệu", en: "Export" },
  PUBLISH: { vi: "Đăng tin", en: "Publish" },
  COLLECT_PAYMENT: { vi: "Thu tiền", en: "Collect Payment" },
  REFUND: { vi: "Hoàn tiền", en: "Refund" },
  MANAGE_DEPOSIT: { vi: "Quản lý cọc", en: "Manage Deposit" },
  MANAGE_STAFF: { vi: "Quản lý nhân sự", en: "Manage Staff" },
  MANAGE_SETTINGS: { vi: "Cài đặt", en: "Manage Settings" },
  MANAGE_ORGANIZATION: { vi: "Quản lý tổ chức", en: "Manage Org" },
  VIEW_FINANCIAL_REPORTS: { vi: "Báo cáo tài chính", en: "Financial Reports" },
};

export function getPermissionActionLabel(action: PermissionAction, lang: Language): string {
  return PERMISSION_ACTION_LABELS[action]?.[lang] ?? action;
}

/** Pure VI / EN labels for all 16 Feature Flags. */
export const FEATURE_FLAG_I18N: Record<
  FeatureFlagKey,
  { label: BilingualText; description: BilingualText; envHint: BilingualText }
> = {
  ENABLE_AI: {
    label: { vi: "Trợ lý trí tuệ nhân tạo NESTRA", en: "NESTRA AI Assistant" },
    description: {
      vi: "Tìm phòng hội thoại và hỗ trợ chủ nhà bằng mô hình thông minh hoặc bộ quy tắc cục bộ",
      en: "Conversational room search and host assistance powered by AI or local rules",
    },
    envHint: { vi: "Khóa giao diện lập trình AI", en: "GEMINI_API_KEY" },
  },
  ENABLE_MAPS: {
    label: { vi: "Bản đồ thông minh", en: "Smart Maps" },
    description: {
      vi: "Hiển thị điểm đánh dấu giá, lọc khu vực và khoảng cách đường chim bay",
      en: "Display price markers, area filters, and straight-line distance",
    },
    envHint: { vi: "Địa chỉ bản đồ nền", en: "MAP_TILE_URL" },
  },
  ENABLE_REALTIME: {
    label: { vi: "Đồng bộ thời gian thực", en: "Realtime Sync" },
    description: {
      vi: "Cập nhật phòng trống và tin nhắn tức thời giữa nhiều thiết bị",
      en: "Sync room availability and messages instantly across devices",
    },
    envHint: { vi: "Địa chỉ máy chủ đồng bộ", en: "SUPABASE_URL" },
  },
  ENABLE_PAYMENTS: {
    label: { vi: "Thanh toán và đối soát", en: "Payments & Reconciliation" },
    description: {
      vi: "Mô phỏng mã quét và chuyển khoản ở bản thử nghiệm, kết nối cổng thật khi vận hành",
      en: "Simulate QR and bank transfers in demo mode; connect live gateway in production",
    },
    envHint: { vi: "Khóa cổng thanh toán", en: "PAYMENT_GATEWAY_WEBHOOK_SECRET" },
  },
  ENABLE_SMS: {
    label: { vi: "Tin nhắn mã xác thực", en: "SMS OTP Notifications" },
    description: {
      vi: "Gửi mã xác thực và nhắc lịch xem phòng qua cổng tin nhắn",
      en: "Send OTP verification codes and viewing reminders via SMS gateway",
    },
    envHint: { vi: "Khóa cổng tin nhắn", en: "SMS_PROVIDER_API_KEY" },
  },
  ENABLE_EMAIL: {
    label: { vi: "Thư điện tử tự động", en: "Automated Email" },
    description: {
      vi: "Gửi hóa đơn, hợp đồng và thông báo hệ thống qua thư điện tử",
      en: "Send invoices, contracts, and system alerts via SMTP/API",
    },
    envHint: { vi: "Khóa dịch vụ thư điện tử", en: "EMAIL_PROVIDER_API_KEY" },
  },
  ENABLE_SOCIAL_LOGIN: {
    label: { vi: "Đăng nhập tài khoản liên kết", en: "Google / OAuth Sign-In" },
    description: {
      vi: "Xác thực bằng tài khoản ngoài khi triển khai vận hành thực tế",
      en: "Authenticate via Google OAuth in production deployments",
    },
    envHint: { vi: "Mã ứng dụng xác thực", en: "OAUTH_CLIENT_ID" },
  },
  ENABLE_EKYC: {
    label: { vi: "Xác thực danh tính điện tử", en: "eKYC Identity Verification" },
    description: {
      vi: "Đối chiếu giấy tờ định danh riêng tư cho chủ nhà",
      en: "Private identity document verification for landlords",
    },
    envHint: { vi: "Khóa nhà cung cấp xác thực", en: "EKYC_PROVIDER_KEY" },
  },
  ENABLE_ESIGNATURE: {
    label: { vi: "Ký điện tử pháp lý", en: "Legal e-Signature" },
    description: {
      vi: "Ký hợp đồng điện tử thông qua đơn vị chứng thực số",
      en: "Sign digital lease contracts through a certified e-signature provider",
    },
    envHint: { vi: "Khóa nhà cung cấp chữ ký số", en: "ESIGN_PROVIDER_KEY" },
  },
  ENABLE_VIDEO: {
    label: { vi: "Video ngắn dọc", en: "Short Video Reels (9:16)" },
    description: {
      vi: "Khám phá không gian sống qua video ngắn trực quan",
      en: "Explore living spaces through immersive short vertical videos",
    },
    envHint: { vi: "Địa chỉ kho lưu trữ tệp", en: "STORAGE_BUCKET_URL" },
  },
  ENABLE_360_TOUR: {
    label: { vi: "Tham quan toàn cảnh 360°", en: "360° Virtual Tour" },
    description: {
      vi: "Trình xem ảnh toàn cảnh khi tin đăng có dữ liệu hợp lệ",
      en: "Panorama viewer enabled when listings include valid 360° media",
    },
    envHint: { vi: "Địa chỉ kho lưu trữ tệp", en: "STORAGE_BUCKET_URL" },
  },
  ENABLE_ERP: {
    label: { vi: "Kết nối hệ thống kế toán doanh nghiệp", en: "Enterprise ERP Bridge" },
    description: {
      vi: "Bộ chuyển đổi đồng bộ khách hàng, hóa đơn, tài sản và bút toán",
      en: "Adapter to sync customers, invoices, assets, and ledger entries",
    },
    envHint: { vi: "Địa chỉ máy chủ ERP", en: "NEXO_ERP_BASE_URL" },
  },
  ENABLE_ANALYTICS: {
    label: { vi: "Phân tích thị trường", en: "Market Analytics" },
    description: {
      vi: "Biểu đồ xu hướng giá trung vị và hiệu suất danh mục",
      en: "Median rent trends and portfolio performance charts",
    },
    envHint: { vi: "Nội bộ", en: "Internal" },
  },
  ENABLE_SERVICES: {
    label: { vi: "Chợ dịch vụ sinh hoạt", en: "Living Services Marketplace" },
    description: {
      vi: "Đặt chuyển nhà, vệ sinh, giặt ủi và sửa chữa điện nước",
      en: "Book moving, cleaning, laundry, and repair services",
    },
    envHint: { vi: "Nội bộ", en: "Internal" },
  },
  ENABLE_ROOMMATE: {
    label: { vi: "Ghép người ở cùng", en: "Roommate Matching" },
    description: {
      vi: "Tìm bạn cùng phòng tương thích và chia sẻ chi phí sinh hoạt",
      en: "Find compatible roommates and split monthly living expenses",
    },
    envHint: { vi: "Nội bộ", en: "Internal" },
  },
  ENABLE_DEMO_MODE: {
    label: { vi: "Chế độ thử nghiệm dữ liệu mẫu", en: "Sample Demo Mode" },
    description: {
      vi: "Chạy ngay với dữ liệu lưu cục bộ ngay trên trình duyệt",
      en: "Run instantly with locally stored browser sample data (IndexedDB)",
    },
    envHint: { vi: "Chỉ dành cho bản thử nghiệm", en: "Demo only" },
  },
};

/** Pure VI / EN translations for all 21 Data Quality rules. */
export const DATA_QUALITY_I18N: Record<
  string,
  { title: BilingualText; description: (count: number) => BilingualText; suggestedAction: BilingualText }
> = {
  RM_ORPHAN: {
    title: { vi: "Phòng không liên kết tòa nhà hoặc tổ chức hợp lệ", en: "Rooms missing valid building or organization" },
    description: (n) => ({
      vi: `${n} phòng thiếu liên kết tòa nhà hoặc tổ chức.`,
      en: `${n} room(s) are missing a valid building or organization reference.`,
    }),
    suggestedAction: { vi: "Kiểm tra và gắn lại mã tòa nhà và mã tổ chức.", en: "Review and reassign valid buildingId and organizationId." },
  },
  FLR_ORPHAN: {
    title: { vi: "Tầng không thuộc tòa nhà hợp lệ", en: "Floors missing valid building" },
    description: (n) => ({
      vi: `${n} tầng trỏ tới tòa nhà không tồn tại.`,
      en: `${n} floor(s) point to a non-existent buildingId.`,
    }),
    suggestedAction: { vi: "Gắn lại đúng tòa nhà hoặc xóa tầng dư thừa.", en: "Reassign valid buildingId or remove orphan floors." },
  },
  BED_ORPHAN: {
    title: { vi: "Giường không thuộc phòng hợp lệ", en: "Beds missing valid room" },
    description: (n) => ({
      vi: `${n} giường thiếu liên kết phòng.`,
      en: `${n} bed(s) are missing a valid roomId.`,
    }),
    suggestedAction: { vi: "Gắn lại đúng phòng hoặc dọn giường không dùng.", en: "Reassign valid roomId or remove orphan beds." },
  },
  RM_DUP_CODE: {
    title: { vi: "Trùng mã phòng trong cùng tòa nhà", en: "Duplicate room codes in the same building" },
    description: (n) => ({
      vi: `Phát hiện ${n} mã phòng bị trùng.`,
      en: `Detected ${n} duplicate room code(s).`,
    }),
    suggestedAction: { vi: "Đổi mã phòng để đảm bảo duy nhất trong từng tòa nhà.", en: "Rename room codes so each is unique per building." },
  },
  CTR_OVERLAP: {
    title: { vi: "Hợp đồng trùng thời gian trên cùng phòng hoặc giường", en: "Overlapping contracts on the same room or bed" },
    description: (n) => ({
      vi: `${n} cặp hợp đồng giao nhau về thời gian hiệu lực.`,
      en: `${n} contract pair(s) overlap under [startDate, endDate).`,
    }),
    suggestedAction: { vi: "Đối chiếu ngày hiệu lực và điều chỉnh hoặc thanh lý hợp đồng trùng.", en: "Verify effective dates and adjust or terminate overlapping contracts." },
  },
  CTR_NO_TENANT: {
    title: { vi: "Hợp đồng thiếu hồ sơ người thuê", en: "Contracts missing tenant profile" },
    description: (n) => ({
      vi: `${n} hợp đồng trỏ tới hồ sơ người thuê không tồn tại.`,
      en: `${n} contract(s) reference a missing tenantId.`,
    }),
    suggestedAction: { vi: "Khôi phục hoặc liên kết đúng hồ sơ người thuê.", en: "Restore or link the correct tenant profile." },
  },
  INV_NO_CTR: {
    title: { vi: "Hóa đơn thiếu liên kết hợp đồng", en: "Invoices missing valid contract" },
    description: (n) => ({
      vi: `${n} hóa đơn không khớp hợp đồng nào.`,
      en: `${n} invoice(s) do not match any contract.`,
    }),
    suggestedAction: { vi: "Kiểm tra lại mã hợp đồng của hóa đơn.", en: "Verify the contractId assigned to each invoice." },
  },
  INV_OVERPAID: {
    title: { vi: "Hóa đơn có số đã thu vượt tổng phải thu", en: "Overpaid invoices" },
    description: (n) => ({
      vi: `${n} hóa đơn có số tiền đã thu lớn hơn tổng phải thu.`,
      en: `${n} invoice(s) have paidAmount greater than totalAmount.`,
    }),
    suggestedAction: { vi: "Đối soát lại lịch sử thu tiền và thực hiện hoàn hoặc điều chỉnh.", en: "Reconcile payment records and issue a refund or adjustment." },
  },
  INV_PENDING_READY: {
    title: { vi: "Hóa đơn chờ dữ liệu đã đủ thông tin nhưng chưa tính lại", en: "Pending invoices ready for recalculation" },
    description: (n) => ({
      vi: `${n} hóa đơn có thể tính lại và chuyển sang chờ phát hành.`,
      en: `${n} invoice(s) can be recalculated and prepared for issuance.`,
    }),
    suggestedAction: { vi: "Mở mục Điện nước & Hóa đơn và chọn Tính lại hóa đơn chờ.", en: "Go to Utilities & Invoices and run Recalculate pending invoices." },
  },
  INV_PENDING_DATA: {
    title: { vi: "Hóa đơn đang chờ bổ sung chỉ số hoặc phí", en: "Invoices awaiting meter readings or fees" },
    description: (n) => ({
      vi: `${n} hóa đơn chưa đủ dữ liệu để phát hành.`,
      en: `${n} invoice(s) are missing required data to be issued.`,
    }),
    suggestedAction: { vi: "Nhập chỉ số công tơ kỳ tương ứng rồi tính lại.", en: "Enter the meter readings for the period and recalculate." },
  },
  INV_DUPLICATE: {
    title: { vi: "Hóa đơn trùng kỳ trên cùng hợp đồng", en: "Duplicate period invoices for the same contract" },
    description: (n) => ({
      vi: `${n} hợp đồng bị tạo nhiều hơn một hóa đơn trong cùng kỳ.`,
      en: `${n} contract(s) have more than one invoice for the same billing period.`,
    }),
    suggestedAction: { vi: "Kiểm tra và hủy hóa đơn trùng kèm lý do rõ ràng.", en: "Review and cancel duplicate invoices with a documented reason." },
  },
  PAY_ORPHAN: {
    title: { vi: "Giao dịch thanh toán chưa liên kết hóa đơn hợp lệ", en: "Payments missing valid invoice" },
    description: (n) => ({
      vi: `${n} giao dịch không khớp hóa đơn nào.`,
      en: `${n} payment record(s) do not match any invoice.`,
    }),
    suggestedAction: { vi: "Phân bổ lại thanh toán cho đúng hóa đơn.", en: "Reallocate payment records to their corresponding invoices." },
  },
  DEP_NEGATIVE: {
    title: { vi: "Hồ sơ tiền cọc có số dư âm", en: "Negative deposit balances" },
    description: (n) => ({
      vi: `${n} khoản cọc có tổng hoàn và khấu trừ vượt tổng thu.`,
      en: `${n} deposit ledger(s) have refunds/deductions exceeding receipts.`,
    }),
    suggestedAction: { vi: "Kiểm tra lại sổ giao dịch tiền cọc.", en: "Audit the deposit transaction ledger." },
  },
  MTR_ANOMALY: {
    title: { vi: "Chỉ số công tơ bất thường hoặc giảm ngược", en: "Anomalous or decreasing meter readings" },
    description: (n) => ({
      vi: `${n} bản ghi cần đối chiếu lại ảnh công tơ.`,
      en: `${n} reading(s) require photo verification against the physical meter.`,
    }),
    suggestedAction: { vi: "Mở mục Điện nước để xác minh lại chỉ số.", en: "Open Utilities to verify meter readings." },
  },
  LST_MAINT_CONFLICT: {
    title: { vi: "Phòng đang bảo trì nhưng tin đăng ghi còn trống", en: "Maintenance rooms listed as available" },
    description: (n) => ({
      vi: `${n} tin đăng đang lệch trạng thái với phòng thực tế.`,
      en: `${n} listing(s) conflict with the room maintenance status.`,
    }),
    suggestedAction: { vi: "Đồng bộ lại trạng thái hoặc tạm dừng tin đăng.", en: "Sync listing availability or pause the listing." },
  },
  LST_STALE: {
    title: { vi: "Tin đăng quá 7 ngày chưa xác nhận lại", en: "Listings unconfirmed for over 7 days" },
    description: (n) => ({
      vi: `${n} tin đăng quá hạn 168 giờ chưa cập nhật.`,
      en: `${n} listing(s) have not been confirmed for over 168 hours.`,
    }),
    suggestedAction: { vi: "Nhắc chủ nhà xác nhận lại tình trạng phòng trống.", en: "Remind the host to confirm availability." },
  },
  STAFF_BAD_ORG: {
    title: { vi: "Nhân sự không thuộc tổ chức hợp lệ", en: "Staff assigned to invalid organization" },
    description: (n) => ({
      vi: `${n} nhân sự có mã tổ chức không tồn tại.`,
      en: `${n} staff record(s) reference a missing organizationId.`,
    }),
    suggestedAction: { vi: "Gắn lại đúng tổ chức hoặc thu hồi quyền truy cập.", en: "Reassign valid organization or revoke access." },
  },
  TEN_UNLINKED: {
    title: { vi: "Hồ sơ người thuê chưa liên kết tài khoản đăng nhập", en: "Tenants not linked to login account" },
    description: (n) => ({
      vi: `${n} hồ sơ người thuê chưa gắn tài khoản.`,
      en: `${n} tenant profile(s) are missing an accountId link.`,
    }),
    suggestedAction: { vi: "Gửi hướng dẫn liên kết bằng mã hợp đồng.", en: "Send contract-code linking instructions to the tenant." },
  },
  CTR_DUP_CODE: {
    title: { vi: "Mã hợp đồng bị trùng", en: "Duplicate contract codes" },
    description: (n) => ({
      vi: `Phát hiện ${n} mã hợp đồng xuất hiện nhiều lần.`,
      en: `Detected ${n} duplicate contract code(s).`,
    }),
    suggestedAction: { vi: "Cấp lại mã duy nhất theo định dạng chuẩn.", en: "Reassign unique contract codes (HD-YYYY-NNNNNN)." },
  },
  RM_CONFLICT: {
    title: { vi: "Phòng đánh dấu còn trống nhưng đang có hợp đồng hiệu lực", en: "Available rooms with active contracts" },
    description: (n) => ({
      vi: `${n} phòng có mâu thuẫn trạng thái vận hành.`,
      en: `${n} room(s) have conflicting occupancy and availability status.`,
    }),
    suggestedAction: { vi: "Đồng bộ lại trạng thái phòng trống từ hợp đồng hiệu lực.", en: "Re-sync availability from active contracts." },
  },
  CAP_EXCEEDED: {
    title: { vi: "Số người ở vượt quá sức chứa cấu hình", en: "Room occupancy exceeds max capacity" },
    description: (n) => ({
      vi: `${n} phòng có số người vượt mức tối đa.`,
      en: `${n} room(s) exceed their configured maxOccupants.`,
    }),
    suggestedAction: { vi: "Kiểm tra đăng ký tạm trú hoặc điều chỉnh sức chứa phòng.", en: "Verify occupant registrations or adjust room capacity." },
  },
};

export const DQ_SEVERITY_LABELS: Record<string, BilingualText> = {
  ALL: { vi: "Tất cả", en: "All" },
  CRITICAL: { vi: "Nghiêm trọng", en: "Critical" },
  HIGH: { vi: "Cao", en: "High" },
  MEDIUM: { vi: "Trung bình", en: "Medium" },
  LOW: { vi: "Thấp", en: "Low" },
};

export const HEALTH_SERVICE_LABELS: Record<string, BilingualText> = {
  connected: { vi: "Đã kết nối", en: "Connected" },
  configured: { vi: "Đã cấu hình", en: "Configured" },
  demo: { vi: "Chế độ thử nghiệm", en: "Demo mode" },
  offline: { vi: "Ngoại tuyến", en: "Offline" },
  not_configured: { vi: "Chưa cấu hình", en: "Not configured" },
  fallback: { vi: "Dự phòng cục bộ", en: "Local fallback" },
  available: { vi: "Sẵn sàng", en: "Available" },
};

export const HEALTH_KEY_LABELS: Record<string, BilingualText> = {
  gemini: { vi: "Dịch vụ trí tuệ nhân tạo", en: "Gemini AI Service" },
  geminiAI: { vi: "Dịch vụ trí tuệ nhân tạo", en: "Gemini AI Service" },
  ai: { vi: "Trợ lý trí tuệ nhân tạo", en: "AI Assistant" },
  database: { vi: "Cơ sở dữ liệu", en: "Database" },
  storage: { vi: "Lưu trữ cục bộ", en: "Local Storage" },
  maps: { vi: "Bản đồ", en: "Maps" },
  payments: { vi: "Cổng thanh toán", en: "Payments" },
  sms: { vi: "Tin nhắn xác thực", en: "SMS Gateway" },
  email: { vi: "Thư điện tử", en: "Email Service" },
  automation: { vi: "Tự động hóa quy trình", en: "Automation" },
  erp: { vi: "Kết nối ERP", en: "ERP Adapter" },
  realtime: { vi: "Đồng bộ thời gian thực", en: "Realtime" },
};

export const MASTER_DATA_GROUP_EN: Record<string, string> = {
  "Loại bất động sản": "Property Type",
  "Tiện ích": "Amenities",
  "Loại hợp đồng": "Contract Type",
  "Loại phí": "Fee Type",
  "Phương thức thanh toán": "Payment Method",
  "Lý do hủy": "Cancellation Reason",
  "Loại sự cố": "Maintenance Category",
  "Nhóm chi phí": "Expense Category",
};

export const COMMISSION_TYPE_LABELS: Record<string, BilingualText> = {
  RENTAL_COMMISSION: { vi: "Hoa hồng cho thuê", en: "Rental Commission" },
  SERVICE_COMMISSION: { vi: "Hoa hồng dịch vụ", en: "Service Commission" },
  PRODUCT_COMMISSION: { vi: "Hoa hồng sản phẩm", en: "Product Commission" },
};

export const VERIFICATION_TYPE_LABELS: Record<string, BilingualText> = {
  PROPERTY: { vi: "Bất động sản", en: "Property" },
  LISTING: { vi: "Tin đăng", en: "Listing" },
  HOST: { vi: "Chủ nhà", en: "Host" },
  ORGANIZATION: { vi: "Tổ chức", en: "Organization" },
  DOCUMENT: { vi: "Giấy tờ", en: "Document" },
  IDENTITY: { vi: "Danh tính", en: "Identity" },
};

export const AUDIT_ACTION_LABELS: Record<string, BilingualText> = {
  UPDATE_PROFILE: { vi: "Cập nhật hồ sơ", en: "Update profile" },
  CREATE_CONTRACT: { vi: "Tạo hợp đồng", en: "Create contract" },
  TERMINATE_CONTRACT: { vi: "Thanh lý hợp đồng", en: "Terminate contract" },
  CREATE_INVOICE: { vi: "Lập hóa đơn", en: "Create invoice" },
  ISSUE_INVOICE: { vi: "Phát hành hóa đơn", en: "Issue invoice" },
  CANCEL_INVOICE: { vi: "Hủy hóa đơn", en: "Cancel invoice" },
  COLLECT_PAYMENT: { vi: "Thu thanh toán", en: "Collect payment" },
  REVERSE_PAYMENT: { vi: "Đảo giao dịch thanh toán", en: "Reverse payment" },
  UPDATE_BRAND: { vi: "Cập nhật nhận diện thương hiệu", en: "Update brand settings" },
  TOGGLE_FEATURE_FLAG: { vi: "Bật / tắt tính năng hệ thống", en: "Toggle feature flag" },
  RESOLVE_VERIFICATION: { vi: "Xử lý yêu cầu xác thực", en: "Resolve verification" },
  RESOLVE_ABUSE_REPORT: { vi: "Xử lý báo cáo vi phạm", en: "Resolve abuse report" },
  UPSERT_MASTER_DATA: { vi: "Cập nhật dữ liệu danh mục", en: "Update master data" },
  RESET_DEMO_DATA: { vi: "Khôi phục dữ liệu mẫu", en: "Reset demo data" },
  IMPORT_BACKUP: { vi: "Nhập bản sao lưu dữ liệu", en: "Import data backup" },
  ROOM_TRANSFER: { vi: "Chuyển phòng", en: "Room transfer" },
  CREATE_QR: { vi: "Tạo mã QR", en: "Create QR code" },
  REVOKE_QR: { vi: "Thu hồi mã QR", en: "Revoke QR code" },
  REGISTER_BROKER_LEAD: { vi: "Đăng ký khách hàng môi giới", en: "Register broker lead" },
  SETTLE_COMMISSION: { vi: "Chi trả hoa hồng", en: "Settle commission" },
};

export function getAuditActionLabel(action: string, lang: Language): string {
  if (AUDIT_ACTION_LABELS[action]) return AUDIT_ACTION_LABELS[action][lang];
  return action.replace(/_/g, " ");
}

export function localizeAuditRole(roleText: string, lang: Language): string {
  const normalized = roleText.trim();
  const entries = Object.keys(ROLE_LABELS_PURE_VI) as UserRole[];
  for (const key of entries) {
    if (
      normalized === key ||
      normalized.toLowerCase() === ROLE_LABELS_PURE_VI[key].toLowerCase() ||
      normalized.toLowerCase() === ROLE_LABELS_EN[key].toLowerCase()
    ) {
      return lang === "en" ? ROLE_LABELS_EN[key] : ROLE_LABELS_PURE_VI[key];
    }
  }
  if (lang === "vi" && normalized.toLowerCase() === "super admin") return "Quản trị cấp cao";
  if (lang === "en" && normalized.toLowerCase() === "quản trị cấp cao") return "Super Admin";
  return roleText;
}

/** Pure VI / EN UI copy for AdminPortal.tsx */
export const ADMIN_UI = {
  vi: {
    kpiOrgs: "Tổ chức / Chủ nhà",
    kpiRooms: "Tổng số phòng",
    kpiVerified: "Tin đã xác thực",
    kpiVolume: "Giá trị phiếu thuê (trừ hủy)",
    kpiDQ: "Vấn đề chất lượng dữ liệu",
    kpiContracts: "Hợp đồng",
    kpiTenants: "Khách thuê",
    kpiSchema: "Phiên bản cấu trúc",
    orgListTitle: "Danh sách tổ chức trên nền tảng",
    orgPlanPrefix: "Gói",
    orgVerified: "Đã xác minh",
    orgPending: "Chờ duyệt",
    dqTitle: (ruleCount: number) => `Trung tâm chất lượng dữ liệu (${ruleCount} quy tắc kiểm tra toàn vẹn)`,
    dqSubtitle: "Hệ thống tự động phát hiện mâu thuẫn dữ liệu và tuyệt đối không tự ý chỉnh sửa số liệu tài chính.",
    dqEmpty: "Không phát hiện lỗi toàn vẹn dữ liệu ở mức lọc hiện tại.",
    dqSuggestion: "Gợi ý xử lý",
    dqAffected: "Đối tượng ảnh hưởng",
    permSummary: (roles: number, actions: number) =>
      `Ma trận phân quyền theo vai trò cho ${roles} vai trò × ${actions} hành động.`,
    permRoleCol: "Vai trò",
    mdGroupPlaceholder: "Nhóm danh mục",
    mdCodePlaceholder: "Mã (vd: DUPLEX)",
    mdNameViPlaceholder: "Tên tiếng Việt",
    mdNameEnPlaceholder: "Tên tiếng Anh",
    mdAddBtn: "Thêm danh mục",
    mdSearchPlaceholder: "Tìm kiếm dữ liệu danh mục...",
    mdColGroup: "Nhóm",
    mdColCode: "Mã",
    mdColVi: "Tên tiếng Việt",
    mdColEn: "Tên tiếng Anh",
    mdColStatus: "Trạng thái",
    mdActive: "Hoạt động",
    mdInactive: "Ngưng dùng",
    verifyDesc: "Phê duyệt xác thực sẽ tự động gắn huy hiệu Xác thực cho tin đăng tương ứng trên chợ tìm thuê.",
    verifySubmitted: "Gửi ngày",
    verifyApprove: "Duyệt",
    verifyReject: "Từ chối",
    verifyApproved: "Đã phê duyệt",
    verifyRejected: "Đã từ chối",
    abuseEmpty: "Không có báo cáo vi phạm nào.",
    abuseListingCode: "Mã tin",
    abuseNoDetail: "Không có mô tả thêm",
    abuseResolveBtn: "Đánh dấu đã xử lý",
    abuseResolved: "Đã xử lý",
    brandTitle: "Cấu hình nhận diện thương hiệu tập trung",
    brandSubtitle: "Thay đổi tại đây được áp dụng ngay cho thanh đầu trang, chân trang và biểu trưng trên toàn ứng dụng.",
    brandNameLabel: "Tên thương hiệu",
    brandTaglineViLabel: "Khẩu hiệu tiếng Việt",
    brandTaglineEnLabel: "Khẩu hiệu tiếng Anh",
    brandEmailLabel: "Thư điện tử hỗ trợ",
    brandAddressLabel: "Địa chỉ hiển thị",
    brandSaveBtn: "Lưu nhận diện thương hiệu",
    healthBackupTitle: "Quản lý dữ liệu mẫu & Sao lưu cục bộ",
    healthSchemaLabel: "Phiên bản cấu trúc",
    healthSeedLabel: "Phiên bản dữ liệu mẫu",
    healthStorageLabel: "Dung lượng cục bộ",
    healthRevisionLabel: "Bản ghi / Lưu gần nhất",
    healthExportBtn: "Xuất bản sao lưu JSON",
    healthImportBtn: "Nhập bản sao lưu JSON",
    healthResetBtn: "Khôi phục dữ liệu mẫu V1.3",
    healthExportToast: "Đã tải xuống bản sao lưu JSON.",
    healthIntegrationTitle: "Trung tâm tích hợp dịch vụ",
    healthChecking: "Đang kiểm tra dịch vụ máy chủ...",
    healthFlagsTitle: "Cờ tính năng hệ thống",
    flagOn: "BẬT",
    flagOff: "TẮT",
    auditTarget: "Đối tượng",
    auditOrg: "Tổ chức",
    auditReason: "Lý do",
    auditEmpty: "Chưa có nhật ký kiểm toán nào.",
    transTitle: "Trung tâm kiểm duyệt & Đồng bộ ngôn ngữ tự động",
    transSubtitle: "Đảm bảo nội dung tiếng Việt hoàn toàn bằng tiếng Việt và tiếng Anh hoàn toàn bằng tiếng Anh trên toàn trang quản trị.",
    transCoverage: "Độ phủ song ngữ",
    transMixed: "Mục nghi ngờ trộn ngôn ngữ",
    transOverrides: "Bản ghi tùy chỉnh",
    transAutoSyncBtn: "Tự động chuẩn hóa & đồng bộ",
    transResetBtn: "Đặt lại từ điển mặc định",
    transSearchPlaceholder: "Tìm theo khóa, tiếng Việt hoặc tiếng Anh...",
    transFilterAll: "Tất cả",
    transFilterMixed: "Cần rà soát",
    transFilterCustom: "Đã tùy chỉnh",
    transColKey: "Khóa",
    transColVi: "Nội dung tiếng Việt",
    transColEn: "Nội dung tiếng Anh",
    transAutoSyncToast: (count: number) =>
      count > 0
        ? `Đã tự động chuẩn hóa và đồng bộ ${count} nhãn ngôn ngữ trong trang quản trị.`
        : "Tất cả nhãn ngôn ngữ quản trị đều đã chuẩn xác 100%.",
    transResetToast: "Đã khôi phục từ điển ngôn ngữ mặc định.",
    transSaveToast: "Đã lưu bản dịch tùy chỉnh.",
    transRuleNote: "Mọi mục mới thêm trong trang quản trị sẽ tự động tra cứu từ điển chuẩn VI/EN trước khi hiển thị.",
  },
  en: {
    kpiOrgs: "Organizations / Hosts",
    kpiRooms: "Total rooms",
    kpiVerified: "Verified listings",
    kpiVolume: "Invoice volume (excl. cancelled)",
    kpiDQ: "Data quality issues",
    kpiContracts: "Contracts",
    kpiTenants: "Tenants",
    kpiSchema: "Schema version",
    orgListTitle: "Platform Organizations",
    orgPlanPrefix: "Plan",
    orgVerified: "Verified",
    orgPending: "Pending review",
    dqTitle: (ruleCount: number) => `Data Quality Center (${ruleCount} integrity rules)`,
    dqSubtitle: "Automatically detects data inconsistencies and never silently mutates financial figures.",
    dqEmpty: "No data integrity issues found for the current filter.",
    dqSuggestion: "Suggested action",
    dqAffected: "Affected IDs",
    permSummary: (roles: number, actions: number) =>
      `Standardized RBAC permission matrix for ${roles} roles × ${actions} actions.`,
    permRoleCol: "Role",
    mdGroupPlaceholder: "Category group",
    mdCodePlaceholder: "Code (e.g. DUPLEX)",
    mdNameViPlaceholder: "Vietnamese name",
    mdNameEnPlaceholder: "English name",
    mdAddBtn: "Add item",
    mdSearchPlaceholder: "Search master data...",
    mdColGroup: "Group",
    mdColCode: "Code",
    mdColVi: "Vietnamese name",
    mdColEn: "English name",
    mdColStatus: "Status",
    mdActive: "Active",
    mdInactive: "Inactive",
    verifyDesc: "Approving a request automatically adds the Verified badge to its corresponding marketplace listing.",
    verifySubmitted: "Submitted on",
    verifyApprove: "Approve",
    verifyReject: "Reject",
    verifyApproved: "Approved",
    verifyRejected: "Rejected",
    abuseEmpty: "No abuse reports found.",
    abuseListingCode: "Listing ID",
    abuseNoDetail: "No additional details",
    abuseResolveBtn: "Mark resolved",
    abuseResolved: "Resolved",
    brandTitle: "Centralized Brand Configuration",
    brandSubtitle: "Changes made here apply immediately to the header, footer, and logo across the entire platform.",
    brandNameLabel: "Brand name",
    brandTaglineViLabel: "Vietnamese tagline",
    brandTaglineEnLabel: "English tagline",
    brandEmailLabel: "Support email",
    brandAddressLabel: "Display address",
    brandSaveBtn: "Save brand settings",
    healthBackupTitle: "Demo Data Management & Local Backup",
    healthSchemaLabel: "Schema version",
    healthSeedLabel: "Seed version",
    healthStorageLabel: "Local storage usage",
    healthRevisionLabel: "Revision / Last saved",
    healthExportBtn: "Export JSON backup",
    healthImportBtn: "Import JSON backup",
    healthResetBtn: "Reset V1.3 demo data",
    healthExportToast: "Downloaded JSON backup file.",
    healthIntegrationTitle: "Service Integration Center",
    healthChecking: "Checking backend services...",
    healthFlagsTitle: "System Feature Flags",
    flagOn: "ON",
    flagOff: "OFF",
    auditTarget: "Target",
    auditOrg: "Organization",
    auditReason: "Reason",
    auditEmpty: "No audit logs recorded yet.",
    transTitle: "Language Audit & Automatic Translation Center",
    transSubtitle: "Enforces 100% pure Vietnamese in VI mode and 100% pure English in EN mode across the Admin Console.",
    transCoverage: "Bilingual coverage",
    transMixed: "Flagged mixed labels",
    transOverrides: "Custom overrides",
    transAutoSyncBtn: "Auto-normalize & sync",
    transResetBtn: "Reset default glossary",
    transSearchPlaceholder: "Search by key, Vietnamese, or English...",
    transFilterAll: "All",
    transFilterMixed: "Needs review",
    transFilterCustom: "Customized",
    transColKey: "Key",
    transColVi: "Vietnamese text",
    transColEn: "English text",
    transAutoSyncToast: (count: number) =>
      count > 0
        ? `Automatically normalized and synced ${count} admin language label(s).`
        : "All admin language labels are already 100% clean.",
    transResetToast: "Restored default language dictionary.",
    transSaveToast: "Saved custom translation override.",
    transRuleNote: "Every new Admin item automatically resolves through the centralized VI/EN dictionary before rendering.",
  },
} as const;

export interface TranslationEntry {
  key: string;
  vi: string;
  en: string;
}

const OVERRIDES_STORAGE_KEY = "nestra_admin_i18n_overrides_v1";

export type TranslationOverrides = Record<string, Partial<BilingualText>>;

export function loadTranslationOverrides(): TranslationOverrides {
  try {
    const raw = localStorage.getItem(OVERRIDES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return typeof parsed === "object" && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}

export function saveTranslationOverrides(overrides: TranslationOverrides): void {
  try {
    localStorage.setItem(OVERRIDES_STORAGE_KEY, JSON.stringify(overrides));
  } catch {
    // ignore storage quota errors
  }
}

const MIXED_EN_IN_VI_TERMS = [
  "Master Data",
  "Data Quality",
  "Audit Log",
  "Super Admin",
  "Dashboard",
  "Feature Flag",
  "Backup",
  "Import",
  "Export",
  "Smart Building",
];

const VI_DIACRITIC_REGEX = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

/** Detects if a VI string contains stray English jargon or an EN string contains Vietnamese diacritics. */
export function hasMixedLanguage(vi: string, en: string): boolean {
  const hasEnLeakInVi = MIXED_EN_IN_VI_TERMS.some((term) => vi.toLowerCase().includes(term.toLowerCase()));
  const hasViLeakInEn = VI_DIACRITIC_REGEX.test(en);
  return hasEnLeakInVi || hasViLeakInEn;
}

/** Deterministic offline auto-normalizer for mixed VI/EN Admin glossary terms. */
export function autoNormalizePair(entry: TranslationEntry): { vi: string; en: string; changed: boolean } {
  let vi = entry.vi;
  let en = entry.en;
  const replacements: Array<[RegExp, string]> = [
    [/Master Data/gi, "Dữ liệu danh mục"],
    [/Data Quality/gi, "Chất lượng dữ liệu"],
    [/Audit Logs?/gi, "Nhật ký kiểm toán"],
    [/Super Admin Console/gi, "Bảng điều khiển quản trị cấp cao"],
    [/Super Admin/gi, "Quản trị cấp cao"],
    [/Feature Flags?/gi, "Cờ tính năng"],
    [/JSON Backup/gi, "bản sao lưu JSON"],
    [/Smart Building/gi, "Tòa nhà thông minh"],
  ];
  for (const [pattern, target] of replacements) {
    vi = vi.replace(pattern, target);
  }
  const changed = vi !== entry.vi || en !== entry.en;
  return { vi, en, changed };
}

/** Builds the live inspectable glossary for the Admin Translation Center. */
export function buildAdminGlossaryEntries(): TranslationEntry[] {
  const entries: TranslationEntry[] = [];

  (Object.keys(ROLE_LABELS_PURE_VI) as UserRole[]).forEach((role) => {
    entries.push({
      key: `role.${role}`,
      vi: ROLE_LABELS_PURE_VI[role],
      en: ROLE_LABELS_EN[role],
    });
  });

  (Object.keys(PERMISSION_ACTION_LABELS) as PermissionAction[]).forEach((action) => {
    entries.push({
      key: `permission.${action}`,
      vi: PERMISSION_ACTION_LABELS[action].vi,
      en: PERMISSION_ACTION_LABELS[action].en,
    });
  });

  (Object.keys(FEATURE_FLAG_I18N) as FeatureFlagKey[]).forEach((flag) => {
    entries.push({
      key: `flag.${flag}`,
      vi: FEATURE_FLAG_I18N[flag].label.vi,
      en: FEATURE_FLAG_I18N[flag].label.en,
    });
  });

  Object.keys(DATA_QUALITY_I18N).forEach((code) => {
    entries.push({
      key: `dq.${code}`,
      vi: DATA_QUALITY_I18N[code].title.vi,
      en: DATA_QUALITY_I18N[code].title.en,
    });
  });

  Object.keys(COMMISSION_TYPE_LABELS).forEach((code) => {
    entries.push({
      key: `commission.${code}`,
      vi: COMMISSION_TYPE_LABELS[code].vi,
      en: COMMISSION_TYPE_LABELS[code].en,
    });
  });

  Object.keys(AUDIT_ACTION_LABELS).forEach((code) => {
    entries.push({
      key: `audit.${code}`,
      vi: AUDIT_ACTION_LABELS[code].vi,
      en: AUDIT_ACTION_LABELS[code].en,
    });
  });

  return entries;
}
