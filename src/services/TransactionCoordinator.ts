import type { AuditLog, IdempotencyRecord, MonthEndClosingRecord, UserRole } from "@/src/types/domain";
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
  | "INVOICE_ADJUSTMENT"
  | "ROOM_TRANSFER";

export interface TransactionContext<TState> {
  requestId: string;
  domain: TransactionDomain;
  organizationId: string;
  /** Optional owning organization of the target resource (enforced equal to organizationId when provided). */
  resourceOrganizationId?: string;
  actor: string;
  actorId?: string;
  actorRole?: UserRole;
  /** Deny-by-default: when provided, missing or unlisted actorRole is rejected. */
  allowedRoles?: UserRole[];
  accountingPeriod?: string; // YYYY-MM
  payload?: unknown;
  payloadFingerprint?: string;
  expectedRevision?: number;
  currentRevision?: number;
  state: TState;
  monthEndClosings?: MonthEndClosingRecord[];
  /** Legacy in-memory set (supported for backward compatibility). */
  processedRequestIds?: ReadonlySet<string>;
  /** Persisted Idempotency Registry (recommended V2 path). */
  idempotencyRegistry?: IdempotencyRecord[];
  /** Explicitly opt out of mandatory persistence ONLY for isolated unit tests. */
  allowInMemoryForTest?: boolean;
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
  idempotencyRecord?: IdempotencyRecord;
  committedRevision?: number;
  stepsCompleted: string[];
}

const activeLocks = new Set<string>();

/**
 * Computes a deterministic canonical JSON fingerprint (sorted object keys) for idempotency payload comparison.
 */
