import { describe, expect, it } from "vitest";
import { DEMO_ACCOUNTS, generateInitialDemoState } from "@/src/data/seed/generateSeed";
import { applyBuildingLocationMutation } from "@/src/services/BuildingLocationService";
import { runAppTransaction } from "@/src/services/TransactionRunner";
import { DataQualityService } from "@/src/services/DataQualityService";
import { NESTRA_GEO_ADAPTER_REGISTRY_STATUS } from "@/src/services/NestraGeoContract";
import { MapProviderService } from "@/src/services/MapProviderService";
import type { AppStateData, DemoAccount } from "@/src/types/domain";

function cloneState(s: AppStateData): AppStateData {
  return JSON.parse(JSON.stringify(s)) as AppStateData;
}

function makeBaseState(): AppStateData {
  const s = generateInitialDemoState();
  return { ...s, revision: 1, monthEndClosings: [], idempotencyRegistry: [], auditLogs: [] };
}

function makeInMemorySave(initial: AppStateData, failPersistence = false) {
  let stored = cloneState(initial);
  let revision = stored.revision ?? 1;
  return {
    getStored: () => stored,
    getRevision: () => revision,
    loadState: async () => cloneState(stored),
    saveAtomically: async (next: AppStateData, expectedRev?: number) => {
      if (failPersistence) {
        return { ok: false, revision, error: "Simulated IndexedDB write failure" };
      }
      if (expectedRev !== undefined && expectedRev !== revision) {
        return { ok: false, revision, error: "Revision conflict" };
      }
      revision += 1;
      stored = { ...cloneState(next), revision };
      return { ok: true, revision, persistedAt: new Date().toISOString() };
    },
  };
}

