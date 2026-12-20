import {
  AccessGrantRecord,
  AutomationRuleFoundation,
  ContainerLedgerRecord,
  IoTDeviceRecord,
  StoreProductRecord,
  VehicleRegistrationRecord,
} from "@/src/types/domain";

/**
 * Group F — Future Module Foundation Services (Safe Demo / Architecture Ready).
 *
 * HARD SAFETY RULES:
 * 1. Smart Access MUST NEVER auto-lock doors or shut off utilities for unpaid invoices/debt.
 * 2. Camera Registry MUST NEVER store camera passwords, private-room feeds, or fake live streams.
 * 3. No raw biometrics (fingerprint/face templates) stored anywhere — opaque credentialRef only.
 * 4. All hardware/device integrations are marked ARCHITECTURE_ONLY / DEMO.
 */
export const FutureFoundationService = {
  /**
   * F01 — Evaluates if an access revocation request is permitted.
   * Blocks any debt/overdue-invoice motivated lockout!
   */
  canRevokeAccessGrant(reason: "LEASE_ENDED" | "LOST_CREDENTIAL" | "SECURITY_INCIDENT" | "DEBT_OVERDUE"): {
    allowed: boolean;
    error?: string;
  } {
    if (reason === "DEBT_OVERDUE") {
      return {
        allowed: false,
        error: "Chính sách an toàn: Không bao giờ tự động khóa cửa hoặc cắt điện/nước vì lý do công nợ quá hạn.",
      };
    }
    return { allowed: true };
  },

  /**
   * F02 — Returns camera registry entries safely stripped of any sensitive fields.
   */
  getSafeCameraEntries(devices: IoTDeviceRecord[]) {
    return devices
      .filter((d) => d.category === "CAMERA" && d.zone !== "ROOM")
      .map((d) => ({
        id: d.id,
        deviceCode: d.deviceCode,
        name: d.name,
        zone: d.zone,
        status: d.status,
        streamStatus: "NOT_CONFIGURED" as const,
      }));
  },

  /**
   * F06 — Returnable container balance = delivered - returned.
   */
  computeOutstandingContainers(ledger: ContainerLedgerRecord) {
    const outstanding = Math.max(0, ledger.deliveredCount - ledger.returnedCount);
    return {
      ...ledger,
      outstandingCount: outstanding,
    };
  },

  /**
   * F05 — Product margin summary (without double-counting revenue + gross profit).
   */
  summarizeStoreInventory(products: StoreProductRecord[]) {
    const totalSku = products.length;
    const totalStockValueCost = products.reduce((s, p) => s + p.stockQty * p.costPrice, 0);
    const totalStockValueSale = products.reduce((s, p) => s + p.stockQty * p.salePrice, 0);
    const lowStock = products.filter((p) => p.stockQty <= 5);
    return { totalSku, totalStockValueCost, totalStockValueSale, lowStockCount: lowStock.length };
  },

  /**
   * F03 — Parking vehicle summary.
   */
  summarizeParking(vehicles: VehicleRegistrationRecord[]) {
    const active = vehicles.filter((v) => v.status === "ACTIVE");
    const monthlyParkingRevenue = active.reduce((s, v) => s + v.monthlyFee, 0);
    return { activeCount: active.length, monthlyParkingRevenue };
  },

  /**
   * F07 — Prevents duplicate charges when unifying Room + Utilities + Services + Products onto one billing run.
   */
  dedupeUnifiedCharges<T extends { sourceKey: string; amount: number }>(charges: T[]): T[] {
    const seen = new Set<string>();
    const unique: T[] = [];
    for (const c of charges) {
      if (seen.has(c.sourceKey)) continue;
      seen.add(c.sourceKey);
      unique.push(c);
    }
    return unique;
  },

  getDefaultAutomationTemplates(organizationId: string): AutomationRuleFoundation[] {
    return [
      { id: `auto-ml-exp-${organizationId}`, organizationId, trigger: "master_lease.expiring", action: "CREATE_NOTIFICATION", enabled: true, requiresApproval: true },
      { id: `auto-ml-due-${organizationId}`, organizationId, trigger: "master_lease.payment_due", action: "CREATE_DRAFT_PAYABLE", enabled: true, requiresApproval: true },
      { id: `auto-lead-dup-${organizationId}`, organizationId, trigger: "broker.lead_duplicate", action: "SUGGEST_REVIEW", enabled: true, requiresApproval: true },
      { id: `auto-comm-elig-${organizationId}`, organizationId, trigger: "commission.eligible", action: "CREATE_DRAFT_PAYABLE", enabled: true, requiresApproval: true },
      { id: `auto-ap-over-${organizationId}`, organizationId, trigger: "payable.overdue", action: "CREATE_NOTIFICATION", enabled: true, requiresApproval: true },
      { id: `auto-util-rec-${organizationId}`, organizationId, trigger: "utility.reconciliation_alert", action: "CREATE_TASK", enabled: true, requiresApproval: true },
      { id: `auto-cf-short-${organizationId}`, organizationId, trigger: "cashflow.shortfall", action: "CREATE_NOTIFICATION", enabled: true, requiresApproval: true },
      { id: `auto-inv-low-${organizationId}`, organizationId, trigger: "inventory.low_stock", action: "CREATE_TASK", enabled: false, requiresApproval: true },
      { id: `auto-cont-out-${organizationId}`, organizationId, trigger: "container.outstanding", action: "CREATE_NOTIFICATION", enabled: false, requiresApproval: true },
    ];
  },

  describeAccessGrants(grants: AccessGrantRecord[]) {
    return {
      activeCount: grants.filter((g) => g.status === "ACTIVE").length,
      pendingCount: grants.filter((g) => g.status === "PENDING_ENROLLMENT").length,
      revokedCount: grants.filter((g) => g.status === "REVOKED").length,
    };
  },
};
