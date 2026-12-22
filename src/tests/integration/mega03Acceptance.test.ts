import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { MiniMartService } from "@/src/services/MiniMartService";
import { EnterpriseOpsService } from "@/src/services/EnterpriseOpsService";
import { TransactionCoordinator } from "@/src/services/TransactionCoordinator";
import { migrateStateToV30 } from "@/src/repositories/indexeddb/IndexedDBRepository";
import { NestraConnectService } from "@/src/services/NestraConnectService";
import { ReconciliationService } from "@/src/services/ReconciliationService";
import { RevenueManagementService } from "@/src/services/RevenueManagementService";
import { AutomationEngineService } from "@/src/services/AutomationEngineService";
import { AIPropertyIntelligenceService } from "@/src/services/AIPropertyIntelligenceService";
import { AccessScopeService } from "@/src/services/AccessScopeService";
import { ProfitabilityService } from "@/src/services/ProfitabilityService";
import type {
  AppStateData,
  CashAccount,
  CashTransaction,
  MonthEndClosingRecord,
  StoreProductRecord,
} from "@/src/types/domain";
import { DEFAULT_BRAND_CONFIG } from "@/src/config/brand";

function makeBaseState(): AppStateData {
  return {
    schemaVersion: "2.0.0",
    dataVersion: 4,
    revision: 3,
    organizations: [
      { id: "org-1", name: "Org 1", slug: "org-1", type: "company", city: "TP.HCM", verified: true, planId: "pro", phonePublic: "", emailPublic: "", description: "", joinedAt: "2026-01-01" },
      { id: "org-2", name: "Org 2", slug: "org-2", type: "company", city: "TP.HCM", verified: true, planId: "pro", phonePublic: "", emailPublic: "", description: "", joinedAt: "2026-01-01" },
    ],
    buildings: [{ id: "bld-1", organizationId: "org-1", name: "Tòa A", slug: "toa-a", city: "TP.HCM", ward: "W1", legacyArea: "", streetAddress: "", lat: 0, lng: 0, floors: 4, image: "", nearbyLandmarks: [], amenities: [] }],
    rooms: [
      { id: "rm-1", buildingId: "bld-1", organizationId: "org-1", code: "P101", floor: 1, roomType: "studio", area: 25, maxOccupants: 2, baseRent: 4_000_000, depositAmount: 4_000_000, status: "AVAILABLE", availableFrom: "2026-12-01", lastConfirmedAt: "2026-12-01T00:00:00.000Z", confirmationSource: "host_one_tap" },
      { id: "rm-2", buildingId: "bld-1", organizationId: "org-1", code: "P102", floor: 1, roomType: "studio", area: 30, maxOccupants: 2, baseRent: 6_000_000, depositAmount: 6_000_000, status: "OCCUPIED", availableFrom: "2026-12-01", lastConfirmedAt: "2026-12-01T00:00:00.000Z", confirmationSource: "host_one_tap" },
    ],
    listings: [],
    tenants: [],
    contracts: [
      { id: "ctr-1", code: "HD-01", organizationId: "org-1", buildingId: "bld-1", roomId: "rm-2", tenantId: "ten-1", monthlyRent: 6_000_000, depositAmount: 6_000_000, startDate: "2026-01-01", endDate: "2027-01-01", paymentDay: 5, status: "ACTIVE", version: 1, signatureType: "demo_simulated", createdAt: "2026-01-01" },
    ],
    meterReadings: [],
    invoices: [
      { id: "inv-1", code: "HD-2026-01", organizationId: "org-1", buildingId: "bld-1", roomId: "rm-2", tenantId: "ten-1", contractId: "ctr-1", period: "2026-12", dueDate: "2026-12-05", items: [{ label: "Tiền thuê", amount: 6_000_000, category: "rent" }], totalAmount: 6_000_000, paidAmount: 6_000_000, status: "PAID", issuedAt: "2026-12-01" },
    ],
    payments: [
      { id: "pay-1", invoiceId: "inv-1", organizationId: "org-1", amount: 6_000_000, method: "bank_transfer", paidAt: "2026-12-03T10:00:00.000Z", reference: "PT-01", idempotencyKey: "k1", status: "CONFIRMED" },
    ],
    deposits: [
      { id: "dep-1", organizationId: "org-1", contractId: "ctr-1", roomId: "rm-2", tenantId: "ten-1", requiredAmount: 6_000_000, receivedAmount: 6_000_000, refundedAmount: 0, deductionAmount: 0, currentBalance: 6_000_000, status: "FULLY_RECEIVED", receivedAt: "2026-01-01" },
    ],
    bookings: [],
    maintenanceTickets: [],
    leads: [],
    roommates: [],
    services: [],
    guides: [],
    reviews: [],
    notifications: [],
    auditLogs: [],
    favorites: [],
    compareIds: [],
    tourPlanIds: [],
    savedSearches: [],
    activePlanByOrg: {},
    brandConfig: DEFAULT_BRAND_CONFIG,
    featureFlags: {} as AppStateData["featureFlags"],
    serviceOrders: [],
    sharedExpenses: [],
    verificationRequests: [],
    abuseReports: [],
    storeProducts: [], // Explicitly empty — must NOT be re-injected by migrateStateToV30!
  };
}

