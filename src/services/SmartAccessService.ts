import type {
  AccessGrantRecord,
  CameraDeviceRecord,
  Contract,
  IoTDeviceRecord,
  ParkingLogRecord,
  VehicleRegistrationRecord,
} from "@/src/types/domain";

/**
 * V2.5 — Smart Access, Common-Area Cameras & Parking Simulator.
 * SAFETY GUARDRAILS:
 *  - Simulator mode ONLY (never controls real hardware locks or cameras).
 *  - Stores opaque vendor credential references only — NEVER raw biometrics.
 *  - NEVER automatically locks out tenants because of unpaid debt!
 *  - Cameras restricted to common areas only (no private room cameras, no facial recognition).
 */
export const SmartAccessService = {
  /**
   * Revokes an access grant ONLY after contract/authority verification (NEVER for debt!).
   */
  revokeAccessGrant(input: {
    grant: AccessGrantRecord;
    reason: "CONTRACT_ENDED" | "LOST_CREDENTIAL" | "SECURITY_INCIDENT" | "TENANT_REQUEST";
    activeContract?: Contract | null;
    authorizedBy: string;
  }): { ok: boolean; updated?: AccessGrantRecord; error?: string } {
    const rawReason = String(input.reason || "");
    if (/debt|unpaid|overdue|nợ/i.test(rawReason)) {
      return {
        ok: false,
        error: "Chính sách an toàn cấm tự động khóa cửa hoặc thu hồi quyền ra vào vì công nợ.",
      };
    }
    if (
      input.reason === "CONTRACT_ENDED" &&
      input.activeContract &&
      ["ACTIVE", "CHECKED_IN"].includes(input.activeContract.status)
    ) {
      return {
        ok: false,
        error: "Hợp đồng đang còn hiệu lực — không thể thu hồi quyền ra vào theo lý do hết hợp đồng.",
      };
    }
    if (!input.authorizedBy.trim()) {
      return { ok: false, error: "Cần xác nhận thẩm quyền trước khi thu hồi quyền ra vào." };
    }
    return {
      ok: true,
      updated: {
        ...input.grant,
        status: input.reason === "LOST_CREDENTIAL" ? "LOST_CREDENTIAL" : "REVOKED",
        validTo: new Date().toISOString().slice(0, 10),
      },
    };
  },

  validateCameraRegistration(camera: Pick<CameraDeviceRecord, "locationLabel" | "cameraCode">): {
    ok: boolean;
    error?: string;
  } {
    const loc = (camera.locationLabel || "").toLowerCase();
    if (/phòng ngủ|bedroom|toilet|wc|bathroom|bên trong phòng/.test(loc)) {
      return {
        ok: false,
        error: "Chính sách quyền riêng tư nghiêm cấm gắn camera trong không gian riêng tư của khách thuê.",
      };
    }
    if (!camera.cameraCode.trim()) {
      return { ok: false, error: "Thiếu mã camera." };
    }
    return { ok: true };
  },

  computeMonthlyParkingFeeForRoom(vehicles: VehicleRegistrationRecord[], roomId: string): number {
    return Math.round(
      vehicles
        .filter((v) => v.roomId === roomId && v.status === "ACTIVE")
        .reduce((s, v) => s + Math.max(0, v.monthlyFee), 0)
    );
  },

  summarizeFleet(
    devices: IoTDeviceRecord[],
    cameras: CameraDeviceRecord[],
    vehicles: VehicleRegistrationRecord[],
    logs: ParkingLogRecord[]
  ) {
    return {
      totalLocks: devices.filter((d) => ["SMART_LOCK", "RFID_READER", "KEYPAD"].includes(d.category)).length,
      onlineDevices: devices.filter((d) => d.status === "ONLINE" || d.status === "DEMO").length,
      camerasOnline: cameras.filter((c) => c.status === "ONLINE" || c.status === "DEMO").length,
      activeVehicles: vehicles.filter((v) => v.status === "ACTIVE").length,
      monthlyParkingRevenue: vehicles
        .filter((v) => v.status === "ACTIVE")
        .reduce((s, v) => s + v.monthlyFee, 0),
      recentParkingEvents: logs.slice(0, 10).length,
    };
  },

  generateDemoVisitorQRCode(visitorName: string, validDate: string): string {
    const seed = `${visitorName}-${validDate}-${Math.random().toString(36).slice(2, 8)}`;
    return `NESTRA-VIS-DEMO-${btoa(unescape(encodeURIComponent(seed))).replace(/[^A-Za-z0-9]/g, "").slice(0, 12).toUpperCase()}`;
  },
};
