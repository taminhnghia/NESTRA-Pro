import type {
  AuditLog,
  CommissionClawbackReceivable,
  CommissionDispute,
  CommissionEntitlement,
  CommissionPaymentRecord,
  CommissionStatus,
  CommissionWorkflowEvent,
  FinancialPosting,
} from "@/src/types/domain";
import { FinancialPostingService } from "./FinancialPostingService";

/**
 * V2.0 Phase 0 — Standardized Commission Lifecycle Transition Matrix.
 * Supports Draft(ESTIMATED) → Pending → Eligible → Approved → Partially Paid → Paid,
 * plus Disputed, Cancelled, Reversed, Adjusted.
 */
export const COMMISSION_TRANSITIONS: Record<CommissionStatus, CommissionStatus[]> = {
  ESTIMATED: ["PENDING_ELIGIBILITY", "ELIGIBLE", "CANCELLED"],
  PENDING_ELIGIBILITY: ["ELIGIBLE", "DISPUTED", "CANCELLED"],
  ELIGIBLE: ["PENDING_APPROVAL", "APPROVED", "DISPUTED", "CANCELLED"],
  PENDING_APPROVAL: ["APPROVED", "ELIGIBLE", "DISPUTED", "CANCELLED"],
  APPROVED: ["PAYABLE", "PARTIALLY_PAID", "PAID", "DISPUTED", "CANCELLED", "REVERSED"],
  PAYABLE: ["PARTIALLY_PAID", "PAID", "DISPUTED", "CANCELLED", "REVERSED"],
  PARTIALLY_PAID: ["PARTIALLY_PAID", "PAID", "DISPUTED", "REVERSED"],
  PAID: ["DISPUTED", "REVERSED", "ADJUSTED"],
  DISPUTED: ["ELIGIBLE", "APPROVED", "CANCELLED", "REVERSED"],
  ADJUSTED: ["APPROVED", "PAYABLE", "PARTIALLY_PAID", "PAID", "REVERSED"],
  REVERSED: [],
  CANCELLED: [],
};

const PAYABLE_STATUSES = new Set<CommissionStatus>(["APPROVED", "PAYABLE", "PARTIALLY_PAID"]);

export interface AtomicCommissionPaymentResult {
  ok: boolean;
  duplicate?: boolean;
  error?: string;
  updatedEntitlement?: CommissionEntitlement;
  paymentRecord?: CommissionPaymentRecord;
  posting?: FinancialPosting;
  auditLog?: AuditLog;
  workflowEvent?: CommissionWorkflowEvent;
}

export interface AtomicCommissionReversalResult {
  ok: boolean;
  error?: string;
  updatedEntitlement?: CommissionEntitlement;
  clawbackReceivable?: CommissionClawbackReceivable;
  adjustmentPosting?: FinancialPosting;
  auditLog?: AuditLog;
  workflowEvent?: CommissionWorkflowEvent;
}

export function canTransitionCommission(from: CommissionStatus, to: CommissionStatus): boolean {
  return COMMISSION_TRANSITIONS[from]?.includes(to) ?? false;
}

/**
 * Generates a deterministic/stable client request ID for a payment draft.
 * Callers MUST keep this ID stable when retrying the exact same payment click.
 */
