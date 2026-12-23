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
  /** Optional branch scope check (TX07/TX08). */
  branchId?: string;
  /** Optional narrowing allow-list; cannot widen privileges beyond centralized TransactionPolicyRegistry. */
  allowedRoles?: UserRole[];
  /** Explicit accounting period (YYYY-MM) OR effective calendar date (YYYY-MM-DD / ISO timestamp). */
  accountingPeriod?: string;
  effectiveDate?: string | Date;
  requireResourceOwnership?: boolean;
  /** Single resource ownership resolver from authoritative loaded state. */
  resolveResourceOrgId?: (authoritative: AppStateData) => string | undefined;
  /** Multi-resource ownership resolver (TX01/TX08): EVERY returned orgId MUST exist and match organizationId. */
  resolveResourceOrgIds?: (authoritative: AppStateData) => Array<string | undefined>;
  /** Optional resource branch ownership resolver (TX08). */
  resolveResourceBranchId?: (authoritative: AppStateData) => string | undefined;
  /** Explicit flag for allowed creation domains ONLY (TX08): verifies target organization exists + active membership. */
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

/** TX08: Explicit allow-list of domains that legitimately accept `isCreation: true`. */
export const CREATION_ALLOWED_DOMAINS: ReadonlySet<TransactionDomain> = new Set<TransactionDomain>([
  "EXPENSE_PAYMENT",
  "CASH_TRANSACTION",
  "PAYMENT_RECEIPT",
  "DEPOSIT_RECEIPT",
  "RETAIL_SALE",
  "PROCUREMENT_RECEIPT",
  "PERIOD_CLOSE",
  "POST_LOCK_ADJUSTMENT",
]);

function resolveEffectiveAllowedRoles(
  domain: TransactionDomain,
  callerRoles?: UserRole[]
): UserRole[] {
  const policy = getDomainPolicy(domain);
  const policySet = new Set<UserRole>(policy.allowedRoles);
  if (!callerRoles || callerRoles.length === 0) {
    return [...policy.allowedRoles];
  }
  return callerRoles.filter((r) => policySet.has(r));
}

/**
 * V3.4 Client-Side Demo Authorization (NOT commercial production security):
 * - TX06: Unknown actor deny-by-default.
 * - V3.4: Requires explicit `status === "ACTIVE"` (never auto-defaults missing status to ACTIVE).
 * - DEMO_ACCOUNTS serves ONLY as bootstrap demo registry when no authoritative override is passed.
 */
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
  if (!match) {
    return {
      ok: false,
      error: `Từ chối giao dịch: tài khoản "${callerAccount.id}" không tồn tại trong registry xác thực (TX06 deny-by-default).`,
    };
  }
  if (!match.status || match.status !== "ACTIVE") {
    return {
      ok: false,
      error: `Tài khoản "${callerAccount.id}" không ở trạng thái hoạt động (${match.status ?? "MISSING"}) — đã bị vô hiệu hóa hoặc thiếu trạng thái bắt buộc (V3.4).`,
    };
  }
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

/**
 * V3.4 Authoritative Membership Check (TX07 + conflict & role enforcement):
 * - Rejects missing organizationId or nonexistent target organization.
 * - Any authoritative membership row for `(actor, org)` strictly overrides seed `organizationId`.
 * - Rejects missing status (must be explicitly `"ACTIVE"`).
 * - Rejects conflicting membership rows where ANY row is non-`ACTIVE`.
 * - Rejects membership role mismatch when a role is explicitly recorded on the membership row.
 */
function checkAuthoritativeMembership(
  actor: { id: string; role: UserRole; organizationId?: string; branchId?: string },
  organizationId: string,
  state: AppStateData,
  requestedBranchId?: string
): { ok: boolean; error?: string } {
  if (!organizationId) {
    return { ok: false, error: "Thiếu organizationId để kiểm tra membership." };
  }

  const targetOrg = (state.organizations || []).find((o) => o.id === organizationId);
  if (!targetOrg) {
    return {
      ok: false,
      error: `Tổ chức "${organizationId}" không tồn tại trong dữ liệu hiện hành (V3.4).`,
    };
  }
  const orgStatus = (targetOrg as { status?: string }).status;
  if (orgStatus && orgStatus !== "ACTIVE") {
    return {
      ok: false,
      error: `Tổ chức "${organizationId}" không ở trạng thái hoạt động (${orgStatus}) (V3.4).`,
    };
  }

  if (ADMIN_GLOBAL_ROLES.has(actor.role)) {
    return { ok: true };
  }

  const memberships = state.organizationMemberships || [];
  const matchingEntries = memberships.filter(
    (m) => m.accountId === actor.id && m.organizationId === organizationId
  );

  // If ANY authoritative membership record exists for this (account, org), it overrides seed defaults!
  if (matchingEntries.length > 0) {
    const hasNonActive = matchingEntries.some((m) => m.status !== "ACTIVE");
    if (hasNonActive) {
      return {
        ok: false,
        error: `Tư cách thành viên của "${actor.id}" tại tổ chức "${organizationId}" bị thu hồi, tạm ngưng, thiếu trạng thái hoặc xung đột (V3.4).`,
      };
    }
    const roleCompatible = (memRole: UserRole | undefined, sessionRole: UserRole): boolean => {
      if (!memRole || memRole === sessionRole) return true;
      if (
        (memRole === "org_owner" && sessionRole === "landlord") ||
        (memRole === "landlord" && sessionRole === "org_owner")
      ) {
        return true;
      }
      return false;
    };
    const roleMismatch = matchingEntries.find((m) => !roleCompatible(m.role, actor.role));
    if (roleMismatch) {
      return {
        ok: false,
        error: `Vai trò membership ("${roleMismatch.role}") không khớp vai trò phiên đăng nhập ("${actor.role}") (V3.4).`,
      };
    }
    if (requestedBranchId && actor.branchId && actor.branchId !== requestedBranchId) {
      return {
        ok: false,
        error: `Tài khoản "${actor.id}" không có quyền thao tác trên chi nhánh "${requestedBranchId}" (thuộc chi nhánh "${actor.branchId}").`,
      };
    }
    return { ok: true };
  }

  // Fallback to actor's verified registry orgId ONLY when no membership row contradicts it
  if (actor.organizationId && actor.organizationId === organizationId) {
    if (requestedBranchId && actor.branchId && actor.branchId !== requestedBranchId) {
      return {
        ok: false,
        error: `Tài khoản "${actor.id}" không có quyền thao tác trên chi nhánh "${requestedBranchId}".`,
      };
    }
    return { ok: true };
  }

  return {
    ok: false,
    error: `Tài khoản "${actor.id}" không thuộc tổ chức "${organizationId}" (TX07).`,
  };
}

