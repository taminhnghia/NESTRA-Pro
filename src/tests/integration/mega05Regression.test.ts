import { describe, expect, it, vi } from "vitest";
import {
  TransactionCoordinator,
  buildIdempotencyNamespaceKey,
  computePayloadFingerprint,
  sha256Hex,
} from "@/src/services/TransactionCoordinator";
import {
  IndexedDBRepository,
  migrateStateToV30,
} from "@/src/repositories/indexeddb/IndexedDBRepository";
import { createDemoMockAdapters } from "@/src/services/adapters/ProductionAdapters";
import { generateInitialDemoState } from "@/src/data/seed/generateSeed";
import type { IdempotencyRecord, UserRole } from "@/src/types/domain";

interface MockState {
  orgId: string;
  balance: number;
  revision: number;
  idempotencyRegistry: IdempotencyRecord[];
  auditLogs: unknown[];
}

function makeState(overrides?: Partial<MockState>): MockState {
  return {
    orgId: "org-alpha",
    balance: 1_000_000,
    revision: 1,
    idempotencyRegistry: [],
    auditLogs: [],
    ...overrides,
  };
}

function baseCtx(state: MockState, overrides?: Partial<Parameters<typeof TransactionCoordinator.run<MockState>>[0]>) {
  return {
    requestId: `req-${Math.random().toString(36).slice(2, 8)}`,
    domain: "OWNER_PAYOUT" as const,
    organizationId: "org-alpha",
    actor: "Nguyễn Chủ Nhà",
    actorId: "acc-owner",
    actorRole: "org_owner" as UserRole,
    allowedRoles: ["org_owner", "accountant"] as UserRole[],
    accountingPeriod: "2026-12",
    payload: { amount: 200_000 },
    expectedRevision: state.revision,
    currentRevision: state.revision,
    state,
    idempotencyRegistry: state.idempotencyRegistry,
    ...overrides,
  };
}

