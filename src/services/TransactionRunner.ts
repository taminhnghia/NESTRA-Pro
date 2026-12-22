import type { AppStateData, DemoAccount, UserRole } from "@/src/types/domain";
import { IndexedDBRepository } from "@/src/repositories/indexeddb/IndexedDBRepository";
import {
  TransactionCoordinator,
  type TransactionDomain,
  type TransactionResult,
} from "./TransactionCoordinator";

export interface RunAppTransactionInput<TPayload = unknown> {
  requestId: string;
  domain: TransactionDomain;
  account: DemoAccount;
  organizationId: string;
  allowedRoles: UserRole[];
  accountingPeriod?: string;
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
  onCommitted?: (result: { nextState: AppStateData; revision: number; persistedAt?: string }) => void;
  notify?: (result: { nextState: AppStateData; payload?: TPayload }) => void;
}

/**
 * Shared Transaction Engine V3 wrapper for all AppStateData mutations.
 * Guarantees:
 * - Authoritative load from IndexedDB before transition
 * - Deny-by-default actorId, actorRole, allowedRoles, and authoritative resource ownership
 * - Namespaced SHA-256 idempotency registry + optimistic revision checked inside one IndexedDB readwrite tx
 * - Embedded AuditLog + IdempotencyRecord with synchronized commitRevision
 * - Isolated notification callbacks (never trigger retries on committed transactions)
 */
export async function runAppTransaction<TPayload = unknown>(
  input: RunAppTransactionInput<TPayload>
): Promise<TransactionResult<AppStateData, TPayload>> {
  const txRes = await TransactionCoordinator.run<AppStateData, TPayload>(
    {
      requestId: input.requestId,
      domain: input.domain,
      organizationId: input.organizationId,
      requireResourceOwnership: input.requireResourceOwnership ?? Boolean(input.resolveResourceOrgId),
      actor: input.account.name,
      actorId: input.account.id,
      actorRole: input.account.role,
      allowedRoles: input.allowedRoles,
      accountingPeriod: input.accountingPeriod || new Date().toISOString().slice(0, 7),
      payload: input.payload,
      expectedRevision: input.fallbackState.revision,
      currentRevision: input.fallbackState.revision,
      state: input.fallbackState,
      monthEndClosings: input.fallbackState.monthEndClosings,
      idempotencyRegistry: input.fallbackState.idempotencyRegistry,
    },
    {
      loadAuthoritativeState: async () => {
        const latest = (await IndexedDBRepository.loadState()) ?? input.fallbackState;
        return {
          ok: true,
          state: latest,
          revision: latest.revision ?? input.fallbackState.revision ?? 1,
          idempotencyRegistry: latest.idempotencyRegistry ?? [],
        };
      },
      resolveResourceOrgId: input.resolveResourceOrgId,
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
        const saveRes = await IndexedDBRepository.saveTransactionAtomically(
          { ...next, updatedAt: new Date().toISOString() },
          expectedRev,
          meta
        );
        if (!saveRes.ok) {
          return saveRes;
        }
        if (input.onCommitted && !saveRes.duplicate) {
          input.onCommitted({
            nextState: { ...next, revision: saveRes.revision, lastPersistedAt: saveRes.persistedAt },
            revision: saveRes.revision,
            persistedAt: saveRes.persistedAt,
          });
        }
        return saveRes;
      },
      notify: input.notify
        ? ({ nextState, payload }) => input.notify!({ nextState, payload })
        : undefined,
    }
  );
  return txRes;
}
