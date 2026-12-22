import type { AuditLog, MonthEndClosingRecord, UserRole } from "@/src/types/domain";
import { EnterpriseOpsService } from "./EnterpriseOpsService";

export type TransactionDomain =
  | "PAYMENT_RECEIPT"
  | "EXPENSE_PAYMENT"
  | "DEPOSIT_RECEIPT"
  | "DEPOSIT_REFUND"
  | "OWNER_PAYOUT"
  | "BROKER_COMMISSION"
  | "INTERNAL_TRANSFER"
  | "RETAIL_SALE"
  | "PROCUREMENT_RECEIPT"
  | "RETAIL_RETURN"
  | "SUPPLIER_PAYMENT"
  | "INVOICE_ADJUSTMENT";

export interface TransactionContext<TState> {
  requestId: string;
  domain: TransactionDomain;
  organizationId: string;
  actor: string;
  actorRole?: UserRole;
  allowedRoles?: UserRole[];
  accountingPeriod?: string; // YYYY-MM
  expectedRevision?: number;
  currentRevision?: number;
  state: TState;
  monthEndClosings?: MonthEndClosingRecord[];
  processedRequestIds?: ReadonlySet<string>;
}

export interface TransactionResult<TState, TPayload = unknown> {
  ok: boolean;
  duplicate?: boolean;
  conflict?: boolean;
  periodLocked?: boolean;
  unauthorized?: boolean;
  error?: string;
  nextState?: TState;
  payload?: TPayload;
  auditLog?: AuditLog;
  stepsCompleted: string[];
}

const activeLocks = new Set<string>();

/**
 * V2.7 Global Transaction Coordinator.
 * Enforces a single deterministic pipeline:
 *   Validate -> Authorize -> Check Revision -> Period Lock -> Execute -> Persist -> Verify -> Notify
 *
 * Guarantees:
 * - Zero fake success on persist or execution failure
 * - Concurrency/double-click lock per requestId
 * - Optimistic revision conflict rejection
 * - Domain-level period lock enforcement
 */
export const TransactionCoordinator = {
  async run<TState, TPayload = unknown>(
    ctx: TransactionContext<TState>,
    handlers: {
      validate: () => { ok: boolean; error?: string };
      execute: () => { ok: boolean; error?: string; nextState?: TState; payload?: TPayload; summary?: string };
      persist?: (nextState: TState, expectedRevision?: number) => Promise<{ ok: boolean; conflict?: boolean; error?: string; revision?: number }>;
      verify?: (nextState: TState, payload?: TPayload) => { ok: boolean; error?: string };
      notify?: (result: { nextState: TState; payload?: TPayload; auditLog: AuditLog }) => void;
    }
  ): Promise<TransactionResult<TState, TPayload>> {
    const stepsCompleted: string[] = [];

    if (!ctx.requestId || !ctx.requestId.trim()) {
      return { ok: false, error: "Thiếu requestId để đảm bảo tính idempotent.", stepsCompleted };
    }

    if (ctx.processedRequestIds?.has(ctx.requestId)) {
      return {
        ok: true,
        duplicate: true,
        nextState: ctx.state,
        stepsCompleted: ["IDEMPOTENT_SKIP"],
      };
    }

    if (activeLocks.has(ctx.requestId)) {
      return {
        ok: false,
        conflict: true,
        error: "Giao dịch đang được xử lý — vui lòng không nhấn lặp lại.",
        stepsCompleted,
      };
    }

    activeLocks.add(ctx.requestId);
    try {
      // 1. Validate
      const vRes = handlers.validate();
      if (!vRes.ok) {
        return { ok: false, error: vRes.error || "Dữ liệu giao dịch không hợp lệ.", stepsCompleted };
      }
      stepsCompleted.push("VALIDATE");

      // 2. Authorize
      if (ctx.allowedRoles && ctx.actorRole && !ctx.allowedRoles.includes(ctx.actorRole)) {
        return {
          ok: false,
          unauthorized: true,
          error: `Vai trò "${ctx.actorRole}" không có quyền thực hiện nghiệp vụ ${ctx.domain}.`,
          stepsCompleted,
        };
      }
      stepsCompleted.push("AUTHORIZE");

      // 3. Check Optimistic Revision
      if (
        ctx.expectedRevision !== undefined &&
        ctx.currentRevision !== undefined &&
        ctx.currentRevision !== ctx.expectedRevision
      ) {
        return {
          ok: false,
          conflict: true,
          error: `Xung đột phiên bản dữ liệu (mong đợi revision ${ctx.expectedRevision}, hiện tại ${ctx.currentRevision}). Vui lòng tải lại dữ liệu trước khi tiếp tục.`,
          stepsCompleted,
        };
      }
      stepsCompleted.push("CHECK_REVISION");

      // 4. Period Lock
      if (
        ctx.accountingPeriod &&
        EnterpriseOpsService.isPeriodLocked(ctx.monthEndClosings, ctx.organizationId, ctx.accountingPeriod)
      ) {
        return {
          ok: false,
          periodLocked: true,
          error: `Kỳ kế toán ${ctx.accountingPeriod} đã bị khóa — từ chối giao dịch ${ctx.domain}.`,
          stepsCompleted,
        };
      }
      stepsCompleted.push("PERIOD_LOCK");

      // 5. Execute domain logic
      const execRes = handlers.execute();
      if (!execRes.ok || execRes.nextState === undefined) {
        return {
          ok: false,
          error: execRes.error || "Thực thi nghiệp vụ thất bại — giữ nguyên trạng thái ban đầu.",
          stepsCompleted,
        };
      }
      stepsCompleted.push("EXECUTE");

      // 6. Persist atomically
      if (handlers.persist) {
        const persistRes = await handlers.persist(execRes.nextState, ctx.expectedRevision);
        if (!persistRes.ok) {
          return {
            ok: false,
            conflict: persistRes.conflict,
            error: persistRes.error || "Lưu dữ liệu thất bại — không ghi nhận giao dịch thành công.",
            stepsCompleted,
          };
        }
        stepsCompleted.push("PERSIST");
      }

      // 7. Verify post-condition
      if (handlers.verify) {
        const verRes = handlers.verify(execRes.nextState, execRes.payload);
        if (!verRes.ok) {
          return {
            ok: false,
            error: verRes.error || "Kiểm chứng hậu giao dịch thất bại.",
            stepsCompleted,
          };
        }
        stepsCompleted.push("VERIFY");
      }

      const auditLog: AuditLog = {
        id: `aud-tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        eventId: ctx.requestId,
        actor: ctx.actor,
        role: ctx.actorRole || "system",
        organizationId: ctx.organizationId,
        action: `TX_${ctx.domain}`,
        entityType: ctx.domain,
        entityId: ctx.requestId,
        target: `${ctx.domain} (${ctx.requestId})`,
        newValue: execRes.summary || "COMMITTED",
        source: "SERVICE",
        timestamp: new Date().toISOString(),
      };

      // 8. Notify (non-blocking side effects only after commit succeeds)
      if (handlers.notify) {
        handlers.notify({ nextState: execRes.nextState, payload: execRes.payload, auditLog });
        stepsCompleted.push("NOTIFY");
      }

      return {
        ok: true,
        nextState: execRes.nextState,
        payload: execRes.payload,
        auditLog,
        stepsCompleted,
      };
    } finally {
      activeLocks.delete(ctx.requestId);
    }
  },
};
