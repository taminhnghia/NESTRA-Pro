import {
  CommissionDispute,
  CommissionEntitlement,
  CommissionPolicy,
  CommissionSettlement,
  CommissionSplitItem,
  CommissionStatus,
  CommissionType,
} from "@/src/types/domain";
import { safeNumber } from "@/src/utils/format";

/**
 * 8-level scope precedence (highest specificity wins):
 * DEAL > ROOM > BROKER > AGENCY > ROOM_TYPE > BUILDING > PROPERTY > ORG_DEFAULT
 */
const SCOPE_RANK: Record<CommissionPolicy["scope"], number> = {
  DEAL: 8,
  ROOM: 7,
  BROKER: 6,
  AGENCY: 5,
  ROOM_TYPE: 4,
  BUILDING: 3,
  PROPERTY: 2,
  ORG_DEFAULT: 1,
};

export interface CommissionCalcContext {
  organizationId: string;
  commissionType: CommissionType;
  monthlyRent?: number;
  orderValue?: number;
  rentalTermMonths?: number;
  dealsCountInPeriod?: number;
  vacantDays?: number;
  isRenewal?: boolean;
  dealId?: string;
  roomId?: string;
  brokerId?: string;
  agencyId?: string;
  roomType?: string;
  buildingId?: string;
  propertyId?: string;
  asOfDate?: string;
}

