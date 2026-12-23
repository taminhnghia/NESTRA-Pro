import { describe, expect, it, vi } from "vitest";
import { generateInitialDemoState } from "@/src/data/seed/generateSeed";
import { runAppTransaction, type AccountRegistryEntry } from "@/src/services/TransactionRunner";
import type { AppStateData, DemoAccount, MonthEndClosingRecord } from "@/src/types/domain";

function makeState(): AppStateData {
  const s = generateInitialDemoState();
  return { ...s, revision: 1, monthEndClosings: [], idempotencyRegistry: [], auditLogs: [] };
}

function makeAccount(orgId: string, overrides?: Partial<DemoAccount>): DemoAccount {
  return {
    id: "acc-owner-v33",
    name: "Chủ nhà V3.3",
    email: "owner-v33@nestra.vn",
    role: "org_owner",
    roleLabel: "Chủ sở hữu tổ chức",
    organizationId: orgId,
    defaultPath: "/host",
    description: "Tài khoản chứng nhận V3.3",
    ...overrides,
  };
}

function okSave(stateRef: { current: AppStateData }) {
  return async (next: AppStateData, rev: number | undefined) => {
    const nextRev = (rev ?? 1) + 1;
    stateRef.current = { ...next, revision: nextRev };
    return { ok: true, revision: nextRev, persistedAt: "2026-12-23T09:00:00Z" };
  };
}

