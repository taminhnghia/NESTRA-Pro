import QRCode from "qrcode";
import { QRCodeRecord, QRCodeType } from "@/src/types/domain";

const PUBLIC_QR_TYPES = new Set<QRCodeType>(["BUILDING", "ROOM", "BOOKING"]);

export const QR_TYPE_LABELS_VI: Record<QRCodeType, string> = {
  BUILDING: "QR Tòa nhà",
  ROOM: "QR Phòng (công khai)",
  TENANT_INVITE: "QR Mời người thuê",
  CONTRACT: "QR Hợp đồng (riêng tư)",
  INVOICE: "QR Hóa đơn (riêng tư)",
  METER: "QR Công tơ điện/nước",
  ASSET: "QR Tài sản",
  MAINTENANCE: "QR Báo bảo trì",
  BOOKING: "QR Đặt lịch xem",
  HANDOVER: "QR Biên bản bàn giao",
};

export const QRService = {
  isPublicType(type: QRCodeType): boolean {
    return PUBLIC_QR_TYPES.has(type);
  },

  /**
   * Generates a safe QR payload URL using opaque tokens ONLY.
   * NEVER embeds personal info, balances, contracts, or API keys directly in QR payloads.
   */
  buildSafePayloadUrl(record: QRCodeRecord, origin?: string): string {
    const base = origin || (typeof window !== "undefined" ? window.location.origin : "https://nestra.vn");
    if (record.isPublic) {
      if (record.type === "ROOM") return `${base}/tim-kiem?qr=${encodeURIComponent(record.codeToken)}`;
      if (record.type === "BUILDING") return `${base}/tim-kiem?buildingQr=${encodeURIComponent(record.codeToken)}`;
      return `${base}/tim-kiem?bookingQr=${encodeURIComponent(record.codeToken)}`;
    }
    return `${base}/host/qr?token=${encodeURIComponent(record.codeToken)}`;
  },

  createRecord(input: {
    organizationId: string;
    type: QRCodeType;
    targetId: string;
    targetLabel: string;
    expiresDays?: number;
  }): QRCodeRecord {
    const token = `nq-${input.type.toLowerCase().slice(0, 3)}-${Math.random().toString(36).slice(2, 10)}`;
    const now = new Date();
    const expiresAt = input.expiresDays
      ? new Date(now.getTime() + input.expiresDays * 86400_000).toISOString()
      : undefined;
    return {
      id: `qr-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      organizationId: input.organizationId,
      type: input.type,
      targetId: input.targetId,
      targetLabel: input.targetLabel,
      isPublic: this.isPublicType(input.type),
      codeToken: token,
      expiresAt,
      revoked: false,
      createdAt: now.toISOString(),
    };
  },

  async toSvgString(payload: string, width = 180): Promise<string> {
    return QRCode.toString(payload, {
      type: "svg",
      width,
      margin: 1,
      color: { dark: "#102A43", light: "#FFFFFF" },
    });
  },

  async toPngDataUrl(payload: string, width = 240): Promise<string> {
    return QRCode.toDataURL(payload, {
      width,
      margin: 1,
      color: { dark: "#102A43", light: "#FFFFFF" },
    });
  },

  validateAccess(record: QRCodeRecord | undefined, hasHostPermission: boolean): { ok: boolean; error?: string } {
    if (!record) return { ok: false, error: "Mã QR không tồn tại." };
    if (record.revoked) return { ok: false, error: "Mã QR này đã bị thu hồi." };
    if (record.expiresAt && record.expiresAt < new Date().toISOString()) {
      return { ok: false, error: "Mã QR đã hết hạn." };
    }
    if (!record.isPublic && !hasHostPermission) {
      return { ok: false, error: "QR riêng tư yêu cầu quyền truy cập hợp lệ." };
    }
    return { ok: true };
  },
};
