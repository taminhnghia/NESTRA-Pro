export function safeNumber(value: unknown, fallback = 0): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function safeDivide(numerator: number, denominator: number, fallback = 0): number {
  const num = safeNumber(numerator, 0);
  const den = safeNumber(denominator, 0);
  if (den === 0) return fallback;
  const result = num / den;
  return Number.isFinite(result) ? result : fallback;
}

export function getCurrentYear(): number {
  return new Date().getFullYear();
}

export function getCurrentPeriod(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export function getTodayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function formatArea(area: number | null | undefined): string {
  if (area === null || area === undefined || !Number.isFinite(area)) return "—";
  return `${area} m²`;
}

export function formatKwh(kwh: number | null | undefined): string {
  if (kwh === null || kwh === undefined || !Number.isFinite(kwh)) return "—";
  return `${Math.round(kwh).toLocaleString("vi-VN")} kWh`;
}

export function formatM3(m3: number | null | undefined): string {
  if (m3 === null || m3 === undefined || !Number.isFinite(m3)) return "—";
  return `${m3.toLocaleString("vi-VN")} m³`;
}

export function formatVND(
  amount: number | null | undefined,
  compact = false,
  lang: "vi" | "en" = "vi"
): string {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) {
    return lang === "en" ? "Unknown" : "Chưa rõ";
  }
  if (compact) {
    if (Math.abs(amount) >= 1_000_000_000) {
      return `${(amount / 1_000_000_000).toFixed(2).replace(/\.00$/, "")}${lang === "en" ? "B" : " tỷ"}`;
    }
    if (Math.abs(amount) >= 1_000_000) {
      const m = amount / 1_000_000;
      return `${m % 1 === 0 ? m.toFixed(0) : m.toFixed(1).replace(/\.0$/, "")}${lang === "en" ? "M" : " tr"}`;
    }
    if (Math.abs(amount) >= 1_000) {
      return `${Math.round(amount / 1_000)}k`;
    }
  }
  return lang === "en"
    ? `${Math.round(amount).toLocaleString("en-US")} VND`
    : `${Math.round(amount).toLocaleString("vi-VN")} đ`;
}

export function formatDateVN(isoDate: string): string {
  if (!isoDate) return "—";
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function formatRelativeTimeVi(isoDate: string, lang: "vi" | "en" = "vi"): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  if (!Number.isFinite(diffMs)) return "—";
  const diffHours = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60)));
  if (diffHours < 1) return lang === "en" ? "Just confirmed" : "Vừa xác nhận";
  if (diffHours < 24) return lang === "en" ? `${diffHours}h ago` : `${diffHours} giờ trước`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return lang === "en" ? "Yesterday" : "Hôm qua";
  if (diffDays <= 7) return lang === "en" ? `${diffDays}d ago` : `${diffDays} ngày trước`;
  return formatDateVN(isoDate);
}

export function hoursSince(isoDate: string): number {
  const ts = new Date(isoDate).getTime();
  if (!Number.isFinite(ts)) return Number.MAX_SAFE_INTEGER;
  return Math.max(0, (Date.now() - ts) / (1000 * 60 * 60));
}

export function daysBetween(startISO: string, endISO: string): number {
  const s = new Date(startISO).getTime();
  const e = new Date(endISO).getTime();
  if (!Number.isFinite(s) || !Number.isFinite(e)) return 0;
  return Math.round((e - s) / (1000 * 60 * 60 * 24));
}

/** Half-open date range overlap check: [startA, endA) intersects [startB, endB) */
export function halfOpenRangesOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): boolean {
  if (!startA || !endA || !startB || !endB) return false;
  return startA < endB && startB < endA;
}

export function getPeriodDateRange(period: string): { start: string; endExclusive: string } {
  const [yStr, mStr] = period.split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  if (!Number.isFinite(y) || !Number.isFinite(m) || m < 1 || m > 12) {
    const now = new Date();
    const curY = now.getFullYear();
    const curM = now.getMonth() + 1;
    const nextY = curM === 12 ? curY + 1 : curY;
    const nextM = curM === 12 ? 1 : curM + 1;
    return {
      start: `${curY}-${String(curM).padStart(2, "0")}-01`,
      endExclusive: `${nextY}-${String(nextM).padStart(2, "0")}-01`,
    };
  }
  const nextY = m === 12 ? y + 1 : y;
  const nextM = m === 12 ? 1 : m + 1;
  return {
    start: `${y}-${String(m).padStart(2, "0")}-01`,
    endExclusive: `${nextY}-${String(nextM).padStart(2, "0")}-01`,
  };
}

