import {
  DepositRecord,
  DepositStatus,
  DepositTransaction,
  DepositTransactionType,
} from "@/src/types/domain";
import { safeNumber } from "@/src/utils/format";

export interface DepositLedgerSummary {
  totalReceipts: number;
  totalRefunds: number;
  totalDeductions: number;
  netAdjustments: number;
  currentBalance: number;
  outstandingAmount: number;
  derivedStatus: DepositStatus;
}

export const DepositService = {
  /**
   * Computes exact deposit balance strictly from DepositTransactions (or legacy snapshot if no tx exist).
   * Formula: Receipts - Refunds - Deductions + NetAdjustments
   */
  computeLedger(record: DepositRecord): DepositLedgerSummary {
    const txs = record.transactions || [];
    let totalReceipts = 0;
    let totalReversals = 0;
    let totalRefunds = 0;
    let totalDeductions = 0;
    let netAdjustments = 0;

    if (txs.length > 0) {
      for (const tx of txs) {
        const amt = Math.max(0, safeNumber(tx.amount, 0));
        switch (tx.type) {
          case "RECEIPT":
            totalReceipts += amt;
            break;
          case "REFUND":
            totalRefunds += amt;
            break;
          case "DEDUCTION":
            totalDeductions += amt;
            break;
          case "REVERSAL":
            totalReversals += amt;
            break;
          case "ADJUSTMENT":
            netAdjustments += safeNumber(tx.amount, 0);
            break;
        }
      }
      totalReceipts = Math.max(0, totalReceipts - totalReversals);
    } else {
      totalReceipts = Math.max(0, safeNumber(record.receivedAmount, 0));
      totalRefunds = Math.max(0, safeNumber(record.refundedAmount, 0));
      totalDeductions = Math.max(0, safeNumber(record.deductionAmount, 0));
      netAdjustments = safeNumber(record.adjustmentNetAmount, 0);
    }

    const currentBalance = Math.max(
      0,
      Math.round(totalReceipts - totalRefunds - totalDeductions + netAdjustments)
    );
    const isSettled = record.status === "SETTLED" || record.status === "refunded";
    const required = Math.max(0, safeNumber(record.requiredAmount, 0));
    const outstandingAmount = isSettled ? 0 : Math.max(0, required - totalReceipts);

    let derivedStatus: DepositStatus = "PENDING";
    if (record.status === "DISPUTED") {
      derivedStatus = "DISPUTED";
    } else if (required === 0 && totalReceipts === 0) {
      derivedStatus = "NOT_REQUIRED";
    } else if (totalReceipts === 0) {
      derivedStatus = "PENDING";
    } else if (totalRefunds + totalDeductions >= totalReceipts && currentBalance === 0) {
      derivedStatus = totalRefunds > 0 && totalDeductions === 0 ? "REFUNDED" : "SETTLED";
    } else if (totalRefunds > 0) {
      derivedStatus = "PARTIALLY_REFUNDED";
    } else if (totalDeductions > 0) {
      derivedStatus = "PARTIALLY_DEDUCTED";
    } else if (totalReceipts < required) {
      derivedStatus = "PARTIALLY_RECEIVED";
    } else {
      derivedStatus = "FULLY_RECEIVED";
    }

    return {
      totalReceipts: Math.round(totalReceipts),
      totalRefunds: Math.round(totalRefunds),
      totalDeductions: Math.round(totalDeductions),
      netAdjustments: Math.round(netAdjustments),
      currentBalance,
      outstandingAmount: Math.round(outstandingAmount),
      derivedStatus,
    };
  },

  /**
   * Creates a new DepositRecord when a contract is created.
   * CRITICAL V1.1 FIX: receivedAmount MUST start at 0 until an actual RECEIPT transaction occurs.
   */
  createPendingDeposit(input: {
    organizationId: string;
    contractId: string;
    roomId: string;
    tenantId: string;
    requiredAmount: number;
  }): DepositRecord {
    const now = new Date().toISOString();
    const required = Math.max(0, Math.round(safeNumber(input.requiredAmount, 0)));
    return {
      id: `dep-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      organizationId: input.organizationId,
      contractId: input.contractId,
      roomId: input.roomId,
      tenantId: input.tenantId,
      requiredAmount: required,
      receivedAmount: 0,
      refundedAmount: 0,
      deductionAmount: 0,
      adjustmentNetAmount: 0,
      outstandingAmount: required,
      currentBalance: 0,
      status: required === 0 ? "NOT_REQUIRED" : "PENDING",
      receivedAt: "",
      updatedAt: now,
      transactions: [],
    };
  },

  applyTransaction(
    record: DepositRecord,
    input: {
      type: DepositTransactionType;
      amount: number;
      reason: string;
      performedBy: string;
      referenceCode?: string;
      proofNote?: string;
    }
  ): { ok: boolean; record?: DepositRecord; transaction?: DepositTransaction; error?: string } {
    const amount = safeNumber(input.amount, NaN);
    if (!Number.isFinite(amount) || amount <= 0) {
      return { ok: false, error: "Số tiền giao dịch cọc phải lớn hơn 0." };
    }
    if ((input.type === "DEDUCTION" || input.type === "REFUND") && !input.reason.trim()) {
      return { ok: false, error: "Bắt buộc nhập lý do cho giao dịch hoàn/khấu trừ cọc." };
    }

    const current = this.computeLedger(record);
    if ((input.type === "REFUND" || input.type === "DEDUCTION") && amount > current.currentBalance) {
      return {
        ok: false,
        error: `Số tiền vượt quá số dư cọc đang giữ (${current.currentBalance.toLocaleString("vi-VN")} đ).`,
      };
    }

    const now = new Date().toISOString();
    const tx: DepositTransaction = {
      id: `dtx-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      depositId: record.id,
      organizationId: record.organizationId,
      contractId: record.contractId,
      type: input.type,
      amount: Math.round(amount),
      reason: input.reason.trim() || "Ghi nhận giao dịch tiền cọc",
      referenceCode: input.referenceCode?.trim() || `DEP-${Date.now().toString().slice(-6)}`,
      performedBy: input.performedBy,
      createdAt: now,
      proofNote: input.proofNote,
    };

    const existingTxs = record.transactions && record.transactions.length > 0
      ? record.transactions
      : record.receivedAmount > 0
        ? [
            {
              id: `dtx-init-${record.id}`,
              depositId: record.id,
              organizationId: record.organizationId,
              contractId: record.contractId,
              type: "RECEIPT" as const,
              amount: record.receivedAmount,
              reason: "Số dư cọc ban đầu trước nâng cấp V1.1",
              referenceCode: `INIT-${record.id}`,
              performedBy: "Hệ thống migration",
              createdAt: record.receivedAt || now,
            },
          ]
        : [];

    const nextRecordBase: DepositRecord = {
      ...record,
      transactions: [tx, ...existingTxs],
      receivedAt: record.receivedAt || (input.type === "RECEIPT" ? now.slice(0, 10) : ""),
      updatedAt: now,
      deductionReason: input.type === "DEDUCTION" ? tx.reason : record.deductionReason,
    };
    const nextLedger = this.computeLedger(nextRecordBase);
    return {
      ok: true,
      transaction: tx,
      record: {
        ...nextRecordBase,
        receivedAmount: nextLedger.totalReceipts,
        refundedAmount: nextLedger.totalRefunds,
        deductionAmount: nextLedger.totalDeductions,
        adjustmentNetAmount: nextLedger.netAdjustments,
        currentBalance: nextLedger.currentBalance,
        outstandingAmount: nextLedger.outstandingAmount,
        status: nextLedger.derivedStatus,
      },
    };
  },

  summarizePortfolio(records: DepositRecord[]) {
    let required = 0;
    let received = 0;
    let outstanding = 0;
    let heldBalance = 0;
    let refunded = 0;
    let deducted = 0;
    let disputedCount = 0;

    for (const r of records) {
      const l = this.computeLedger(r);
      required += Math.max(0, safeNumber(r.requiredAmount, 0));
      received += l.totalReceipts;
      outstanding += l.outstandingAmount;
      heldBalance += l.currentBalance;
      refunded += l.totalRefunds;
      deducted += l.totalDeductions;
      if (l.derivedStatus === "DISPUTED") disputedCount++;
    }

    return { required, received, outstanding, heldBalance, refunded, deducted, disputedCount };
  },
};