export function computePayloadFingerprint(value: unknown): string {
  const canonicalize = (v: unknown): unknown => {
    if (v === null || v === undefined) return null;
    if (typeof v !== "object") return v;
    if (Array.isArray(v)) return v.map(canonicalize);
    const entries = Object.entries(v as Record<string, unknown>)
      .filter(([, val]) => val !== undefined)
      .sort(([a], [b]) => a.localeCompare(b));
    const out: Record<string, unknown> = {};
    for (const [k, val] of entries) out[k] = canonicalize(val);
    return out;
  };
  const serialized = JSON.stringify(canonicalize(value));
  // Compact deterministic FNV-1a 32-bit hash combined with length
  let hash = 0x811c9dc5;
  for (let i = 0; i < serialized.length; i++) {
    hash ^= serialized.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `fp-${serialized.length}-${(hash >>> 0).toString(16).padStart(8, "0")}`;
}

/**
 * V2 Global Transaction Coordinator (MEGA RELEASE 04).
 * Strict 11-step pipeline:
 *   1. Validate
 *   2. Authorize (deny-by-default on org & role)
 *   3. Check Idempotency (persisted registry + payloadFingerprint mismatch rejection)
 *   4. Check Period Lock
 *   5. Load / Verify Optimistic Revision
 *   6. Execute domain transition
 *   7. Validate Result
 *   8. Prepare Audit + Idempotency Record
 *   9. Atomic Persist (mandatory unless allowInMemoryForTest)
 *  10. Confirm
 *  11. Notify (isolated try/catch — notification failure NEVER triggers retry)
 */
export const TransactionCoordinator = {
  computePayloadFingerprint,

  async run<TState, TPayload = unknown>(
    ctx: TransactionContext<TState>,
    handlers: {
      validate: () => { ok: boolean; error?: string };
      execute: () => { ok: boolean; error?: string; nextState?: TState; payload?: TPayload; resultRef?: string; summary?: string };
      validateResult?: (nextState: TState, payload?: TPayload) => { ok: boolean; error?: string };
      /** Attaches the prepared AuditLog + IdempotencyRecord into the state BEFORE atomic persistence. */
      attachMetadata?: (nextState: TState, meta: { auditLog: AuditLog; idempotencyRecord: IdempotencyRecord }) => TState;
      persist?: (nextState: TState, expectedRevision?: number) => Promise<{ ok: boolean; conflict?: boolean; error?: string; revision?: number }>;
      /** Legacy post-persist verifier (kept for backward compatibility). */
      verify?: (nextState: TState, payload?: TPayload) => { ok: boolean; error?: string };
      notify?: (result: { nextState: TState; payload?: TPayload; auditLog: AuditLog }) => void;
    }
  ): Promise<TransactionResult<TState, TPayload>> {
    const stepsCompleted: string[] = [];

    if (!ctx.requestId || !ctx.requestId.trim()) {
      return { ok: false, error: "Thiếu requestId để đảm bảo tính idempotent.", stepsCompleted };
    }
    if (!ctx.organizationId || !ctx.organizationId.trim()) {
      return { ok: false, unauthorized: true, error: "Thiếu organizationId — từ chối giao dịch (deny-by-default).", stepsCompleted };
    }

    const fingerprint =
      ctx.payloadFingerprint ||
      computePayloadFingerprint({
        domain: ctx.domain,
        organizationId: ctx.organizationId,
        payload: ctx.payload ?? null,
      });

    // Concurrency / double-click lock per requestId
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

      // 2. Authorize (DENY-BY-DEFAULT)
      if (ctx.resourceOrganizationId && ctx.resourceOrganizationId !== ctx.organizationId) {
        return {
          ok: false,
          unauthorized: true,
          error: `Từ chối truy cập chéo tổ chức (${ctx.organizationId} ≠ ${ctx.resourceOrganizationId}).`,
          stepsCompleted,
        };
      }
      if (ctx.allowedRoles && ctx.allowedRoles.length > 0) {
        if (!ctx.actorRole) {
          return {
            ok: false,
            unauthorized: true,
            error: `Thiếu actorRole — từ chối nghiệp vụ ${ctx.domain} theo chính sách deny-by-default.`,
            stepsCompleted,
          };
        }
        if (!ctx.allowedRoles.includes(ctx.actorRole)) {
          return {
            ok: false,
            unauthorized: true,
            error: `Vai trò "${ctx.actorRole}" không có quyền thực hiện nghiệp vụ ${ctx.domain}.`,
            stepsCompleted,
          };
        }
      }
      stepsCompleted.push("AUTHORIZE");

      // 3. Check Idempotency Registry (same requestId + different fingerprint => CONFLICT)
      const regMatch = ctx.idempotencyRegistry?.find((r) => r.requestId === ctx.requestId);
      if (regMatch) {
        if (
          regMatch.payloadFingerprint !== fingerprint ||
          regMatch.organizationId !== ctx.organizationId ||
          regMatch.domain !== ctx.domain
        ) {
          return {
            ok: false,
            conflict: true,
            error: `Xung đột idempotency: requestId "${ctx.requestId}" đã được dùng với payload/tổ chức/nghiệp vụ khác.`,
            stepsCompleted,
          };
        }
        return {
          ok: true,
          duplicate: true,
          nextState: ctx.state,
          idempotencyRecord: regMatch,
          committedRevision: regMatch.commitRevision,
          stepsCompleted: [...stepsCompleted, "CHECK_IDEMPOTENCY"],
        };
      }
      if (ctx.processedRequestIds?.has(ctx.requestId)) {
        return {
          ok: true,
          duplicate: true,
          nextState: ctx.state,
          stepsCompleted: [...stepsCompleted, "CHECK_IDEMPOTENCY"],
        };
      }
      stepsCompleted.push("CHECK_IDEMPOTENCY");

      // 4. Check Period Lock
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
      stepsCompleted.push("CHECK_PERIOD_LOCK");

      // 5. Load / Verify Optimistic Revision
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
      stepsCompleted.push("LOAD_REVISION");

      // 6. Execute domain transition
      const execRes = handlers.execute();
      if (!execRes.ok || execRes.nextState === undefined) {
        return {
          ok: false,
          error: execRes.error || "Thực thi nghiệp vụ thất bại — giữ nguyên trạng thái ban đầu.",
          stepsCompleted,
        };
      }
      stepsCompleted.push("EXECUTE");

      // 7. Validate Result
      const validator = handlers.validateResult || handlers.verify;
      if (validator) {
        const resCheck = validator(execRes.nextState, execRes.payload);
        if (!resCheck.ok) {
          return {
            ok: false,
            error: resCheck.error || "Kiểm chứng kết quả giao dịch thất bại.",
            stepsCompleted,
          };
        }
      }
      stepsCompleted.push("VALIDATE_RESULT");

      // 8. Prepare Audit + Idempotency Record BEFORE atomic persist
      const now = new Date().toISOString();
      const plannedRevision = (ctx.currentRevision ?? ctx.expectedRevision ?? 0) + 1;
      const auditLog: AuditLog = {
        id: `aud-tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        eventId: ctx.requestId,
        actor: ctx.actor,
        role: ctx.actorRole || "system",
        organizationId: ctx.organizationId,
        action: `TX_${ctx.domain}`,
        entityType: ctx.domain,
        entityId: execRes.resultRef || ctx.requestId,
        target: `${ctx.domain} (${ctx.requestId})`,
        newValue: execRes.summary || "COMMITTED",
        source: "SERVICE",
        timestamp: now,
      };
      const idempotencyRecord: IdempotencyRecord = {
        requestId: ctx.requestId,
        organizationId: ctx.organizationId,
        actorId: ctx.actorId || ctx.actor,
        domain: ctx.domain,
        payloadFingerprint: fingerprint,
        resultRef: execRes.resultRef,
        commitRevision: plannedRevision,
        status: "COMMITTED",
        createdAt: now,
      };
      const stateToPersist = handlers.attachMetadata
        ? handlers.attachMetadata(execRes.nextState, { auditLog, idempotencyRecord })
        : execRes.nextState;
      stepsCompleted.push("PREPARE_AUDIT");

      // 9. Atomic Persist (mandatory unless explicitly allowInMemoryForTest)
      if (!handlers.persist && !ctx.allowInMemoryForTest) {
        return {
          ok: false,
          error: "Thiếu persistence handler — từ chối báo thành công khi chưa lưu bền vững.",
          stepsCompleted,
        };
      }
      let committedRevision = plannedRevision;
      if (handlers.persist) {
        const persistRes = await handlers.persist(stateToPersist, ctx.expectedRevision);
        if (!persistRes.ok) {
          return {
            ok: false,
            conflict: persistRes.conflict,
            error: persistRes.error || "Lưu dữ liệu thất bại — không ghi nhận giao dịch thành công.",
            stepsCompleted,
          };
        }
        if (persistRes.revision !== undefined) {
          committedRevision = persistRes.revision;
          idempotencyRecord.commitRevision = persistRes.revision;
        }
      }
      stepsCompleted.push("ATOMIC_PERSIST");

      // 10. Confirm
      stepsCompleted.push("CONFIRM");

      // 11. Notify (strictly isolated — errors NEVER fail/retry a committed transaction)
      if (handlers.notify) {
        try {
          handlers.notify({ nextState: stateToPersist, payload: execRes.payload, auditLog });
        } catch {
          // Intentionally swallowed: committed transaction MUST NOT trigger retries due to UI/toast error
        }
        stepsCompleted.push("NOTIFY");
      }

      return {
        ok: true,
        nextState: stateToPersist,
        payload: execRes.payload,
        auditLog,
        idempotencyRecord,
        committedRevision,
        stepsCompleted,
      };
    } finally {
      activeLocks.delete(ctx.requestId);
    }
  },
};