/**
 * Shared Transaction Engine V3.3 wrapper for all AppStateData mutations (MEGA RELEASE 08).
 *
 * NOTE: Authorization enforced here is CLIENT-SIDE DEMO AUTHORIZATION against IndexedDB.
 * It is NOT a replacement for server-side RBAC/RLS in commercial production.
 *
 * Implements:
 *   - TX01–TX04 (V3.2): Resource resolution, actor check, post-commit UI recovery, VN period consistency
 *   - TX06 (V3.3): Unknown actor deny-by-default (removed unsafe caller-role fallback)
 *   - TX07 (V3.3): Authoritative membership check honoring REVOKED/SUSPENDED records & branch scope
 *   - TX08 (V3.3): Creation allow-list & non-empty multi-resource + branch ownership checks
 */
export async function runAppTransaction<TPayload = unknown>(
  input: RunAppTransactionInput<TPayload>
): Promise<RunAppTransactionResult<TPayload>> {
  const policy = getDomainPolicy(input.domain);
  const loadFn = input._deps?.loadState ?? (() => IndexedDBRepository.loadState());
  const saveFn =
    input._deps?.saveAtomically ??
    ((s, rev, meta) => IndexedDBRepository.saveTransactionAtomically(s, rev, meta));

  // TX06: Authoritative actor verification (unknown actors strictly denied)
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
    branchId: actorAuth.branchId,
  };

  // TX08: Enforce creation flag strictly for allowed creation domains
  if (input.isCreation && !CREATION_ALLOWED_DOMAINS.has(input.domain)) {
    return {
      ok: false,
      commitStatus: "REJECTED",
      unauthorized: true,
      errorCode: "AUTHORIZATION_ERROR",
      error: `Cờ isCreation không hợp lệ cho nghiệp vụ ${input.domain} (TX08).`,
      stepsCompleted: [],
    };
  }

  // TX01/TX08: Require explicit ownership resolver or valid isCreation flag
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
      error: `Thiếu resolver xác minh quyền sở hữu tài nguyên bắt buộc cho nghiệp vụ ${input.domain} (TX01/TX08).`,
      stepsCompleted: [],
    };
  }

  // TX04: Resolve accounting period strictly in Asia/Ho_Chi_Minh AND enforce consistency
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
        // TX07: Check authoritative membership & branch scope (honors REVOKED/SUSPENDED)
        const targetBranch = input.resolveResourceBranchId
          ? input.resolveResourceBranchId(auth)
          : input.branchId;
        if (policy.requiresMembership) {
          const mCheck = checkAuthoritativeMembership(
            verifiedActor,
            input.organizationId,
            auth,
            targetBranch
          );
          if (!mCheck.ok) {
            return "__MEMBERSHIP_DENIED__";
          }
        }
        // TX08: Optional branch match when actor is branch-scoped
        if (
          input.resolveResourceBranchId &&
          verifiedActor.branchId &&
          !ADMIN_GLOBAL_ROLES.has(verifiedActor.role)
        ) {
          const resBranch = input.resolveResourceBranchId(auth);
          if (!resBranch || resBranch !== verifiedActor.branchId) {
            return "__BRANCH_DENIED__";
          }
        }
        // TX08: Multi-resource ownership check (rejects empty array, missing item, or cross-org item)
        if (input.resolveResourceOrgIds) {
          const orgIds = input.resolveResourceOrgIds(auth);
          if (!orgIds.length) return "__RESOURCE_MISSING__";
          for (const oid of orgIds) {
            if (!oid) return "__RESOURCE_MISSING__";
            if (oid !== input.organizationId) return oid;
          }
          return input.organizationId;
        }
        // Single resource ownership check
        if (input.resolveResourceOrgId) {
          const oid = input.resolveResourceOrgId(auth);
          if (!oid) return "__RESOURCE_MISSING__";
          return oid;
        }
        // Validated pure creation flow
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
      notify: input.notify
        ? ({ nextState, payload }) => input.notify!({ nextState, payload })
        : undefined,
    }
  );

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
