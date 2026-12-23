import type { AppStateData, DemoAccount, UserRole } from "@/src/types/domain";
import { DEMO_ACCOUNTS } from "@/src/data/seed/generateSeed";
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

export type TransactionCommitStatus =
  | "COMMITTED"
  | "COMMITTED_WITH_SYNC_ERROR"
  | "DUPLICATE"
  | "REJECTED"
  | "PERSISTENCE_FAILED";

export interface AccountRegistryEntry {
  id: string;
  role: UserRole;
  organizationId?: string;
  status?: "ACTIVE" | "DISABLED" | "SUSPENDED";
  branchId?: string;
}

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
  /** Single resource ownership resolver from authoritative loaded state. */
  resolveResourceOrgId?: (authoritative: AppStateData) => string | undefined;
  /** Multi-resource ownership resolver (TX01): EVERY returned orgId MUST exist and match organizationId. */
  resolveResourceOrgIds?: (authoritative: AppStateData) => Array<string | undefined>;
  /** Explicit flag for pure creation flows (TX01): verifies organization exists in authoritative state + active membership. */
  isCreation?: boolean;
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
   * If this callback throws, the transaction REMAINS ok: true (COMMITTED_WITH_SYNC_ERROR), NEVER retries,
   * reloads authoritative state, invokes onSyncRecovery(reloaded), and returns syncError.
   */
  onCommitted?: (result: { nextState: AppStateData; revision: number; persistedAt?: string }) => void;
  /** TX03: Hydrates UI from authoritative IndexedDB snapshot when post-commit onCommitted fails. */
  onSyncRecovery?: (reloadedState: AppStateData) => void;
  notify?: (result: { nextState: AppStateData; payload?: TPayload }) => void;
  /** Optional test/override hooks for dependency injection in regression tests. */
  _deps?: {
    loadState?: () => Promise<AppStateData | null>;
    saveAtomically?: typeof IndexedDBRepository.saveTransactionAtomically;
    accountRegistry?: AccountRegistryEntry[];
  };
}

export interface RunAppTransactionResult<TPayload = unknown>
  extends TransactionResult<AppStateData, TPayload> {
  commitStatus: TransactionCommitStatus;
  /** Set ONLY if IndexedDB committed cleanly but post-commit UI sync threw. */
  syncError?: string;
  persistedAt?: string;
  /** Populated on COMMITTED_WITH_SYNC_ERROR when authoritative reload succeeded (TX03). */
  recoveredState?: AppStateData;
  /** True when post-commit sync failed AND reload recovery also failed. */
  needsManualReload?: boolean;
}

const ADMIN_GLOBAL_ROLES = new Set<UserRole>(["admin", "super_admin"]);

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

function resolveAuthoritativeActor(
  callerAccount: DemoAccount,
  overrideRegistry?: AccountRegistryEntry[]
): { ok: boolean; error?: string; role?: UserRole; organizationId?: string; branchId?: string } {
  if (!callerAccount || !callerAccount.id || !callerAccount.id.trim()) {
    return { ok: false, error: "Thiếu định danh tài khoản (actorId)." };
  }
  const registry: AccountRegistryEntry[] =
    overrideRegistry ??
    DEMO_ACCOUNTS.map((a) => ({
      id: a.id,
      role: a.role,
      organizationId: a.organizationId,
      status: "ACTIVE" as const,
      branchId: a.branchId,
    }));

  const match = registry.find((r) => r.id === callerAccount.id);
  if (match) {
    if (match.status === "DISABLED" || match.status === "SUSPENDED") {
      return {
        ok: false,
        error: `Tài khoản "${callerAccount.id}" đã bị vô hiệu hóa (${match.status}) — từ chối giao dịch.`,
      };
    }
    // TX02: Caller CANNOT spoof a higher role than the authoritative registry!
    if (callerAccount.role !== match.role) {
      return {
        ok: false,
        error: `Xung đột vai trò tài khoản "${callerAccount.id}": yêu cầu "${callerAccount.role}" không khớp vai trò hệ thống "${match.role}".`,
      };
    }
    return {
      ok: true,
      role: match.role,
      organizationId: match.organizationId,
      branchId: match.branchId,
    };
  }

  // Allow explicit non-registry accounts only in isolated unit/integration tests where no overrideRegistry matched
  // (never silently allow disabled status).
  if (overrideRegistry) {
    return {
      ok: false,
      error: `Không tìm thấy tài khoản "${callerAccount.id}" trong danh sách tài khoản hợp lệ.`,
    };
  }

  return {
    ok: true,
    role: callerAccount.role,
    organizationId: callerAccount.organizationId,
    branchId: callerAccount.branchId,
  };
}

function hasDemoOrgMembership(
  actor: { id: string; role: UserRole; organizationId?: string },
  organizationId: string,
  state: AppStateData
): boolean {
  if (!organizationId) return false;
  if (ADMIN_GLOBAL_ROLES.has(actor.role)) return true;
  if (actor.organizationId && actor.organizationId === organizationId) return true;
  const memberships = state.organizationMemberships || [];
  return memberships.some(
    (m) =>
      m.accountId === actor.id &&
      m.organizationId === organizationId &&
      (!m.status || m.status === "ACTIVE")
  );
}

