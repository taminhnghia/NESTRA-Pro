import type { AppStateData, DemoAccount, UserRole } from "@/src/types/domain";
import { IndexedDBRepository } from "@/src/repositories/indexeddb/IndexedDBRepository";
import {
  TransactionCoordinator,
  type TransactionDomain,
  type TransactionResult,
} from "./TransactionCoordinator";
import {
  getDomainPolicy,
  resolveAccountingPeriodVN,
} from "./TransactionPolicyRegistry";

export interface RunAppTransactionInput<TPayload = unknown> {
  requestId: string;
  domain: TransactionDomain;
  account: DemoAccount;
  organizationId: string;
  /** Optional narrowing allow-list; cannot widen privileges beyond centralized TransactionPolicyRegistry. */
  allowedRoles?: UserRole[];
  /** Explicit accounting period (YYYY-MM) OR effective calendar date (YYYY-MM-DD / ISO timestamp). */
  accountingPeriod?: string;
  effectiveDate?: string | Date;
  requireResourceOwnership?: boolean;
  resolveResourceOrgId?: (authoritative: AppStateData) => string | undefined;
  payload?: unknown;
  fallbackState: AppStateData;
  validate?: (authoritative: AppStateData) => { ok: boolean; error?: string };
  execute: (authoritative: AppStateData) => {
    ok: boolean;
    error?: string;
    nextState?: AppStateData;
    payload?: TPayload;
    resultRef?: string;
    summary?: string;
  };
  validateResult?: (nextState: AppStateData, payload?: TPayload) => { ok: boolean; error?: string };
  /**
   * Executed strictly AFTER IndexedDB commit confirmation (never inside persist callback).
   * If this callback throws, the transaction REMAINS ok: true (COMMITTED), NEVER retries,
   * and returns syncError for UI recovery.
   */
  onCommitted?: (result: { nextState: AppStateData; revision: number; persistedAt?: string }) => void;
  notify?: (result: { nextState: AppStateData; payload?: TPayload }) => void;
  /** Optional test/override hooks for dependency injection in regression tests. */
  _deps?: {
    loadState?: () => Promise<AppStateData | null>;
    saveAtomically?: typeof IndexedDBRepository.saveTransactionAtomically;
  };
}

export interface RunAppTransactionResult<TPayload = unknown>
  extends TransactionResult<AppStateData, TPayload> {
  /** Set ONLY if IndexedDB committed cleanly but post-commit UI sync threw. */
  syncError?: string;
  persistedAt?: string;
}

function resolveEffectiveAllowedRoles(
  domain: TransactionDomain,
  callerRoles?: UserRole[]
): UserRole[] {
  const policy = getDomainPolicy(domain);
  const policySet = new Set<UserRole>(policy.allowedRoles);
  if (!callerRoles || callerRoles.length === 0) {
    return [...policy.allowedRoles];
  }
  // Strict intersection: caller can narrow, NEVER widen beyond centralized domain policy!
  return callerRoles.filter((r) => policySet.has(r));
}

function hasDemoOrgMembership(
  account: DemoAccount,
  organizationId: string,
  state: AppStateData
): boolean {
  if (!organizationId) return false;
  if (account.role === "admin" || account.role === "super_admin") return true;
  if (account.organizationId && account.organizationId === organizationId) return true;
  const memberships = state.organizationMemberships || [];
  return memberships.some(
    (m) =>
      m.accountId === account.id &&
      m.organizationId === organizationId &&
      (!m.status || m.status === "ACTIVE")
  );
}

/**
 * Shared Transaction Engine V3.1 wrapper for all AppStateData mutations (MEGA RELEASE 06).
 * Strictly separates:
 *   1. Authorization via centralized TransactionPolicyRegistry (demo authorization, NOT server RBAC)
 *   2. Accounting period resolution in Asia/Ho_Chi_Minh timezone
 *   3. Authoritative IndexedDB load & monthEndClosings check
 *   4. Atomic persistence (saveTransactionAtomically)
 *   5. Commit confirmation
 *   6. Post-commit UI synchronization (onCommitted isolated outside persist — never triggers retry!)
 *   7. Isolated notification callback
 */