export function buildCommissionRequestId(entitlementId: string, sequenceHint?: string): string {
  const hint = sequenceHint || `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  return `creq:${entitlementId}:${hint}`;
}

export const CommissionCoordinator = {
  canTransition: canTransitionCommission,

  approveEntitlement(input: {
    entitlement: CommissionEntitlement;
    actor: string;
    note?: string;
  }): { ok: boolean; updated?: CommissionEntitlement; event?: CommissionWorkflowEvent; auditLog?: AuditLog; error?: string } {
    const { entitlement, actor, note } = input;
    if (!canTransitionCommission(entitlement.status, "APPROVED")) {
      return {
        ok: false,
        error: `Không thể duyệt hoa hồng từ trạng thái "${entitlement.status}".`,
      };
    }
    const now = new Date().toISOString();
    const updated: CommissionEntitlement = {
      ...entitlement,
      status: "APPROVED",
      approvedBy: actor,
    };
    return {
      ok: true,
      updated,
      event: {
        id: `cwe-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        entitlementId: entitlement.id,
        fromStatus: entitlement.status,
        toStatus: "APPROVED",
        actor,
        reason: note,
        at: now,
      },
      auditLog: {
        id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        organizationId: entitlement.organizationId,
        actor,
        role: "accountant",
        action: "COMMISSION_APPROVED",
        entityType: "CommissionEntitlement",
        entityId: entitlement.id,
        target: entitlement.policySnapshot.code,
        reason: `Duyệt hoa hồng ${entitlement.policySnapshot.code} (${entitlement.grossAmount.toLocaleString("vi-VN")} đ).`,
        source: "SERVICE",
        timestamp: now,
      },
    };
  },

  /**
   * V2.0 Phase 0 — Atomic, idempotent commission payment executor.
   * - Validates finite positive amount <= remainingAmount
   * - Blocks payment on unapproved, disputed, cancelled, reversed, or fully paid items
   * - Enforces stable `requestId` idempotency so retries NEVER double-pay or double-post
   * - Executes FinancialPostingService FIRST; if posting fails, returns ZERO state mutation
   * - Supports partial payments cleanly until remaining === 0 → PAID
   */
  executeCommissionPayment(input: {
    entitlement: CommissionEntitlement;
    amount: number;
    requestId: string;
    method?: CommissionPaymentRecord["method"];
    note?: string;
    actor: string;
    existingPayments: CommissionPaymentRecord[];
    existingPostings: FinancialPosting[];
    expectedRevision?: number;
    currentRevision?: number;
  }): AtomicCommissionPaymentResult {
    const {
      entitlement,
      requestId,
      actor,
      existingPayments,
      existingPostings,
      expectedRevision,
      currentRevision,
    } = input;

    if (!requestId || !requestId.trim()) {
      return { ok: false, error: "Thiếu requestId ổn định để chống thanh toán trùng." };
    }

    // Check optimistic revision conflict (multi-tab safety)
    if (
      expectedRevision !== undefined &&
      currentRevision !== undefined &&
      currentRevision > expectedRevision
    ) {
      return {
        ok: false,
        error: `Xung đột phiên bản dữ liệu (hiện tại rev ${currentRevision} > mong đợi rev ${expectedRevision}). Vui lòng tải lại trước khi thanh toán.`,
      };
    }

    // Idempotency check: retrying the SAME requestId returns the exact recorded outcome!
    const existingTx = existingPayments.find((p) => p.requestId === requestId);
    if (existingTx) {
      const matchedPosting = existingPostings.find((fp) => fp.id === existingTx.postingId);
      return {
        ok: true,
        duplicate: true,
        paymentRecord: existingTx,
        posting: matchedPosting,
        updatedEntitlement: entitlement,
      };
    }

    // Lifecycle gate
    if (!PAYABLE_STATUSES.has(entitlement.status)) {
      return {
        ok: false,
        error: `Không thể thanh toán hoa hồng ở trạng thái "${entitlement.status}". Chỉ thanh toán khi Đã duyệt / Chờ chi / Trả một phần.`,
      };
    }

    // Numeric safety guard
    if (typeof input.amount !== "number" || !Number.isFinite(input.amount) || Number.isNaN(input.amount)) {
      return { ok: false, error: "Số tiền thanh toán không hợp lệ (NaN / Infinity)." };
    }
    const amt = Math.round(input.amount);
    if (amt <= 0) {
      return { ok: false, error: "Số tiền thanh toán phải lớn hơn 0." };
    }

    const authoritativeRemaining = Math.max(0, Math.round(entitlement.grossAmount - entitlement.paidAmount));
    if (amt > authoritativeRemaining) {
      return {
        ok: false,
        error: `Số tiền thanh toán (${amt.toLocaleString("vi-VN")} đ) vượt số còn lại (${authoritativeRemaining.toLocaleString("vi-VN")} đ).`,
      };
    }

    const now = new Date().toISOString();
    const txId = `cpay-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    // STEP 1: Create FinancialPosting FIRST (atomic guard — if posting fails, balance is NEVER modified!)
    const postingRes = FinancialPostingService.postTransaction(existingPostings, {
      organizationId: entitlement.organizationId,
      roomId: entitlement.roomId,
      type: "COMMISSION_PAYMENT",
      sourceModule: "Commission",
      sourceEntity: "CommissionPaymentRecord",
      sourceId: txId,
      referenceCode: `HH-${entitlement.id.slice(-5).toUpperCase()}-${existingPayments.filter((p) => p.entitlementId === entitlement.id).length + 1}`,
      amount: amt,
      transactionDate: now.slice(0, 10),
      idempotencyKey: `commpay:req:${requestId}`,
      createdBy: actor,
      approvedBy: entitlement.approvedBy,
      note: input.note || `Chi hoa hồng ${entitlement.policySnapshot.code}`,
    });

    if (!postingRes.ok || !postingRes.posting) {
      return {
        ok: false,
        error: `Hạch toán tài chính thất bại — đã hủy giao dịch để bảo toàn số dư: ${postingRes.error || "Unknown error"}`,
      };
    }

    // STEP 2: Derive updated entitlement, payment record, workflow event & audit log together
    const nextPaid = Math.round(entitlement.paidAmount + amt);
    const nextRemaining = Math.max(0, Math.round(entitlement.grossAmount - nextPaid));
    const nextStatus: CommissionStatus = nextRemaining === 0 ? "PAID" : "PARTIALLY_PAID";

    const updatedEntitlement: CommissionEntitlement = {
      ...entitlement,
      paidAmount: nextPaid,
      remainingAmount: nextRemaining,
      status: nextStatus,
    };

    const paymentRecord: CommissionPaymentRecord = {
      id: txId,
      requestId,
      organizationId: entitlement.organizationId,
      entitlementId: entitlement.id,
      amount: amt,
      method: input.method || "bank_transfer",
      postingId: postingRes.posting.id,
      paidBy: actor,
      paidAt: now,
      note: input.note,
      status: "COMPLETED",
    };

    const workflowEvent: CommissionWorkflowEvent = {
      id: `cwe-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      entitlementId: entitlement.id,
      fromStatus: entitlement.status,
      toStatus: nextStatus,
      actor,
      reason: `Thanh toán ${amt.toLocaleString("vi-VN")} đ (${requestId})`,
      at: now,
    };

    const auditLog: AuditLog = {
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      organizationId: entitlement.organizationId,
      actor,
      role: "accountant",
      action: nextStatus === "PAID" ? "COMMISSION_PAID_FULL" : "COMMISSION_PAID_PARTIAL",
      entityType: "CommissionEntitlement",
      entityId: entitlement.id,
      target: entitlement.policySnapshot.code,
      reason: `Chi trả hoa hồng ${amt.toLocaleString("vi-VN")} đ (còn lại: ${nextRemaining.toLocaleString("vi-VN")} đ). RequestId: ${requestId}.`,
      source: "SERVICE",
      timestamp: now,
    };

    return {
      ok: true,
      duplicate: false,
      updatedEntitlement,
      paymentRecord,
      posting: postingRes.posting,
      workflowEvent,
      auditLog,
    };
  },

  /**
   * V2.0 Phase 0 — Reverses a CommissionEntitlement.
   * Requires a non-empty real reason.
   * If already paid (paidAmount > 0), creates a Clawback Receivable (status=OPEN) + adjustment REVERSAL posting.
   * NEVER assumes cash has been recovered until a real refund receipt is recorded!
   */
  reverseWithClawback(input: {
    entitlement: CommissionEntitlement;
    reason: string;
    actor: string;
    existingPostings: FinancialPosting[];
  }): AtomicCommissionReversalResult {
    const { entitlement, actor, existingPostings } = input;
    const reason = (input.reason || "").trim();
    if (!reason) {
      return { ok: false, error: "Bắt buộc nhập lý do thực tế khi đảo/thu hồi hoa hồng." };
    }
    if (!canTransitionCommission(entitlement.status, "REVERSED")) {
      return { ok: false, error: `Không thể đảo/thu hồi hoa hồng ở trạng thái "${entitlement.status}".` };
    }

    const now = new Date().toISOString();
    let adjustmentPosting: FinancialPosting | undefined;
    let clawbackReceivable: CommissionClawbackReceivable | undefined;

    if (entitlement.paidAmount > 0) {
      const revPostRes = FinancialPostingService.postTransaction(existingPostings, {
        organizationId: entitlement.organizationId,
        roomId: entitlement.roomId,
        type: "REVERSAL",
        sourceModule: "Commission",
        sourceEntity: "CommissionClawbackReceivable",
        sourceId: `clawback:${entitlement.id}`,
        referenceCode: `THH-${entitlement.id.slice(-5).toUpperCase()}`,
        amount: entitlement.paidAmount,
        transactionDate: now.slice(0, 10),
        idempotencyKey: `commrev:${entitlement.id}`,
        createdBy: actor,
        note: `Ghi nhận phải thu hồi hoa hồng đã chi: ${reason}`,
      });
      if (!revPostRes.ok || !revPostRes.posting) {
        return { ok: false, error: "Không tạo được bút toán điều chỉnh thu hồi." };
      }
      adjustmentPosting = revPostRes.posting;

      clawbackReceivable = {
        id: `clwb-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        organizationId: entitlement.organizationId,
        entitlementId: entitlement.id,
        brokerId: entitlement.brokerId,
        reason,
        originalPaidAmount: entitlement.paidAmount,
        recoveredAmount: 0, // NEVER auto-marked as recovered!
        remainingToRecover: entitlement.paidAmount,
        adjustmentPostingId: adjustmentPosting.id,
        status: "OPEN",
        createdBy: actor,
        createdAt: now,
        refundHistory: [],
      };
    }

    const updatedEntitlement: CommissionEntitlement = {
      ...entitlement,
      status: "REVERSED",
      explanation: `${entitlement.explanation} | ĐÃ ĐẢO/THU HỒI: ${reason}`,
    };

    return {
      ok: true,
      updatedEntitlement,
      clawbackReceivable,
      adjustmentPosting,
      workflowEvent: {
        id: `cwe-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        entitlementId: entitlement.id,
        fromStatus: entitlement.status,
        toStatus: "REVERSED",
        actor,
        reason,
        at: now,
      },
      auditLog: {
        id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        organizationId: entitlement.organizationId,
        actor,
        role: "accountant",
        action: entitlement.paidAmount > 0 ? "COMMISSION_REVERSED_WITH_CLAWBACK" : "COMMISSION_REVERSED",
        entityType: "CommissionEntitlement",
        entityId: entitlement.id,
        target: entitlement.policySnapshot.code,
        reason: `Đảo hoa hồng ${entitlement.id}: ${reason}${entitlement.paidAmount > 0 ? ` (Tạo phải thu hồi ${entitlement.paidAmount.toLocaleString("vi-VN")} đ)` : ""}.`,
        source: "SERVICE",
        timestamp: now,
      },
    };
  },

  recordClawbackRefund(input: {
    clawback: CommissionClawbackReceivable;
    amount: number;
    requestId: string;
    actor: string;
    note?: string;
  }): { ok: boolean; updated?: CommissionClawbackReceivable; error?: string } {
    const { clawback, requestId, actor, note } = input;
    if (clawback.refundHistory.some((r) => r.requestId === requestId)) {
      return { ok: true, updated: clawback };
    }
    if (!Number.isFinite(input.amount) || input.amount <= 0) {
      return { ok: false, error: "Số tiền hoàn trả phải lớn hơn 0." };
    }
    const amt = Math.round(input.amount);
    if (amt > clawback.remainingToRecover) {
      return { ok: false, error: "Số tiền hoàn trả vượt số còn phải thu hồi." };
    }
    const recoveredAmount = clawback.recoveredAmount + amt;
    const remainingToRecover = Math.max(0, clawback.originalPaidAmount - recoveredAmount);
    return {
      ok: true,
      updated: {
        ...clawback,
        recoveredAmount,
        remainingToRecover,
        status: remainingToRecover === 0 ? "RECOVERED" : "PARTIALLY_RECOVERED",
        refundHistory: [
          {
            id: `cbr-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            requestId,
            amount: amt,
            refundedAt: new Date().toISOString(),
            recordedBy: actor,
            note,
          },
          ...clawback.refundHistory,
        ],
      },
    };
  },

  openDispute(input: {
    entitlement: CommissionEntitlement;
    reason: string;
    actor: string;
  }): { ok: boolean; dispute?: CommissionDispute; updated?: CommissionEntitlement; error?: string } {
    const reason = (input.reason || "").trim();
    if (!reason) {
      return { ok: false, error: "Bắt buộc nhập lý do tranh chấp cụ thể." };
    }
    if (!canTransitionCommission(input.entitlement.status, "DISPUTED")) {
      return { ok: false, error: `Không thể mở tranh chấp từ trạng thái "${input.entitlement.status}".` };
    }
    const dispute: CommissionDispute = {
      id: `cdsp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      organizationId: input.entitlement.organizationId,
      entitlementId: input.entitlement.id,
      raisedBy: input.actor,
      reason,
      status: "OPEN",
      createdAt: new Date().toISOString(),
    };
    return {
      ok: true,
      dispute,
      updated: {
        ...input.entitlement,
        status: "DISPUTED",
        disputeId: dispute.id,
      },
    };
  },
};
