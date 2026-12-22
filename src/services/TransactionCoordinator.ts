import type { AuditLog, IdempotencyRecord, MonthEndClosingRecord, UserRole } from "@/src/types/domain";
import { EnterpriseOpsService } from "./EnterpriseOpsService";

import {
  ALL_TRANSACTION_DOMAINS,
  TRANSACTION_DOMAIN_POLICIES,
  type RegisteredTransactionDomain,
} from "./TransactionPolicyRegistry";

export type TransactionDomain = RegisteredTransactionDomain;

export const FINANCIAL_DOMAINS: ReadonlySet<TransactionDomain> = new Set<TransactionDomain>(
  ALL_TRANSACTION_DOMAINS.filter((d) => TRANSACTION_DOMAIN_POLICIES[d].isFinancial)
);

export type TransactionErrorCode =
  | "VALIDATION_ERROR"
  | "AUTHORIZATION_ERROR"
  | "IDEMPOTENCY_CONFLICT"
  | "PERIOD_LOCKED"
  | "CONFLICT_ERROR"
  | "PERSISTENCE_ERROR"
  | "INVARIANT_ERROR"
  | "UNEXPECTED_ERROR";

export interface SystemActorPolicy {
  policyId: string;
  approvedBy: string;
  allowedDomains: TransactionDomain[];
}

export interface TransactionContext<TState> {
  requestId: string;
  domain: TransactionDomain;
  organizationId: string;
  /** Caller hint only — never trusted alone when resolveResourceOrgId is provided. */
  resourceOrganizationId?: string;
  /** Authoritative flag indicating this mutation operates on an org-scoped resource whose ownership MUST be verified. */
  requireResourceOwnership?: boolean;
  actor: string;
  actorId?: string;
  actorRole?: UserRole;
  /** Explicit non-empty role allow-list (deny-by-default: missing or empty list is REJECTED). */
  allowedRoles?: UserRole[];
  /** Optional explicit policy for authorized system-actor jobs (never implicit). */
  systemActorPolicy?: SystemActorPolicy;
  accountingPeriod?: string; // YYYY-MM (mandatory for financial domains)
  payload?: unknown;
  payloadFingerprint?: string;
  expectedRevision?: number;
  currentRevision?: number;
  state: TState;
  monthEndClosings?: MonthEndClosingRecord[];
  processedRequestIds?: ReadonlySet<string>;
  idempotencyRegistry?: IdempotencyRecord[];
  /** Explicitly opt out of mandatory persistence/metadata ONLY in isolated unit tests. */
  allowInMemoryForTest?: boolean;
}

export interface TransactionResult<TState, TPayload = unknown> {
  ok: boolean;
  errorCode?: TransactionErrorCode;
  duplicate?: boolean;
  conflict?: boolean;
  periodLocked?: boolean;
  unauthorized?: boolean;
  error?: string;
  nextState?: TState;
  payload?: TPayload;
  transactionRef?: string;
  auditLog?: AuditLog;
  idempotencyRecord?: IdempotencyRecord;
  committedRevision?: number;
  stepsCompleted: string[];
}

const activeLocks = new Set<string>();

/**
 * Pure synchronous FIPS 180-4 SHA-256 implementation.
 * Zero Node/WebCrypto dependency — identical deterministic 256-bit digests in Vitest and browser bundles.
 */
