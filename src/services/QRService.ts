import QRCode from "qrcode";
import {
  AppStateData,
  DemoAccount,
  QRCodeRecord,
  QRCodeType,
  QRResolutionEvent,
} from "@/src/types/domain";
import { PermissionService } from "./PermissionService";

const PUBLIC_QR_TYPES = new Set<QRCodeType>(["BUILDING", "ROOM", "BOOKING", "BROKER_REFERRAL", "PRODUCT"]);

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
  BROKER_REFERRAL: "QR Giới thiệu môi giới",
  PRODUCT: "QR Sản phẩm / NESTRA MART",
};

/**
 * A04 — Cryptographically strong opaque token generator using Web Crypto CSPRNG.
 * NEVER uses Math.random() for security-relevant QR tokens.
 */
function generateSecureToken(prefix: string, byteLength = 16): string {
  const bytes = new Uint8Array(byteLength);
  if (typeof globalThis.crypto !== "undefined" && typeof globalThis.crypto.getRandomValues === "function") {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    throw new Error("Secure CSPRNG (crypto.getRandomValues) is unavailable.");
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `nq-${prefix}-${hex}`;
}

export interface QRResolutionResult {
  ok: boolean;
  outcome: QRResolutionEvent["outcome"];
  record?: QRCodeRecord;
  targetType?: QRCodeType;
  targetPath?: string;
  targetSummary?: {
    title: string;
    subtitle: string;
    badge?: string;
    amount?: number;
    status?: string;
    isPublic: boolean;
  };
  error?: string;
}

export const QRService = {
  isPublicType(type: QRCodeType): boolean {
    return PUBLIC_QR_TYPES.has(type);
  },

  /**
   * A04 — Generates a safe canonical /qr/:token URL using opaque CSPRNG tokens ONLY.
   * NEVER embeds personal info, balances, contracts, or API keys directly in QR payloads.
   */
  buildSafePayloadUrl(record: QRCodeRecord, origin?: string): string {
    const base = origin || (typeof window !== "undefined" ? window.location.origin : "https://nestra.vn");
    return `${base}/qr/${encodeURIComponent(record.codeToken)}`;
  },

  createRecord(input: {
    organizationId: string;
    type: QRCodeType;
    targetId: string;
    targetLabel: string;
    expiresDays?: number;
  }): QRCodeRecord {
    const prefix = input.type.toLowerCase().replace(/[^a-z]/g, "").slice(0, 4) || "code";
    const token = generateSecureToken(prefix, 12);
    const now = new Date();
    const expiresAt = input.expiresDays
      ? new Date(now.getTime() + input.expiresDays * 86400_000).toISOString()
      : undefined;
    return {
      id: `qr-${Date.now()}-${generateSecureToken("id", 4).slice(-8)}`,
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

  regenerateToken(record: QRCodeRecord): QRCodeRecord {
    const prefix = record.type.toLowerCase().replace(/[^a-z]/g, "").slice(0, 4) || "code";
    return {
      ...record,
      codeToken: generateSecureToken(prefix, 12),
      revoked: false,
      createdAt: new Date().toISOString(),
    };
  },

  revokeToken(record: QRCodeRecord): QRCodeRecord {
    return { ...record, revoked: true };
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

  /**
   * A04 — Canonical QR Resolver for /qr/:token (supports both public & authenticated private QRs).
   */
  resolveToken(token: string, state: AppStateData, account?: DemoAccount): QRResolutionResult {
    const clean = token.trim();
    const record = (state.qrCodes || []).find((q) => q.codeToken === clean);
    if (!record) {
      return { ok: false, outcome: "NOT_FOUND", error: "Mã QR không tồn tại hoặc đã bị xóa." };
    }
    if (record.revoked) {
      return { ok: false, outcome: "DENIED_REVOKED", record, error: "Mã QR này đã bị thu hồi." };
    }
    if (record.expiresAt && record.expiresAt < new Date().toISOString()) {
      return { ok: false, outcome: "DENIED_EXPIRED", record, error: "Mã QR này đã hết hạn hiệu lực." };
    }

    const canAccessOrg = account
      ? PermissionService.isGlobalAdmin(account) ||
        PermissionService.canAccessOrganization(account, record.organizationId, state.organizationMemberships || [])
      : false;
    const isLinkedTenant = Boolean(
      account?.role === "tenant" &&
        account.tenantId &&
        ((record.type === "CONTRACT" &&
          state.contracts.some((c) => c.id === record.targetId && c.tenantId === account.tenantId)) ||
          (record.type === "INVOICE" &&
            state.invoices.some((i) => i.id === record.targetId && i.tenantId === account.tenantId)))
    );

    if (!record.isPublic && !canAccessOrg && !isLinkedTenant) {
      return {
        ok: false,
        outcome: "DENIED_AUTH",
        record,
        error: "Mã QR nội bộ/riêng tư yêu cầu đăng nhập đúng quyền tổ chức hoặc khách thuê liên quan.",
      };
    }

    let targetPath = "/";
    let targetSummary: QRResolutionResult["targetSummary"] = {
      title: record.targetLabel,
      subtitle: QR_TYPE_LABELS_VI[record.type],
      isPublic: record.isPublic,
    };

    switch (record.type) {
      case "ROOM": {
        const listing = state.listings.find((l) => l.roomId === record.targetId);
        const room = state.rooms.find((r) => r.id === record.targetId);
        targetPath = listing ? `/phong/${listing.slug}` : "/tim-kiem";
        targetSummary = {
          title: listing?.title || room?.code || record.targetLabel,
          subtitle: listing ? `${listing.ward}, ${listing.city}` : "Thông tin phòng công khai",
          badge: room?.status || listing?.status,
          amount: room?.baseRent || listing?.baseRent,
          isPublic: true,
        };
        break;
      }
      case "BUILDING": {
        const b = state.buildings.find((x) => x.id === record.targetId);
        targetPath = b ? `/tim-kiem?q=${encodeURIComponent(b.name)}` : "/tim-kiem";
        targetSummary = {
          title: b?.name || record.targetLabel,
          subtitle: b ? `${b.streetAddress}, ${b.city}` : "Tòa nhà công khai",
          isPublic: true,
        };
        break;
      }
      case "BOOKING":
        targetPath = "/host/bookings";
        break;
      case "BROKER_REFERRAL": {
        const broker = (state.brokers || []).find((b) => b.id === record.targetId || b.referralCode === record.targetId);
        targetPath = broker ? `/tim-kiem?ref=${encodeURIComponent(broker.referralCode)}` : "/tim-kiem";
        targetSummary = {
          title: broker ? `Giới thiệu bởi ${broker.fullName}` : record.targetLabel,
          subtitle: broker ? `Mã giới thiệu: ${broker.referralCode}` : "Liên kết môi giới công khai",
          badge: "REFERRAL",
          isPublic: true,
        };
        break;
      }
      case "PRODUCT": {
        const prod = (state.storeProducts || []).find((p) => p.id === record.targetId || p.sku === record.targetId);
        targetPath = "/host/foundation";
        targetSummary = {
          title: prod?.name || record.targetLabel,
          subtitle: prod ? `SKU: ${prod.sku} · Tồn kho: ${prod.stockQty}` : "Sản phẩm NESTRA MART",
          amount: prod?.salePrice,
          isPublic: true,
        };
        break;
      }
      case "CONTRACT": {
        const ctr = state.contracts.find((c) => c.id === record.targetId);
        targetPath = isLinkedTenant ? "/tenant/contracts" : "/host/contracts";
        targetSummary = {
          title: ctr ? `Hợp đồng ${ctr.code}` : record.targetLabel,
          subtitle: ctr ? `Hiệu lực: ${ctr.startDate} → ${ctr.endDate}` : "QR Hợp đồng bảo mật",
          amount: ctr?.monthlyRent,
          status: ctr?.status,
          isPublic: false,
        };
        break;
      }
      case "INVOICE": {
        const inv = state.invoices.find((i) => i.id === record.targetId);
        targetPath = isLinkedTenant ? "/tenant/invoices" : "/host/invoices";
        targetSummary = {
          title: inv ? `Hóa đơn ${inv.code}` : record.targetLabel,
          subtitle: inv ? `Kỳ ${inv.period} · Hạn ${inv.dueDate}` : "QR Hóa đơn bảo mật",
          amount: inv?.totalAmount,
          status: inv?.status,
          isPublic: false,
        };
        break;
      }
      case "METER":
        targetPath = "/host/utilities/quick-entry";
        break;
      case "ASSET":
        targetPath = "/host/assets";
        break;
      case "MAINTENANCE":
        targetPath = "/host/maintenance";
        break;
      case "HANDOVER":
        targetPath = "/host/handovers";
        break;
      case "TENANT_INVITE":
        targetPath = "/tenant/dashboard";
        break;
    }

    return {
      ok: true,
      outcome: "RESOLVED",
      record,
      targetType: record.type,
      targetPath,
      targetSummary,
    };
  },

  recordScan(
    result: QRResolutionResult,
    sourcePath: string,
    actorId?: string
  ): QRResolutionEvent {
    return {
      id: `qre-${Date.now()}-${generateSecureToken("ev", 3).slice(-6)}`,
      qrId: result.record?.id || "unknown",
      codeToken: result.record?.codeToken || "unknown",
      organizationId: result.record?.organizationId || "global",
      outcome: result.outcome,
      actorId,
      scannedAt: new Date().toISOString(),
      sourcePath,
    };
  },
};
