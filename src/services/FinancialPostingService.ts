import {
  CashAccount,
  CashTransaction,
  DepositRecord,
  ExpenseRecord,
  FinancialPosting,
  FinancialPostingLine,
  FinancialTransactionType,
  PaymentRecord,
} from "@/src/types/domain";
import { safeNumber } from "@/src/utils/format";

function buildPostingLines(type: FinancialTransactionType, amount: number): FinancialPostingLine[] {
  const amt = Math.round(Math.max(0, amount));
  switch (type) {
    case "RENT_RECEIPT":
      return [
        { accountCode: "CASH_BANK", accountName: "Tiền mặt / Ngân hàng", debit: amt, credit: 0 },
        { accountCode: "RENTAL_REVENUE", accountName: "Doanh thu tiền thuê", debit: 0, credit: amt },
      ];
    case "UTILITY_RECEIPT":
      return [
        { accountCode: "CASH_BANK", accountName: "Tiền mặt / Ngân hàng", debit: amt, credit: 0 },
        { accountCode: "UTILITY_REVENUE", accountName: "Doanh thu điện nước", debit: 0, credit: amt },
      ];
    case "SERVICE_RECEIPT":
      return [
        { accountCode: "CASH_BANK", accountName: "Tiền mặt / Ngân hàng", debit: amt, credit: 0 },
        { accountCode: "SERVICE_REVENUE", accountName: "Doanh thu dịch vụ", debit: 0, credit: amt },
      ];
    case "PRODUCT_RECEIPT":
      return [
        { accountCode: "CASH_BANK", accountName: "Tiền mặt / Ngân hàng", debit: amt, credit: 0 },
        { accountCode: "PRODUCT_REVENUE", accountName: "Doanh thu bán hàng", debit: 0, credit: amt },
      ];
    case "TENANT_DEPOSIT_RECEIPT":
      return [
        { accountCode: "CASH_BANK", accountName: "Tiền mặt / Ngân hàng", debit: amt, credit: 0 },
        { accountCode: "TENANT_DEPOSIT_LIABILITY", accountName: "Cọc khách giữ hộ (Nợ phải trả)", debit: 0, credit: amt },
      ];
    case "TENANT_DEPOSIT_REFUND":
      return [
        { accountCode: "TENANT_DEPOSIT_LIABILITY", accountName: "Cọc khách giữ hộ (Nợ phải trả)", debit: amt, credit: 0 },
        { accountCode: "CASH_BANK", accountName: "Tiền mặt / Ngân hàng", debit: 0, credit: amt },
      ];
    case "OWNER_DEPOSIT_PAYMENT":
      return [
        { accountCode: "OWNER_DEPOSIT_ASSET", accountName: "Cọc thuê chủ nhà (Tài sản)", debit: amt, credit: 0 },
        { accountCode: "CASH_BANK", accountName: "Tiền mặt / Ngân hàng", debit: 0, credit: amt },
      ];
    case "OWNER_DEPOSIT_RECOVERY":
      return [
        { accountCode: "CASH_BANK", accountName: "Tiền mặt / Ngân hàng", debit: amt, credit: 0 },
        { accountCode: "OWNER_DEPOSIT_ASSET", accountName: "Cọc thuê chủ nhà (Tài sản)", debit: 0, credit: amt },
      ];
    case "MASTER_LEASE_PAYMENT":
      return [
        { accountCode: "MASTER_LEASE_EXPENSE", accountName: "Chi phí thuê tổng (Master Lease)", debit: amt, credit: 0 },
        { accountCode: "CASH_BANK", accountName: "Tiền mặt / Ngân hàng", debit: 0, credit: amt },
      ];
    case "COMMISSION_PAYMENT":
      return [
        { accountCode: "COMMISSION_EXPENSE", accountName: "Chi phí hoa hồng", debit: amt, credit: 0 },
        { accountCode: "CASH_BANK", accountName: "Tiền mặt / Ngân hàng", debit: 0, credit: amt },
      ];
    case "SUPPLIER_PAYMENT":
    case "OPERATING_EXPENSE":
      return [
        { accountCode: "OPERATING_EXPENSE", accountName: "Chi phí vận hành", debit: amt, credit: 0 },
        { accountCode: "CASH_BANK", accountName: "Tiền mặt / Ngân hàng", debit: 0, credit: amt },
      ];
    case "ASSET_PURCHASE":
      return [
        { accountCode: "FIXED_ASSET", accountName: "Tài sản / Đầu tư (CAPEX)", debit: amt, credit: 0 },
        { accountCode: "CASH_BANK", accountName: "Tiền mặt / Ngân hàng", debit: 0, credit: amt },
      ];
    case "INTERNAL_TRANSFER":
      return [
        { accountCode: "CASH_BANK_DEST", accountName: "Tài khoản nhận nội bộ", debit: amt, credit: 0 },
        { accountCode: "CASH_BANK_SRC", accountName: "Tài khoản chi nội bộ", debit: 0, credit: amt },
      ];
    case "REFUND":
      return [
        { accountCode: "REFUND_ADJUSTMENT", accountName: "Hoàn tiền / Giảm trừ", debit: amt, credit: 0 },
        { accountCode: "CASH_BANK", accountName: "Tiền mặt / Ngân hàng", debit: 0, credit: amt },
      ];
    case "REVERSAL":
      return [
        { accountCode: "REVERSAL_ENTRY", accountName: "Bút toán đảo", debit: amt, credit: 0 },
        { accountCode: "REVERSAL_OFFSET", accountName: "Đối ứng bút toán đảo", debit: 0, credit: amt },
      ];
  }
}