export const CommissionService = {
  /**
   * D02 — Resolves the single winning active CommissionPolicy by scope precedence + priority.
   * Strictly filters by commissionType so RENTAL, SERVICE, and PRODUCT commissions NEVER mix (A05).
   */
  resolvePolicy(policies: CommissionPolicy[], ctx: CommissionCalcContext): CommissionPolicy | undefined {
    const today = ctx.asOfDate || new Date().toISOString().slice(0, 10);
    const matching = policies.filter((p) => {
      if (p.status !== "ACTIVE") return false;
      if (p.organizationId !== ctx.organizationId && p.organizationId !== "*") return false;
      if (p.commissionType !== ctx.commissionType) return false;
      if (p.effectiveFrom > today) return false;
      if (p.effectiveTo && p.effectiveTo < today) return false;

      switch (p.scope) {
        case "DEAL":
          return Boolean(ctx.dealId && p.targetId === ctx.dealId);
        case "ROOM":
          return Boolean(ctx.roomId && p.targetId === ctx.roomId);
        case "BROKER":
          return Boolean(ctx.brokerId && p.targetId === ctx.brokerId);
        case "AGENCY":
          return Boolean(ctx.agencyId && p.targetId === ctx.agencyId);
        case "ROOM_TYPE":
          return Boolean(ctx.roomType && p.targetId === ctx.roomType);
        case "BUILDING":
          return Boolean(ctx.buildingId && p.targetId === ctx.buildingId);
        case "PROPERTY":
          return Boolean(ctx.propertyId && p.targetId === ctx.propertyId);
        case "ORG_DEFAULT":
          return true;
      }
    });

    if (matching.length === 0) return undefined;
    return [...matching].sort((a, b) => {
      const rankDiff = SCOPE_RANK[b.scope] - SCOPE_RANK[a.scope];
      if (rankDiff !== 0) return rankDiff;
      return b.priority - a.priority;
    })[0];
  },

  /**
   * D03 — Calculates commission amount with full Vietnamese/structured explanation & clamping.
   */
  calculate(policy: CommissionPolicy, ctx: CommissionCalcContext) {
    const rent = Math.max(0, safeNumber(ctx.monthlyRent, 0));
    const orderVal = Math.max(0, safeNumber(ctx.orderValue, 0));
    const term = Math.max(1, safeNumber(ctx.rentalTermMonths, 12));
    const dealsCount = Math.max(0, safeNumber(ctx.dealsCountInPeriod, 0));
    const vacantDays = Math.max(0, safeNumber(ctx.vacantDays, 0));

    const calculationBase =
      policy.commissionType === "RENTAL_COMMISSION" ? rent : orderVal;

    let baseCommission = 0;
    let bonusAmount = 0;
    let explanation = "";

    switch (policy.method) {
      case "FIXED_AMOUNT":
      case "REFERRAL_FEE":
        baseCommission = Math.round(policy.fixedAmount || 0);
        explanation = `Mức cố định ${baseCommission.toLocaleString("vi-VN")} đ (${policy.name}).`;
        break;
      case "FIRST_MONTH_PERCENTAGE": {
        const pct = safeNumber(policy.percentage, 0);
        baseCommission = Math.round((calculationBase * pct) / 100);
        explanation = `${pct}% × ${calculationBase.toLocaleString("vi-VN")} đ = ${baseCommission.toLocaleString("vi-VN")} đ.`;
        break;
      }
      case "MONTHLY_RENT_MULTIPLIER": {
        const mult = safeNumber(policy.multiplier, 0);
        baseCommission = Math.round(rent * mult);
        explanation = `${mult} tháng × ${rent.toLocaleString("vi-VN")} đ = ${baseCommission.toLocaleString("vi-VN")} đ.`;
        break;
      }
      case "CONTRACT_VALUE_PERCENTAGE": {
        const totalContractValue = rent * term;
        const pct = safeNumber(policy.percentage, 0);
        baseCommission = Math.round((totalContractValue * pct) / 100);
        explanation = `${pct}% giá trị HĐ (${totalContractValue.toLocaleString("vi-VN")} đ) = ${baseCommission.toLocaleString("vi-VN")} đ.`;
        break;
      }
      case "RENTAL_TERM_TIER": {
        const tier = (policy.termTiers || []).find(
          (t) => term >= t.min && (t.max === null || term <= t.max)
        );
        if (tier) {
          baseCommission =
            tier.rateType === "PERCENT"
              ? Math.round((rent * tier.value) / 100)
              : Math.round(tier.value);
          explanation = `Bậc kỳ hạn ${term} tháng → ${tier.rateType === "PERCENT" ? `${tier.value}% tháng đầu` : "cố định"} = ${baseCommission.toLocaleString("vi-VN")} đ.`;
        } else {
          explanation = `Không khớp bậc kỳ hạn ${term} tháng.`;
        }
        break;
      }
      case "DEAL_COUNT_TIER": {
        const tier = (policy.volumeTiers || []).find(
          (t) => dealsCount >= t.min && (t.max === null || dealsCount <= t.max)
        );
        if (tier) {
          baseCommission =
            tier.rateType === "PERCENT"
              ? Math.round((rent * tier.value) / 100)
              : Math.round(tier.value);
          explanation = `Bậc sản lượng ${dealsCount} deal → ${baseCommission.toLocaleString("vi-VN")} đ.`;
        } else {
          explanation = `Chưa đạt bậc sản lượng (${dealsCount} deal).`;
        }
        break;
      }
      case "RENEWAL_COMMISSION": {
        if (ctx.isRenewal) {
          const pct = safeNumber(policy.percentage, 0);
          baseCommission = policy.fixedAmount ? Math.round(policy.fixedAmount) : Math.round((rent * pct) / 100);
          explanation = `Hoa hồng gia hạn (${pct > 0 ? `${pct}%` : "cố định"}) = ${baseCommission.toLocaleString("vi-VN")} đ.`;
        } else {
          explanation = "Chỉ áp dụng cho hợp đồng gia hạn.";
        }
        break;
      }
      default: {
        const pct = safeNumber(policy.percentage, 0);
        baseCommission = pct > 0 ? Math.round((calculationBase * pct) / 100) : Math.round(policy.fixedAmount || 0);
        explanation = `Tính theo chính sách ${policy.name} = ${baseCommission.toLocaleString("vi-VN")} đ.`;
        break;
      }
    }

    // Vacancy bonus (strictly controlled stacking)
    if (vacantDays >= 60 && policy.vacancyBonus60) {
      bonusAmount = Math.round(policy.vacancyBonus60);
      explanation += ` + Thưởng phòng trống ≥60 ngày: ${bonusAmount.toLocaleString("vi-VN")} đ.`;
    } else if (vacantDays >= 30 && policy.vacancyBonus30) {
      bonusAmount = Math.round(policy.vacancyBonus30);
      explanation += ` + Thưởng phòng trống ≥30 ngày: ${bonusAmount.toLocaleString("vi-VN")} đ.`;
    }

    if (policy.minAmount !== undefined) {
      baseCommission = Math.max(Math.round(policy.minAmount), baseCommission);
    }
    if (policy.maxAmount !== undefined) {
      baseCommission = Math.min(Math.round(policy.maxAmount), baseCommission);
    }

    const grossAmount = Math.max(0, Math.round(baseCommission + bonusAmount));
    return {
      calculationBase: Math.round(calculationBase),
      baseCommission,
      bonusAmount,
      grossAmount,
      explanation,
      policySnapshot: {
        policyId: policy.id,
        code: policy.code,
        name: policy.name,
        version: policy.version,
        method: policy.method,
      },
    };
  },

  /**
   * D05 — Multi-party commission splitting.
   * Rejects splits that don't sum to 100% and handles VND rounding cleanly so sum(amounts) === grossAmount.
   */
  splitCommission(
    grossAmount: number,
    parties: Array<{
      recipientId: string;
      recipientName: string;
      recipientRole: CommissionSplitItem["recipientRole"];
      percent: number;
    }>
  ): { ok: boolean; splits?: CommissionSplitItem[]; error?: string } {
    const totalPct = Math.round(parties.reduce((s, p) => s + p.percent, 0) * 100) / 100;
    if (Math.abs(totalPct - 100) > 0.01) {
      return { ok: false, error: `Tổng tỷ lệ chia hoa hồng phải bằng 100% (hiện tại: ${totalPct}%).` };
    }
    let allocated = 0;
    const splits: CommissionSplitItem[] = parties.map((p, idx) => {
      if (idx === parties.length - 1) {
        return { ...p, amount: Math.max(0, Math.round(grossAmount - allocated)) };
      }
      const amt = Math.round((grossAmount * p.percent) / 100);
      allocated += amt;
      return { ...p, amount: amt };
    });
    return { ok: true, splits };
  },

  /**
   * D04 — Eligibility gate checker.
   */
  checkEligibility(
    policy: Pick<CommissionPolicy, "eligibilityEvents" | "waitingDays">,
    completedEvents: Array<CommissionPolicy["eligibilityEvents"][number]>,
    contractOrMoveInDate?: string,
    asOfDate?: string
  ): { eligible: boolean; missingEvents: string[]; waitingDaysLeft: number } {
    const eventSet = new Set(completedEvents);
    const missingEvents = policy.eligibilityEvents.filter((e) => !eventSet.has(e) && e !== "WAITING_COMPLETED");
    let waitingDaysLeft = 0;
    if (policy.waitingDays > 0 && contractOrMoveInDate) {
      const startMs = new Date(contractOrMoveInDate).getTime();
      const nowMs = new Date(asOfDate || new Date().toISOString().slice(0, 10)).getTime();
      const elapsedDays = Math.floor((nowMs - startMs) / 86400_000);
      waitingDaysLeft = Math.max(0, policy.waitingDays - elapsedDays);
    }
    return {
      eligible: missingEvents.length === 0 && waitingDaysLeft === 0,
      missingEvents,
      waitingDaysLeft,
    };
  },

  createEntitlement(input: {
    organizationId: string;
    dealId?: string;
    sourceEntityId: string;
    commissionType: CommissionType;
    brokerId: string;
    agencyId?: string;
    roomId?: string;
    policy: CommissionPolicy;
    calcContext: CommissionCalcContext;
    parties?: Array<{
      recipientId: string;
      recipientName: string;
      recipientRole: CommissionSplitItem["recipientRole"];
      percent: number;
    }>;
    initialStatus?: CommissionStatus;
  }): CommissionEntitlement {
    const calc = this.calculate(input.policy, input.calcContext);
    const defaultParties = input.parties || [
      { recipientId: input.brokerId, recipientName: input.brokerId, recipientRole: "BROKER", percent: 100 },
    ];
    const splitRes = this.splitCommission(calc.grossAmount, defaultParties);
    return {
      id: `cent-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      organizationId: input.organizationId,
      dealId: input.dealId,
      sourceEntityId: input.sourceEntityId,
      commissionType: input.commissionType,
      brokerId: input.brokerId,
      agencyId: input.agencyId,
      roomId: input.roomId,
      policySnapshot: calc.policySnapshot,
      calculationBase: calc.calculationBase,
      baseCommission: calc.baseCommission,
      bonusAmount: calc.bonusAmount,
      adjustmentAmount: 0,
      grossAmount: calc.grossAmount,
      paidAmount: 0,
      remainingAmount: calc.grossAmount,
      splits: splitRes.splits || [],
      explanation: calc.explanation,
      status: input.initialStatus || "PENDING_ELIGIBILITY",
      createdAt: new Date().toISOString(),
    };
  },

  createSettlement(
    organizationId: string,
    periodLabel: string,
    entitlements: CommissionEntitlement[],
    brokerId?: string,
    agencyId?: string
  ): CommissionSettlement {
    const totalAmount = entitlements.reduce((s, e) => s + e.remainingAmount, 0);
    return {
      id: `cset-${Date.now()}-${Math.random().toString(36).slice(2, 4)}`,
      settlementCode: `QT-HH-${periodLabel.replace(/[^0-9A-Z]/gi, "")}-${String(Date.now()).slice(-3)}`,
      organizationId,
      brokerId,
      agencyId,
      periodLabel,
      entitlementIds: entitlements.map((e) => e.id),
      totalAmount: Math.round(totalAmount),
      paidAmount: 0,
      status: "UNDER_REVIEW",
      createdAt: new Date().toISOString(),
    };
  },

  reverseEntitlement(entitlement: CommissionEntitlement, reason: string): CommissionEntitlement {
    return {
      ...entitlement,
      status: "REVERSED",
      explanation: `${entitlement.explanation} | ĐÃ ĐẢO/THU HỒI: ${reason}`,
    };
  },

  createDispute(entitlementId: string, organizationId: string, raisedBy: string, reason: string): CommissionDispute {
    return {
      id: `cdsp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      organizationId,
      entitlementId,
      raisedBy,
      reason,
      status: "OPEN",
      createdAt: new Date().toISOString(),
    };
  },

  /**
   * A05 — Helper strictly computing Partner Service Commission from configured SERVICE_COMMISSION policy.
   * ZERO hardcoded 0.12 rate in UI or business logic!
   */
  calculateServiceOrderCommission(
    policies: CommissionPolicy[],
    organizationId: string,
    serviceOrderAmount: number
  ): { amount: number; policyName: string; rateLabel: string } {
    const policy = this.resolvePolicy(policies, {
      organizationId,
      commissionType: "SERVICE_COMMISSION",
      orderValue: serviceOrderAmount,
    });
    if (!policy) {
      return { amount: 0, policyName: "Chưa cấu hình chính sách", rateLabel: "0%" };
    }
    const calc = this.calculate(policy, {
      organizationId,
      commissionType: "SERVICE_COMMISSION",
      orderValue: serviceOrderAmount,
    });
    const rateLabel =
      policy.method === "FIXED_AMOUNT"
        ? `${(policy.fixedAmount || 0).toLocaleString("vi-VN")} đ`
        : `${policy.percentage || 0}%`;
    return { amount: calc.grossAmount, policyName: policy.name, rateLabel };
  },
};
