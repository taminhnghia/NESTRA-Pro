/**
 * NESTRA PRO V2.2 (SMP 12 — Phase 17)
 * Provider-independent Notification Template & Demo Outbox Queue Service.
 * Zero external emails/SMS sent in Functional Demo mode.
 */

export type NotificationChannel = "EMAIL" | "SMS" | "IN_APP" | "ZALO_OA";

export type NotificationTemplateCode =
  | "REGISTER_CONFIRM"
  | "PASSWORD_RESET"
  | "CONTRACT_CREATED"
  | "RENT_REMINDER"
  | "PAYMENT_CONFIRMED"
  | "MAINTENANCE_UPDATED"
  | "BROKER_LEAD_ASSIGNED"
  | "OWNER_SETTLEMENT_READY"
  | "BUILDING_ANNOUNCEMENT";

export interface NotificationOutboxItem {
  id: string;
  organizationId: string;
  channel: NotificationChannel;
  templateCode: NotificationTemplateCode;
  recipientMasked: string;
  subject: string;
  previewText: string;
  status: "PENDING" | "SENT" | "FAILED" | "DLQ";
  attempts: number;
  maxAttempts: number;
  idempotencyKey: string;
  mode: "DEMO_PREVIEW" | "LIVE_PROVIDER";
  createdAt: string;
}

const TEMPLATE_SUBJECTS: Record<NotificationTemplateCode, { vi: string; en: string }> = {
  REGISTER_CONFIRM: { vi: "Xác nhận đăng ký tài khoản NESTRA", en: "Confirm your NESTRA account" },
  PASSWORD_RESET: { vi: "Yêu cầu đặt lại mật khẩu", en: "Password reset request" },
  CONTRACT_CREATED: { vi: "Hợp đồng thuê mới đã sẵn sàng", en: "New rental contract ready" },
  RENT_REMINDER: { vi: "Nhắc hạn thanh toán tiền thuê phòng", en: "Rent payment reminder" },
  PAYMENT_CONFIRMED: { vi: "Xác nhận đã ghi nhận thanh toán", en: "Payment confirmation" },
  MAINTENANCE_UPDATED: { vi: "Cập nhật tiến độ yêu cầu sửa chữa", en: "Maintenance ticket updated" },
  BROKER_LEAD_ASSIGNED: { vi: "Khách hàng tiềm năng mới được giao", en: "New broker lead assigned" },
  OWNER_SETTLEMENT_READY: { vi: "Báo cáo quyết toán chủ sở hữu", en: "Owner settlement report ready" },
  BUILDING_ANNOUNCEMENT: { vi: "Thông báo mới từ ban quản lý tòa nhà", en: "Building announcement" },
};

export function maskRecipientContact(raw: string): string {
  const s = raw.trim();
  if (!s) return "***";
  if (s.includes("@")) {
    const [local, domain] = s.split("@");
    const prefix = local.slice(0, Math.min(2, local.length));
    return `${prefix}***@${domain}`;
  }
  if (s.length <= 4) return "***";
  return `${s.slice(0, 2)}****${s.slice(-2)}`;
}

export function buildDemoOutboxItem(input: {
  organizationId: string;
  channel: NotificationChannel;
  templateCode: NotificationTemplateCode;
  recipient: string;
  language?: "vi" | "en";
  previewText: string;
  idempotencyKey: string;
}): NotificationOutboxItem {
  const lang = input.language || "vi";
  return {
    id: `notif-${input.idempotencyKey}`,
    organizationId: input.organizationId,
    channel: input.channel,
    templateCode: input.templateCode,
    recipientMasked: maskRecipientContact(input.recipient),
    subject: TEMPLATE_SUBJECTS[input.templateCode][lang],
    previewText: input.previewText.slice(0, 240),
    status: "PENDING",
    attempts: 0,
    maxAttempts: 3,
    idempotencyKey: input.idempotencyKey,
    mode: "DEMO_PREVIEW",
    createdAt: new Date().toISOString(),
  };
}

export function nextRetryStatus(item: NotificationOutboxItem): NotificationOutboxItem {
  const nextAttempts = item.attempts + 1;
  return {
    ...item,
    attempts: nextAttempts,
    status: nextAttempts >= item.maxAttempts ? "DLQ" : "FAILED",
  };
}