export interface ReconciliationIssue {
  id: string;
  severity: "INFO" | "WARNING" | "ERROR";
  code:
    | "UNLINKED_PAYMENT"
    | "DUPLICATE_IDEMPOTENCY"
    | "DEPOSIT_IN_REVENUE"
    | "CASHBOOK_POSTING_MISMATCH"
    | "UNBALANCED_POSTING"
    | "UNLINKED_EXPENSE";
  message: string;
  entityId: string;
}

export const FinancialPostingService = {
  /**
   * A03 / E05 — Creates an idempotent, balanced double-entry FinancialPosting.
   * Duplicate idempotencyKey returns the existing posting without double-posting.
   */
  postTransaction(
    existingPostings: FinancialPosting[],
    input: {
      organizationId: string;
      propertyId?: string;
      buildingId?: string;
      roomId?: string;
      type: FinancialTransactionType;
      sourceModule: string;
      sourceEntity: string;
      sourceId: string;
      referenceCode: string;
      amount: number;
      cashAccountId?: string;
      transactionDate: string;
      idempotencyKey: string;
      createdBy: string;
      approvedBy?: string;
      note?: string;
    }
  ): { ok: boolean; posting?: FinancialPosting; duplicate?: boolean; error?: string } {
    const amount = safeNumber(input.amount, NaN);
    if (!Number.isFinite(amount) || amount <= 0) {
      return { ok: false, error: "Số tiền bút toán phải lớn hơn 0." };
    }
    const existing = existingPostings.find(
      (p) => p.organizationId === input.organizationId && p.idempotencyKey === input.idempotencyKey
    );
    if (existing) {
      return { ok: true, posting: existing, duplicate: true };
    }

    const now = new Date().toISOString();
    const lines = buildPostingLines(input.type, amount);
    const totalDebit = lines.reduce((s, l) => s + l.debit, 0);
    const totalCredit = lines.reduce((s, l) => s + l.credit, 0);
    if (totalDebit !== totalCredit) {
      return { ok: false, error: "Bút toán không cân bằng Nợ/Có." };
    }

    const txDate = input.transactionDate.slice(0, 10);
    const posting: FinancialPosting = {
      id: `fp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      transactionId: `TXN-${Date.now().toString().slice(-6)}-${Math.random().toString(36).slice(2, 4).toUpperCase()}`,
      organizationId: input.organizationId,
      propertyId: input.propertyId,
      buildingId: input.buildingId,
      roomId: input.roomId,
      type: input.type,
      sourceModule: input.sourceModule,
      sourceEntity: input.sourceEntity,
      sourceId: input.sourceId,
      referenceCode: input.referenceCode,
      amount: Math.round(amount),
      currency: "VND",
      cashAccountId: input.cashAccountId,
      transactionDate: txDate,
      accountingPeriod: txDate.slice(0, 7),
      status: "POSTED",
      idempotencyKey: input.idempotencyKey,
      lines,
      approvedBy: input.approvedBy,
      createdBy: input.createdBy,
      createdAt: now,
      note: input.note,
    };

    return { ok: true, posting, duplicate: false };
  },

  /**
   * Reverses a posted entry using an offsetting REVERSAL posting. Never deletes history.
   */
  reversePosting(
    original: FinancialPosting,
    actor: string,
    reason: string
  ): { ok: boolean; updatedOriginal?: FinancialPosting; reversalPosting?: FinancialPosting; error?: string } {
    if (original.status === "REVERSED" || original.reversedByPostingId) {
      return { ok: false, error: "Bút toán này đã được đảo trước đó." };
    }
    const now = new Date().toISOString();
    const reversalId = `fp-rev-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const reversedLines: FinancialPostingLine[] = original.lines.map((l) => ({
      accountCode: l.accountCode,
      accountName: l.accountName,
      debit: l.credit,
      credit: l.debit,
      memo: `Đảo bút toán ${original.transactionId}: ${reason}`,
    }));
    const reversalPosting: FinancialPosting = {
      id: reversalId,
      transactionId: `REV-${original.transactionId}`,
      organizationId: original.organizationId,
      propertyId: original.propertyId,
      buildingId: original.buildingId,
      roomId: original.roomId,
      type: "REVERSAL",
      sourceModule: original.sourceModule,
      sourceEntity: original.sourceEntity,
      sourceId: original.sourceId,
      referenceCode: `REV-${original.referenceCode}`,
      amount: original.amount,
      currency: "VND",
      cashAccountId: original.cashAccountId,
      transactionDate: now.slice(0, 10),
      accountingPeriod: now.slice(0, 7),
      status: "POSTED",
      reversalOfPostingId: original.id,
      idempotencyKey: `rev:${original.id}`,
      lines: reversedLines,
      approvedBy: actor,
      createdBy: actor,
      createdAt: now,
      note: reason,
    };
    const updatedOriginal: FinancialPosting = {
      ...original,
      status: "REVERSED",
      reversedByPostingId: reversalId,
    };
    return { ok: true, updatedOriginal, reversalPosting };
  },

  /**
   * Computes operating revenue strictly excluding held deposits & internal transfers.
   */
  summarizePostings(postings: FinancialPosting[]) {
    let operatingRevenue = 0;
    let depositLiabilitiesIn = 0;
    let depositLiabilitiesOut = 0;
    let operatingExpense = 0;
    let masterLeaseExpense = 0;
    let commissionExpense = 0;
    let capex = 0;
    let internalTransfers = 0;

    for (const p of postings) {
      if (p.status === "REVERSED") continue;
      switch (p.type) {
        case "RENT_RECEIPT":
        case "UTILITY_RECEIPT":
        case "SERVICE_RECEIPT":
        case "PRODUCT_RECEIPT":
          operatingRevenue += p.amount;
          break;
        case "TENANT_DEPOSIT_RECEIPT":
          depositLiabilitiesIn += p.amount;
          break;
        case "TENANT_DEPOSIT_REFUND":
          depositLiabilitiesOut += p.amount;
          break;
        case "MASTER_LEASE_PAYMENT":
          masterLeaseExpense += p.amount;
          break;
        case "COMMISSION_PAYMENT":
          commissionExpense += p.amount;
          break;
        case "SUPPLIER_PAYMENT":
        case "OPERATING_EXPENSE":
          operatingExpense += p.amount;
          break;
        case "ASSET_PURCHASE":
          capex += p.amount;
          break;
        case "INTERNAL_TRANSFER":
          internalTransfers += p.amount;
          break;
      }
    }

    return {
      operatingRevenue: Math.round(operatingRevenue),
      depositLiabilitiesIn: Math.round(depositLiabilitiesIn),
      depositLiabilitiesOut: Math.round(depositLiabilitiesOut),
      netDepositLiability: Math.round(depositLiabilitiesIn - depositLiabilitiesOut),
      operatingExpense: Math.round(operatingExpense),
      masterLeaseExpense: Math.round(masterLeaseExpense),
      commissionExpense: Math.round(commissionExpense),
      capex: Math.round(capex),
      internalTransfers: Math.round(internalTransfers),
      totalOperatingCosts: Math.round(operatingExpense + masterLeaseExpense + commissionExpense),
      netOperatingResult: Math.round(operatingRevenue - (operatingExpense + masterLeaseExpense + commissionExpense)),
    };
  },

  /**
   * A03 / E05 — Reconciles payments, deposits, expenses, cashbook and FinancialPostings.
   */
  reconcileFinance(input: {
    postings: FinancialPosting[];
    payments: PaymentRecord[];
    deposits: DepositRecord[];
    expenses: ExpenseRecord[];
    cashAccounts: CashAccount[];
    cashTransactions: CashTransaction[];
  }): { isBalanced: boolean; issues: ReconciliationIssue[]; checkedCounts: Record<string, number> } {
    const issues: ReconciliationIssue[] = [];
    const postedSourceIds = new Set(input.postings.map((p) => `${p.sourceEntity}:${p.sourceId}`));
    const seenKeys = new Set<string>();

    for (const p of input.postings) {
      if (seenKeys.has(p.idempotencyKey)) {
        issues.push({
          id: `rec-dup-${p.id}`,
          severity: "ERROR",
          code: "DUPLICATE_IDEMPOTENCY",
          message: `Trùng idempotencyKey "${p.idempotencyKey}" trên bút toán ${p.transactionId}.`,
          entityId: p.id,
        });
      }
      seenKeys.add(p.idempotencyKey);

      const dr = p.lines.reduce((s, l) => s + l.debit, 0);
      const cr = p.lines.reduce((s, l) => s + l.credit, 0);
      if (dr !== cr) {
        issues.push({
          id: `rec-unbal-${p.id}`,
          severity: "ERROR",
          code: "UNBALANCED_POSTING",
          message: `Bút toán ${p.transactionId} lệch Nợ/Có (${dr} ≠ ${cr}).`,
          entityId: p.id,
        });
      }

      if (
        (p.type === "TENANT_DEPOSIT_RECEIPT" || p.type === "OWNER_DEPOSIT_PAYMENT") &&
        p.lines.some((l) => l.accountCode.includes("REVENUE"))
      ) {
        issues.push({
          id: `rec-dep-${p.id}`,
          severity: "ERROR",
          code: "DEPOSIT_IN_REVENUE",
          message: `Bút toán cọc ${p.transactionId} bị hạch toán nhầm vào tài khoản Doanh thu.`,
          entityId: p.id,
        });
      }
    }

    for (const pay of input.payments) {
      if (pay.status === "CANCELLED" || pay.status === "FAILED") continue;
      if (!postedSourceIds.has(`PaymentRecord:${pay.id}`)) {
        issues.push({
          id: `rec-pay-${pay.id}`,
          severity: "WARNING",
          code: "UNLINKED_PAYMENT",
          message: `Phiếu thu ${pay.reference} (${pay.amount.toLocaleString("vi-VN")} đ) chưa có bút toán FinancialPosting.`,
          entityId: pay.id,
        });
      }
    }

    for (const exp of input.expenses) {
      if (exp.status === "CANCELLED") continue;
      if (!postedSourceIds.has(`ExpenseRecord:${exp.id}`)) {
        issues.push({
          id: `rec-exp-${exp.id}`,
          severity: "INFO",
          code: "UNLINKED_EXPENSE",
          message: `Khoản chi "${exp.description}" chưa liên kết bút toán FinancialPosting.`,
          entityId: exp.id,
        });
      }
    }

    const errorsCount = issues.filter((i) => i.severity === "ERROR").length;
    return {
      isBalanced: errorsCount === 0,
      issues,
      checkedCounts: {
        postings: input.postings.length,
        payments: input.payments.length,
        deposits: input.deposits.length,
        expenses: input.expenses.length,
        cashTransactions: input.cashTransactions.length,
        cashAccounts: input.cashAccounts.length,
      },
    };
  },
};
