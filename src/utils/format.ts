export function formatVND(amount: number | null | undefined, compact = false): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) {
    return "Chưa rõ";
  }
  if (compact) {
    if (Math.abs(amount) >= 1_000_000_000) {
      return `${(amount / 1_000_000_000).toFixed(2).replace(/\.00$/, "")} tỷ`;
    }
    if (Math.abs(amount) >= 1_000_000) {
      const m = amount / 1_000_000;
      return `${m % 1 === 0 ? m.toFixed(0) : m.toFixed(1).replace(/\.0$/, "")} tr`;
    }
    if (Math.abs(amount) >= 1_000) {
      return `${Math.round(amount / 1_000)}k`;
    }
  }
  return `${Math.round(amount).toLocaleString("vi-VN")} đ`;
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

export function formatRelativeTimeVi(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const diffHours = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60)));
  if (diffHours < 1) return "Vừa xác nhận";
  if (diffHours < 24) return `${diffHours} giờ trước`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return "Hôm qua";
  if (diffDays <= 7) return `${diffDays} ngày trước`;
  return formatDateVN(isoDate);
}

export function hoursSince(isoDate: string): number {
  return Math.max(0, (Date.now() - new Date(isoDate).getTime()) / (1000 * 60 * 60));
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

export function getStatusLabelVi(status: string): string {
  const map: Record<string, string> = {
    AVAILABLE: "Còn trống",
    AVAILABLE_SOON: "Sắp trống",
    RESERVED: "Đang giữ chỗ",
    OCCUPIED: "Đang thuê",
    MAINTENANCE: "Bảo trì",
    INACTIVE: "Tạm ẩn",
    UNCONFIRMED: "Cần xác nhận lại",
    PENDING: "Chờ xác nhận",
    CONFIRMED: "Đã xác nhận",
    RESCHEDULED: "Đã đổi lịch",
    CANCELLED: "Đã hủy",
    COMPLETED: "Hoàn tất",
    NO_SHOW: "Vắng mặt",
    DECLINED: "Từ chối",
    DRAFT: "Bản nháp",
    PENDING_REVIEW: "Chờ duyệt",
    PENDING_SIGNATURE: "Chờ ký",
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
    REFUNDED: "Đã hoàn tiền",
    OPEN: "Mới mở",
    ASSIGNED: "Đã phân công",
    IN_PROGRESS: "Đang xử lý",
    WAITING_PARTS: "Chờ vật tư",
    RESOLVED: "Đã xử lý",
    CLOSED: "Đã đóng",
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
      return "text-[#007F64] dark:text-emerald-400";
    case "AVAILABLE_SOON":
    case "RESERVED":
    case "PENDING":
    case "EXPIRING_SOON":
    case "PARTIALLY_PAID":
    case "ASSIGNED":
    case "IN_PROGRESS":
    case "UNCONFIRMED":
    case "RESCHEDULED":
      return "text-amber-700 dark:text-amber-400";
    case "OVERDUE":
    case "MAINTENANCE":
    case "CANCELLED":
    case "DECLINED":
    case "TERMINATED":
    case "REJECTED":
      return "text-rose-700 dark:text-rose-400";
    default:
      return "text-slate-600 dark:text-slate-400";
  }
}