export function normalizeVi(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .trim();
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export function slugifyVi(text: string): string {
  return normalizeVi(text)
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export function getStatusLabelVi(status: string, lang: "vi" | "en" = "vi"): string {
  if (lang === "en") {
    const enMap: Record<string, string> = {
      AVAILABLE: "Available",
      AVAILABLE_SOON: "Available soon",
      RESERVED: "Reserved",
      OCCUPIED: "Occupied",
      PARTIALLY_OCCUPIED: "Partially occupied",
      MOVE_OUT_PENDING: "Move-out pending",
      VACANT: "Vacant",
      MAINTENANCE: "Maintenance",
      UNDER_RENOVATION: "Under renovation",
      INACTIVE: "Inactive",
      UNCONFIRMED: "Needs confirmation",
      PENDING: "Pending",
      CONFIRMED: "Confirmed",
      EXPIRING: "Confirmation expiring",
      RESCHEDULED: "Rescheduled",
      CANCELLED: "Cancelled",
      COMPLETED: "Completed",
      NO_SHOW: "No show",
      DECLINED: "Declined",
      DRAFT: "Draft",
      PENDING_DATA: "Missing data",
      PENDING_APPROVAL: "Pending approval",
      PENDING_REVIEW: "Pending review",
      PENDING_SIGNATURE: "Pending signature",
      SIGNED: "Signed",
      SCHEDULED: "Scheduled",
      ACTIVE: "Active",
      EXPIRING_SOON: "Expiring soon",
      RENEWED: "Renewed",
      TERMINATED: "Terminated",
      EXPIRED: "Expired",
      SETTLED: "Settled",
      ISSUED: "Issued",
      PARTIALLY_PAID: "Partially paid",
      PAID: "Paid",
      OVERDUE: "Overdue",
      ADJUSTED: "Adjusted",
      REFUNDED: "Refunded",
      PARTIALLY_REFUNDED: "Partially refunded",
      REVERSED: "Reversed",
      FAILED: "Failed",
      NOT_REQUIRED: "Not required",
      PARTIALLY_RECEIVED: "Partially received",
      FULLY_RECEIVED: "Fully received",
      PARTIALLY_DEDUCTED: "Partially deducted",
      DISPUTED: "Disputed",
      OPEN: "Open",
      ASSIGNED: "Assigned",
      IN_PROGRESS: "In progress",
      WAITING_PARTS: "Waiting for parts",
      RESOLVED: "Resolved",
      CLOSED: "Closed",
      BILLED: "Billed",
      CORRECTED: "Corrected",
      PUBLISHED: "Published",
      PAUSED: "Paused",
      REJECTED: "Rejected",
      ARCHIVED: "Archived",
      NONE: "None",
      HELD: "Held",
      VERIFIED: "Verified",
      APPROVED: "Approved",
      pending: "Pending",
      approved: "Approved",
      held: "Held",
      partially_refunded: "Partially refunded",
      refunded: "Refunded",
    };
    return enMap[status] || status;
  }
  const map: Record<string, string> = {
    AVAILABLE: "Còn trống",
    AVAILABLE_SOON: "Sắp trống",
    RESERVED: "Đang giữ chỗ",
    OCCUPIED: "Đang thuê",
    PARTIALLY_OCCUPIED: "Thuê một phần",
    MOVE_OUT_PENDING: "Chờ trả phòng",
    VACANT: "Trống",
    MAINTENANCE: "Bảo trì",
    UNDER_RENOVATION: "Đang cải tạo",
    INACTIVE: "Ngừng khai thác",
    UNCONFIRMED: "Cần xác nhận lại",
    PENDING: "Chờ xác nhận",
    CONFIRMED: "Đã xác nhận",
    EXPIRING: "Sắp hết hạn xác nhận",
    RESCHEDULED: "Đã đổi lịch",
    CANCELLED: "Đã hủy",
    COMPLETED: "Hoàn tất",
    NO_SHOW: "Vắng mặt",
    DECLINED: "Từ chối",
    DRAFT: "Bản nháp",
    PENDING_DATA: "Thiếu dữ liệu",
    PENDING_APPROVAL: "Chờ phê duyệt",
    PENDING_REVIEW: "Chờ duyệt",
    PENDING_SIGNATURE: "Chờ ký",
    SIGNED: "Đã ký",
    SCHEDULED: "Đã lên lịch",
    ACTIVE: "Đang hiệu lực",
    EXPIRING_SOON: "Sắp hết hạn",
    RENEWED: "Đã gia hạn",
    TERMINATED: "Đã thanh lý",
    EXPIRED: "Hết hạn",
    SETTLED: "Đã quyết toán",
    ISSUED: "Đã phát hành",
    PARTIALLY_PAID: "Thu một phần",
    PAID: "Đã thanh toán",
    OVERDUE: "Quá hạn",
    ADJUSTED: "Đã điều chỉnh",
    REFUNDED: "Đã hoàn tiền",
    PARTIALLY_REFUNDED: "Hoàn một phần",
    REVERSED: "Đã đảo giao dịch",
    FAILED: "Thất bại",
    NOT_REQUIRED: "Không yêu cầu cọc",
    PARTIALLY_RECEIVED: "Đã thu một phần",
    FULLY_RECEIVED: "Đã thu đủ",
    PARTIALLY_DEDUCTED: "Đã khấu trừ một phần",
    DISPUTED: "Đang tranh chấp",
    OPEN: "Mới mở",
    ASSIGNED: "Đã phân công",
    IN_PROGRESS: "Đang xử lý",
    WAITING_PARTS: "Chờ vật tư",
    RESOLVED: "Đã xử lý",
    CLOSED: "Đã đóng",
    BILLED: "Đã lập hóa đơn",
    CORRECTED: "Đã điều chỉnh",
    PUBLISHED: "Đang hiển thị",
    PAUSED: "Tạm dừng",
    REJECTED: "Bị từ chối",
    ARCHIVED: "Đã lưu trữ",
    NONE: "Không có",
    HELD: "Đang giữ chỗ",
    VERIFIED: "Đã xác thực",
    APPROVED: "Đã duyệt",
    pending: "Chờ xử lý",
    approved: "Đã duyệt",
    held: "Đang giữ",
    partially_refunded: "Hoàn một phần",
    refunded: "Đã hoàn",
  };
  return map[status] || status;
}

export function getStatusToneClass(status: string): string {
  switch (status) {
    case "AVAILABLE":
    case "CONFIRMED":
    case "ACTIVE":
    case "PAID":
    case "RESOLVED":
    case "COMPLETED":
    case "VERIFIED":
    case "FULLY_RECEIVED":
    case "PUBLISHED":
    case "APPROVED":
    case "SIGNED":
      return "text-[#007F64] dark:text-emerald-400";
    case "AVAILABLE_SOON":
    case "RESERVED":
    case "HELD":
    case "PENDING":
    case "PENDING_DATA":
    case "PENDING_APPROVAL":
    case "PENDING_REVIEW":
    case "PENDING_SIGNATURE":
    case "SCHEDULED":
    case "EXPIRING":
    case "EXPIRING_SOON":
    case "PARTIALLY_PAID":
    case "PARTIALLY_RECEIVED":
    case "PARTIALLY_OCCUPIED":
    case "PARTIALLY_REFUNDED":
    case "PARTIALLY_DEDUCTED":
    case "MOVE_OUT_PENDING":
    case "ASSIGNED":
    case "IN_PROGRESS":
    case "UNCONFIRMED":
    case "RESCHEDULED":
      return "text-amber-700 dark:text-amber-400";
    case "OVERDUE":
    case "MAINTENANCE":
    case "UNDER_RENOVATION":
    case "CANCELLED":
    case "DECLINED":
    case "TERMINATED":
    case "REJECTED":
    case "DISPUTED":
    case "FAILED":
    case "REVERSED":
      return "text-rose-700 dark:text-rose-400";
    default:
      return "text-slate-600 dark:text-slate-400";
  }
}