export async function runAppTransaction<TPayload = unknown>(
  input: RunAppTransactionInput<TPayload>
): Promise<RunAppTransactionResult<TPayload>> {
  const policy = getDomainPolicy(input.domain);
  const loadFn = input._deps?.loadState ?? (() => IndexedDBRepository.loadState());
  const saveFn =
    input._deps?.saveAtomically ??
    ((s, rev, meta) => IndexedDBRepository.saveTransactionAtomically(s, rev, meta));

  // 1. Resolve accounting period strictly in Asia/Ho_Chi_Minh (never silent UTC fallback!)
  let resolvedPeriod: string | undefined;
  const periodSource = input.accountingPeriod ?? input.effectiveDate;
  if (policy.requiresAccountingPeriod) {
    const candidate = resolveAccountingPeriodVN(periodSource);
    if (!candidate) {
      return {
        ok: false,
        errorCode: "VALIDATION_ERROR",
        error: `Không xác định được kỳ kế toán hợp lệ (múi giờ Asia/Ho_Chi_Minh) cho nghiệp vụ ${input.domain}.`,
        stepsCompleted: [],
      };
    }
    resolvedPeriod = candidate;
  } else if (periodSource !== undefined) {
    const candidate = resolveAccountingPeriodVN(periodSource);
    if (candidate) resolvedPeriod = candidate;
  }

  // 2. Enforce centralized domain policy roles (strict intersection with caller roles)
  const effectiveAllowedRoles = resolveEffectiveAllowedRoles(input.domain, input.allowedRoles);
  if (effectiveAllowedRoles.length === 0) {
    return {
      ok: false,
      unauthorized: true,
      errorCode: "AUTHORIZATION_ERROR",
      error: `Vai trò được cấp không khớp với chính sách hệ thống cho nghiệp vụ ${input.domain}.`,
      stepsCompleted: [],
    };
  }

  // 3. Enforce demo membership against authoritative state before execution
  let committedPersistedAt: string | undefined;
  let committedRevisionFromStore: number | undefined;

  const txRes = await TransactionCoordinator.run<AppStateData, TPayload>(
    {
      requestId: input.requestId,
      domain: input.domain,
      organizationId: input.organizationId,
      // Caller CANNOT disable resource ownership when policy requires it
      requireResourceOwnership: policy.requireResourceOwnership || Boolean(input.resolveResourceOrgId),
      actor: input.account.name,
      actorId: input.account.id,
      actorRole: input.account.role,
      allowedRoles: effectiveAllowedRoles,
      accountingPeriod: resolvedPeriod,
      payload: input.payload,
      expectedRevision: input.fallbackState.revision,
      currentRevision: input.fallbackState.revision,
      state: input.fallbackState,
      monthEndClosings: input.fallbackState.monthEndClosings,
      idempotencyRegistry: input.fallbackState.idempotencyRegistry,
    },
    {
      loadAuthoritativeState: async () => {
        const latest = (await loadFn()) ?? input.fallbackState;
        return {
          ok: true,
          state: latest,
          revision: latest.revision ?? input.fallbackState.revision ?? 1,
          idempotencyRegistry: latest.idempotencyRegistry ?? [],
        };
      },
      resolveMonthEndClosings: (auth) => auth.monthEndClosings,
      resolveResourceOrgId: (auth) => {
        if (policy.requiresMembership && !hasDemoOrgMembership(input.account, input.organizationId, auth)) {
          return "__MEMBERSHIP_DENIED__";
        }
        return input.resolveResourceOrgId ? input.resolveResourceOrgId(auth) : input.organizationId;
      },
      validate: (auth) => (input.validate ? input.validate(auth) : { ok: true }),
      execute: (auth) => input.execute(auth),
      validateResult: input.validateResult,
      attachMetadata: (next, meta) => ({
        ...next,
        auditLogs: [meta.auditLog, ...(next.auditLogs || [])],
        idempotencyRegistry: [meta.idempotencyRecord, ...(next.idempotencyRegistry || [])],
      }),
      persist: async (next, expectedRev, meta) => {
        if (!meta) {
          return { ok: false, error: "Thiếu metadata Audit/Idempotency để commit nguyên tử." };
        }
        const saveRes = await saveFn(
          { ...next, updatedAt: new Date().toISOString() },
          expectedRev,
          meta
        );
        if (saveRes.ok) {
          committedRevisionFromStore = saveRes.revision;
          committedPersistedAt = saveRes.persistedAt;
        }
        return saveRes;
      },
      // Notification stays isolated inside Coordinator step 12
      notify: input.notify
        ? ({ nextState, payload }) => input.notify!({ nextState, payload })
        : undefined,
    }
  );

  // 4. STRICTLY POST-COMMIT UI SYNCHRONIZATION (never inside persist callback!)
  if (txRes.ok && !txRes.duplicate && txRes.nextState && input.onCommitted) {
    const finalRev = committedRevisionFromStore ?? txRes.committedRevision ?? (txRes.nextState.revision ?? 1);
    const hydratedNext: AppStateData = {
      ...txRes.nextState,
      revision: finalRev,
      lastPersistedAt: committedPersistedAt ?? txRes.nextState.lastPersistedAt,
    };
    try {
      input.onCommitted({
        nextState: hydratedNext,
        revision: finalRev,
        persistedAt: committedPersistedAt,
      });
    } catch (syncErr) {
      // Database IS COMMITTED — never return ok: false, never retry!
      // Attempt best-effort authoritative reload for UI recovery.
      try {
        await loadFn();
      } catch {
        // Ignore reload error; report syncError explicitly
      }
      return {
        ...txRes,
        ok: true,
        committedRevision: finalRev,
        persistedAt: committedPersistedAt,
        syncError:
          syncErr instanceof Error
            ? `Giao dịch đã commit (rev ${finalRev}) nhưng đồng bộ giao diện lỗi: ${syncErr.message}`
            : `Giao dịch đã commit (rev ${finalRev}) nhưng đồng bộ giao diện gặp ngoại lệ.`,
      };
    }
  }

  return {
    ...txRes,
    persistedAt: committedPersistedAt,
  };
}
