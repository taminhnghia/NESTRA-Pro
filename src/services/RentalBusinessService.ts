import {
  Building,
  Contract,
  ExpenseRecord,
  Invoice,
  ManagementAgreement,
  MasterLeaseContract,
  MasterLeasePaymentSchedule,
  MasterPaymentFrequency,
  OwnerDepositRecord,
  OwnerDepositTransaction,
  PaymentRecord,
  PropertyInvestment,
  PropertyOwner,
  PropertyRecord,
  RevenueSharingRule,
  Room,
  SubleasePermission,
} from "@/src/types/domain";
import { safeNumber } from "@/src/utils/format";

function addMonthsClamped(isoDate: string, monthsToAdd: number, targetDay?: number): string {
  const [y, m, d] = isoDate.slice(0, 10).split("-").map(Number);
  const totalMonths = y * 12 + (m - 1) + monthsToAdd;
  const ny = Math.floor(totalMonths / 12);
  const nm = (totalMonths % 12) + 1;
  const lastDay = new Date(Date.UTC(ny, nm, 0)).getUTCDate();
  const nd = Math.min(targetDay ?? d, lastDay);
  return `${ny}-${String(nm).padStart(2, "0")}-${String(nd).padStart(2, "0")}`;
}

function monthsBetween(startIso: string, endIso: string): number {
  const [sy, sm] = startIso.slice(0, 7).split("-").map(Number);
  const [ey, em] = endIso.slice(0, 7).split("-").map(Number);
  return Math.max(1, (ey - sy) * 12 + (em - sm));
}

function frequencyStepMonths(freq: MasterPaymentFrequency): number {
  switch (freq) {
    case "MONTHLY":
      return 1;
    case "BIMONTHLY":
      return 2;
    case "QUARTERLY":
      return 3;
    case "SEMI_ANNUAL":
      return 6;
    case "ANNUAL":
      return 12;
  }
}