describe("MEGA 08 — Transaction Engine V3.3 Regression Suite (TX09: 15 Scenarios)", () => {
  it("TX09-01: Unknown account is denied by default (TX06)", async () => {
    const state = makeState();
    const orgId = state.organizations[0].id;
    const unknown = makeAccount(orgId, { id: "acc-ghost-unknown" });
    const res = await runAppTransaction({
      requestId: "tx09-01",
      domain: "CASH_TRANSACTION",
      account: unknown,
      organizationId: orgId,
      effectiveDate: "2026-12-23",
      isCreation: true,
      fallbackState: state,
      execute: (auth) => ({ ok: true, nextState: { ...auth } }),
      _deps: { loadState: async () => state, saveAtomically: okSave({ current: state }) },
    });
    expect(res.ok).toBe(false);
    expect(res.errorCode).toBe("AUTHORIZATION_ERROR");
  });

  it("TX09-02: Spoofed admin role is denied (TX06)", async () => {
    const state = makeState();
    const orgId = state.organizations[0].id;
    const spoofed = makeAccount(orgId, { id: "acc-low", role: "super_admin" });
    const registry: AccountRegistryEntry[] = [{ id: "acc-low", role: "tenant", organizationId: orgId, status: "ACTIVE" }];
    const res = await runAppTransaction({
      requestId: "tx09-02",
      domain: "CASH_TRANSACTION",
      account: spoofed,
      organizationId: orgId,
      effectiveDate: "2026-12-23",
      isCreation: true,
      fallbackState: state,
      execute: (auth) => ({ ok: true, nextState: { ...auth } }),
      _deps: { loadState: async () => state, saveAtomically: okSave({ current: state }), accountRegistry: registry },
    });
    expect(res.ok).toBe(false);
    expect(res.errorCode).toBe("AUTHORIZATION_ERROR");
  });

  it("TX09-03: Disabled account is denied", async () => {
    const state = makeState();
    const orgId = state.organizations[0].id;
    const account = makeAccount(orgId, { id: "acc-dis" });
    const res = await runAppTransaction({
      requestId: "tx09-03",
      domain: "CASH_TRANSACTION",
      account,
      organizationId: orgId,
      effectiveDate: "2026-12-23",
      isCreation: true,
      fallbackState: state,
      execute: (auth) => ({ ok: true, nextState: { ...auth } }),
      _deps: {
        loadState: async () => state,
        saveAtomically: okSave({ current: state }),
        accountRegistry: [{ id: "acc-dis", role: "org_owner", organizationId: orgId, status: "DISABLED" }],
      },
    });
    expect(res.ok).toBe(false);
    expect(res.error).toContain("DISABLED");
  });

  it("TX09-04: Suspended account is denied", async () => {
    const state = makeState();
    const orgId = state.organizations[0].id;
    const account = makeAccount(orgId, { id: "acc-susp" });
    const res = await runAppTransaction({
      requestId: "tx09-04",
      domain: "CASH_TRANSACTION",
      account,
      organizationId: orgId,
      effectiveDate: "2026-12-23",
      isCreation: true,
      fallbackState: state,
      execute: (auth) => ({ ok: true, nextState: { ...auth } }),
      _deps: {
        loadState: async () => state,
        saveAtomically: okSave({ current: state }),
        accountRegistry: [{ id: "acc-susp", role: "org_owner", organizationId: orgId, status: "SUSPENDED" }],
      },
    });
    expect(res.ok).toBe(false);
    expect(res.error).toContain("SUSPENDED");
  });

  it("TX09-05: Revoked membership blocks access even if seed account.organizationId matches (TX07)", async () => {
    const state = makeState();
    const orgId = state.organizations[0].id;
    const account = makeAccount(orgId, { id: "acc-revoked" });
    const stateWithRevoked: AppStateData = {
      ...state,
      organizationMemberships: [
        {
          id: "mem-rev-1",
          accountId: "acc-revoked",
          organizationId: orgId,
          role: "org_owner",
          status: "SUSPENDED",
          joinedAt: "2026-01-01",
        },
      ],
    };
    const res = await runAppTransaction({
      requestId: "tx09-05",
      domain: "CASH_TRANSACTION",
      account,
      organizationId: orgId,
      effectiveDate: "2026-12-23",
      isCreation: true,
      fallbackState: stateWithRevoked,
      execute: (auth) => ({ ok: true, nextState: { ...auth } }),
      _deps: {
        loadState: async () => stateWithRevoked,
        saveAtomically: okSave({ current: stateWithRevoked }),
        accountRegistry: [{ id: "acc-revoked", role: "org_owner", organizationId: orgId, status: "ACTIVE" }],
      },
    });
    expect(res.ok).toBe(false);
    expect(res.errorCode).toBe("AUTHORIZATION_ERROR");
  });

  it("TX09-06: Wrong branch is denied for branch-scoped actor (TX07/TX08)", async () => {
    const state = makeState();
    const orgId = state.organizations[0].id;
    const account = makeAccount(orgId, { id: "acc-br-a", role: "property_manager", branchId: "br-a" });
    const res = await runAppTransaction({
      requestId: "tx09-06",
      domain: "CASH_TRANSACTION",
      account,
      organizationId: orgId,
      effectiveDate: "2026-12-23",
      resolveResourceOrgId: () => orgId,
      resolveResourceBranchId: () => "br-b",
      fallbackState: state,
      execute: (auth) => ({ ok: true, nextState: { ...auth } }),
      _deps: {
        loadState: async () => state,
        saveAtomically: okSave({ current: state }),
        accountRegistry: [{ id: "acc-br-a", role: "property_manager", organizationId: orgId, branchId: "br-a", status: "ACTIVE" }],
      },
    });
    expect(res.ok).toBe(false);
    expect(res.errorCode).toBe("AUTHORIZATION_ERROR");
  });

  it("TX09-07: Wrong organization is denied", async () => {
    const state = makeState();
    const orgId = state.organizations[0].id;
    const account = makeAccount(orgId);
    const res = await runAppTransaction({
      requestId: "tx09-07",
      domain: "CASH_TRANSACTION",
      account,
      organizationId: orgId,
      effectiveDate: "2026-12-23",
      resolveResourceOrgId: () => "org-other",
      fallbackState: state,
      execute: (auth) => ({ ok: true, nextState: { ...auth } }),
      _deps: {
        loadState: async () => state,
        saveAtomically: okSave({ current: state }),
        accountRegistry: [{ id: account.id, role: account.role, organizationId: orgId, status: "ACTIVE" }],
      },
    });
    expect(res.ok).toBe(false);
    expect(res.errorCode).toBe("AUTHORIZATION_ERROR");
  });

  it("TX09-08: Missing resource is denied", async () => {
    const state = makeState();
    const orgId = state.organizations[0].id;
    const account = makeAccount(orgId);
    const res = await runAppTransaction({
      requestId: "tx09-08",
      domain: "INVOICE_ISSUE",
      account,
      organizationId: orgId,
      effectiveDate: "2026-12-23",
      resolveResourceOrgId: () => undefined,
      fallbackState: state,
      execute: (auth) => ({ ok: true, nextState: { ...auth } }),
      _deps: {
        loadState: async () => state,
        saveAtomically: okSave({ current: state }),
        accountRegistry: [{ id: account.id, role: account.role, organizationId: orgId, status: "ACTIVE" }],
      },
    });
    expect(res.ok).toBe(false);
    expect(res.errorCode).toBe("AUTHORIZATION_ERROR");
  });

  it("TX09-09: Empty multi-resource resolver array is denied (TX08)", async () => {
    const state = makeState();
    const orgId = state.organizations[0].id;
    const account = makeAccount(orgId);
    const res = await runAppTransaction({
      requestId: "tx09-09",
      domain: "ROOM_TRANSFER",
      account,
      organizationId: orgId,
      effectiveDate: "2026-12-23",
      resolveResourceOrgIds: () => [],
      fallbackState: state,
      execute: (auth) => ({ ok: true, nextState: { ...auth } }),
      _deps: {
        loadState: async () => state,
        saveAtomically: okSave({ current: state }),
        accountRegistry: [{ id: account.id, role: account.role, organizationId: orgId, status: "ACTIVE" }],
      },
    });
    expect(res.ok).toBe(false);
    expect(res.errorCode).toBe("AUTHORIZATION_ERROR");
  });

  it("TX09-10: Invalid isCreation flag on non-creation domain is denied (TX08)", async () => {
    const state = makeState();
    const orgId = state.organizations[0].id;
    const account = makeAccount(orgId);
    const res = await runAppTransaction({
      requestId: "tx09-10",
      domain: "PAYMENT_REVERSAL",
      account,
      organizationId: orgId,
      effectiveDate: "2026-12-23",
      isCreation: true,
      fallbackState: state,
      execute: (auth) => ({ ok: true, nextState: { ...auth } }),
      _deps: {
        loadState: async () => state,
        saveAtomically: okSave({ current: state }),
        accountRegistry: [{ id: account.id, role: account.role, organizationId: orgId, status: "ACTIVE" }],
      },
    });
    expect(res.ok).toBe(false);
    expect(res.errorCode).toBe("AUTHORIZATION_ERROR");
  });

  it("TX09-11: Duplicate requestId with different payload triggers IDEMPOTENCY_CONFLICT", async () => {
    const stateRef = { current: makeState() };
    const orgId = stateRef.current.organizations[0].id;
    const account = makeAccount(orgId);
    const reg: AccountRegistryEntry[] = [{ id: account.id, role: account.role, organizationId: orgId, status: "ACTIVE" }];

    const first = await runAppTransaction({
      requestId: "tx09-11-same",
      domain: "CASH_TRANSACTION",
      account,
      organizationId: orgId,
      effectiveDate: "2026-12-23",
      isCreation: true,
      payload: { amount: 500_000 },
      fallbackState: stateRef.current,
      execute: (auth) => ({ ok: true, nextState: { ...auth } }),
      _deps: { loadState: async () => stateRef.current, saveAtomically: okSave(stateRef), accountRegistry: reg },
    });
    expect(first.commitStatus).toBe("COMMITTED");

    const conflict = await runAppTransaction({
      requestId: "tx09-11-same",
      domain: "CASH_TRANSACTION",
      account,
      organizationId: orgId,
      effectiveDate: "2026-12-23",
      isCreation: true,
      payload: { amount: 900_000 },
      fallbackState: stateRef.current,
      execute: (auth) => ({ ok: true, nextState: { ...auth } }),
      _deps: { loadState: async () => stateRef.current, saveAtomically: okSave(stateRef), accountRegistry: reg },
    });
    expect(conflict.ok).toBe(false);
    expect(conflict.errorCode).toBe("IDEMPOTENCY_CONFLICT");
  });

  it("TX09-12: Locked accounting period rejects financial mutation", async () => {
    const state = makeState();
    const orgId = state.organizations[0].id;
    const account = makeAccount(orgId);
    const locked: MonthEndClosingRecord = {
      id: "mec-10",
      organizationId: orgId,
      period: "2026-10",
      status: "LOCKED",
      checklist: [],
      reopenHistory: [],
    };
    const dbState = { ...state, monthEndClosings: [locked] };
    const res = await runAppTransaction({
      requestId: "tx09-12",
      domain: "CASH_TRANSACTION",
      account,
      organizationId: orgId,
      effectiveDate: "2026-10-12",
      isCreation: true,
      fallbackState: state,
      execute: (auth) => ({ ok: true, nextState: { ...auth } }),
      _deps: {
        loadState: async () => dbState,
        saveAtomically: okSave({ current: dbState }),
        accountRegistry: [{ id: account.id, role: account.role, organizationId: orgId, status: "ACTIVE" }],
      },
    });
    expect(res.ok).toBe(false);
    expect(res.errorCode).toBe("PERIOD_LOCKED");
  });

  it("TX09-13: Concurrent transaction optimistic revision conflict is rejected", async () => {
    const staleSnapshot = makeState(); // rev 1
    const fresherDb = { ...staleSnapshot, revision: 5 };
    const orgId = staleSnapshot.organizations[0].id;
    const account = makeAccount(orgId);
    const res = await runAppTransaction({
      requestId: "tx09-13",
      domain: "CASH_TRANSACTION",
      account,
      organizationId: orgId,
      effectiveDate: "2026-12-23",
      isCreation: true,
      fallbackState: staleSnapshot,
      execute: (auth) => ({ ok: true, nextState: { ...auth } }),
      _deps: {
        loadState: async () => fresherDb,
        saveAtomically: okSave({ current: fresherDb }),
        accountRegistry: [{ id: account.id, role: account.role, organizationId: orgId, status: "ACTIVE" }],
      },
    });
    expect(res.ok).toBe(false);
    expect(res.errorCode).toBe("CONFLICT_ERROR");
  });

  it("TX09-14: Post-commit UI failure invokes onSyncRecovery with reloaded state and stays COMMITTED_WITH_SYNC_ERROR", async () => {
    const stateRef = { current: makeState() };
    const orgId = stateRef.current.organizations[0].id;
    const account = makeAccount(orgId);
    const onSyncRecovery = vi.fn();
    const res = await runAppTransaction({
      requestId: "tx09-14",
      domain: "CASH_TRANSACTION",
      account,
      organizationId: orgId,
      effectiveDate: "2026-12-23",
      isCreation: true,
      fallbackState: stateRef.current,
      execute: (auth) => ({ ok: true, nextState: { ...auth } }),
      onCommitted: () => {
        throw new Error("React crash");
      },
      onSyncRecovery,
      _deps: {
        loadState: async () => stateRef.current,
        saveAtomically: okSave(stateRef),
        accountRegistry: [{ id: account.id, role: account.role, organizationId: orgId, status: "ACTIVE" }],
      },
    });
    expect(res.ok).toBe(true);
    expect(res.commitStatus).toBe("COMMITTED_WITH_SYNC_ERROR");
    expect(onSyncRecovery).toHaveBeenCalledTimes(1);
    expect(res.recoveredState?.revision).toBe(2);
  });

  it("TX09-15: Persistence failure returns PERSISTENCE_FAILED and never triggers onCommitted", async () => {
    const state = makeState();
    const orgId = state.organizations[0].id;
    const account = makeAccount(orgId);
    const onCommitted = vi.fn();
    const res = await runAppTransaction({
      requestId: "tx09-15",
      domain: "CASH_TRANSACTION",
      account,
      organizationId: orgId,
      effectiveDate: "2026-12-23",
      isCreation: true,
      fallbackState: state,
      execute: (auth) => ({ ok: true, nextState: { ...auth } }),
      onCommitted,
      _deps: {
        loadState: async () => state,
        saveAtomically: async () => ({ ok: false, revision: 1, error: "Disk quota full" }),
        accountRegistry: [{ id: account.id, role: account.role, organizationId: orgId, status: "ACTIVE" }],
      },
    });
    expect(res.ok).toBe(false);
    expect(res.commitStatus).toBe("PERSISTENCE_FAILED");
    expect(onCommitted).not.toHaveBeenCalled();
  });
});
