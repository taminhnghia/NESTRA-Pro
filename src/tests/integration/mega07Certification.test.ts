import { describe, expect, it, vi } from "vitest";
import { generateInitialDemoState } from "@/src/data/seed/generateSeed";
import { runAppTransaction } from "@/src/services/TransactionRunner";
import type { AppStateData, DemoAccount } from "@/src/types/domain";

function makeState(): AppStateData {
  const s = generateInitialDemoState();
  return { ...s, revision: 1, monthEndClosings: [], idempotencyRegistry: [], auditLogs: [] };
}

function makeAccount(orgId: string, overrides?: Partial<DemoAccount>): DemoAccount {
  return {
    id: "acc-owner-v32",
    name: "Chủ nhà V3.2",
    email: "owner-v32@nestra.vn",
    role: "org_owner",
    roleLabel: "Chủ sở hữu tổ chức",
    organizationId: orgId,
    defaultPath: "/host",
    description: "Tài khoản chứng nhận V3.2",
    ...overrides,
  };
}

describe("MEGA 07 Certification — Transaction Engine V3.2 (TX01–TX04)", () => {
  it("TX01-A: Rejects ownership-required domain when no resolver and no isCreation flag provided", async () => {
    const state = makeState();
    const orgId = state.organizations[0].id;
    const account = makeAccount(orgId);

    const res = await runAppTransaction({
      requestId: "tx01-missing-resolver",
      domain: "PAYMENT_RECEIPT",
      account,
      organizationId: orgId,
      effectiveDate: "2026-12-20",
      fallbackState: state,
      execute: (auth) => ({ ok: true, nextState: { ...auth } }),
      _deps: {
        loadState: async () => state,
        saveAtomically: async (_s, r) => ({ ok: true, revision: (r ?? 1) + 1 }),
        accountRegistry: [{ id: account.id, role: account.role, organizationId: orgId, status: "ACTIVE" }],
      },
    });

    expect(res.ok).toBe(false);
    expect(res.commitStatus).toBe("REJECTED");
    expect(res.errorCode).toBe("AUTHORIZATION_ERROR");
  });

  it("TX01-B: Rejects multi-resource transaction if ANY resource belongs to a different org or is missing", async () => {
    const state = makeState();
    const orgId = state.organizations[0].id;
    const account = makeAccount(orgId);

    const crossOrgRes = await runAppTransaction({
      requestId: "tx01-multi-cross",
      domain: "ROOM_TRANSFER",
      account,
      organizationId: orgId,
      effectiveDate: "2026-12-20",
      resolveResourceOrgIds: () => [orgId, orgId, "org-foreign-999"],
      fallbackState: state,
      execute: (auth) => ({ ok: true, nextState: { ...auth } }),
      _deps: {
        loadState: async () => state,
        saveAtomically: async (_s, r) => ({ ok: true, revision: (r ?? 1) + 1 }),
        accountRegistry: [{ id: account.id, role: account.role, organizationId: orgId, status: "ACTIVE" }],
      },
    });
    expect(crossOrgRes.ok).toBe(false);
    expect(crossOrgRes.errorCode).toBe("AUTHORIZATION_ERROR");

    const missingRes = await runAppTransaction({
      requestId: "tx01-multi-missing",
      domain: "ROOM_TRANSFER",
      account,
      organizationId: orgId,
      effectiveDate: "2026-12-20",
      resolveResourceOrgIds: () => [orgId, undefined],
      fallbackState: state,
      execute: (auth) => ({ ok: true, nextState: { ...auth } }),
      _deps: {
        loadState: async () => state,
        saveAtomically: async (_s, r) => ({ ok: true, revision: (r ?? 1) + 1 }),
        accountRegistry: [{ id: account.id, role: account.role, organizationId: orgId, status: "ACTIVE" }],
      },
    });
    expect(missingRes.ok).toBe(false);
    expect(missingRes.errorCode).toBe("AUTHORIZATION_ERROR");
  });

  it("TX01-C: Pure creation rejects nonexistent organizationId", async () => {
    const state = makeState();
    const account = makeAccount("org-does-not-exist", { role: "super_admin" });

    const res = await runAppTransaction({
      requestId: "tx01-org-missing",
      domain: "EXPENSE_PAYMENT",
      account,
      organizationId: "org-does-not-exist",
      effectiveDate: "2026-12-20",
      isCreation: true,
      fallbackState: state,
      execute: (auth) => ({ ok: true, nextState: { ...auth } }),
      _deps: {
        loadState: async () => state,
        saveAtomically: async (_s, r) => ({ ok: true, revision: (r ?? 1) + 1 }),
        accountRegistry: [{ id: account.id, role: account.role, organizationId: "org-does-not-exist", status: "ACTIVE" }],
      },
    });
    expect(res.ok).toBe(false);
    expect(res.errorCode).toBe("AUTHORIZATION_ERROR");
  });

  it("TX02-A: Blocks disabled account in authoritative account registry", async () => {
    const state = makeState();
    const orgId = state.organizations[0].id;
    const account = makeAccount(orgId, { id: "acc-disabled" });

    const res = await runAppTransaction({
      requestId: "tx02-disabled",
      domain: "CASH_TRANSACTION",
      account,
      organizationId: orgId,
      effectiveDate: "2026-12-20",
      isCreation: true,
      fallbackState: state,
      execute: (auth) => ({ ok: true, nextState: { ...auth } }),
      _deps: {
        loadState: async () => state,
        saveAtomically: async (_s, r) => ({ ok: true, revision: (r ?? 1) + 1 }),
        accountRegistry: [{ id: "acc-disabled", role: "org_owner", organizationId: orgId, status: "DISABLED" }],
      },
    });
    expect(res.ok).toBe(false);
    expect(res.commitStatus).toBe("REJECTED");
    expect(res.error).toContain("vô hiệu hóa");
  });

  it("TX02-B: Blocks caller role spoofing against authoritative account registry", async () => {
    const state = makeState();
    const orgId = state.organizations[0].id;
    const spoofed = makeAccount(orgId, { id: "acc-real-tenant", role: "super_admin" });

    const res = await runAppTransaction({
      requestId: "tx02-spoof",
      domain: "PAYMENT_REVERSAL",
      account: spoofed,
      organizationId: orgId,
      effectiveDate: "2026-12-20",
      resolveResourceOrgId: () => orgId,
      fallbackState: state,
      execute: (auth) => ({ ok: true, nextState: { ...auth } }),
      _deps: {
        loadState: async () => state,
        saveAtomically: async (_s, r) => ({ ok: true, revision: (r ?? 1) + 1 }),
        accountRegistry: [{ id: "acc-real-tenant", role: "tenant", organizationId: orgId, status: "ACTIVE" }],
      },
    });
    expect(res.ok).toBe(false);
    expect(res.errorCode).toBe("AUTHORIZATION_ERROR");
  });

  it("TX03: Post-commit UI sync error triggers reload, calls onSyncRecovery(reloaded), and returns COMMITTED_WITH_SYNC_ERROR", async () => {
    let storedState = makeState();
    const orgId = storedState.organizations[0].id;
    const account = makeAccount(orgId);
    const onSyncRecovery = vi.fn();
    const saveAtomically = vi.fn(async (next: AppStateData, rev: number | undefined) => {
      const nextRev = (rev ?? 1) + 1;
      storedState = { ...next, revision: nextRev };
      return { ok: true, revision: nextRev, persistedAt: "2026-12-22T08:00:00Z" };
    });

    const res = await runAppTransaction({
      requestId: "tx03-recovery",
      domain: "CASH_TRANSACTION",
      account,
      organizationId: orgId,
      effectiveDate: "2026-12-22",
      isCreation: true,
      fallbackState: storedState,
      execute: (auth) => ({ ok: true, resultRef: "cash-rec", nextState: { ...auth } }),
      onCommitted: () => {
        throw new Error("UI render failed");
      },
      onSyncRecovery,
      _deps: {
        loadState: async () => storedState,
        saveAtomically,
        accountRegistry: [{ id: account.id, role: account.role, organizationId: orgId, status: "ACTIVE" }],
      },
    });

    expect(res.ok).toBe(true);
    expect(res.commitStatus).toBe("COMMITTED_WITH_SYNC_ERROR");
    expect(res.committedRevision).toBe(2);
    expect(res.recoveredState?.revision).toBe(2);
    expect(res.needsManualReload).toBe(false);
    expect(onSyncRecovery).toHaveBeenCalledTimes(1);
    expect(onSyncRecovery).toHaveBeenCalledWith(expect.objectContaining({ revision: 2 }));
    expect(saveAtomically).toHaveBeenCalledTimes(1);
  });

  it("TX04: Rejects mismatched accountingPeriod vs effectiveDate in Asia/Ho_Chi_Minh (except POST_LOCK_ADJUSTMENT)", async () => {
    const state = makeState();
    const orgId = state.organizations[0].id;
    const account = makeAccount(orgId);

    // 2026-12-31T18:30:00Z is 2027-01-01 01:30 VN -> effectiveDate period is 2027-01, NOT 2026-12
    const mismatch = await runAppTransaction({
      requestId: "tx04-mismatch",
      domain: "EXPENSE_PAYMENT",
      account,
      organizationId: orgId,
      accountingPeriod: "2026-12",
      effectiveDate: "2026-12-31T18:30:00Z",
      isCreation: true,
      fallbackState: state,
      execute: (auth) => ({ ok: true, nextState: { ...auth } }),
      _deps: {
        loadState: async () => state,
        saveAtomically: async (_s, r) => ({ ok: true, revision: (r ?? 1) + 1 }),
        accountRegistry: [{ id: account.id, role: account.role, organizationId: orgId, status: "ACTIVE" }],
      },
    });
    expect(mismatch.ok).toBe(false);
    expect(mismatch.commitStatus).toBe("REJECTED");
    expect(mismatch.errorCode).toBe("VALIDATION_ERROR");

    // POST_LOCK_ADJUSTMENT is explicitly allowed to post a period adjustment referencing a prior effective date
    const allowedAdj = await runAppTransaction({
      requestId: "tx04-post-lock-adj",
      domain: "POST_LOCK_ADJUSTMENT",
      account,
      organizationId: orgId,
      accountingPeriod: "2026-12",
      effectiveDate: "2026-11-15",
      isCreation: true,
      fallbackState: state,
      execute: (auth) => ({ ok: true, nextState: { ...auth } }),
      _deps: {
        loadState: async () => state,
        saveAtomically: async (_s, r) => ({ ok: true, revision: (r ?? 1) + 1 }),
        accountRegistry: [{ id: account.id, role: account.role, organizationId: orgId, status: "ACTIVE" }],
      },
    });
    expect(allowedAdj.ok).toBe(true);
    expect(allowedAdj.commitStatus).toBe("COMMITTED");
  });

  it("TX03-B: Returns PERSISTENCE_FAILED on storage error and DUPLICATE on idempotent replay", async () => {
    let storedState = makeState();
    const orgId = storedState.organizations[0].id;
    const account = makeAccount(orgId);

    const failRes = await runAppTransaction({
      requestId: "tx03-persist-fail",
      domain: "CASH_TRANSACTION",
      account,
      organizationId: orgId,
      effectiveDate: "2026-12-22",
      isCreation: true,
      fallbackState: storedState,
      execute: (auth) => ({ ok: true, nextState: { ...auth } }),
      _deps: {
        loadState: async () => storedState,
        saveAtomically: async () => ({ ok: false, revision: 1, error: "IndexedDB aborted" }),
        accountRegistry: [{ id: account.id, role: account.role, organizationId: orgId, status: "ACTIVE" }],
      },
    });
    expect(failRes.ok).toBe(false);
    expect(failRes.commitStatus).toBe("PERSISTENCE_FAILED");

    const okFirst = await runAppTransaction({
      requestId: "tx03-dup-key",
      domain: "CASH_TRANSACTION",
      account,
      organizationId: orgId,
      effectiveDate: "2026-12-22",
      isCreation: true,
      payload: { amount: 100000 },
      fallbackState: storedState,
      execute: (auth) => ({ ok: true, nextState: { ...auth } }),
      _deps: {
        loadState: async () => storedState,
        saveAtomically: async (next, rev) => {
          const nextRev = (rev ?? 1) + 1;
          storedState = { ...next, revision: nextRev };
          return { ok: true, revision: nextRev };
        },
        accountRegistry: [{ id: account.id, role: account.role, organizationId: orgId, status: "ACTIVE" }],
      },
    });
    expect(okFirst.commitStatus).toBe("COMMITTED");

    const okReplay = await runAppTransaction({
      requestId: "tx03-dup-key",
      domain: "CASH_TRANSACTION",
      account,
      organizationId: orgId,
      effectiveDate: "2026-12-22",
      isCreation: true,
      payload: { amount: 100000 },
      fallbackState: storedState,
      execute: (auth) => ({ ok: true, nextState: { ...auth } }),
      _deps: {
        loadState: async () => storedState,
        saveAtomically: async (_s, r) => ({ ok: true, revision: (r ?? 1) + 1 }),
        accountRegistry: [{ id: account.id, role: account.role, organizationId: orgId, status: "ACTIVE" }],
      },
    });
    expect(okReplay.commitStatus).toBe("DUPLICATE");
  });
});