export const RentalBusinessService = {
  /**
   * B04 — Generates Master Lease payment schedule supporting MONTHLY..ANNUAL,
   * rent-free months, and annual/periodic PERCENT or FIXED escalation.
   */
  generateMasterLeaseSchedule(lease: MasterLeaseContract, existingSchedules: MasterLeasePaymentSchedule[] = []): MasterLeasePaymentSchedule[] {
    const step = frequencyStepMonths(lease.paymentFrequency);
    const totalMonths = monthsBetween(lease.startDate, lease.endDate);
    const existingKeys = new Set(
      existingSchedules
        .filter((s) => s.masterLeaseId === lease.id)
        .map((s) => `${s.masterLeaseId}:${s.periodStart}`)
    );

    const schedules: MasterLeasePaymentSchedule[] = [];
    for (let m = 0; m < totalMonths; m += step) {
      const periodStart = addMonthsClamped(lease.startDate, m);
      if (periodStart >= lease.endDate) break;
      if (existingKeys.has(`${lease.id}:${periodStart}`)) continue;

      const rawEnd = addMonthsClamped(lease.startDate, Math.min(m + step, totalMonths));
      const periodEnd = rawEnd > lease.endDate ? lease.endDate : rawEnd;
      const dueDate = addMonthsClamped(periodStart, 0, lease.paymentDueDay);
      const monthsInPeriod = Math.min(step, totalMonths - m);

      let periodBase = 0;
      let periodEscalation = 0;
      let periodRentFree = 0;

      for (let k = 0; k < monthsInPeriod; k++) {
        const monthIndex = m + k; // 0-based
        const base = lease.baseMonthlyRent;
        let escalated = base;
        if (lease.escalation && lease.escalation.afterMonths > 0 && monthIndex >= lease.escalation.afterMonths) {
          const steps = Math.floor(monthIndex / lease.escalation.afterMonths);
          if (lease.escalation.type === "PERCENT") {
            escalated = Math.round(base * Math.pow(1 + lease.escalation.value / 100, steps));
          } else {
            escalated = Math.round(base + lease.escalation.value * steps);
          }
        }
        periodBase += base;
        periodEscalation += escalated - base;
        if (monthIndex < lease.rentFreeMonths) {
          periodRentFree -= escalated;
        }
      }

      const totalPayable = Math.max(0, Math.round(periodBase + periodEscalation + periodRentFree));
      schedules.push({
        id: `mls-${lease.id}-${m}`,
        masterLeaseId: lease.id,
        organizationId: lease.organizationId,
        ownerId: lease.ownerId,
        propertyId: lease.propertyId,
        periodStart,
        periodEnd,
        dueDate,
        baseRent: Math.round(periodBase),
        escalationAdjustment: Math.round(periodEscalation),
        rentFreeAdjustment: Math.round(periodRentFree),
        otherCharges: 0,
        totalPayable,
        paidAmount: 0,
        remainingAmount: totalPayable,
        status: totalPayable === 0 ? "PAID" : "UPCOMING",
      });
    }

    return schedules;
  },

  /**
   * B05 — Validates Sublease Rights before creating/publishing a sublease contract.
   * Blocks unauthorized subleasing and sublease end dates extending past Master Lease expiration.
   */
  validateSubleaseRight(input: {
    propertyId: string;
    proposedEndDate: string;
    rentalType?: string;
    masterLeases: MasterLeaseContract[];
    subleasePermissions: SubleasePermission[];
    currentActiveSubleasesCount?: number;
  }): { allowed: boolean; reason?: string; warning?: string } {
    const activeMaster = input.masterLeases.find(
      (ml) => ml.propertyId === input.propertyId && ["ACTIVE", "SIGNED", "EXPIRING_SOON", "SCHEDULED"].includes(ml.status)
    );
    if (!activeMaster) {
      // Self-owned property without master lease
      return { allowed: true };
    }
    const perm = input.subleasePermissions.find((sp) => sp.masterLeaseId === activeMaster.id);
    if (!activeMaster.subleaseAllowed || (perm && (!perm.subleaseAllowed || perm.status !== "AUTHORIZED"))) {
      return {
        allowed: false,
        reason: "Bất động sản thuê tổng này CHƯA được chủ nhà cấp quyền cho thuê lại (subleaseBlocked).",
      };
    }
    if (input.proposedEndDate > activeMaster.endDate) {
      return {
        allowed: false,
        reason: `Ngày kết thúc hợp đồng khách (${input.proposedEndDate}) vượt quá hạn thuê tổng (${activeMaster.endDate}).`,
      };
    }
    if (perm && perm.maxCapacityUnits > 0 && (input.currentActiveSubleasesCount ?? 0) >= perm.maxCapacityUnits) {
      return {
        allowed: false,
        reason: `Đã đạt giới hạn tối đa ${perm.maxCapacityUnits} phòng/đơn vị được phép cho thuê lại.`,
      };
    }
    if (perm && input.rentalType && perm.allowedRentalTypes.length > 0 && !perm.allowedRentalTypes.includes(input.rentalType)) {
      return {
        allowed: false,
        warning: `Loại hình "${input.rentalType}" chưa có trong danh mục sublease cho phép (${perm.allowedRentalTypes.join(", ")}).`,
      };
    }
    return { allowed: true };
  },

  /**
   * B06 — Computes Owner Deposit balance (STRICTLY separated from tenant deposits!).
   */
  computeOwnerDepositLedger(record: OwnerDepositRecord) {
    let paid = 0;
    let recovered = 0;
    let deducted = 0;
    if (record.transactions.length > 0) {
      for (const tx of record.transactions) {
        const amt = Math.max(0, safeNumber(tx.amount, 0));
        if (tx.type === "PAYMENT" || tx.type === "ADDITIONAL_PAYMENT") paid += amt;
        if (tx.type === "RECOVERY") recovered += amt;
        if (tx.type === "DEDUCTION") deducted += amt;
        if (tx.type === "REVERSAL") paid = Math.max(0, paid - amt);
      }
    } else {
      paid = Math.max(0, record.paidAmount);
      recovered = Math.max(0, record.refundedAmount);
      deducted = Math.max(0, record.deductedAmount);
    }
    const recoverableBalance = Math.max(0, Math.round(paid - recovered - deducted));
    const outstandingToPay = Math.max(0, Math.round(record.requiredAmount - paid));
    return { paid: Math.round(paid), recovered: Math.round(recovered), deducted: Math.round(deducted), recoverableBalance, outstandingToPay };
  },

  applyOwnerDepositTx(
    record: OwnerDepositRecord,
    txInput: {
      type: OwnerDepositTransaction["type"];
      amount: number;
      reason: string;
      performedBy: string;
      referenceCode?: string;
    }
  ): { ok: boolean; record?: OwnerDepositRecord; error?: string } {
    const amount = safeNumber(txInput.amount, NaN);
    if (!Number.isFinite(amount) || amount <= 0) {
      return { ok: false, error: "Số tiền giao dịch cọc chủ nhà phải lớn hơn 0." };
    }
    const current = this.computeOwnerDepositLedger(record);
    if ((txInput.type === "RECOVERY" || txInput.type === "DEDUCTION") && amount > current.recoverableBalance) {
      return { ok: false, error: "Số tiền hoàn/khấu trừ vượt quá số dư cọc đang đặt cho chủ nhà." };
    }
    const tx: OwnerDepositTransaction = {
      id: `odtx-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      ownerDepositId: record.id,
      type: txInput.type,
      amount: Math.round(amount),
      reason: txInput.reason,
      referenceCode: txInput.referenceCode || `OD-${Date.now().toString().slice(-6)}`,
      performedBy: txInput.performedBy,
      createdAt: new Date().toISOString(),
    };
    const nextBase: OwnerDepositRecord = {
      ...record,
      transactions: [tx, ...record.transactions],
    };
    const next = this.computeOwnerDepositLedger(nextBase);
    return {
      ok: true,
      record: {
        ...nextBase,
        paidAmount: next.paid,
        refundedAmount: next.recovered,
        deductedAmount: next.deducted,
        status:
          next.recoverableBalance === 0 && next.paid > 0
            ? "RECOVERED"
            : next.paid >= record.requiredAmount
              ? "PAID"
              : next.paid > 0
                ? "PARTIALLY_PAID"
                : "PENDING",
      },
    };
  },

  /**
   * B08 — Calculates Management Fee according to ManagementAgreement.
   */
  calculateManagementFee(
    agreement: ManagementAgreement,
    metrics: { grossRevenue: number; netCollected: number; occupiedRooms: number }
  ): number {
    switch (agreement.feeMethod) {
      case "FIXED_MANAGEMENT_FEE":
      case "PER_PROPERTY":
        return Math.round(agreement.fixedFeeAmount || 0);
      case "PERCENTAGE_OF_REVENUE":
        return Math.round((metrics.grossRevenue * (agreement.percentageRate || 0)) / 100);
      case "PERCENTAGE_OF_COLLECTIONS":
        return Math.round((metrics.netCollected * (agreement.percentageRate || 0)) / 100);
      case "PER_OCCUPIED_ROOM":
        return Math.round(metrics.occupiedRooms * (agreement.perRoomFee || 0));
      case "HYBRID":
        return Math.round(
          (agreement.fixedFeeAmount || 0) + (metrics.netCollected * (agreement.percentageRate || 0)) / 100
        );
    }
  },

  /**
   * B09 — Calculates Revenue Sharing payout.
   * STRICT RULE: Excludes tenant deposits & internal transfers from shareable revenue.
   */
  calculateRevenueShare(
    rule: RevenueSharingRule,
    input: {
      grossRentalRevenue: number; // Operating rental revenue ONLY (no deposits!)
      netCollectedRevenue: number; // Operating collections ONLY (no deposits!)
      eligibleOperatingExpenses: number;
    }
  ) {
    let basis = 0;
    if (rule.method === "GROSS_RENTAL_REVENUE") {
      basis = Math.max(0, input.grossRentalRevenue);
    } else if (rule.method === "NET_COLLECTED_REVENUE") {
      basis = Math.max(0, input.netCollectedRevenue);
    } else if (rule.method === "OPERATING_PROFIT") {
      basis = Math.max(0, input.netCollectedRevenue - (rule.deductEligibleExpenses ? input.eligibleOperatingExpenses : 0));
    } else if (rule.method === "FIXED_MIN_GUARANTEE") {
      basis = Math.max(0, input.netCollectedRevenue - (rule.deductEligibleExpenses ? input.eligibleOperatingExpenses : 0));
    } else {
      basis = Math.max(0, input.netCollectedRevenue - (rule.deductEligibleExpenses ? input.eligibleOperatingExpenses : 0));
    }

    let ownerPayout = Math.round((basis * rule.ownerSharePercent) / 100);
    if ((rule.method === "FIXED_MIN_GUARANTEE" || rule.method === "FIXED_PLUS_VARIABLE") && rule.minimumGuarantee) {
      ownerPayout = Math.max(ownerPayout, Math.round(rule.minimumGuarantee));
    }
    const operatorShare = Math.max(0, Math.round(basis - ownerPayout));
    return {
      shareableBasis: Math.round(basis),
      ownerPayout,
      operatorShare,
      depositsExcluded: true as const,
    };
  },

  /**
   * B10 — Summarizes Property Investments & simple linear depreciation.
   */
  summarizeInvestments(investments: PropertyInvestment[], propertyId?: string) {
    const filtered = propertyId ? investments.filter((i) => i.propertyId === propertyId) : investments;
    const totalBudget = filtered.reduce((s, i) => s + i.budgetAmount, 0);
    const totalActual = filtered.reduce((s, i) => s + i.actualCost, 0);
    const monthlyDepreciation = filtered.reduce(
      (s, i) => s + (i.usefulLifeMonths > 0 ? Math.round(i.actualCost / i.usefulLifeMonths) : 0),
      0
    );
    return {
      count: filtered.length,
      totalBudget: Math.round(totalBudget),
      totalActual: Math.round(totalActual),
      variance: Math.round(totalActual - totalBudget),
      monthlyDepreciation,
    };
  },

  /**
   * B11 — STRICT OWNER DATA ISOLATION SELECTOR.
   * NEVER exposes operator internal margins, broker commissions, other owners' data, or unmasked tenant PII.
   */
  getOwnerScopedView(input: {
    ownerId: string;
    owners: PropertyOwner[];
    properties: PropertyRecord[];
    buildings: Building[];
    rooms: Room[];
    contracts: Contract[];
    invoices: Invoice[];
    payments: PaymentRecord[];
    expenses: ExpenseRecord[];
    masterLeases: MasterLeaseContract[];
    masterLeaseSchedules: MasterLeasePaymentSchedule[];
    ownerDeposits: OwnerDepositRecord[];
    agreements: ManagementAgreement[];
    revenueSharingRules: RevenueSharingRule[];
  }) {
    const owner = input.owners.find((o) => o.id === input.ownerId);
    const ownedLeases = input.masterLeases.filter((ml) => ml.ownerId === input.ownerId);
    const ownedAgreements = input.agreements.filter((a) => a.ownerId === input.ownerId);
    const ownedShareRules = input.revenueSharingRules.filter((r) => r.ownerId === input.ownerId);
    const propIds = new Set<string>([
      ...ownedLeases.map((ml) => ml.propertyId),
      ...ownedAgreements.map((a) => a.propertyId),
      ...ownedShareRules.map((r) => r.propertyId),
    ]);

    const properties = input.properties.filter((p) => propIds.has(p.id));
    const buildings = input.buildings.filter((b) =>
      ownedLeases.some((ml) => ml.coveredBuildingIds.includes(b.id)) ||
      properties.some((p) => p.name === b.name || `prop-${b.id}` === p.id)
    );
    const buildingIds = new Set(buildings.map((b) => b.id));
    const rooms = input.rooms.filter((r) => buildingIds.has(r.buildingId));
    const occupiedCount = rooms.filter((r) => r.status === "OCCUPIED").length;
    const occupancyRate = rooms.length > 0 ? Math.round((occupiedCount / rooms.length) * 100) : 0;

    const schedules = input.masterLeaseSchedules.filter((s) => s.ownerId === input.ownerId);
    const deposits = input.ownerDeposits.filter((d) => d.ownerId === input.ownerId);
    const totalExpectedFromOperator = schedules.reduce((s, x) => s + x.remainingAmount, 0);
    const totalReceivedFromOperator = schedules.reduce((s, x) => s + x.paidAmount, 0);
    const ownerExpenses = input.expenses.filter((e) => e.propertyId && propIds.has(e.propertyId));

    // Only anonymized room-level summaries — ZERO tenant phone/email/ID, ZERO broker commissions!
    const roomSummaries = rooms.map((r) => ({
      roomId: r.id,
      code: r.code,
      buildingId: r.buildingId,
      status: r.status,
      area: r.area,
    }));

    return {
      owner,
      properties,
      buildings,
      roomSummaries,
      totalRooms: rooms.length,
      occupiedCount,
      occupancyRate,
      masterLeases: ownedLeases,
      paymentSchedules: schedules,
      ownerDeposits: deposits,
      agreements: ownedAgreements,
      revenueSharingRules: ownedShareRules,
      propertyExpenses: ownerExpenses,
      totalExpectedFromOperator: Math.round(totalExpectedFromOperator),
      totalReceivedFromOperator: Math.round(totalReceivedFromOperator),
    };
  },
};