export function sha256Hex(input: string): string {
  const utf8 = new TextEncoder().encode(input);
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);

  const bitLen = utf8.length * 8;
  const paddedLen = Math.ceil((utf8.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(utf8);
  padded[utf8.length] = 0x80;
  const view = new DataView(padded.buffer);
  const hi = Math.floor(bitLen / 0x100000000);
  const lo = bitLen >>> 0;
  view.setUint32(paddedLen - 8, hi, false);
  view.setUint32(paddedLen - 4, lo, false);

  const W = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      W[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
      const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0;
    H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0;
    H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0;
    H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0;
    H[7] = (H[7] + h) >>> 0;
  }

  return Array.from(H)
    .map((v) => v.toString(16).padStart(8, "0"))
    .join("");
}

export function buildIdempotencyNamespaceKey(
  organizationId: string,
  domain: TransactionDomain | string,
  requestId: string
): string {
  return `${organizationId.trim()}::${domain}::${requestId.trim()}`;
}

export function canonicalSerialize(value: unknown): string {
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
  return JSON.stringify(canonicalize(value));
}

/**
 * Computes a deterministic SHA-256 canonical JSON digest for idempotency payload comparison.
 */
export function computePayloadFingerprint(value: unknown): string {
  return `sha256:${sha256Hex(canonicalSerialize(value))}`;
}

const VALID_PERIOD_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

/**
 * V3 Global Transaction Coordinator (MEGA RELEASE 05).
 * Strict 12-step pipeline:
 *   1. Resolve Session
 *   2. Authorize (mandatory actorId, actorRole, non-empty allowedRoles OR systemActorPolicy, authoritative resource ownership)
 *   3. Validate
 *   4. Load Authoritative State
 *   5. Check Idempotency (namespaced org::domain::requestId + SHA-256 canonical fingerprint + actor/org/domain check)
 *   6. Check Period Lock (mandatory YYYY-MM period for financial domains)
 *   7. Execute (verified non-mutating against snapshot)
 *   8. Validate Invariants
 *   9. Prepare Metadata (AuditLog + IdempotencyRecord + transactionRef — mandatory for financial domains)
 *  10. Atomic Commit (mandatory persistence unless allowInMemoryForTest)
 *  11. Confirm
 *  12. Notify (isolated try/catch — notification errors NEVER trigger retries)
 */
export const TransactionCoordinator = {
  computePayloadFingerprint,
  buildIdempotencyNamespaceKey,
  sha256Hex,
  canonicalSerialize,

  async run<TState, TPayload = unknown>(
    ctx: TransactionContext<TState>,
    handlers: {
      loadAuthoritativeState?: () => Promise<{ ok: boolean; state?: TState; revision?: number; idempotencyRegistry?: IdempotencyRecord[]; error?: string }>;
      /** Reads owning organization directly from authoritative loaded state (preferred over caller-supplied resourceOrganizationId). */
      resolveResourceOrgId?: (authoritativeState: TState) => string | undefined;
      /** Reads authoritative month-end closings directly from loaded state so stale caller arrays cannot bypass locks. */
      resolveMonthEndClosings?: (authoritativeState: TState) => MonthEndClosingRecord[] | undefined;
      validate: (authoritativeState: TState) => { ok: boolean; error?: string };
      execute: (authoritativeState: TState) => {
        ok: boolean;
        error?: string;
        nextState?: TState;
        payload?: TPayload;
        resultRef?: string;
        summary?: string;
      };
      validateResult?: (nextState: TState, payload?: TPayload) => { ok: boolean; error?: string };
      /** Legacy alias for validateResult. */
      verify?: (nextState: TState, payload?: TPayload) => { ok: boolean; error?: string };
      /** Mandatory for financial domains in non-test runs: embeds AuditLog & IdempotencyRecord into the state before atomic commit. */
      attachMetadata?: (nextState: TState, meta: { auditLog: AuditLog; idempotencyRecord: IdempotencyRecord }) => TState;
      persist?: (
        nextState: TState,
        expectedRevision?: number,
        meta?: { auditLog: AuditLog; idempotencyRecord: IdempotencyRecord }
      ) => Promise<{ ok: boolean; duplicate?: boolean; conflict?: boolean; error?: string; revision?: number; persistedAt?: string }>;
      notify?: (result: { nextState: TState; payload?: TPayload; auditLog: AuditLog }) => void;
    }
  ): Promise<TransactionResult<TState, TPayload>> {
    const stepsCompleted: string[] = [];
    const isFinancial = FINANCIAL_DOMAINS.has(ctx.domain);

    // 1. Resolve Session (mandatory identifiers — NEVER default role to "system")
    if (!ctx.requestId || !ctx.requestId.trim()) {
      return {
        ok: false,
        errorCode: "VALIDATION_ERROR",
        error: "Thiếu requestId để đảm bảo tính idempotent.",
        stepsCompleted,
      };
    }
    if (!ctx.organizationId || !ctx.organizationId.trim()) {
      return {
        ok: false,
        unauthorized: true,
        errorCode: "AUTHORIZATION_ERROR",
        error: "Thiếu organizationId — từ chối giao dịch (deny-by-default).",
        stepsCompleted,
      };
    }
    const effectiveActorId = ctx.actorId?.trim() || "";
    const isSystemPolicyActive = Boolean(ctx.systemActorPolicy);
    if (!effectiveActorId && !isSystemPolicyActive) {
      return {
        ok: false,
        unauthorized: true,
        errorCode: "AUTHORIZATION_ERROR",
        error: "Thiếu actorId (hoặc systemActorPolicy hợp lệ) — từ chối giao dịch.",
        stepsCompleted,
      };
    }
    if (!ctx.actorRole && !isSystemPolicyActive) {
      return {
        ok: false,
        unauthorized: true,
        errorCode: "AUTHORIZATION_ERROR",
        error: "Thiếu actorRole — không cho phép mặc định role thành 'system'.",
        stepsCompleted,
      };
    }
    if (isSystemPolicyActive) {
      if (!ctx.systemActorPolicy!.policyId || !ctx.systemActorPolicy!.approvedBy) {
        return {
          ok: false,
          unauthorized: true,
          errorCode: "AUTHORIZATION_ERROR",
          error: "systemActorPolicy thiếu policyId hoặc approvedBy.",
          stepsCompleted,
        };
      }
      if (!ctx.systemActorPolicy!.allowedDomains.includes(ctx.domain)) {
        return {
          ok: false,
          unauthorized: true,
          errorCode: "AUTHORIZATION_ERROR",
          error: `systemActorPolicy "${ctx.systemActorPolicy!.policyId}" không được phép thực thi nghiệp vụ ${ctx.domain}.`,
          stepsCompleted,
        };
      }
    } else if (!ctx.allowedRoles || ctx.allowedRoles.length === 0) {
      return {
        ok: false,
        unauthorized: true,
        errorCode: "AUTHORIZATION_ERROR",
        error: `Thiếu hoặc rỗng allowedRoles cho nghiệp vụ ${ctx.domain} — từ chối theo chính sách deny-by-default.`,
        stepsCompleted,
      };
    }
    stepsCompleted.push("RESOLVE_SESSION");

    const namespaceKey = buildIdempotencyNamespaceKey(ctx.organizationId, ctx.domain, ctx.requestId);
    const fingerprint =
      ctx.payloadFingerprint ||
      computePayloadFingerprint({
        domain: ctx.domain,
        organizationId: ctx.organizationId,
        payload: ctx.payload ?? null,
      });

    // In-tab concurrency lock (secondary guard; primary guard is persisted IndexedDB revision + registry)
    if (activeLocks.has(namespaceKey)) {
      return {
        ok: false,
        conflict: true,
        errorCode: "CONFLICT_ERROR",
        error: "Giao dịch đang được xử lý — vui lòng không nhấn lặp lại.",
        stepsCompleted,
      };
    }

    activeLocks.add(namespaceKey);
    try {
      // 2. Role Authorization (policy allow-list is authoritative — caller cannot widen privileges)
      const domainPolicy = TRANSACTION_DOMAIN_POLICIES[ctx.domain];
      if (!isSystemPolicyActive) {
        if (domainPolicy && !domainPolicy.allowedRoles.includes(ctx.actorRole!)) {
          return {
            ok: false,
            unauthorized: true,
            errorCode: "AUTHORIZATION_ERROR",
            error: `Vai trò "${ctx.actorRole}" không nằm trong chính sách quyền hệ thống cho ${ctx.domain}.`,
            stepsCompleted,
          };
        }
        if (ctx.allowedRoles && !ctx.allowedRoles.includes(ctx.actorRole!)) {
          return {
            ok: false,
            unauthorized: true,
            errorCode: "AUTHORIZATION_ERROR",
            error: `Vai trò "${ctx.actorRole}" không có quyền thực hiện nghiệp vụ ${ctx.domain}.`,
            stepsCompleted,
          };
        }
      }
      stepsCompleted.push("AUTHORIZE");

      // 3. Mandatory period format check for financial domains
      if (isFinancial) {
        if (!ctx.accountingPeriod || !VALID_PERIOD_RE.test(ctx.accountingPeriod)) {
          return {
            ok: false,
            errorCode: "VALIDATION_ERROR",
            error: `Nghiệp vụ tài chính ${ctx.domain} bắt buộc có accountingPeriod hợp lệ (YYYY-MM).`,
            stepsCompleted,
          };
        }
      }

      // 4. Load Authoritative State
      let authState = ctx.state;
      let authRevision = ctx.currentRevision;
      let authRegistry = ctx.idempotencyRegistry;
      if (handlers.loadAuthoritativeState) {
        let loaded;
        try {
          loaded = await handlers.loadAuthoritativeState();
        } catch (err) {
          return {
            ok: false,
            errorCode: "PERSISTENCE_ERROR",
            error: err instanceof Error ? err.message : "Không tải được dữ liệu gốc từ kho lưu trữ.",
            stepsCompleted,
          };
        }
        if (!loaded.ok || loaded.state === undefined) {
          return {
            ok: false,
            errorCode: "PERSISTENCE_ERROR",
            error: loaded.error || "Không tải được trạng thái dữ liệu mới nhất.",
            stepsCompleted,
          };
        }
        authState = loaded.state;
        if (loaded.revision !== undefined) authRevision = loaded.revision;
        if (loaded.idempotencyRegistry !== undefined) authRegistry = loaded.idempotencyRegistry;
      }
      stepsCompleted.push("LOAD_AUTHORITATIVE_STATE");

      // Authoritative Resource Ownership verification (NEVER trust caller-supplied resourceOrganizationId when resolver exists)
      const resolvedResourceOrg = handlers.resolveResourceOrgId
        ? handlers.resolveResourceOrgId(authState)
        : ctx.resourceOrganizationId;
      if (ctx.requireResourceOwnership && !resolvedResourceOrg) {
        return {
          ok: false,
          unauthorized: true,
          errorCode: "AUTHORIZATION_ERROR",
          error: `Không xác minh được quyền sở hữu tài nguyên (organizationId) cho nghiệp vụ ${ctx.domain}.`,
          stepsCompleted,
        };
      }
      if (resolvedResourceOrg && resolvedResourceOrg !== ctx.organizationId) {
        return {
          ok: false,
          unauthorized: true,
          errorCode: "AUTHORIZATION_ERROR",
          error: `Từ chối truy cập chéo tổ chức (${ctx.organizationId} ≠ ${resolvedResourceOrg}).`,
          stepsCompleted,
        };
      }

      // 5. Validate domain preconditions
      let vRes: { ok: boolean; error?: string };
      try {
        vRes = handlers.validate(authState);
      } catch (err) {
        return {
          ok: false,
          errorCode: "UNEXPECTED_ERROR",
          error: err instanceof Error ? err.message : "Ngoại lệ khi kiểm tra dữ liệu đầu vào.",
          stepsCompleted,
        };
      }
      if (!vRes.ok) {
        return {
          ok: false,
          errorCode: "VALIDATION_ERROR",
          error: vRes.error || "Dữ liệu giao dịch không hợp lệ.",
          stepsCompleted,
        };
      }
      stepsCompleted.push("VALIDATE");

      // 6. Check Idempotency Registry (namespaced org::domain::requestId + cross-org/actor requestId reuse check)
      const rawMatches = (authRegistry || []).filter(
        (r) =>
          (r.namespaceKey && r.namespaceKey === namespaceKey) ||
          r.requestId === ctx.requestId
      );
      if (rawMatches.length > 0) {
        const match = rawMatches.find((r) => r.namespaceKey === namespaceKey) || rawMatches[0];
        const actorMatch = effectiveActorId ? match.actorId === effectiveActorId : true;
        if (
          match.organizationId !== ctx.organizationId ||
          match.domain !== ctx.domain ||
          match.payloadFingerprint !== fingerprint ||
          !actorMatch
        ) {
          return {
            ok: false,
            conflict: true,
            errorCode: "IDEMPOTENCY_CONFLICT",
            error: `Xung đột idempotency: requestId "${ctx.requestId}" đã dùng với payload, tổ chức, actor hoặc nghiệp vụ khác.`,
            stepsCompleted,
          };
        }
        return {
          ok: true,
          duplicate: true,
          nextState: authState,
          transactionRef: match.transactionRef,
          idempotencyRecord: match,
          committedRevision: match.commitRevision,
          stepsCompleted: [...stepsCompleted, "CHECK_IDEMPOTENCY"],
        };
      }
      if (ctx.processedRequestIds?.has(ctx.requestId)) {
        return {
          ok: true,
          duplicate: true,
          nextState: authState,
          stepsCompleted: [...stepsCompleted, "CHECK_IDEMPOTENCY"],
        };
      }
      stepsCompleted.push("CHECK_IDEMPOTENCY");

      // 7. Check Period Lock (prefer authoritative monthEndClosings loaded from storage)
      const authoritativeClosings = handlers.resolveMonthEndClosings
        ? handlers.resolveMonthEndClosings(authState)
        : ctx.monthEndClosings;
      if (
        ctx.accountingPeriod &&
        EnterpriseOpsService.isPeriodLocked(authoritativeClosings, ctx.organizationId, ctx.accountingPeriod)
      ) {
        return {
          ok: false,
          periodLocked: true,
          errorCode: "PERIOD_LOCKED",
          error: `Kỳ kế toán ${ctx.accountingPeriod} đã bị khóa — từ chối giao dịch ${ctx.domain}.`,
          stepsCompleted,
        };
      }
      stepsCompleted.push("CHECK_PERIOD_LOCK");

      // Optimistic revision pre-check
      if (
        ctx.expectedRevision !== undefined &&
        authRevision !== undefined &&
        authRevision !== ctx.expectedRevision
      ) {
        return {
          ok: false,
          conflict: true,
          errorCode: "CONFLICT_ERROR",
          error: `Xung đột phiên bản dữ liệu (mong đợi revision ${ctx.expectedRevision}, hiện tại ${authRevision}). Vui lòng tải lại dữ liệu trước khi tiếp tục.`,
          stepsCompleted,
        };
      }

      // 8. Execute domain transition (capture snapshot to detect accidental in-place mutation)
      let beforeSnapshot: string | null = null;
      try {
        beforeSnapshot = canonicalSerialize(authState);
      } catch {
        beforeSnapshot = null;
      }

      let execRes: { ok: boolean; error?: string; nextState?: TState; payload?: TPayload; resultRef?: string; summary?: string };
      try {
        execRes = handlers.execute(authState);
      } catch (err) {
        return {
          ok: false,
          errorCode: "UNEXPECTED_ERROR",
          error: err instanceof Error ? err.message : "Ngoại lệ khi thực thi nghiệp vụ.",
          stepsCompleted,
        };
      }

      if (beforeSnapshot !== null) {
        try {
          const afterAuthSnapshot = canonicalSerialize(authState);
          if (afterAuthSnapshot !== beforeSnapshot) {
            return {
              ok: false,
              errorCode: "INVARIANT_ERROR",
              error: "Phát hiện mutate trực tiếp state gốc trong handler execute — đã hủy giao dịch để bảo toàn dữ liệu.",
              stepsCompleted,
            };
          }
        } catch {
          // Non-serializable test mock skipped
        }
      }

      if (!execRes.ok || execRes.nextState === undefined) {
        return {
          ok: false,
          errorCode: "VALIDATION_ERROR",
          error: execRes.error || "Thực thi nghiệp vụ thất bại — giữ nguyên trạng thái ban đầu.",
          stepsCompleted,
        };
      }
      stepsCompleted.push("EXECUTE");

      // 9. Validate Invariants
      const validator = handlers.validateResult || handlers.verify;
      if (validator) {
        let resCheck: { ok: boolean; error?: string };
        try {
          resCheck = validator(execRes.nextState, execRes.payload);
        } catch (err) {
          return {
            ok: false,
            errorCode: "INVARIANT_ERROR",
            error: err instanceof Error ? err.message : "Ngoại lệ khi kiểm chứng invariant sau thực thi.",
            stepsCompleted,
          };
        }
        if (!resCheck.ok) {
          return {
            ok: false,
            errorCode: "INVARIANT_ERROR",
            error: resCheck.error || "Kiểm chứng kết quả giao dịch thất bại.",
            stepsCompleted,
          };
        }
      }
      stepsCompleted.push("VALIDATE_INVARIANTS");

      // 10. Prepare mandatory AuditLog + IdempotencyRecord + transactionRef
      const now = new Date().toISOString();
      const plannedRevision = (authRevision ?? ctx.expectedRevision ?? 0) + 1;
      const transactionRef = `TX-${ctx.domain.slice(0, 4)}-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
      const effectiveRoleLabel = isSystemPolicyActive
        ? `system_policy:${ctx.systemActorPolicy!.policyId}`
        : ctx.actorRole!;

      const auditLog: AuditLog = {
        id: `aud-tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        eventId: ctx.requestId,
        actor: ctx.actor,
        role: effectiveRoleLabel,
        organizationId: ctx.organizationId,
        action: `TX_${ctx.domain}`,
        entityType: ctx.domain,
        entityId: execRes.resultRef || transactionRef,
        target: `${ctx.domain} (${transactionRef})`,
        newValue: `${execRes.summary || "COMMITTED"} | ref=${transactionRef} | rev=${plannedRevision}`,
        source: isSystemPolicyActive ? "SYSTEM" : "SERVICE",
        timestamp: now,
      };
      const idempotencyRecord: IdempotencyRecord = {
        requestId: ctx.requestId,
        namespaceKey,
        organizationId: ctx.organizationId,
        actorId: effectiveActorId || `policy:${ctx.systemActorPolicy!.policyId}`,
        actorRole: effectiveRoleLabel,
        domain: ctx.domain,
        accountingPeriod: ctx.accountingPeriod,
        transactionRef,
        payloadFingerprint: fingerprint,
        hashAlgorithm: "SHA-256",
        resultRef: execRes.resultRef || transactionRef,
        commitRevision: plannedRevision,
        status: "COMMITTED",
        createdAt: now,
      };

      // Mandatory attachMetadata for financial domains unless explicitly allowInMemoryForTest
      if (isFinancial && !handlers.attachMetadata && !ctx.allowInMemoryForTest) {
        return {
          ok: false,
          errorCode: "INVARIANT_ERROR",
          error: `Nghiệp vụ tài chính ${ctx.domain} bắt buộc cung cấp attachMetadata để lưu AuditLog và IdempotencyRecord cùng atomic transaction.`,
          stepsCompleted,
        };
      }

      let stateToPersist: TState = execRes.nextState;
      if (handlers.attachMetadata) {
        try {
          stateToPersist = handlers.attachMetadata(execRes.nextState, { auditLog, idempotencyRecord });
        } catch (err) {
          return {
            ok: false,
            errorCode: "UNEXPECTED_ERROR",
            error: err instanceof Error ? err.message : "Lỗi khi gắn metadata Audit/Idempotency.",
            stepsCompleted,
          };
        }
      }
      stepsCompleted.push("PREPARE_METADATA");

      // 11. Atomic Commit (mandatory unless allowInMemoryForTest)
      if (!handlers.persist && !ctx.allowInMemoryForTest) {
        return {
          ok: false,
          errorCode: "PERSISTENCE_ERROR",
          error: "Thiếu persistence handler — từ chối báo thành công khi chưa lưu bền vững.",
          stepsCompleted,
        };
      }
      let committedRevision = plannedRevision;
      let persistedDuplicate = false;
      if (handlers.persist) {
        let persistRes: { ok: boolean; duplicate?: boolean; conflict?: boolean; error?: string; revision?: number; persistedAt?: string };
        try {
          persistRes = await handlers.persist(stateToPersist, ctx.expectedRevision ?? authRevision, {
            auditLog,
            idempotencyRecord,
          });
        } catch (err) {
          return {
            ok: false,
            errorCode: "PERSISTENCE_ERROR",
            error: err instanceof Error ? err.message : "Ngoại lệ khi ghi transaction vào kho lưu trữ.",
            stepsCompleted,
          };
        }
        if (!persistRes.ok) {
          return {
            ok: false,
            conflict: persistRes.conflict,
            errorCode: persistRes.conflict ? "CONFLICT_ERROR" : "PERSISTENCE_ERROR",
            error: persistRes.error || "Lưu dữ liệu thất bại — không ghi nhận giao dịch thành công.",
            stepsCompleted,
          };
        }
        persistedDuplicate = Boolean(persistRes.duplicate);
        if (persistRes.revision !== undefined) {
          committedRevision = persistRes.revision;
          idempotencyRecord.commitRevision = persistRes.revision;
        }
      }
      stepsCompleted.push("ATOMIC_COMMIT");

      // 12. Confirm & Notify (isolated try/catch — notify failure NEVER retries a committed tx)
      stepsCompleted.push("CONFIRM");
      if (handlers.notify && !persistedDuplicate) {
        try {
          handlers.notify({ nextState: stateToPersist, payload: execRes.payload, auditLog });
        } catch {
          // Intentionally isolated: committed transaction MUST NOT fail or retry due to UI/notification error
        }
        stepsCompleted.push("NOTIFY");
      }

      return {
        ok: true,
        duplicate: persistedDuplicate || undefined,
        nextState: stateToPersist,
        payload: execRes.payload,
        transactionRef,
        auditLog,
        idempotencyRecord,
        committedRevision,
        stepsCompleted,
      };
    } finally {
      activeLocks.delete(namespaceKey);
    }
  },
};
