import type {
  AuditLog,
  CashAccount,
  CashTransaction,
  DepositRecord,
  FinancialPosting,
  OwnerPaymentRecord,
  OwnerSettlementRecord,
} from "@/src/types/domain";
import { FinancialPostingService } from "./FinancialPostingService";
import { OwnerSettlementService } from "./OwnerSettlementService";

export interface AtomicOwnerPayoutResult {
  ok: boolean;
  duplicate?: boolean;
  error?: string;
  updatedSettlement?: OwnerSettlementRecord;
  ownerPayment?: OwnerPaymentRecord;
  posting?: FinancialPosting;
  cashTransaction?: CashTransaction;
  auditLog?: AuditLog;
}

export function buildOwnerPayoutRequestId(settlementId: string, sequenceHint?: string): string {
  const hint = sequenceHint || `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  return `opay:${settlementId}:${hint}`;
}

/**
 * Computes current live balance of a CashAccount from openingBalance + confirmed CashTransactions.
 */
export function computeCashAccountBalance(account: CashAccount, transactions: CashTransaction[]): number {
  const delta = transactions
    .filter((t) => t.accountId === account.id && t.status === "CONFIRMED")
    .reduce((sum, t) => {
      if (t.type === "RECEIPT") return sum + t.amount;
      if (t.type === "PAYMENT") return sum - t.amount;
      return sum;
    }, 0);
  return Math.round((account.openingBalance || 0) + delta);
}

/**
 * V2.1 — Atomic, idempotent Owner Payout Coordinator.
 * Simultaneously updates:
 *  - OwnerSettlementRecord
 *  - OwnerPaymentRecord
 *  - FinancialPosting (MASTER_LEASE_PAYMENT — settles accrued liability, NEVER double-records expense!)
 *  - CashTransaction (PAYMENT debiting selected fund)
 *  - AuditLog
 * If ANY validation/balance/posting step fails, returns ZERO state mutation.
 */
export const OwnerPayoutCoordinator = {
  executePayout(input: {
    settlement: OwnerSettlementRecord;
    cashAccount: CashAccount | undefined;
    amount: number;
    requestId: string;
    method?: OwnerPaymentRecord["method"];
    referenceCode?: string;
    adjustmentNote?: string;
    actor: string;
    existingOwnerPayments: OwnerPaymentRecord[];
    existingCashTransactions: CashTransaction[];
    existingPostings: FinancialPosting[];
    depositsHeld?: DepositRecord[];
    skipBalanceCheck?: boolean; // Only for offset_demo
  }): AtomicOwnerPayoutResult {
    const {
      settlement,
      cashAccount,
      requestId,
      actor,
      existingOwnerPayments,
      existingCashTransactions,
      existingPostings,
      depositsHeld = [],
    } = input;

    if (!requestId || !requestId.trim()) {
      return { ok: false, error: "Thiếu requestId ổn định để chống chi trả trùng." };
    }

    // 1. Idempotency check FIRST
    const existing = existingOwnerPayments.find((p) => p.requestId === requestId);
    if (existing) {
      return {
        ok: true,
        duplicate: true,
        ownerPayment: existing,
        updatedSettlement: settlement,
        posting: existingPostings.find((p) => p.id === existing.postingId),
        cashTransaction: existingCashTransactions.find((t) => t.id === existing.cashTransactionId),
      };
    }

    const method = input.method || "bank_transfer";
    if (!cashAccount) {
      return { ok: false, error: "Vui lòng chọn quỹ / tài khoản chi trả hợp lệ." };
    }
    if (cashAccount.organizationId !== settlement.organizationId) {
      return { ok: false, error: "Quỹ chi trả không thuộc tổ chức của kỳ đối soát này." };
    }

    if (!Number.isFinite(input.amount) || input.amount <= 0) {
      return { ok: false, error: "Số tiền chi trả chủ nhà phải lớn hơn 0." };
    }
    const amt = Math.round(input.amount);

    // 2. Balance check (respecting held tenant deposits exclusion!)
    if (method !== "offset_demo" && !input.skipBalanceCheck) {
      const accountBal = computeCashAccountBalance(cashAccount, existingCashTransactions);
      const heldDeposits = depositsHeld
        .filter((d) => d.organizationId === settlement.organizationId)
        .reduce((s, d) => {
          const bal =
            d.currentBalance !== undefined
              ? d.currentBalance
              : (d.receivedAmount || 0) - (d.refundedAmount || 0) - (d.deductionAmount || 0);
          return s + Math.max(0, bal);
        }, 0);
      const freeCash = Math.max(0, accountBal - heldDeposits);
      if (amt > accountBal) {
        return {
          ok: false,
          error: `Số dư quỹ "${cashAccount.name}" (${accountBal.toLocaleString("vi-VN")} đ) không đủ để chi ${amt.toLocaleString("vi-VN")} đ.`,
        };
      }
      if (heldDeposits > 0 && amt > freeCash) {
        return {
          ok: false,
          error: `Không được dùng tiền cọc khách thuê đang giữ (${heldDeposits.toLocaleString("vi-VN")} đ) để chi trả chủ nhà. Tiền khả dụng còn ${freeCash.toLocaleString("vi-VN")} đ.`,
        };
      }
    }

    // 3. Validate settlement payout state
    const settlementRes = OwnerSettlementService.recordPayout(settlement, amt, actor);
    if (!settlementRes.ok || !settlementRes.updated) {
      return { ok: false, error: settlementRes.error || "Không thể ghi nhận chi trả trên kỳ đối soát." };
    }

    const now = new Date().toISOString();
    const txDate = now.slice(0, 10);
    const payId = `opay-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const cashTxId = `ctx-opay-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const refCode = input.referenceCode?.trim() || `CT-CH-${settlement.period.replace("-", "")}-${String(Date.now()).slice(-4)}`;

    // 4. FinancialPosting FIRST (atomic guard)
    const postingRes = FinancialPostingService.postTransaction(existingPostings, {
      organizationId: settlement.organizationId,
      propertyId: settlement.propertyId,
      type: "MASTER_LEASE_PAYMENT",
      sourceModule: "OwnerSettlement",
      sourceEntity: "OwnerPaymentRecord",
      sourceId: payId,
      referenceCode: refCode,
      amount: amt,
      cashAccountId: cashAccount.id,
      transactionDate: txDate,
      idempotencyKey: `ownerpay:req:${requestId}`,
      createdBy: actor,
      note: `Chi trả đối soát chủ nhà ${settlement.settlementCode}${input.adjustmentNote ? ` (${input.adjustmentNote})` : ""}`,
    });

    if (!postingRes.ok || !postingRes.posting) {
      return {
        ok: false,
        error: `Hạch toán chi trả chủ nhà thất bại — đã hủy toàn bộ giao dịch: ${postingRes.error || "Unknown error"}`,
      };
    }

    // 5. Build linked CashTransaction, OwnerPaymentRecord & AuditLog
    const cashTransaction: CashTransaction = {
      id: cashTxId,
      organizationId: settlement.organizationId,
      accountId: cashAccount.id,
      type: "PAYMENT",
      category: "master_lease",
      amount: amt,
      counterparty: `Chủ sở hữu (${settlement.ownerId})`,
      referenceType: "MASTER_LEASE",
      referenceId: settlement.id,
      voucherNumber: refCode,
      date: txDate,
      paymentMethod: method === "cash" ? "cash" : "bank_transfer",
      description: `Chi trả đối soát ${settlement.settlementCode} (${method})`,
      createdBy: actor,
      status: "CONFIRMED",
    };

    const ownerPayment: OwnerPaymentRecord = {
      id: payId,
      requestId,
      organizationId: settlement.organizationId,
      settlementId: settlement.id,
      ownerId: settlement.ownerId,
      propertyId: settlement.propertyId,
      cashAccountId: cashAccount.id,
      amount: amt,
      method,
      referenceCode: refCode,
      adjustmentNote: input.adjustmentNote,
      postingId: postingRes.posting.id,
      cashTransactionId: cashTxId,
      period: settlement.period,
      paidBy: actor,
      paidAt: now,
      status: "COMPLETED",
    };

    const auditLog: AuditLog = {
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      organizationId: settlement.organizationId,
      actor,
      role: "accountant",
      action: "OWNER_PAYOUT_EXECUTED",
      entityType: "OwnerSettlementRecord",
      entityId: settlement.id,
      target: settlement.settlementCode,
      reason: `Chi trả ${amt.toLocaleString("vi-VN")} đ qua ${cashAccount.name} (còn lại: ${settlementRes.updated.remainingAmount.toLocaleString("vi-VN")} đ, ref: ${refCode}, req: ${requestId}).`,
      source: "SERVICE",
      timestamp: now,
    };

    return {
      ok: true,
      duplicate: false,
      updatedSettlement: settlementRes.updated,
      ownerPayment,
      posting: postingRes.posting,
      cashTransaction,
      auditLog,
    };
  },
};
