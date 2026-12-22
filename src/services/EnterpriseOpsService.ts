import type {
  BudgetLineRecord,
  CashAccount,
  CashTransaction,
  CashTransferRecord,
  DepositRecord,
  ExpenseRecord,
  FinancialPosting,
  MonthEndClosingRecord,
  PropertyInvestment,
  UserRole,
} from "@/src/types/domain";
import { computeCashAccountBalance } from "./OwnerPayoutCoordinator";
import { FinancialPostingService } from "./FinancialPostingService";

const ALLOWED_TRANSFER_ROLES: ReadonlySet<string> = new Set<UserRole>([
  "landlord",
  "org_owner",
  "property_manager",
  "accountant",
  "admin",
  "super_admin",
]);

/**
 * V2.6 → V2.7 Hardened Enterprise Operations Service.
 * Covers:
 *  - Internal multi-fund cash transfers with org isolation, period lock, held-deposit protection,
 *    actor permission check, and requestId payload guard (NEVER counted as revenue or expense!)
 *  - Month-End Closing lock & authorized reopen with audit trail
 *  - Budget vs Actual variance alerts
 *  - Owner Investment ROI / Payback / Max affordable master lease rent
 */
export const EnterpriseOpsService = {
  executeInternalCashTransfer(input: {
    requestId: string;
    organizationId: string;
    fromAccount: CashAccount;
    toAccount: CashAccount;
    amount: number;
    note: string;
    actor: string;
    actorRole?: UserRole;
    transactionDate?: string;
    monthEndClosings?: MonthEndClosingRecord[];
    deposits?: DepositRecord[];
    restrictedAmount?: number;
    existingTransfers: CashTransferRecord[];
    existingCashTransactions: CashTransaction[];
    existingPostings: FinancialPosting[];
  }): {
    ok: boolean;
    duplicate?: boolean;
    error?: string;
    transfer?: CashTransferRecord;
    cashOut?: CashTransaction;
    cashIn?: CashTransaction;
    posting?: FinancialPosting;
  } {
    const amt = Math.round(input.amount);

    // Guard requestId reuse (same payload = idempotent return; mismatched payload = reject!)
    const dup = input.existingTransfers.find((t) => t.requestId === input.requestId);
    if (dup) {
      if (
        dup.organizationId !== input.organizationId ||
        dup.fromAccountId !== input.fromAccount.id ||
        dup.toAccountId !== input.toAccount.id ||
        dup.amount !== amt
      ) {
        return {
          ok: false,
          error: `requestId "${input.requestId}" đã được sử dụng cho một giao dịch chuyển quỹ khác — từ chối để tránh sai lệch.`,
        };
      }
      return { ok: true, duplicate: true, transfer: dup };
    }

    // Strict organization isolation on BOTH source and target accounts
    if (input.fromAccount.organizationId !== input.organizationId) {
      return {
        ok: false,
        error: `Tài khoản nguồn "${input.fromAccount.name}" không thuộc tổ chức hiện tại (${input.organizationId}).`,
      };
    }
    if (input.toAccount.organizationId !== input.organizationId) {
      return {
        ok: false,
        error: `Tài khoản đích "${input.toAccount.name}" không thuộc tổ chức hiện tại (${input.organizationId}). Giao dịch liên công ty phải dùng InterCompanyTransaction.`,
      };
    }

    // Role authorization check
    if (input.actorRole && !ALLOWED_TRANSFER_ROLES.has(input.actorRole)) {
      return {
        ok: false,
        error: `Vai trò "${input.actorRole}" không có quyền thực hiện chuyển quỹ nội bộ.`,
      };
    }

    if (input.fromAccount.id === input.toAccount.id) {
      return { ok: false, error: "Quỹ nguồn và quỹ đích không được trùng nhau." };
    }
    if (!Number.isFinite(amt) || amt <= 0) {
      return { ok: false, error: "Số tiền chuyển quỹ phải lớn hơn 0." };
    }

    const now = new Date().toISOString();
    const txDate = input.transactionDate || now.slice(0, 10);
    const txPeriod = txDate.slice(0, 7);

    // Period lock guard
    if (this.isPeriodLocked(input.monthEndClosings, input.organizationId, txPeriod)) {
      return {
        ok: false,
        error: `Kỳ tài chính ${txPeriod} đã bị khóa sổ — không thể thực hiện chuyển quỹ.`,
      };
    }

    // Deposit-protected & restricted-cash-aware free balance check
    const sourceBal = computeCashAccountBalance(input.fromAccount, input.existingCashTransactions);
    const heldDeposits = (input.deposits || [])
      .filter((d) => d.organizationId === input.organizationId)
      .reduce((s, d) => {
        const bal =
          d.currentBalance !== undefined
            ? d.currentBalance
            : Math.max(0, (d.receivedAmount || 0) - (d.refundedAmount || 0) - (d.deductionAmount || 0));
        return s + Math.max(0, bal);
      }, 0);
    const restricted = Math.max(0, input.restrictedAmount || 0);
    const availableForTransfer = Math.max(0, sourceBal - restricted);

    if (amt > sourceBal) {
      return {
        ok: false,
        error: `Quỹ "${input.fromAccount.name}" chỉ còn ${sourceBal.toLocaleString("vi-VN")} đ, không đủ để chuyển ${amt.toLocaleString("vi-VN")} đ.`,
      };
    }
    if (amt > availableForTransfer) {
      return {
        ok: false,
        error: `Quỹ "${input.fromAccount.name}" có ${restricted.toLocaleString("vi-VN")} đ đang bị hạn chế sử dụng (tiền khả dụng: ${availableForTransfer.toLocaleString("vi-VN")} đ).`,
      };
    }
    if (input.deposits && input.deposits.length > 0 && input.fromAccount.name.toLowerCase().includes("cọc")) {
      const freeDepositReserve = Math.max(0, sourceBal - heldDeposits);
      if (amt > freeDepositReserve) {
        return {
          ok: false,
          error: `Không được chuyển lẹm vào tiền cọc đang giữ hộ của khách (${heldDeposits.toLocaleString("vi-VN")} đ).`,
        };
      }
    }

    const id = `ctr-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;

    const postingRes = FinancialPostingService.postTransaction(input.existingPostings, {
      organizationId: input.organizationId,
      type: "INTERNAL_TRANSFER",
      sourceModule: "CashManagement",
      sourceEntity: "CashTransferRecord",
      sourceId: id,
      referenceCode: `CKNB-${String(Date.now()).slice(-4)}`,
      amount: amt,
      cashAccountId: input.fromAccount.id,
      transactionDate: txDate,
      idempotencyKey: `cashtransfer:${input.requestId}`,
      createdBy: input.actor,
      note: `Chuyển quỹ nội bộ ${input.fromAccount.name} → ${input.toAccount.name} (không phải DT/CP)`,
    });

    if (!postingRes.ok || !postingRes.posting) {
      return { ok: false, error: postingRes.error || "Không tạo được bút toán chuyển quỹ." };
    }

    const transfer: CashTransferRecord = {
      id,
      requestId: input.requestId,
      organizationId: input.organizationId,
      fromAccountId: input.fromAccount.id,
      toAccountId: input.toAccount.id,
      amount: amt,
      note: input.note,
      actor: input.actor,
      createdAt: now,
    };

    const cashOut: CashTransaction = {
      id: `ctx-out-${id}`,
      organizationId: input.organizationId,
      accountId: input.fromAccount.id,
      type: "PAYMENT",
      category: "internal_transfer",
      amount: amt,
      counterparty: input.toAccount.name,
      referenceType: "TRANSFER",
      referenceId: id,
      voucherNumber: `CKNB-OUT-${String(Date.now()).slice(-4)}`,
      date: txDate,
      paymentMethod: "bank_transfer",
      description: input.note,
      createdBy: input.actor,
      status: "CONFIRMED",
    };

    const cashIn: CashTransaction = {
      id: `ctx-in-${id}`,
      organizationId: input.organizationId,
      accountId: input.toAccount.id,
      type: "RECEIPT",
      category: "internal_transfer",
      amount: amt,
      counterparty: input.fromAccount.name,
      referenceType: "TRANSFER",
      referenceId: id,
      voucherNumber: `CKNB-IN-${String(Date.now()).slice(-4)}`,
      date: txDate,
      paymentMethod: "bank_transfer",
      description: input.note,
      createdBy: input.actor,
      status: "CONFIRMED",
    };

    return { ok: true, transfer, cashOut, cashIn, posting: postingRes.posting };
  },

  isPeriodLocked(closings: MonthEndClosingRecord[] | undefined, organizationId: string, period: string): boolean {
    if (!closings) return false;
    return closings.some((c) => c.organizationId === organizationId && c.period === period && c.status === "LOCKED");
  },

  lockPeriod(closing: MonthEndClosingRecord, actor: string): { ok: boolean; updated?: MonthEndClosingRecord; error?: string } {
    if (closing.status === "LOCKED") {
      return { ok: false, error: `Kỳ ${closing.period} đã được khóa trước đó.` };
    }
    const unchecked = closing.checklist.filter((i) => !i.checked);
    if (unchecked.length > 0) {
      return {
        ok: false,
        error: `Còn ${unchecked.length} hạng mục chưa hoàn tất trong checklist khóa sổ kỳ ${closing.period}.`,
      };
    }
    return {
      ok: true,
      updated: {
        ...closing,
        status: "LOCKED",
        lockedBy: actor,
        lockedAt: new Date().toISOString(),
      },
    };
  },

  reopenPeriod(closing: MonthEndClosingRecord, actor: string, reason: string): { ok: boolean; updated?: MonthEndClosingRecord; error?: string } {
    const clean = (reason || "").trim();
    if (!clean) {
      return { ok: false, error: "Bắt buộc nhập lý do thực tế khi mở lại kỳ kế toán đã khóa." };
    }
    return {
      ok: true,
      updated: {
        ...closing,
        status: "OPEN",
        reopenHistory: [
          { actor, reason: clean, at: new Date().toISOString() },
          ...(closing.reopenHistory || []),
        ],
      },
    };
  },

  compareBudgetVsActual(lines: BudgetLineRecord[], expenses: ExpenseRecord[], period: string) {
    return lines
      .filter((l) => l.period === period)
      .map((l) => {
        const actual = expenses
          .filter(
            (e) =>
              e.organizationId === l.organizationId &&
              e.status !== "CANCELLED" &&
              e.date.slice(0, 7) === period &&
              e.category === l.category &&
              (!l.buildingId || e.buildingId === l.buildingId)
          )
          .reduce((s, e) => s + e.amount, 0);
        const variance = actual - l.budgetAmount;
        const utilizationPercent = l.budgetAmount > 0 ? Math.round((actual / l.budgetAmount) * 100) : 0;
        return {
          ...l,
          actualAmount: Math.round(actual),
          variance: Math.round(variance),
          utilizationPercent,
          overBudget: actual > l.budgetAmount,
        };
      });
  },

  analyzeInvestmentPerformance(input: {
    investment: PropertyInvestment;
    monthlyRevenue: number;
    monthlyOperatingExpenses: number;
    remainingMonths: number;
    targetMarginPercent?: number;
  }) {
    const totalInitialCapital = Math.max(0, input.investment.actualCost || input.investment.budgetAmount || 0);

    const monthlyProfit = Math.round(input.monthlyRevenue - input.monthlyOperatingExpenses);
    const paybackMonths =
      totalInitialCapital > 0 && monthlyProfit > 0
        ? Math.round((totalInitialCapital / monthlyProfit) * 10) / 10
        : null;
    const roiAnnualPercent =
      totalInitialCapital > 0
        ? Math.round(((monthlyProfit * 12) / totalInitialCapital) * 1000) / 10
        : null;
    const remainingCashFlow = Math.round(monthlyProfit * Math.max(0, input.remainingMonths));
    const marginPct = (input.targetMarginPercent ?? 15) / 100;
    const maxAffordableRent = Math.max(
      0,
      Math.round(input.monthlyRevenue * (1 - marginPct) - input.monthlyOperatingExpenses)
    );

    const recommendation =
      monthlyProfit < 0
        ? "CONSIDER_RENEGOTIATE_OR_EXIT"
        : (roiAnnualPercent ?? 0) >= 20
          ? "RECOMMEND_RENEW"
          : "OPTIMIZE_PRICING_AND_COSTS";

    return {
      totalInitialCapital: Math.round(totalInitialCapital),
      monthlyProfit,
      paybackMonths,
      roiAnnualPercent,
      remainingCashFlow,
      maxAffordableRent,
      recommendation,
    };
  },
};