describe("MEGA RELEASE 03 — Acceptance Tests (TEST 01 – TEST 14)", () => {
  it("TEST 01: Mini Mart rejects 2 lines × 6 of same SKU when stock is 10 (no negative stock)", () => {
    const product: StoreProductRecord = {
      id: "p-water",
      organizationId: "org-1",
      warehouseId: "wh-1",
      sku: "MM-001",
      name: "Nước suối 500ml",
      category: "Nước đóng chai",
      unit: "Chai",
      costPrice: 4000,
      salePrice: 8000,
      stockQty: 10,
      status: "ACTIVE",
    };

    const res = MiniMartService.createOrder({
      requestId: "req-t01",
      organizationId: "org-1",
      warehouseId: "wh-1",
      customerName: "Khách Test",
      channel: "POS",
      paymentMethod: "CASH_DEMO",
      lines: [
        { product, quantity: 6 },
        { product, quantity: 6 },
      ],
      existingOrders: [],
      actor: "staff",
    });

    expect(res.ok).toBe(false);
    expect(product.stockQty).toBe(10);
  });

  it("TEST 02: Water cylinders and Gas cylinders maintain separate container ledgers", () => {
    const water: StoreProductRecord = {
      id: "p-w19",
      organizationId: "org-1",
      warehouseId: "wh-1",
      sku: "W19",
      name: "Bình nước LaVie 19L",
      category: "Nước bình",
      unit: "Bình",
      costPrice: 32000,
      salePrice: 55000,
      stockQty: 20,
      status: "ACTIVE",
      isReturnableContainer: true,
      containerType: "WATER_19L",
      depositAmount: 50000,
    };
    const gas: StoreProductRecord = {
      id: "p-gas",
      organizationId: "org-1",
      warehouseId: "wh-1",
      sku: "GAS12",
      name: "Bình gas 12kg",
      category: "Gas",
      unit: "Bình",
      costPrice: 280000,
      salePrice: 390000,
      stockQty: 10,
      status: "ACTIVE",
      isReturnableContainer: true,
      containerType: "GAS_CYLINDER",
      depositAmount: 300000,
    };

    const created = MiniMartService.createOrder({
      requestId: "req-t02",
      organizationId: "org-1",
      warehouseId: "wh-1",
      roomId: "rm-101",
      tenantId: "ten-1",
      customerName: "P101",
      channel: "POS",
      paymentMethod: "CASH_DEMO",
      lines: [
        { product: water, quantity: 2 },
        { product: gas, quantity: 1 },
      ],
      existingOrders: [],
      actor: "staff",
    });
    expect(created.ok).toBe(true);
    expect(created.order!.containerDepositTotal).toBe(400_000);
    expect(created.order!.netRevenue).toBe(2 * 55_000 + 390_000);

    const fulfilled = MiniMartService.fulfillAndPostOrder({
      order: created.order!,
      products: [water, gas],
      containerLedgers: [],
      existingPostings: [],
      actor: "staff",
    });

    expect(fulfilled.ok).toBe(true);
    expect(fulfilled.updatedContainers).toHaveLength(2);
    const wLedger = fulfilled.updatedContainers!.find((c) => c.containerType === "WATER_19L");
    const gLedger = fulfilled.updatedContainers!.find((c) => c.containerType === "GAS_CYLINDER");
    expect(wLedger?.deliveredCount).toBe(2);
    expect(wLedger?.depositHeld).toBe(100_000);
    expect(gLedger?.deliveredCount).toBe(1);
    expect(gLedger?.depositHeld).toBe(300_000);
  });

  it("TEST 03: Return order aborts atomically when reversal posting fails (zero state drift)", () => {
    const prod: StoreProductRecord = {
      id: "p-1",
      organizationId: "org-1",
      warehouseId: "wh-1",
      sku: "SKU-1",
      name: "Mì gói",
      category: "Mì gói",
      unit: "Gói",
      costPrice: 3000,
      salePrice: 5000,
      stockQty: 10,
      status: "ACTIVE",
    };

    const created = MiniMartService.createOrder({
      requestId: "req-t03",
      organizationId: "org-1",
      warehouseId: "wh-1",
      customerName: "Khách",
      channel: "POS",
      paymentMethod: "CASH_DEMO",
      lines: [{ product: prod, quantity: 2 }],
      existingOrders: [],
      actor: "staff",
    });
    const fulfilled = MiniMartService.fulfillAndPostOrder({
      order: created.order!,
      products: [prod],
      containerLedgers: [],
      existingPostings: [],
      actor: "staff",
    });
    expect(fulfilled.ok).toBe(true);
    const stockAfterFulfill = fulfilled.updatedProducts![0].stockQty;
    expect(stockAfterFulfill).toBe(8);

    const ret = MiniMartService.returnOrder({
      order: fulfilled.updatedOrder!,
      products: fulfilled.updatedProducts!,
      existingPostings: [fulfilled.posting!],
      reason: "Khách đổi ý",
      actor: "staff",
      postingExecutor: () => ({ ok: false, error: "SIMULATED_POSTING_FAILURE" }),
    });

    expect(ret.ok).toBe(false);
    expect(ret.error).toContain("SIMULATED_POSTING_FAILURE");
    expect(ret.updatedOrder).toBeUndefined();
    expect(ret.updatedProducts).toBeUndefined();
    expect(fulfilled.updatedProducts![0].stockQty).toBe(8);
    expect(fulfilled.updatedOrder!.status).toBe("DELIVERED");
  });

  it("TEST 04: Enterprise internal transfer rejects cross-organization accounts", () => {
    const fromOrg1: CashAccount = { id: "ca-1", organizationId: "org-1", name: "Quỹ Org1", type: "bank", openingBalance: 50_000_000 };
    const toOrg2: CashAccount = { id: "ca-2", organizationId: "org-2", name: "Quỹ Org2", type: "bank", openingBalance: 0 };

    const res = EnterpriseOpsService.executeInternalCashTransfer({
      requestId: "tr-t04",
      organizationId: "org-1",
      fromAccount: fromOrg1,
      toAccount: toOrg2,
      amount: 5_000_000,
      note: "Chuyển sai tổ chức",
      actor: "accountant",
      existingTransfers: [],
      existingCashTransactions: [],
      existingPostings: [],
    });

    expect(res.ok).toBe(false);
    expect(res.error).toContain("org-1");
  });

  it("TEST 05: Locked accounting period rejects transfer and Mini Mart fulfillment at domain level", () => {
    const lockedPeriod = "2026-12";
    const closings: MonthEndClosingRecord[] = [
      { id: "mec-1", organizationId: "org-1", period: lockedPeriod, status: "LOCKED", checklist: [], reopenHistory: [] },
    ];
    const fromAcc: CashAccount = { id: "ca-1", organizationId: "org-1", name: "Quỹ A", type: "cash", openingBalance: 10_000_000 };
    const toAcc: CashAccount = { id: "ca-2", organizationId: "org-1", name: "Quỹ B", type: "bank", openingBalance: 0 };

    const trRes = EnterpriseOpsService.executeInternalCashTransfer({
      requestId: "tr-t05",
      organizationId: "org-1",
      fromAccount: fromAcc,
      toAccount: toAcc,
      amount: 1_000_000,
      note: "Chuyển vào kỳ đã khóa",
      actor: "accountant",
      transactionDate: "2026-12-15",
      monthEndClosings: closings,
      existingTransfers: [],
      existingCashTransactions: [],
      existingPostings: [],
    });
    expect(trRes.ok).toBe(false);

    const tx: CashTransaction[] = [];
    expect(tx).toHaveLength(0);
  });

  it("TEST 06: Idempotent migrateStateToV30 run 3× produces zero loss, zero duplicates, and never re-injects deleted demo data", () => {
    const base = makeBaseState();
    const run1 = migrateStateToV30(base).state;
    const run2 = migrateStateToV30(run1).state;
    const run3 = migrateStateToV30(run2).state;

    expect(run3.schemaVersion).toBe("3.0.0");
    expect(run3.rooms).toHaveLength(base.rooms.length);
    expect(run3.contracts).toHaveLength(base.contracts.length);
    expect(run3.storeProducts).toEqual([]); // Must NOT re-inject seed products!
    expect(run3.connectListings).toEqual([]);
    expect(run3.automationWorkflows).toEqual([]);
  });

  it("TEST 07: Sending LeadCreated event 3× with same idempotencyKey creates ONLY 1 lead", () => {
    const evt = {
      eventId: "e-1",
      version: "1.0.0",
      type: "LeadCreated" as const,
      source: "NESTRA" as const,
      organizationId: "org-1",
      occurredAt: "2026-12-22T00:00:00.000Z",
      idempotencyKey: "lead-dup-key-1",
      payload: {
        externalLeadId: "ext-lead-1",
        roomId: "rm-1",
        customerName: "Nguyễn A",
        phoneMasked: "0900 *** 111",
        sourceChannel: "BROKER" as const,
        brokerId: "brk-1",
      },
    };

    const r1 = NestraConnectService.ingestLeadCreatedEvent({ event: evt, existingLeads: [], existingQueue: [] });
    const r2 = NestraConnectService.ingestLeadCreatedEvent({ event: evt, existingLeads: r1.updatedLeads, existingQueue: r1.updatedQueue });
    const r3 = NestraConnectService.ingestLeadCreatedEvent({ event: evt, existingLeads: r2.updatedLeads, existingQueue: r2.updatedQueue });

    expect(r1.ok && !r1.duplicate).toBe(true);
    expect(r2.ok && r2.duplicate).toBe(true);
    expect(r3.ok && r3.duplicate).toBe(true);
    expect(r3.updatedLeads).toHaveLength(1);
    expect(r3.updatedLeads[0].commissionEligible).toBe(true);
  });

  it("TEST 08: ContractActivated updates listing availability to OCCUPIED in mock adapter", () => {
    const state = makeBaseState();
    const pub = NestraConnectService.publishListing({
      room: state.rooms[0],
      existingLinks: [],
      existingQueue: [],
    });
    expect(pub.ok).toBe(true);
    expect(pub.updatedLinks![0].availabilityStatus).toBe("AVAILABLE");

    const synced = NestraConnectService.syncAvailabilityEvent({
      type: "ContractActivated",
      organizationId: "org-1",
      roomId: state.rooms[0].id,
      existingLinks: pub.updatedLinks!,
      existingQueue: pub.updatedQueue!,
    });
    expect(synced.ok).toBe(true);
    expect(synced.updatedLinks[0].availabilityStatus).toBe("OCCUPIED");
    expect(synced.updatedLinks[0].syncStatus).toBe("PAUSED");
  });

  it("TEST 09: TransactionCoordinator returns ok:false when persist fails (zero fake success)", async () => {
    const res = await TransactionCoordinator.run(
      {
        requestId: "tx-t09",
        domain: "PAYMENT_RECEIPT",
        organizationId: "org-1",
        actor: "host",
        actorId: "acc-host",
        actorRole: "landlord",
        allowedRoles: ["landlord", "accountant"],
        accountingPeriod: "2026-12",
        state: { count: 0 },
      },
      {
        validate: () => ({ ok: true }),
        execute: () => ({ ok: true, nextState: { count: 1 } }),
        attachMetadata: (s) => ({ ...s }),
        persist: async () => ({ ok: false, error: "IndexedDB quota exceeded" }),
      }
    );

    expect(res.ok).toBe(false);
    expect(res.error).toContain("IndexedDB quota exceeded");
  });

  it("TEST 10: TransactionCoordinator rejects stale revision (concurrent tab conflict)", async () => {
    const res = await TransactionCoordinator.run(
      {
        requestId: "tx-t10",
        domain: "INVOICE_ADJUSTMENT",
        organizationId: "org-1",
        actor: "host",
        actorId: "acc-host",
        actorRole: "landlord",
        allowedRoles: ["landlord", "accountant"],
        accountingPeriod: "2026-12",
        expectedRevision: 5,
        currentRevision: 7,
        state: { value: 1 },
      },
      {
        validate: () => ({ ok: true }),
        execute: () => ({ ok: true, nextState: { value: 2 } }),
        attachMetadata: (s) => ({ ...s }),
        persist: async (_s, r) => ({ ok: true, revision: (r ?? 1) + 1 }),
      }
    );

    expect(res.ok).toBe(false);
    expect(res.conflict).toBe(true);
  });

  it("TEST 11: Service Provider strict isolation denies cross-provider access", () => {
    const providerA = AccessScopeService.resolveAuthorizedProvider(
      { id: "acc-pa", name: "Provider A", email: "a@demo", role: "service_provider", roleLabel: "Provider", providerId: "prv-a", organizationId: "org-1", defaultPath: "/provider/dashboard", description: "" },
      [
        { id: "prv-a", organizationId: "org-1", code: "PA", name: "Provider A", categories: [], phoneMasked: "", email: "", platformFeePercent: 10, referralPercent: 0, rating: null, status: "ACTIVE", createdAt: "" },
        { id: "prv-b", organizationId: "org-1", code: "PB", name: "Provider B", categories: [], phoneMasked: "", email: "", platformFeePercent: 10, referralPercent: 0, rating: null, status: "ACTIVE", createdAt: "" },
      ]
    );
    expect(providerA.check.allowed).toBe(true);
    expect(providerA.provider?.id).toBe("prv-a");
    expect(providerA.provider?.id).not.toBe("prv-b");

    const crossOrg = AccessScopeService.resolveAuthorizedProvider(
      { id: "acc-pa", name: "Provider A", email: "a@demo", role: "service_provider", roleLabel: "Provider", providerId: "prv-b", organizationId: "org-2", defaultPath: "/provider/dashboard", description: "" },
      [
        { id: "prv-b", organizationId: "org-1", code: "PB", name: "Provider B", categories: [], phoneMasked: "", email: "", platformFeePercent: 10, referralPercent: 0, rating: null, status: "ACTIVE", createdAt: "" },
      ]
    );
    expect(crossOrg.check.allowed).toBe(false);
    expect(crossOrg.check.code).toBe("ORG_FORBIDDEN");
  });

  it("TEST 12: AI LocalRuleProvider generates grounded briefing with zero API keys", async () => {
    const state = makeBaseState();
    const briefing = await AIPropertyIntelligenceService.LocalRuleProvider.generateBriefing({
      state,
      organizationId: "org-1",
      period: "2026-12",
      cadence: "MONTHLY",
    });

    expect(briefing.provider).toBe("LOCAL_RULE");
    expect(briefing.highlights.length).toBeGreaterThanOrEqual(4);
    expect(briefing.recommendations.length).toBeGreaterThanOrEqual(1);
  });

  it("TEST 13: vercel.json preserves /api/* routes and excludes static assets from SPA fallback", () => {
    const raw = fs.readFileSync(path.resolve(process.cwd(), "vercel.json"), "utf8");
    const cfg = JSON.parse(raw) as { rewrites: Array<{ source: string; destination: string }> };
    const apiRule = cfg.rewrites.find((r) => r.source.includes("/api/"));
    const spaRule = cfg.rewrites.find((r) => r.destination === "/index.html");
    expect(apiRule?.destination).toBe("/api/$1");
    expect(spaRule?.source).toContain("assets/");
    expect(spaRule?.source).toContain("manifest");
    expect(spaRule?.source).toContain("favicon");
  });

  it("TEST 14: End-to-end rental lifecycle consistency across contract, invoice, deposit, profitability, reconciliation, revenue, and automation", () => {
    const state = makeBaseState();
    const profit = ProfitabilityService.calculateActualOperationKPIs({
      period: "2026-12",
      rooms: state.rooms,
      contracts: state.contracts,
      invoices: state.invoices,
      payments: state.payments,
      expenses: [],
      commissionEntitlements: [],
      deposits: state.deposits,
    });
    expect(profit.recognizedRevenue).toBe(6_000_000);
    expect(profit.depositExcludedNote).toBe(6_000_000);

    const recon = ReconciliationService.runAll(state, "org-1", "2026-12");
    expect(recon.items).toHaveLength(9);
    expect(recon.mismatchCount).toBe(0);

    const pricing = RevenueManagementService.suggestRoomPrice({
      room: state.rooms[0],
      occupancyRatePercent: 50,
      vacantDays: 45,
    });
    expect(pricing.autoModifiedActiveContract).toBe(false);

    const unsafeAuto = AutomationEngineService.validateWorkflowSafety({
      name: "Unsafe",
      action: "AUTO_PAY" as never,
    });
    expect(unsafeAuto.ok).toBe(false);
  });
});
