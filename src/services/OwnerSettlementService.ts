import type {
  OwnerSettlementFormula,
  OwnerSettlementRecord,
  OwnerSettlementStatus,
} from "@/src/types/domain";
import { safeNumber } from "@/src/utils/format";

export interface SettlementCalculationInput {
  formula: OwnerSettlementFormula;
  basisType: "ACCRUED" | "COLLECTED";
  openingBalance: number;
  eligibleRevenue: number;
  eligibleExpenses: number;
  fixedAmount?: number;
  ownerPercent?: number;
  managementFixedFee?: number;
  managementPercent?: number;
  minimumGuarantee?: number;
  adjustments?: number;
}

const LOCKED_STATUSES = new Set<OwnerSettlementStatus>([
  "APPROVED",
  "PARTIALLY_PAID",
  "PAID",
  "CLOSED",
]);

export const OwnerSettlementService = {
  /**
   * Computes Owner Entitled Amount & Closing Balance across all 7 formulas.
   * STRICT RULE: Deposits are NEVER included in eligibleRevenue.
   */
  calculate(input: SettlementCalculationInput) {
    const rev = Math.max(0, safeNumber(input.eligibleRevenue, 0));
    const exp = Math.max(0, safeNumber(input.eligibleExpenses, 0));
    const adj = safeNumber(input.adjustments, 0);
    const opening = safeNumber(input.openingBalance, 0);
    const ownerPct = Math.max(0, Math.min(100, safeNumber(input.ownerPercent, 70)));
    const mgmtFixed = Math.max(0, safeNumber(input.managementFixedFee, 0));
    const mgmtPct = Math.max(0, Math.min(100, safeNumber(input.managementPercent, 0)));
    const minGuarantee = Math.max(0, safeNumber(input.minimumGuarantee, 0));
    const fixedAmt = Math.max(0, safeNumber(input.fixedAmount, 0));

    let managementFee = 0;
    let ownerEntitledAmount = 0;

    switch (input.formula) {
      case "FIXED":
        ownerEntitledAmount = fixedAmt;
        break;
      case "PERCENT_REVENUE":
        ownerEntitledAmount = (rev * ownerPct) / 100;
        break;
      case "PERCENT_PROFIT": {
        const profit = Math.max(0, rev - exp);
        ownerEntitledAmount = (profit * ownerPct) / 100;
        break;
      }
      case "MGMT_FIXED":
        managementFee = mgmtFixed;
        ownerEntitledAmount = rev - exp - managementFee;
        break;
      case "MGMT_PERCENT_REVENUE":
        managementFee = (rev * mgmtPct) / 100;
        ownerEntitledAmount = rev - exp - managementFee;
        break;
      case "MIN_GUARANTEE": {
        const profitShare = (Math.max(0, rev - exp) * ownerPct) / 100;
        ownerEntitledAmount = Math.max(minGuarantee, profitShare);
        break;
      }
      case "HYBRID":
        managementFee = mgmtFixed + (rev * mgmtPct) / 100;
        ownerEntitledAmount = Math.max(minGuarantee, fixedAmt + ((Math.max(0, rev - exp - managementFee) * ownerPct) / 100));
        break;
    }

    const roundedFee = Math.round(managementFee);
    const roundedEntitled = Math.round(Math.max(0, ownerEntitledAmount + adj));
    const closingBalance = Math.round(opening + roundedEntitled);

    return {
      managementFee: roundedFee,
      ownerEntitledAmount: roundedEntitled,
      closingBalance,
    };
  },

  createSettlement(
    input: SettlementCalculationInput & {
      organizationId: string;
      ownerId: string;
      propertyId: string;
      period: string;
      actor: string;
    }
  ): OwnerSettlementRecord {
    const calc = this.calculate(input);
    const now = new Date().toISOString();
    return {
      id: `oset-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      settlementCode: `DS-CH-${input.period.replace("-", "")}-${String(Date.now()).slice(-3)}`,
      organizationId: input.organizationId,
      ownerId: input.ownerId,
      propertyId: input.propertyId,
      period: input.period,
      formula: input.formula,
      basisType: input.basisType,
      openingBalance: Math.round(input.openingBalance),
      eligibleRevenue: Math.round(Math.max(0, input.eligibleRevenue)),
      eligibleExpenses: Math.round(Math.max(0, input.eligibleExpenses)),
      managementFee: calc.managementFee,
      adjustments: Math.round(input.adjustments || 0),
      ownerEntitledAmount: calc.ownerEntitledAmount,
      paidAmount: 0,
      remainingAmount: calc.ownerEntitledAmount,
      closingBalance: calc.closingBalance,
      status: "CALCULATED",
      lockedSnapshot: false,
      history: [
        { id: `oh-${Date.now()}`, action: "CALCULATED", actor: input.actor, at: now },
      ],
      createdAt: now,
    };
  },

  approveAndLock(
    settlement: OwnerSettlementRecord,
    actor: string
  ): { ok: boolean; updated?: OwnerSettlementRecord; error?: string } {
    if (settlement.lockedSnapshot) {
      return { ok: false, error: "Kỳ đối soát đã khóa snapshot trước đó." };
    }
    if (!["DRAFT", "CALCULATED", "PENDING_APPROVAL", "DISPUTED"].includes(settlement.status)) {
      return { ok: false, error: `Không thể duyệt kỳ đối soát ở trạng thái ${settlement.status}.` };
    }
    const now = new Date().toISOString();
    return {
      ok: true,
      updated: {
        ...settlement,
        status: "APPROVED",
        lockedSnapshot: true,
        snapshotAt: now,
        history: [
          { id: `oh-${Date.now()}`, action: "APPROVED_AND_LOCKED", actor, at: now },
          ...settlement.history,
        ],
      },
    };
  },

  /**
   * Strictly forbids direct edits to locked settlements!
   */
  updateDraft(
    settlement: OwnerSettlementRecord,
    patch: Partial<Pick<OwnerSettlementRecord, "eligibleRevenue" | "eligibleExpenses" | "adjustments">>,
    actor: string
  ): { ok: boolean; updated?: OwnerSettlementRecord; error?: string } {
    if (settlement.lockedSnapshot || LOCKED_STATUSES.has(settlement.status)) {
      return {
        ok: false,
        error: "Kỳ đối soát đã được duyệt và khóa snapshot — không thể sửa trực tiếp. Hãy mở yêu cầu giải trình/điều chỉnh.",
      };
    }
    const calc = this.calculate({
      formula: settlement.formula,
      basisType: settlement.basisType,
      openingBalance: settlement.openingBalance,
      eligibleRevenue: patch.eligibleRevenue ?? settlement.eligibleRevenue,
      eligibleExpenses: patch.eligibleExpenses ?? settlement.eligibleExpenses,
      adjustments: patch.adjustments ?? settlement.adjustments,
      managementFixedFee: settlement.managementFee,
    });
    const now = new Date().toISOString();
    return {
      ok: true,
      updated: {
        ...settlement,
        ...patch,
        ownerEntitledAmount: calc.ownerEntitledAmount,
        remainingAmount: Math.max(0, calc.ownerEntitledAmount - settlement.paidAmount),
        closingBalance: Math.max(0, calc.closingBalance - settlement.paidAmount),
        history: [
          { id: `oh-${Date.now()}`, action: "UPDATED_DRAFT", actor, at: now },
          ...settlement.history,
        ],
      },
    };
  },

  recordPayout(
    settlement: OwnerSettlementRecord,
    amount: number,
    actor: string
  ): { ok: boolean; updated?: OwnerSettlementRecord; error?: string } {
    if (!["APPROVED", "PARTIALLY_PAID"].includes(settlement.status)) {
      return { ok: false, error: "Chỉ thanh toán kỳ đối soát đã được duyệt." };
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      return { ok: false, error: "Số tiền thanh toán phải lớn hơn 0." };
    }
    const amt = Math.round(amount);
    if (amt > settlement.remainingAmount) {
      return { ok: false, error: "Số tiền vượt quá phần còn phải trả chủ nhà." };
    }
    const nextPaid = settlement.paidAmount + amt;
    const nextRem = Math.max(0, settlement.ownerEntitledAmount - nextPaid);
    const nextStatus: OwnerSettlementStatus = nextRem === 0 ? "PAID" : "PARTIALLY_PAID";
    const now = new Date().toISOString();
    return {
      ok: true,
      updated: {
        ...settlement,
        paidAmount: nextPaid,
        remainingAmount: nextRem,
        closingBalance: Math.max(0, settlement.openingBalance + nextRem),
        status: nextStatus,
        history: [
          {
            id: `oh-${Date.now()}`,
            action: nextStatus,
            actor,
            note: `Thanh toán ${amt.toLocaleString("vi-VN")} đ`,
            at: now,
          },
          ...settlement.history,
        ],
      },
    };
  },

  ownerConfirm(settlement: OwnerSettlementRecord, actor: string): OwnerSettlementRecord {
    const now = new Date().toISOString();
    return {
      ...settlement,
      ownerConfirmedAt: now,
      history: [
        { id: `oh-${Date.now()}`, action: "OWNER_CONFIRMED", actor, at: now },
        ...settlement.history,
      ],
    };
  },

  ownerRequestExplanation(
    settlement: OwnerSettlementRecord,
    actor: string,
    note: string
  ): { ok: boolean; updated?: OwnerSettlementRecord; error?: string } {
    const clean = note.trim();
    if (!clean) return { ok: false, error: "Vui lòng nhập nội dung cần giải trình." };
    const now = new Date().toISOString();
    return {
      ok: true,
      updated: {
        ...settlement,
        status: "DISPUTED",
        explanationRequest: clean,
        history: [
          { id: `oh-${Date.now()}`, action: "EXPLANATION_REQUESTED", actor, note: clean, at: now },
          ...settlement.history,
        ],
      },
    };
  },
};