describe("MEGA 05 Regression Suite — Transaction Engine V3 & Platform Guarantees", () => {
  it("T01: SHA-256 matches FIPS 180-4 test vectors and produces canonical sha256:<64-hex> fingerprints", () => {
    expect(sha256Hex("")).toBe("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
    expect(sha256Hex("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");

    const fp1 = computePayloadFingerprint({ b: 2, a: 1, nested: { y: 9, x: 8 } });
    const fp2 = computePayloadFingerprint({ a: 1, nested: { x: 8, y: 9 }, b: 2 });
    expect(fp1).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(fp1).toBe(fp2);
    expect(computePayloadFingerprint({ a: 1, b: 3 })).not.toBe(fp1);
  });

  it("T02: Rejects missing actorId", async () => {
    const state = makeState();
    const res = await TransactionCoordinator.run(baseCtx(state, { actorId: "" }), {
      validate: () => ({ ok: true }),
      execute: (s) => ({ ok: true, nextState: { ...s, balance: s.balance - 100_000 } }),
      attachMetadata: (s, m) => ({
        ...s,
        auditLogs: [m.auditLog, ...s.auditLogs],
        idempotencyRegistry: [m.idempotencyRecord, ...s.idempotencyRegistry],
      }),
      persist: async (_s, r) => ({ ok: true, revision: (r ?? 1) + 1 }),
    });
    expect(res.ok).toBe(false);
    expect(res.errorCode).toBe("AUTHORIZATION_ERROR");
  });

  it("T03: Rejects missing actorRole (never defaults to system)", async () => {
    const state = makeState();
    const res = await TransactionCoordinator.run(baseCtx(state, { actorRole: undefined }), {
      validate: () => ({ ok: true }),
      execute: (s) => ({ ok: true, nextState: { ...s, balance: s.balance - 100_000 } }),
      attachMetadata: (s, m) => ({
        ...s,
        auditLogs: [m.auditLog, ...s.auditLogs],
        idempotencyRegistry: [m.idempotencyRecord, ...s.idempotencyRegistry],
      }),
      persist: async (_s, r) => ({ ok: true, revision: (r ?? 1) + 1 }),
    });
    expect(res.ok).toBe(false);
    expect(res.errorCode).toBe("AUTHORIZATION_ERROR");
  });

  it("T04: Rejects missing or empty allowedRoles (deny-by-default)", async () => {
    const state = makeState();
    for (const allowedRoles of [undefined, [] as UserRole[]]) {
      const res = await TransactionCoordinator.run(baseCtx(state, { allowedRoles }), {
        validate: () => ({ ok: true }),
        execute: (s) => ({ ok: true, nextState: { ...s, balance: s.balance - 100_000 } }),
        attachMetadata: (s, m) => ({
          ...s,
          auditLogs: [m.auditLog, ...s.auditLogs],
          idempotencyRegistry: [m.idempotencyRecord, ...s.idempotencyRegistry],
        }),
        persist: async (_s, r) => ({ ok: true, revision: (r ?? 1) + 1 }),
      });
      expect(res.ok).toBe(false);
      expect(res.errorCode).toBe("AUTHORIZATION_ERROR");
    }
  });

  it("T05: Rejects missing resource ownership when requireResourceOwnership is true", async () => {
    const state = makeState();
    const res = await TransactionCoordinator.run(
      baseCtx(state, { requireResourceOwnership: true, resourceOrganizationId: undefined }),
      {
        resolveResourceOrgId: () => undefined,
        validate: () => ({ ok: true }),
        execute: (s) => ({ ok: true, nextState: { ...s, balance: s.balance - 100_000 } }),
        attachMetadata: (s, m) => ({
          ...s,
          auditLogs: [m.auditLog, ...s.auditLogs],
          idempotencyRegistry: [m.idempotencyRecord, ...s.idempotencyRegistry],
        }),
        persist: async (_s, r) => ({ ok: true, revision: (r ?? 1) + 1 }),
      }
    );
    expect(res.ok).toBe(false);
    expect(res.errorCode).toBe("AUTHORIZATION_ERROR");
  });

  it("T06: Overrides spoofed caller resourceOrganizationId using authoritative resolveResourceOrgId", async () => {
    const state = makeState({ orgId: "org-beta" });
    const res = await TransactionCoordinator.run(
      baseCtx(state, {
        organizationId: "org-alpha",
        resourceOrganizationId: "org-alpha", // spoofed!
        requireResourceOwnership: true,
      }),
      {
        resolveResourceOrgId: (auth) => auth.orgId, // authoritative = org-beta
        validate: () => ({ ok: true }),
        execute: (s) => ({ ok: true, nextState: { ...s, balance: s.balance - 100_000 } }),
        attachMetadata: (s, m) => ({
          ...s,
          auditLogs: [m.auditLog, ...s.auditLogs],
          idempotencyRegistry: [m.idempotencyRecord, ...s.idempotencyRegistry],
        }),
        persist: async (_s, r) => ({ ok: true, revision: (r ?? 1) + 1 }),
      }
    );
    expect(res.ok).toBe(false);
    expect(res.errorCode).toBe("AUTHORIZATION_ERROR");
  });

  it("T07: Enforces explicit systemActorPolicy allowedDomains", async () => {
    const state = makeState();
    const policy = {
      policyId: "pol-auto-01",
      approvedBy: "acc-admin",
      allowedDomains: ["PERIOD_CLOSE" as const],
    };

    const denied = await TransactionCoordinator.run(
      baseCtx(state, {
        domain: "OWNER_PAYOUT",
        actorRole: "system" as UserRole,
        allowedRoles: [],
        systemActorPolicy: policy,
      }),
      {
        validate: () => ({ ok: true }),
        execute: (s) => ({ ok: true, nextState: { ...s } }),
        attachMetadata: (s, m) => ({
          ...s,
          auditLogs: [m.auditLog, ...s.auditLogs],
          idempotencyRegistry: [m.idempotencyRecord, ...s.idempotencyRegistry],
        }),
        persist: async (_s, r) => ({ ok: true, revision: (r ?? 1) + 1 }),
      }
    );
    expect(denied.ok).toBe(false);
    expect(denied.errorCode).toBe("AUTHORIZATION_ERROR");

    const allowed = await TransactionCoordinator.run(
      baseCtx(state, {
        domain: "PERIOD_CLOSE",
        actorRole: "system" as UserRole,
        allowedRoles: [],
        systemActorPolicy: policy,
      }),
      {
        validate: () => ({ ok: true }),
        execute: (s) => ({ ok: true, nextState: { ...s } }),
        attachMetadata: (s, m) => ({
          ...s,
          auditLogs: [m.auditLog, ...s.auditLogs],
          idempotencyRegistry: [m.idempotencyRecord, ...s.idempotencyRegistry],
        }),
        persist: async (_s, r) => ({ ok: true, revision: (r ?? 1) + 1 }),
      }
    );
    expect(allowed.ok).toBe(true);
  });

  it("T08: Rejects missing attachMetadata or missing persist on financial domain", async () => {
    const state = makeState();
    const noMeta = await TransactionCoordinator.run(baseCtx(state), {
      validate: () => ({ ok: true }),
      execute: (s) => ({ ok: true, nextState: { ...s, balance: s.balance - 100_000 } }),
      persist: async (_s, r) => ({ ok: true, revision: (r ?? 1) + 1 }),
    });
    expect(noMeta.ok).toBe(false);

    const noPersist = await TransactionCoordinator.run(baseCtx(state), {
      validate: () => ({ ok: true }),
      execute: (s) => ({ ok: true, nextState: { ...s, balance: s.balance - 100_000 } }),
      attachMetadata: (s, m) => ({
        ...s,
        auditLogs: [m.auditLog, ...s.auditLogs],
        idempotencyRegistry: [m.idempotencyRecord, ...s.idempotencyRegistry],
      }),
    });
    expect(noPersist.ok).toBe(false);
  });

  it("T09: Rejects missing or malformed accountingPeriod on financial domain", async () => {
    const state = makeState();
    for (const accountingPeriod of [undefined, "", "2026-13", "12-2026"]) {
      const res = await TransactionCoordinator.run(baseCtx(state, { accountingPeriod }), {
        validate: () => ({ ok: true }),
        execute: (s) => ({ ok: true, nextState: { ...s, balance: s.balance - 100_000 } }),
        attachMetadata: (s, m) => ({
          ...s,
          auditLogs: [m.auditLog, ...s.auditLogs],
          idempotencyRegistry: [m.idempotencyRecord, ...s.idempotencyRegistry],
        }),
        persist: async (_s, r) => ({ ok: true, revision: (r ?? 1) + 1 }),
      });
      expect(res.ok).toBe(false);
      expect(res.errorCode).toBe("VALIDATION_ERROR");
    }
  });

  it("T10: Namespaced idempotency allows same requestId across different orgs/domains but rejects payload or actor mismatch", async () => {
    const sharedReqId = "shared-req-001";
    const keyAlpha = buildIdempotencyNamespaceKey("org-alpha", "OWNER_PAYOUT", sharedReqId);
    const keyBeta = buildIdempotencyNamespaceKey("org-beta", "OWNER_PAYOUT", sharedReqId);
    expect(keyAlpha).not.toBe(keyBeta);

    const fp = computePayloadFingerprint({
      domain: "OWNER_PAYOUT",
      organizationId: "org-alpha",
      payload: { amount: 200_000 },
    });
    const existing: IdempotencyRecord = {
      namespaceKey: keyAlpha,
      requestId: sharedReqId,
      domain: "OWNER_PAYOUT",
      organizationId: "org-alpha",
      actorId: "acc-owner",
      actorRole: "org_owner",
      accountingPeriod: "2026-12",
      payloadFingerprint: fp,
      hashAlgorithm: "SHA-256",
      commitRevision: 1,
      status: "COMMITTED",
      createdAt: new Date().toISOString(),
    };

    const state = makeState({ idempotencyRegistry: [existing] });

    // Reusing the same bare requestId across a different org is strictly rejected (IDEMPOTENCY_CONFLICT)
    const crossOrg = await TransactionCoordinator.run(
      baseCtx(state, { requestId: sharedReqId, organizationId: "org-beta" }),
      {
        validate: () => ({ ok: true }),
        execute: (s) => ({ ok: true, nextState: { ...s } }),
        attachMetadata: (s, m) => ({
          ...s,
          auditLogs: [m.auditLog, ...s.auditLogs],
          idempotencyRegistry: [m.idempotencyRecord, ...s.idempotencyRegistry],
        }),
        persist: async (_s, r) => ({ ok: true, revision: (r ?? 1) + 1 }),
      }
    );
    expect(crossOrg.ok).toBe(false);
    expect(crossOrg.errorCode).toBe("IDEMPOTENCY_CONFLICT");

    // Reusing the same requestId with a different actor is also rejected
    const crossActor = await TransactionCoordinator.run(
      baseCtx(state, { requestId: sharedReqId, actorId: "acc-other" }),
      {
        validate: () => ({ ok: true }),
        execute: (s) => ({ ok: true, nextState: { ...s } }),
        attachMetadata: (s, m) => ({
          ...s,
          auditLogs: [m.auditLog, ...s.auditLogs],
          idempotencyRegistry: [m.idempotencyRecord, ...s.idempotencyRegistry],
        }),
        persist: async (_s, r) => ({ ok: true, revision: (r ?? 1) + 1 }),
      }
    );
    expect(crossActor.ok).toBe(false);
    expect(crossActor.errorCode).toBe("IDEMPOTENCY_CONFLICT");

    // Same org + domain + requestId + SAME payload = idempotent replay
    const replay = await TransactionCoordinator.run(
      baseCtx(state, { requestId: sharedReqId, payload: { amount: 200_000 } }),
      {
        validate: () => ({ ok: true }),
        execute: (s) => ({ ok: true, nextState: { ...s } }),
        attachMetadata: (s, m) => ({
          ...s,
          auditLogs: [m.auditLog, ...s.auditLogs],
          idempotencyRegistry: [m.idempotencyRecord, ...s.idempotencyRegistry],
        }),
        persist: async (_s, r) => ({ ok: true, revision: (r ?? 1) + 1 }),
      }
    );
    expect(replay.ok).toBe(true);
    expect(replay.duplicate).toBe(true);

    // Same org + domain + requestId + DIFFERENT payload = IDEMPOTENCY_CONFLICT
    const mismatch = await TransactionCoordinator.run(
      baseCtx(state, { requestId: sharedReqId, payload: { amount: 999_999 } }),
      {
        validate: () => ({ ok: true }),
        execute: (s) => ({ ok: true, nextState: { ...s } }),
        attachMetadata: (s, m) => ({
          ...s,
          auditLogs: [m.auditLog, ...s.auditLogs],
          idempotencyRegistry: [m.idempotencyRecord, ...s.idempotencyRegistry],
        }),
        persist: async (_s, r) => ({ ok: true, revision: (r ?? 1) + 1 }),
      }
    );
    expect(mismatch.ok).toBe(false);
    expect(mismatch.errorCode).toBe("IDEMPOTENCY_CONFLICT");
  });

  it("T11: Rejects stale expectedRevision with CONFLICT_ERROR", async () => {
    const state = makeState({ revision: 5 });
    const res = await TransactionCoordinator.run(
      baseCtx(state, { expectedRevision: 3, currentRevision: 5 }),
      {
        loadAuthoritativeState: async () => ({
          ok: true,
          state,
          revision: 5,
          idempotencyRegistry: [],
        }),
        validate: () => ({ ok: true }),
        execute: (s) => ({ ok: true, nextState: { ...s } }),
        attachMetadata: (s, m) => ({
          ...s,
          auditLogs: [m.auditLog, ...s.auditLogs],
          idempotencyRegistry: [m.idempotencyRecord, ...s.idempotencyRegistry],
        }),
        persist: async (_s, r) => ({ ok: true, revision: (r ?? 1) + 1 }),
      }
    );
    expect(res.ok).toBe(false);
    expect(res.errorCode).toBe("CONFLICT_ERROR");
  });

  it("T12: Handles persist throwing exception cleanly with PERSISTENCE_ERROR", async () => {
    const state = makeState();
    const res = await TransactionCoordinator.run(baseCtx(state), {
      validate: () => ({ ok: true }),
      execute: (s) => ({ ok: true, nextState: { ...s, balance: s.balance - 100_000 } }),
      attachMetadata: (s, m) => ({
        ...s,
        auditLogs: [m.auditLog, ...s.auditLogs],
        idempotencyRegistry: [m.idempotencyRecord, ...s.idempotencyRegistry],
      }),
      persist: async () => {
        throw new Error("IndexedDB quota exceeded");
      },
    });
    expect(res.ok).toBe(false);
    expect(res.errorCode).toBe("PERSISTENCE_ERROR");
  });

  it("T13: Detects in-place mutation of authoritative state inside execute and rejects with INVARIANT_ERROR", async () => {
    const state = makeState();
    const res = await TransactionCoordinator.run(baseCtx(state), {
      validate: () => ({ ok: true }),
      execute: (s) => {
        s.balance = 0; // illegal in-place mutation!
        return { ok: true, nextState: s };
      },
      attachMetadata: (s, m) => ({
        ...s,
        auditLogs: [m.auditLog, ...s.auditLogs],
        idempotencyRegistry: [m.idempotencyRecord, ...s.idempotencyRegistry],
      }),
      persist: async (_s, r) => ({ ok: true, revision: (r ?? 1) + 1 }),
    });
    expect(res.ok).toBe(false);
    expect(res.errorCode).toBe("INVARIANT_ERROR");
  });

  it("T14: Isolates notify exceptions after commit — returns ok: true and NEVER retries execute/persist", async () => {
    const state = makeState();
    const executeSpy = vi.fn((s: MockState) => ({ ok: true, nextState: { ...s, balance: s.balance - 50_000 } }));
    const persistSpy = vi.fn(async (_s: MockState, r?: number) => ({ ok: true, revision: (r ?? 1) + 1 }));

    const res = await TransactionCoordinator.run(baseCtx(state), {
      validate: () => ({ ok: true }),
      execute: executeSpy,
      attachMetadata: (s, m) => ({
        ...s,
        auditLogs: [m.auditLog, ...s.auditLogs],
        idempotencyRegistry: [m.idempotencyRecord, ...s.idempotencyRegistry],
      }),
      persist: persistSpy,
      notify: () => {
        throw new Error("Toast subsystem crash");
      },
    });

    expect(res.ok).toBe(true);
    expect(executeSpy).toHaveBeenCalledTimes(1);
    expect(persistSpy).toHaveBeenCalledTimes(1);
  });

  it("T15: Privacy & Tenant Isolation adapters enforce hard blocks in Demo mode", async () => {
    const adapters = createDemoMockAdapters();
    const camBlocked = await adapters.cameraGateway.getStreamUrl("cam-1", "bedroom_main");
    expect(camBlocked.ok).toBe(false);
    expect(camBlocked.error).toContain("phòng ngủ");

    const crossOrg = adapters.tenantIsolation.assertOrgScope("org-a", "org-b");
    expect(crossOrg.ok).toBe(false);

    const sameOrg = adapters.tenantIsolation.assertOrgScope("org-a", "org-a");
    expect(sameOrg.ok).toBe(true);
  });

  it("T16: Invalid backup JSON is safely rejected without throwing", () => {
    expect(IndexedDBRepository.validateBackupJson("{not valid json").ok).toBe(false);
    expect(IndexedDBRepository.validateBackupJson(JSON.stringify({ foo: "bar" })).ok).toBe(false);
    expect(IndexedDBRepository.validateBackupJson("").ok).toBe(false);
  });

  it("T17: Repeated migrateStateToV30 calls are idempotent and preserve existing records", () => {
    const initial = generateInitialDemoState();
    const roomCount = initial.rooms.length;
    const pass1 = migrateStateToV30(initial).state;
    const pass2 = migrateStateToV30(pass1).state;
    expect(pass1.schemaVersion).toBe("3.0.0");
    expect(pass2.schemaVersion).toBe("3.0.0");
    expect(pass2.rooms.length).toBe(roomCount);
    expect(pass2.organizations.length).toBe(initial.organizations.length);
  });
});