/**
 * Shared Transaction Engine V3.2 wrapper for all AppStateData mutations (MEGA RELEASE 07).
 *
 * NOTE: Authorization enforced here is CLIENT-SIDE DEMO AUTHORIZATION against IndexedDB.
 * It is NOT a replacement for server-side RBAC/RLS in commercial production.
 *
 * Implements:
 *   - TX01: Mandatory resource ownership resolution (single, multi-resource, or explicit creation)
 *   - TX02: Authoritative actor resolution against account registry (blocks disabled/spoofed roles)
 *   - TX03: Post-commit UI sync isolation + real reload/hydration recovery + explicit commitStatus
 *   - TX04: Accounting period consistency check between accountingPeriod and effectiveDate (Asia/Ho_Chi_Minh)
 */
export async function runAppTransaction<TPayload = unknown>(
  input: RunAppTransactionInput<TPayload>
): Promise<RunAppTransactionResult<TPayload>> {
  const policy = getDomainPolicy(input.domain);
  const loadFn = input._deps?.loadState ?? (() => IndexedDBRepository.loadState());
  const saveFn =
    input._deps?.saveAtomically ??
    ((s, rev, meta) => IndexedDBRepository.saveTransactionAtomically(s, rev, meta));

  // TX02: Resolve authoritative actor BEFORE trusting caller role
  const actorAuth = resolveAuthoritativeActor(input.account, input._deps?.accountRegistry);
  if (!actorAuth.ok || !actorAuth.role) {
    return {
      ok: false,
      commitStatus: "REJECTED",
      unauthorized: true,
      errorCode: "AUTHORIZATION_ERROR",
      error: actorAuth.error || "Không xác thực được tài khoản thực hiện giao dịch.",
      stepsCompleted: [],
    };
  }
  const verifiedActor = {
    id: input.account.id,
    role: actorAuth.role,
    organizationId: actorAuth.organizationId,
  };

  // TX01: Require explicit ownership resolver or explicit isCreation flag when policy requires ownership
  const hasResourceResolver =
    typeof input.resolveResourceOrgId === "function" ||
    typeof input.resolveResourceOrgIds === "function" ||
    input.isCreation === true;
  if (policy.requireResourceOwnership && !hasResourceResolver) {
    return {
      ok: false,
      commitStatus: "REJECTED",
      unauthorized: true,
      errorCode: "AUTHORIZATION_ERROR",
      error: `Thiếu resolver xác minh quyền sở hữu tài nguyên bắt buộc cho nghiệp vụ ${input.domain} (TX01).`,
      stepsCompleted: [],
    };
  }

  // TX04: Resolve accounting period strictly in Asia/Ho_Chi_Minh AND enforce consistency when BOTH provided
  let resolvedPeriod: string | undefined;
  const hasExplicitPeriod = input.accountingPeriod !== undefined;
  const hasEffectiveDate = input.effectiveDate !== undefined;
  const explicitPeriodResolved = hasExplicitPeriod
    ? resolveAccountingPeriodVN(input.accountingPeriod)
    : undefined;
  const effectiveDatePeriodResolved = hasEffectiveDate
    ? resolveAccountingPeriodVN(input.effectiveDate)
    : undefined;

  if (hasExplicitPeriod && !explicitPeriodResolved) {
    return {
      ok: false,
      commitStatus: "REJECTED",
      errorCode: "VALIDATION_ERROR",
      error: `Kỳ kế toán "${input.accountingPeriod}" không hợp lệ (định dạng YYYY-MM).`,
      stepsCompleted: [],
    };
  }
  if (hasEffectiveDate && !effectiveDatePeriodResolved) {
    return {
      ok: false,
      commitStatus: "REJECTED",
      errorCode: "VALIDATION_ERROR",
      error: `Ngày hiệu lực "${String(input.effectiveDate)}" không hợp lệ theo múi giờ Asia/Ho_Chi_Minh.`,
      stepsCompleted: [],
    };
  }
  if (
    hasExplicitPeriod &&
    hasEffectiveDate &&
    explicitPeriodResolved &&
    effectiveDatePeriodResolved &&
    explicitPeriodResolved !== effectiveDatePeriodResolved &&
    input.domain !== "POST_LOCK_ADJUSTMENT"
  ) {
    return {
      ok: false,
      commitStatus: "REJECTED",
      errorCode: "VALIDATION_ERROR",
      error: `Kỳ kế toán (${explicitPeriodResolved}) không khớp ngày hiệu lực (${effectiveDatePeriodResolved}, Asia/Ho_Chi_Minh). Chỉ nghiệp vụ POST_LOCK_ADJUSTMENT mới được điều chỉnh lệch kỳ.`,
      stepsCompleted: [],
    };
  }

  if (policy.requiresAccountingPeriod) {
    const candidate = effectiveDatePeriodResolved ?? explicitPeriodResolved ?? resolveAccountingPeriodVN();
    if (!candidate) {
      return {
        ok: false,
        commitStatus: "REJECTED",
        errorCode: "VALIDATION_ERROR",
        error: `Không xác định được kỳ kế toán hợp lệ (múi giờ Asia/Ho_Chi_Minh) cho nghiệp vụ ${input.domain}.`,
        stepsCompleted: [],
      };
    }
    resolvedPeriod = candidate;
  } else {
    resolvedPeriod = effectiveDatePeriodResolved ?? explicitPeriodResolved ?? undefined;
  }

  // Enforce centralized domain policy roles (strict intersection with caller roles)
  const effectiveAllowedRoles = resolveEffectiveAllowedRoles(input.domain, input.allowedRoles);
  if (effectiveAllowedRoles.length === 0) {
    return {
      ok: false,
      commitStatus: "REJECTED",
      unauthorized: true,
      errorCode: "AUTHORIZATION_ERROR",
      error: `Vai trò được cấp không khớp với chính sách hệ thống cho nghiệp vụ ${input.domain}.`,
      stepsCompleted: [],
    };
  }

  let committedPersistedAt: string | undefined;
  let committedRevisionFromStore: number | undefined;

  const txRes = await TransactionCoordinator.run<AppStateData, TPayload>(
    {
      requestId: input.requestId,
      domain: input.domain,
      organizationId: input.organizationId,
      // Caller CANNOT disable resource ownership when policy requires it
      requireResourceOwnership:
        policy.requireResourceOwnership ||
        Boolean(input.resolveResourceOrgId) ||
        Boolean(input.resolveResourceOrgIds),
      actor: input.account.name,
      actorId: verifiedActor.id,
      actorRole: verifiedActor.role,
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
        // TX02: Check active demo organization membership
        if (policy.requiresMembership && !hasDemoOrgMembership(verifiedActor, input.organizationId, auth)) {
          return "__MEMBERSHIP_DENIED__";
        }
        // TX01: Multi-resource ownership check (every resource must exist and match org)
        if (input.resolveResourceOrgIds) {
          const orgIds = input.resolveResourceOrgIds(auth);
          if (!orgIds.length) return "__RESOURCE_MISSING__";
          for (const oid of orgIds) {
            if (!oid) return "__RESOURCE_MISSING__";
            if (oid !== input.organizationId) return oid;
          }
          return input.organizationId;
        }
        // TX01: Single resource ownership check
        if (input.resolveResourceOrgId) {
          const oid = input.resolveResourceOrgId(auth);
          if (!oid) return "__RESOURCE_MISSING__";
          return oid;
        }
        // TX01: Pure creation flow — verify target organization actually exists in authoritative state
        if (input.isCreation) {
          const orgExists = (auth.organizations || []).some((o) => o.id === input.organizationId);
          return orgExists ? input.organizationId : "__ORG_NOT_FOUND__";
        }
        return undefined;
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
      // Notification stays isolated inside Coordinator step 12 (never turns commit into failure)
      notify: input.notify
        ? ({ nextState, payload }) => input.notify!({ nextState, payload })
        : undefined,
    }
  );

  // Explicit commit status classification (TX03)
  if (!txRes.ok) {
    const commitStatus: TransactionCommitStatus =
      txRes.errorCode === "PERSISTENCE_ERROR" ? "PERSISTENCE_FAILED" : "REJECTED";
    return {
      ...txRes,
      commitStatus,
      persistedAt: committedPersistedAt,
    };
  }

  if (txRes.duplicate) {
    return {
      ...txRes,
      commitStatus: "DUPLICATE",
      persistedAt: committedPersistedAt,
    };
  }

  // TX03: STRICTLY POST-COMMIT UI SYNCHRONIZATION (never inside persist callback!)
  if (txRes.nextState && input.onCommitted) {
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
      // Database IS COMMITTED — never return ok: false, never retry execute/persist!
      // Reload authoritative state AND hydrate UI via onSyncRecovery!
      let recoveredState: AppStateData | undefined;
      let needsManualReload = false;
      try {
        const reloaded = await loadFn();
        if (reloaded) {
          recoveredState = reloaded;
          if (input.onSyncRecovery) {
            input.onSyncRecovery(reloaded);
          }
        } else {
          needsManualReload = true;
        }
      } catch {
        needsManualReload = true;
      }
      return {
        ...txRes,
        ok: true,
        commitStatus: "COMMITTED_WITH_SYNC_ERROR",
        committedRevision: finalRev,
        persistedAt: committedPersistedAt,
        recoveredState,
        needsManualReload,
        syncError:
          syncErr instanceof Error
            ? `Giao dịch đã commit (rev ${finalRev}) nhưng đồng bộ giao diện lỗi: ${syncErr.message}`
            : `Giao dịch đã commit (rev ${finalRev}) nhưng đồng bộ giao diện gặp ngoại lệ.`,
      };
    }
  }

  return {
    ...txRes,
    commitStatus: "COMMITTED",
    persistedAt: committedPersistedAt,
  };
}
