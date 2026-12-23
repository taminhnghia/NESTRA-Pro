import { describe, expect, it } from "vitest";
import { generateInitialDemoState } from "@/src/data/seed/generateSeed";
import { runAppTransaction } from "@/src/services/TransactionRunner";
import type { AppStateData, DemoAccount } from "@/src/types/domain";

function makeBaseState(): AppStateData {
  const s = generateInitialDemoState();
  return { ...s, revision: 1, monthEndClosings: [], idempotencyRegistry: [], auditLogs: [] };
}

function makeAccount(orgId: string, overrides?: Partial<DemoAccount>): DemoAccount {
  return {
    id: "acc-v34-owner",
    name: "V3.4 Owner",
    email: "owner-v34@nestra-demo.vn",
    role: "org_owner",
    roleLabel: "Chủ sở hữu",
    organizationId: orgId,
    defaultPath: "/host",
    description: "V3.4 test account",
    ...overrides,
  };
}

describe("MEGA 09 — Transaction Engine V3.4 Final Authorization", () => {
  it("V34-01: Rejects account registry entry with missing status (no implicit ACTIVE default)", async () => {
    const state = makeBaseState();
    const orgId = state.organizations[0].id;
    const account = makeAccount(orgId);

    const res = await runAppTransaction({
      requestId: "v34-missing-status",
      domain: "CASH_TRANSACTION",
      account,
      organizationId: orgId,
      effectiveDate: "2026-12-23",
      isCreation: true,
      fallbackState: state,
      execute: (auth) => ({ ok: true, nextState: { ...auth } }),
      _deps: {
        loadState: async () => state,
        saveAtomically: async (_s, r) => ({ ok: true, revision: (r ?? 1) + 1 }),
        accountRegistry: [{ id: account.id, role: account.role, organizationId: orgId }],
      },
    });
    expect(res.ok).toBe(false);
    expect(res.errorCode).toBe("AUTHORIZATION_ERROR");
  });

  it("V34-02: Rejects conflicting membership rows (ACTIVE + SUSPENDED) for same actor and org", async () => {
    const state = makeBaseState();
    const orgId = state.organizations[0].id;
    const account = makeAccount(orgId, { id: "acc-conflict" });
    const conflictedState: AppStateData = {
      ...state,
      organizationMemberships: [
        { id: "m1", accountId: "acc-conflict", organizationId: orgId, role: "org_owner", status: "ACTIVE", joinedAt: "2026-01-01" },
        { id: "m2", accountId: "acc-conflict", organizationId: orgId, role: "org_owner", status: "SUSPENDED", joinedAt: "2026-06-01" },
      ],
    };

    const res = await runAppTransaction({
      requestId: "v34-conflict-membership",
      domain: "CASH_TRANSACTION",
      account,
      organizationId: orgId,
      effectiveDate: "2026-12-23",
      isCreation: true,
      fallbackState: conflictedState,
      execute: (auth) => ({ ok: true, nextState: { ...auth } }),
      _deps: {
        loadState: async () => conflictedState,
        saveAtomically: async (_s, r) => ({ ok: true, revision: (r ?? 1) + 1 }),
        accountRegistry: [{ id: "acc-conflict", role: "org_owner", organizationId: orgId, status: "ACTIVE" }],
      },
    });
    expect(res.ok).toBe(false);
    expect(res.errorCode).toBe("AUTHORIZATION_ERROR");
  });

  it("V34-03: Rejects membership row whose role contradicts verified session role", async () => {
    const state = makeBaseState();
    const orgId = state.organizations[0].id;
    const account = makeAccount(orgId, { id: "acc-role-drift", role: "org_owner" });
    const driftState: AppStateData = {
      ...state,
      organizationMemberships: [
        { id: "m-drift", accountId: "acc-role-drift", organizationId: orgId, role: "tenant", status: "ACTIVE", joinedAt: "2026-01-01" },
      ],
    };

    const res = await runAppTransaction({
      requestId: "v34-role-drift",
      domain: "CASH_TRANSACTION",
      account,
      organizationId: orgId,
      effectiveDate: "2026-12-23",
      isCreation: true,
      fallbackState: driftState,
      execute: (auth) => ({ ok: true, nextState: { ...auth } }),
      _deps: {
        loadState: async () => driftState,
        saveAtomically: async (_s, r) => ({ ok: true, revision: (r ?? 1) + 1 }),
        accountRegistry: [{ id: "acc-role-drift", role: "org_owner", organizationId: orgId, status: "ACTIVE" }],
      },
    });
    expect(res.ok).toBe(false);
    expect(res.errorCode).toBe("AUTHORIZATION_ERROR");
  });

  it("V34-04: Rejects transaction when target organization does not exist", async () => {
    const state = makeBaseState();
    const account = makeAccount("org-missing", { role: "admin" });

    const res = await runAppTransaction({
      requestId: "v34-missing-org",
      domain: "EXPENSE_PAYMENT",
      account,
      organizationId: "org-missing",
      effectiveDate: "2026-12-23",
      isCreation: true,
      fallbackState: state,
      execute: (auth) => ({ ok: true, nextState: { ...auth } }),
      _deps: {
        loadState: async () => state,
        saveAtomically: async (_s, r) => ({ ok: true, revision: (r ?? 1) + 1 }),
        accountRegistry: [{ id: account.id, role: "admin", organizationId: "org-missing", status: "ACTIVE" }],
      },
    });
    expect(res.ok).toBe(false);
    expect(res.errorCode).toBe("AUTHORIZATION_ERROR");
  });

  it("V34-05: Allows valid ACTIVE actor with matching ACTIVE membership and existing org", async () => {
    const state = makeBaseState();
    const orgId = state.organizations[0].id;
    const account = makeAccount(orgId, { id: "acc-valid-v34" });
    const okState: AppStateData = {
      ...state,
      organizationMemberships: [
        { id: "m-ok", accountId: "acc-valid-v34", organizationId: orgId, role: "org_owner", status: "ACTIVE", joinedAt: "2026-01-01" },
      ],
    };

    const res = await runAppTransaction({
      requestId: "v34-valid-ok",
      domain: "CASH_TRANSACTION",
      account,
      organizationId: orgId,
      effectiveDate: "2026-12-23",
      isCreation: true,
      fallbackState: okState,
      execute: (auth) => ({ ok: true, nextState: { ...auth } }),
      _deps: {
        loadState: async () => okState,
        saveAtomically: async (_s, r) => ({ ok: true, revision: (r ?? 1) + 1 }),
        accountRegistry: [{ id: "acc-valid-v34", role: "org_owner", organizationId: orgId, status: "ACTIVE" }],
      },
    });
    expect(res.ok).toBe(true);
    expect(res.commitStatus).toBe("COMMITTED");
  });
});