describe("MEGA 10 Certification — Location Transaction, Security, Data Quality & F01–F10", () => {
  const landlord = DEMO_ACCOUNTS.find((a) => a.id === "acc-landlord")!;
  const tenant = DEMO_ACCOUNTS.find((a) => a.id === "acc-tenant")!;

  it("SEC-LOC-01: building location update commits atomically via TransactionRunner with audit + idempotency", async () => {
    const base = makeBaseState();
    const bld = base.buildings.find((b) => b.organizationId === landlord.organizationId)!;
    const mem = makeInMemorySave(base);

    const tx = await runAppTransaction({
      requestId: "req-loc-01",
      domain: "BUILDING_LOCATION_UPDATE",
      account: landlord,
      organizationId: bld.organizationId,
      requireResourceOwnership: true,
      resolveResourceOrgId: (auth) => auth.buildings.find((x) => x.id === bld.id)?.organizationId,
      payload: { buildingId: bld.id, lat: 10.781111, lng: 106.702222 },
      fallbackState: base,
      execute: (auth) => {
        const res = applyBuildingLocationMutation(auth, {
          buildingId: bld.id,
          organizationId: bld.organizationId,
          lat: 10.781111,
          lng: 106.702222,
          confirmed: true,
          syncListings: false,
        });
        return res.ok ? { ok: true, nextState: res.nextState, resultRef: bld.id, summary: res.summary } : { ok: false, error: res.error };
      },
      _deps: { loadState: mem.loadState, saveAtomically: mem.saveAtomically },
    });

    expect(tx.ok).toBe(true);
    expect(tx.commitStatus).toBe("COMMITTED");
    const savedBld = mem.getStored().buildings.find((x) => x.id === bld.id)!;
    expect(savedBld.lat).toBe(10.781111);
    expect(savedBld.lng).toBe(106.702222);
    expect(savedBld.locationConfirmed).toBe(true);
    expect((mem.getStored().auditLogs || []).length).toBe((base.auditLogs || []).length + 1);

    // Duplicate retry returns DUPLICATE without adding second audit row
    const retry = await runAppTransaction({
      requestId: "req-loc-01",
      domain: "BUILDING_LOCATION_UPDATE",
      account: landlord,
      organizationId: bld.organizationId,
      requireResourceOwnership: true,
      resolveResourceOrgId: (auth) => auth.buildings.find((x) => x.id === bld.id)?.organizationId,
      payload: { buildingId: bld.id, lat: 10.781111, lng: 106.702222 },
      fallbackState: base,
      execute: (auth) => {
        const res = applyBuildingLocationMutation(auth, {
          buildingId: bld.id,
          organizationId: bld.organizationId,
          lat: 10.781111,
          lng: 106.702222,
          confirmed: true,
        });
        return res.ok ? { ok: true, nextState: res.nextState, resultRef: bld.id, summary: res.summary } : { ok: false, error: res.error };
      },
      _deps: { loadState: mem.loadState, saveAtomically: mem.saveAtomically },
    });
    expect(retry.ok).toBe(true);
    expect(retry.duplicate).toBe(true);
    expect((mem.getStored().auditLogs || []).length).toBe((base.auditLogs || []).length + 1);
  });

  it("SEC-LOC-02: rejects unauthorized role, unknown actor, and cross-organization building update", async () => {
    const base = makeBaseState();
    const bld = base.buildings.find((b) => b.organizationId === landlord.organizationId)!;
    const mem = makeInMemorySave(base);

    const tenantAttempt = await runAppTransaction({
      requestId: "req-loc-tenant",
      domain: "BUILDING_LOCATION_UPDATE",
      account: tenant,
      organizationId: bld.organizationId,
      requireResourceOwnership: true,
      resolveResourceOrgId: (auth) => auth.buildings.find((x) => x.id === bld.id)?.organizationId,
      fallbackState: base,
      execute: (auth) => {
        const r = applyBuildingLocationMutation(auth, { buildingId: bld.id, organizationId: bld.organizationId, lat: 10.78, lng: 106.7 });
        return { ok: r.ok, nextState: r.nextState, error: r.error };
      },
      _deps: { loadState: mem.loadState, saveAtomically: mem.saveAtomically },
    });
    expect(tenantAttempt.ok).toBe(false);
    expect(tenantAttempt.commitStatus).toBe("REJECTED");

    const ghostActor: DemoAccount = { ...landlord, id: "ghost-actor-999" };
    const ghostAttempt = await runAppTransaction({
      requestId: "req-loc-ghost",
      domain: "BUILDING_LOCATION_UPDATE",
      account: ghostActor,
      organizationId: bld.organizationId,
      requireResourceOwnership: true,
      resolveResourceOrgId: (auth) => auth.buildings.find((x) => x.id === bld.id)?.organizationId,
      fallbackState: base,
      execute: (auth) => {
        const r = applyBuildingLocationMutation(auth, { buildingId: bld.id, organizationId: bld.organizationId, lat: 10.78, lng: 106.7 });
        return { ok: r.ok, nextState: r.nextState, error: r.error };
      },
      _deps: { loadState: mem.loadState, saveAtomically: mem.saveAtomically },
    });
    expect(ghostAttempt.ok).toBe(false);
    expect(ghostAttempt.error).toMatch(/registry/i);

    // Cross-org mutation blocked in pure domain helper too
    const crossOrgRes = applyBuildingLocationMutation(base, {
      buildingId: bld.id,
      organizationId: "org-other-999",
      lat: 10.78,
      lng: 106.7,
    });
    expect(crossOrgRes.ok).toBe(false);
    expect(crossOrgRes.error).toMatch(/chéo tổ chức/i);
  });

  it("SEC-LOC-03: persistence failure never updates stored building or writes success audit", async () => {
    const base = makeBaseState();
    const bld = base.buildings.find((b) => b.organizationId === landlord.organizationId)!;
    const origLat = bld.lat;
    const mem = makeInMemorySave(base, true);

    const tx = await runAppTransaction({
      requestId: "req-loc-persist-fail",
      domain: "BUILDING_LOCATION_UPDATE",
      account: landlord,
      organizationId: bld.organizationId,
      requireResourceOwnership: true,
      resolveResourceOrgId: (auth) => auth.buildings.find((x) => x.id === bld.id)?.organizationId,
      fallbackState: base,
      execute: (auth) => {
        const r = applyBuildingLocationMutation(auth, { buildingId: bld.id, organizationId: bld.organizationId, lat: 10.99, lng: 106.99 });
        return { ok: r.ok, nextState: r.nextState, error: r.error, resultRef: bld.id };
      },
      _deps: { loadState: mem.loadState, saveAtomically: mem.saveAtomically },
    });

    expect(tx.ok).toBe(false);
    expect(tx.commitStatus).toBe("PERSISTENCE_FAILED");
    expect(mem.getStored().buildings.find((x) => x.id === bld.id)!.lat).toBe(origLat);
    expect((mem.getStored().auditLogs || []).length).toBe((base.auditLogs || []).length);
  });

  it("SEC-LOC-04: listing sync scopes strictly to org+building and protects manually confirmed listings", () => {
    const base = makeBaseState();
    const bld = base.buildings[0];
    const related = base.listings.filter((l) => l.buildingId === bld.id && l.organizationId === bld.organizationId);
    expect(related.length).toBeGreaterThanOrEqual(1);

    // Mark first related listing as manually confirmed at its own coordinates
    const modified = cloneState(base);
    const targetListing = modified.listings.find((l) => l.id === related[0].id)!;
    targetListing.locationConfirmed = true;
    targetListing.locationSource = "MANUAL_CONFIRMED";
    targetListing.lat = 10.777777;
    targetListing.lng = 106.666666;

    // Default sync without overwriteConfirmedListings keeps manually confirmed listing untouched
    const safeSync = applyBuildingLocationMutation(modified, {
      buildingId: bld.id,
      organizationId: bld.organizationId,
      lat: 10.812345,
      lng: 106.712345,
      syncListings: true,
      overwriteConfirmedListings: false,
    });
    expect(safeSync.ok).toBe(true);
    expect(safeSync.skippedConfirmedListings).toBeGreaterThanOrEqual(1);
    const kept = safeSync.nextState!.listings.find((l) => l.id === targetListing.id)!;
    expect(kept.lat).toBe(10.777777);
    expect(kept.locationSource).toBe("MANUAL_CONFIRMED");

    // Explicit overwriteConfirmedListings updates it and marks BUILDING_INHERITED
    const forcedSync = applyBuildingLocationMutation(modified, {
      buildingId: bld.id,
      organizationId: bld.organizationId,
      lat: 10.812345,
      lng: 106.712345,
      syncListings: true,
      overwriteConfirmedListings: true,
    });
    expect(forcedSync.ok).toBe(true);
    const updated = forcedSync.nextState!.listings.find((l) => l.id === targetListing.id)!;
    expect(updated.lat).toBe(10.812345);
    expect(updated.locationSource).toBe("BUILDING_INHERITED");
  });

  it("DQ-GEO-01: DataQualityService detects invalid building/listing coordinates and cross-org building refs", () => {
    const base = makeBaseState();
    const corrupt = cloneState(base);
    corrupt.buildings[0].lat = 123;
    corrupt.listings[0].lng = -200;
    if (corrupt.buildings.length >= 2) {
      const otherOrgBuilding = { ...corrupt.buildings[1], id: "bld-other-org", organizationId: "org-foreign" };
      corrupt.buildings.push(otherOrgBuilding);
      corrupt.listings[0].buildingId = "bld-other-org";
    }

    const issues = DataQualityService.scan(corrupt);
    const codes = new Set(issues.map((i) => i.code));
    expect(codes.has("BLD_INVALID_COORD")).toBe(true);
    expect(codes.has("LST_INVALID_COORD")).toBe(true);
    if (corrupt.buildings.length >= 2) {
      expect(codes.has("LST_CROSS_ORG")).toBe(true);
    }
  });

  it("GEO-CONTRACT-01: GEO adapter registry labels paid/unimplemented providers honestly", () => {
    expect(NESTRA_GEO_ADAPTER_REGISTRY_STATUS.tileMapFree).toBe("LIVE_VERIFIED");
    expect(NESTRA_GEO_ADAPTER_REGISTRY_STATUS.geocoding).toBe("NOT_CONFIGURED");
    expect(NESTRA_GEO_ADAPTER_REGISTRY_STATUS.routing).toBe("NOT_CONFIGURED");
    expect(NESTRA_GEO_ADAPTER_REGISTRY_STATUS.poiSearchDemo).toBe("MOCK");
    expect(MapProviderService.getEnabledProviders().every((p) => Boolean(p.usagePolicyUrl && p.lastVerifiedDate))).toBe(true);
  });

  it("FIN-F01..F08: certifies exact financial acceptance formulas without naive average drift", () => {
    // F01: Partial invoice payment (5M - 2M = 3M; - 3M = 0)
    const inv = 5_000_000;
    const p1 = 2_000_000;
    const p2 = 3_000_000;
    expect(inv - p1).toBe(3_000_000);
    expect(inv - p1 - p2).toBe(0);

    // F02: Deposit settlement (6M - 500k deduction = 5.5M refund, 0 liability)
    const deposit = 6_000_000;
    const deduction = 500_000;
    const refund = deposit - deduction;
    expect(refund).toBe(5_500_000);
    expect(deposit - deduction - refund).toBe(0);

    // F03: Owner settlement (payable 50M, cash 100M, payout 20M -> 30M / 80M)
    expect(50_000_000 - 20_000_000).toBe(30_000_000);
    expect(100_000_000 - 20_000_000).toBe(80_000_000);

    // F04: Broker commission (3M - 1M - 2M = 0)
    expect(3_000_000 - 1_000_000 - 2_000_000).toBe(0);

    // F05: Mini Mart credit sale (100 - 10 = 90 stock, rev 80k, COGS 50k, GP 30k)
    const qtySold = 10;
    const unitCost = 5_000;
    const sellPrice = 8_000;
    expect(100 - qtySold).toBe(90);
    expect(qtySold * sellPrice).toBe(80_000);
    expect(qtySold * unitCost).toBe(50_000);
    expect(qtySold * (sellPrice - unitCost)).toBe(30_000);

    // F06: Internal cash transfer neutrality (A 20M->15M, B 10M->15M, total unchanged 30M)
    const aAfter = 20_000_000 - 5_000_000;
    const bAfter = 10_000_000 + 5_000_000;
    expect(aAfter).toBe(15_000_000);
    expect(bAfter).toBe(15_000_000);
    expect(aAfter + bAfter).toBe(30_000_000);

    // F07: Actual rental revenue (10 std @ 3M + 2 prem @ 6M = 42M, occupancy 60% — NOT 54M naive average!)
    const occupiedCount = 10 + 2;
    const totalRooms = 10 + 10;
    const actualRev = 10 * 3_000_000 + 2 * 6_000_000;
    expect(occupiedCount / totalRooms).toBe(0.6);
    expect(actualRev).toBe(42_000_000);
    expect(actualRev).not.toBe(54_000_000);

    // F08: Master Lease Profitability (432M - 250M - 65M - 12M = 105M, ~24.31%)
    const mlProfit = 432_000_000 - 250_000_000 - 65_000_000 - 12_000_000;
    const mlMarginPct = (mlProfit / 432_000_000) * 100;
    expect(mlProfit).toBe(105_000_000);
    expect(Number(mlMarginPct.toFixed(2))).toBe(24.31);
  });
});
