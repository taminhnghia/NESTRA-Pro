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

  /**
   * A02 — Computes valid carry-forward balance for a room transfer.
   * NEVER assumes requiredAmount === receivedAmount; strictly derives from DepositLedger.
   */
  computeCarryForward(sourceDeposit: DepositRecord | undefined, newDepositRequirement: number): {
    oldDepositBalance: number;
    newDepositRequirement: number;
    amountCarried: number;
    requiredAdditionalDeposit: number;
    excessDepositToResolve: number;
  } {
    const req = Math.max(0, Math.round(safeNumber(newDepositRequirement, 0)));
    const sourceLedger = sourceDeposit
      ? this.computeLedger(sourceDeposit)
      : { currentBalance: 0, totalReceipts: 0, totalRefunds: 0, totalDeductions: 0, netAdjustments: 0, outstandingAmount: 0, derivedStatus: "PENDING" as const };
    const transferable = Math.max(0, sourceLedger.currentBalance);
    const amountCarried = Math.min(transferable, req);
    const requiredAdditionalDeposit = Math.max(0, req - transferable);
    const excessDepositToResolve = Math.max(0, transferable - req);
    return {
      oldDepositBalance: transferable,
      newDepositRequirement: req,
      amountCarried,
      requiredAdditionalDeposit,
      excessDepositToResolve,
    };
  },

  /**
   * A02 — Atomically moves actual valid deposit balance from sourceDeposit to destinationDeposit
   * via paired TRANSFER_OUT / TRANSFER_IN DepositTransferRecord entries. NEVER creates duplicate cash receipts.
   */
  executeDepositTransfer(input: {
    sourceDeposit: DepositRecord;
    destinationContractId: string;
    destinationRoomId: string;
    newDepositRequirement: number;
    transferReferenceId: string;
    performedBy: string;
    reason: string;
  }): {
    ok: boolean;
    updatedSourceDeposit?: DepositRecord;
    destinationDeposit?: DepositRecord;
    transferRecords?: import("@/src/types/v13").DepositTransferRecord[];
    summary?: {
      oldDepositBalance: number;
      newDepositRequirement: number;
      amountCarried: number;
      requiredAdditionalDeposit: number;
      excessDepositToResolve: number;
    };
    error?: string;
  } {
    const summary = this.computeCarryForward(input.sourceDeposit, input.newDepositRequirement);
    const now = new Date().toISOString();
    const destId = `dep-trf-${input.transferReferenceId}`;
    const transferAmount = summary.amountCarried;

    if (transferAmount < 0) {
      return { ok: false, error: "Số tiền chuyển cọc không hợp lệ." };
    }

    const updatedSourceTxs = [...(input.sourceDeposit.transactions || [])];
    const destTxs: DepositTransaction[] = [];
    const transferRecords: import("@/src/types/v13").DepositTransferRecord[] = [];

    if (transferAmount > 0) {
      const refOut = `TRF-OUT-${input.transferReferenceId.slice(-6)}`;
      const refIn = `TRF-IN-${input.transferReferenceId.slice(-6)}`;
      // Ensure ledger has an initial receipt tx if legacy deposit had balance without tx list
      if (updatedSourceTxs.length === 0 && summary.oldDepositBalance > 0) {
        updatedSourceTxs.push({
          id: `dtx-init-${input.sourceDeposit.id}`,
          depositId: input.sourceDeposit.id,
          organizationId: input.sourceDeposit.organizationId,
          contractId: input.sourceDeposit.contractId,
          type: "RECEIPT",
          amount: summary.oldDepositBalance,
          reason: "Số dư cọc gốc trước khi chuyển phòng",
          referenceCode: `INIT-${input.sourceDeposit.id}`,
          performedBy: "Hệ thống",
          createdAt: input.sourceDeposit.receivedAt || now,
        });
      }
      // Record deduction-equivalent reversal/transfer-out on source WITHOUT creating refund cash outflow
      updatedSourceTxs.unshift({
        id: `dtx-tout-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        depositId: input.sourceDeposit.id,
        organizationId: input.sourceDeposit.organizationId,
        contractId: input.sourceDeposit.contractId,
        type: "REVERSAL",
        amount: transferAmount,
        reason: `Chuyển cọc sang HĐ mới (${input.reason})`,
        referenceCode: refOut,
        performedBy: input.performedBy,
        createdAt: now,
      });

      // Record carried balance on destination as ADJUSTMENT (non-cash carry forward)
      destTxs.push({
        id: `dtx-tin-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        depositId: destId,
        organizationId: input.sourceDeposit.organizationId,
        contractId: input.destinationContractId,
        type: "ADJUSTMENT",
        amount: transferAmount,
        reason: `Nhận chuyển cọc từ HĐ cũ (${input.reason})`,
        referenceCode: refIn,
        performedBy: input.performedBy,
        createdAt: now,
      });

      const afterSourceBalance = Math.max(0, summary.oldDepositBalance - transferAmount);
      transferRecords.push(
        {
          id: `dtr-out-${Date.now()}-1`,
          transferReferenceId: input.transferReferenceId,
          organizationId: input.sourceDeposit.organizationId,
          sourceDepositId: input.sourceDeposit.id,
          destinationDepositId: destId,
          sourceContractId: input.sourceDeposit.contractId || "",
          destinationContractId: input.destinationContractId,
          type: "TRANSFER_OUT",
          amount: transferAmount,
          beforeSourceBalance: summary.oldDepositBalance,
          afterSourceBalance,
          beforeDestBalance: 0,
          afterDestBalance: transferAmount,
          reason: input.reason,
          performedBy: input.performedBy,
          createdAt: now,
        },
        {
          id: `dtr-in-${Date.now()}-2`,
          transferReferenceId: input.transferReferenceId,
          organizationId: input.sourceDeposit.organizationId,
          sourceDepositId: input.sourceDeposit.id,
          destinationDepositId: destId,
          sourceContractId: input.sourceDeposit.contractId || "",
          destinationContractId: input.destinationContractId,
          type: "TRANSFER_IN",
          amount: transferAmount,
          beforeSourceBalance: summary.oldDepositBalance,
          afterSourceBalance,
          beforeDestBalance: 0,
          afterDestBalance: transferAmount,
          reason: input.reason,
          performedBy: input.performedBy,
          createdAt: now,
        }
      );
    }

    const srcBase: DepositRecord = {
      ...input.sourceDeposit,
      transactions: updatedSourceTxs,
      updatedAt: now,
    };
    const srcLedger = this.computeLedger(srcBase);
    const updatedSourceDeposit: DepositRecord = {
      ...srcBase,
      receivedAmount: srcLedger.totalReceipts,
      refundedAmount: srcLedger.totalRefunds,
      deductionAmount: srcLedger.totalDeductions,
      adjustmentNetAmount: srcLedger.netAdjustments,
      currentBalance: srcLedger.currentBalance,
      outstandingAmount: srcLedger.outstandingAmount,
      status: summary.excessDepositToResolve > 0 ? "PARTIALLY_REFUNDED" : srcLedger.currentBalance === 0 ? "SETTLED" : srcLedger.derivedStatus,
    };

    const destStatus: DepositStatus =
      summary.newDepositRequirement === 0
        ? "NOT_REQUIRED"
        : transferAmount === 0
          ? "PENDING"
          : transferAmount < summary.newDepositRequirement
            ? "PARTIALLY_RECEIVED"
            : "FULLY_RECEIVED";

    const destinationDeposit: DepositRecord = {
      id: destId,
      organizationId: input.sourceDeposit.organizationId,
      contractId: input.destinationContractId,
      roomId: input.destinationRoomId,
      tenantId: input.sourceDeposit.tenantId,
      requiredAmount: summary.newDepositRequirement,
      receivedAmount: transferAmount,
      refundedAmount: 0,
      deductionAmount: 0,
      adjustmentNetAmount: transferAmount,
      currentBalance: transferAmount,
      outstandingAmount: summary.requiredAdditionalDeposit,
      status: destStatus,
      receivedAt: transferAmount > 0 ? now.slice(0, 10) : "",
      updatedAt: now,
      transactions: destTxs,
    };

    return { ok: true, updatedSourceDeposit, destinationDeposit, transferRecords, summary };
  },
};
