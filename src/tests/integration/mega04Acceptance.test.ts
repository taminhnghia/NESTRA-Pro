import { describe, expect, it } from "vitest";
import type {
  AppStateData,
  CashAccount,
  Contract,
  DepositRecord,
  Listing,
  MonthEndClosingRecord,
  OwnerSettlementRecord,
  Room,
  StoreProductRecord,
} from "@/src/types/domain";
import { MiniMartService } from "@/src/services/MiniMartService";
import { TransactionCoordinator } from "@/src/services/TransactionCoordinator";
import { EnterpriseOpsService } from "@/src/services/EnterpriseOpsService";
import { DepositService } from "@/src/services/DepositService";
import { ProfitabilityService } from "@/src/services/ProfitabilityService";
import { OwnerPayoutCoordinator } from "@/src/services/OwnerPayoutCoordinator";
import { AutomationEngineService } from "@/src/services/AutomationEngineService";
import { NestraConnectService } from "@/src/services/NestraConnectService";
import { migrateStateToV30 } from "@/src/repositories/indexeddb/IndexedDBRepository";
import { AccessScopeService } from "@/src/services/AccessScopeService";
import { OperationsService } from "@/src/services/OperationsService";
import { AIPropertyIntelligenceService } from "@/src/services/AIPropertyIntelligenceService";
import { generateInitialDemoState } from "@/src/data/seed/generateSeed";

const TODAY = new Date().toISOString().slice(0, 10);
const PERIOD = TODAY.slice(0, 7);

function makeBaseContract(overrides: Partial<Contract> = {}): Contract {
  return {
    id: "ctr-1",
    code: "HD-001",
    organizationId: "org-1",
    buildingId: "bld-1",
    roomId: "rm-101",
    tenantId: "ten-1",
    monthlyRent: 3_000_000,
    depositAmount: 3_000_000,
    startDate: "2026-01-01",
    endDate: "2027-12-31",
    paymentDay: 5,
    billingCycle: "monthly",
    status: "ACTIVE",
    version: 1,
    signatureType: "demo_simulated",
    createdAt: "2026-01-01",
    allowRetailCredit: true,
    debtLimitAmount: 2_000_000,
    ...overrides,
  };
}

function makeRoom(overrides: Partial<Room> = {}): Room {
  return {
    id: "rm-101",
    buildingId: "bld-1",
    organizationId: "org-1",
    code: "P101",
    floor: 1,
    roomType: "studio",
    area: 25,
    maxOccupants: 2,
    baseRent: 3_000_000,
    depositAmount: 3_000_000,
    status: "AVAILABLE",
    availableFrom: TODAY,
    lastConfirmedAt: new Date().toISOString(),
    confirmationSource: "host_one_tap",
    ...overrides,
  };
}

describe("MEGA RELEASE 04 — Critical Acceptance Suite (TEST 01–20)", () => {
  // TEST 01: 2×6 same SKU on stock 10 -> reject, stock remains 10
  it("TEST 01: rejects two lines of 6 units each for same SKU when stock is 10", () => {
    const prod: StoreProductRecord = {
      id: "prd-1",
      organizationId: "org-1",
      warehouseId: "wh-1",
      sku: "SKU-10",
      name: "Mì ly",
      category: "Thực phẩm",
      unit: "Ly",
      costPrice: 5_000,
      salePrice: 10_000,
      stockQty: 10,
      isReturnableContainer: false,
      depositAmount: 0,
    };
    const res = MiniMartService.createOrder({
      requestId: "req-t01",
      organizationId: "org-1",
      warehouseId: "wh-1",
      customerName: "Khách lẻ",
      channel: "POS",
      paymentMethod: "CASH_DEMO",
      lines: [
        { product: prod, quantity: 6 },
        { product: prod, quantity: 6 },
      ],
      existingOrders: [],
      actor: "Host",
      actorRole: "landlord",
    });
    expect(res.ok).toBe(false);
    expect(prod.stockQty).toBe(10);
  });

  // TEST 02: 2 water + 1 gas -> 2 separate container ledgers from explicit Product Master containerType
  it("TEST 02: tracks 2 water containers and 1 gas cylinder in separate ledgers without name guessing", () => {
    const water: StoreProductRecord = {
      id: "prd-w",
      organizationId: "org-1",
      warehouseId: "wh-1",
      sku: "WAT-19",
      name: "Sản phẩm A",
      category: "Khác",
      unit: "Bình",
      costPrice: 30_000,
      salePrice: 50_000,
      stockQty: 20,
      isReturnableContainer: true,
      containerType: "WATER_19L",
      depositAmount: 50_000,
    };
    const gas: StoreProductRecord = {
      id: "prd-g",
      organizationId: "org-1",
      warehouseId: "wh-1",
      sku: "GAS-12",
      name: "Sản phẩm B",
      category: "Khác",
      unit: "Bình",
      costPrice: 300_000,
      salePrice: 400_000,
      stockQty: 10,
      isReturnableContainer: true,
      containerType: "GAS_CYLINDER",
      depositAmount: 250_000,
    };
    const missingType: StoreProductRecord = {
      ...water,
      id: "prd-bad",
      containerType: undefined,
    };
    const badRes = MiniMartService.createOrder({
      requestId: "req-t02-bad",
      organizationId: "org-1",
      warehouseId: "wh-1",
      roomId: "rm-101",
      customerName: "P101",
      channel: "POS",
      paymentMethod: "CASH_DEMO",
      lines: [{ product: missingType, quantity: 1 }],
      existingOrders: [],
      actor: "Host",
      actorRole: "landlord",
    });
    expect(badRes.ok).toBe(false);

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
      actor: "Host",
      actorRole: "landlord",
    });
    expect(created.ok).toBe(true);
    const fulfilled = MiniMartService.fulfillAndPostOrder({
      order: created.order!,
      products: [water, gas],
      containerLedgers: [],
      existingPostings: [],
      actor: "Host",
      actorRole: "landlord",
    });
    expect(fulfilled.ok).toBe(true);
    expect(fulfilled.updatedContainers).toHaveLength(2);
    const wLedger = fulfilled.updatedContainers!.find((c) => c.containerType === "WATER_19L");
    const gLedger = fulfilled.updatedContainers!.find((c) => c.containerType === "GAS_CYLINDER");
    expect(wLedger?.deliveredCount).toBe(2);
    expect(wLedger?.depositHeld).toBe(100_000);
    expect(gLedger?.deliveredCount).toBe(1);
    expect(gLedger?.depositHeld).toBe(250_000);
  });

  // TEST 03: No active contract (or no explicit debtLimitAmount) -> reject ROOM_DEBT
  it("TEST 03: rejects ROOM_DEBT when there is no active contract or no explicit debtLimitAmount", () => {
    const prod: StoreProductRecord = {
      id: "prd-3",
      organizationId: "org-1",
      warehouseId: "wh-1",
      sku: "SKU-3",
      name: "Nước ngọt",
      category: "Đồ uống",
      unit: "Lon",
      costPrice: 6_000,
      salePrice: 12_000,
      stockQty: 50,
      isReturnableContainer: false,
      depositAmount: 0,
    };
    const noContract = MiniMartService.createOrder({
      requestId: "req-t03-a",
      organizationId: "org-1",
      warehouseId: "wh-1",
      roomId: "rm-101",
      customerName: "P101",
      channel: "POS",
      paymentMethod: "ROOM_DEBT",
      lines: [{ product: prod, quantity: 1 }],
      existingOrders: [],
      activeContract: null,
      actor: "Host",
      actorRole: "landlord",
    });
    expect(noContract.ok).toBe(false);

    const noLimit = MiniMartService.createOrder({
      requestId: "req-t03-b",
      organizationId: "org-1",
      warehouseId: "wh-1",
      roomId: "rm-101",
      tenantId: "ten-1",
      customerName: "P101",
      channel: "POS",
      paymentMethod: "ROOM_DEBT",
      lines: [{ product: prod, quantity: 1 }],
      existingOrders: [],
      activeContract: makeBaseContract({ debtLimitAmount: undefined }),
      actor: "Host",
      actorRole: "landlord",
    });
    expect(noLimit.ok).toBe(false);
  });

  // TEST 04: Simulated IndexedDB error -> no fake success
  it("TEST 04: refuses to report success when atomic persistence fails", async () => {
    const res = await TransactionCoordinator.run(
      {
        requestId: "req-t04",
        domain: "EXPENSE_PAYMENT",
        organizationId: "org-1",
        actor: "Host",
        actorId: "acc-host",
        actorRole: "landlord",
        allowedRoles: ["landlord"],
        accountingPeriod: PERIOD,
        payload: { amount: 100_000 },
        state: { value: 1 },
      },
      {
        validate: () => ({ ok: true }),
        execute: () => ({ ok: true, nextState: { value: 2 }, resultRef: "exp-1" }),
        attachMetadata: (next) => next,
        persist: async () => ({ ok: false, error: "QuotaExceededError (simulated)" }),
      }
    );
    expect(res.ok).toBe(false);
    expect(res.stepsCompleted).not.toContain("ATOMIC_PERSIST");
  });

  // TEST 05: Two concurrent callers buying the last item of stock -> only 1 succeeds
  it("TEST 05: allows only one caller to buy the last unit under optimistic revision conflict", async () => {
    let dbRevision = 10;
    let dbStock = 1;
    const buyAttempt = async (requestId: string) =>
      TransactionCoordinator.run(
        {
          requestId,
          domain: "RETAIL_SALE",
          organizationId: "org-1",
          actor: "Cashier",
          actorId: "acc-cashier",
          actorRole: "sales_staff",
          allowedRoles: ["sales_staff", "landlord"],
          accountingPeriod: PERIOD,
          expectedRevision: 10,
          currentRevision: dbRevision,
          payload: { sku: "LAST-1", qty: 1 },
          state: { stock: dbStock },
        },
        {
          validate: () => (dbStock >= 1 ? { ok: true } : { ok: false, error: "Hết hàng" }),
          execute: () => ({ ok: true, nextState: { stock: 0 }, resultRef: requestId }),
          attachMetadata: (next) => next,
          persist: async (next, expectedRev) => {
            if (expectedRev !== dbRevision) {
              return { ok: false, conflict: true, error: "Revision conflict — tab khác đã mua trước." };
            }
            dbRevision += 1;
            dbStock = next.stock;
            return { ok: true, revision: dbRevision };
          },
        }
      );

    const first = await buyAttempt("req-t05-a");
    const second = await buyAttempt("req-t05-b");
    expect(first.ok).toBe(true);
    expect(second.ok).toBe(false);
    expect(dbStock).toBe(0);
  });

  // TEST 06: Same requestId with different payload -> reject conflict
  it("TEST 06: rejects reused requestId when payload fingerprint differs", async () => {
    const first = await TransactionCoordinator.run(
      {
        requestId: "req-t06",
        domain: "OWNER_PAYOUT",
        organizationId: "org-1",
        actor: "Host",
        actorId: "acc-host",
        actorRole: "landlord",
        allowedRoles: ["landlord"],
        accountingPeriod: PERIOD,
        payload: { amount: 20_000_000, settlementId: "os-1" },
        state: { ok: true },
        allowInMemoryForTest: true,
      },
      {
        validate: () => ({ ok: true }),
        execute: () => ({ ok: true, nextState: { ok: true }, resultRef: "op-1" }),
      }
    );
    expect(first.ok).toBe(true);
    expect(first.idempotencyRecord).toBeDefined();

    // Same requestId + DIFFERENT amount -> CONFLICT
    const conflict = await TransactionCoordinator.run(
      {
        requestId: "req-t06",
        domain: "OWNER_PAYOUT",
        organizationId: "org-1",
        actor: "Host",
        actorId: "acc-host",
        actorRole: "landlord",
        allowedRoles: ["landlord"],
        accountingPeriod: PERIOD,
        payload: { amount: 35_000_000, settlementId: "os-1" },
        state: { ok: true },
        idempotencyRegistry: [first.idempotencyRecord!],
        allowInMemoryForTest: true,
      },
      {
        validate: () => ({ ok: true }),
        execute: () => ({ ok: true, nextState: { ok: true }, resultRef: "op-2" }),
      }
    );
    expect(conflict.ok).toBe(false);
    expect(conflict.conflict).toBe(true);

    // Same requestId + SAME payload -> IDEMPOTENT DUPLICATE
    const dup = await TransactionCoordinator.run(
      {
        requestId: "req-t06",
        domain: "OWNER_PAYOUT",
        organizationId: "org-1",
        actor: "Host",
        actorId: "acc-host",
        actorRole: "landlord",
        allowedRoles: ["landlord"],
        accountingPeriod: PERIOD,
        payload: { settlementId: "os-1", amount: 20_000_000 }, // key order changed intentionally
        state: { ok: true },
        idempotencyRegistry: [first.idempotencyRecord!],
        allowInMemoryForTest: true,
      },
      {
        validate: () => ({ ok: true }),
        execute: () => ({ ok: true, nextState: { ok: true }, resultRef: "op-1" }),
      }
    );
    expect(dup.ok).toBe(true);
    expect(dup.duplicate).toBe(true);
  });

  // TEST 07: Cross-org cash transfer -> reject
  it("TEST 07: rejects cash transfer between different organizations", () => {
    const accA: CashAccount = { id: "ca-1", organizationId: "org-1", name: "Quỹ Org 1", type: "bank", openingBalance: 50_000_000 };
    const accB: CashAccount = { id: "ca-2", organizationId: "org-2", name: "Quỹ Org 2", type: "bank", openingBalance: 10_000_000 };
    const res = EnterpriseOpsService.executeInternalCashTransfer({
      requestId: "req-t07",
      organizationId: "org-1",
      fromAccount: accA,
      toAccount: accB,
      amount: 5_000_000,
      note: "Chuyển chéo tổ chức",
      actor: "Host",
      actorRole: "landlord",
      existingTransfers: [],
      existingCashTransactions: [],
      existingPostings: [],
    });
    expect(res.ok).toBe(false);
  });

  // TEST 08: Transaction in locked accounting period -> reject
  it("TEST 08: rejects transactions targeting a locked accounting period", async () => {
    const lockedClosing: MonthEndClosingRecord = {
      id: "mec-1",
      organizationId: "org-1",
      period: "2026-01",
      status: "LOCKED",
      checklist: [],
      lockedBy: "Admin",
      lockedAt: "2026-02-01T00:00:00Z",
      reopenHistory: [],
    };
    const res = await TransactionCoordinator.run(
      {
        requestId: "req-t08",
        domain: "EXPENSE_PAYMENT",
        organizationId: "org-1",
        actor: "Host",
        actorId: "acc-acc",
        actorRole: "accountant",
        allowedRoles: ["accountant", "landlord"],
        accountingPeriod: "2026-01",
        monthEndClosings: [lockedClosing],
        state: {},
        allowInMemoryForTest: true,
      },
      {
        validate: () => ({ ok: true }),
        execute: () => ({ ok: true, nextState: {} }),
      }
    );
    expect(res.ok).toBe(false);
    expect(res.periodLocked).toBe(true);
  });

  // TEST 09: Deposit req 5M / received 4M / new req 7M -> additional 3M
  it("TEST 09: computes deposit carry-forward from received balance (7M - 4M = 3M)", () => {
    const dep: DepositRecord = {
      id: "dep-1",
      organizationId: "org-1",
      roomId: "rm-101",
      contractId: "ctr-1",
      tenantId: "ten-1",
      requiredAmount: 5_000_000,
      receivedAmount: 4_000_000,
      refundedAmount: 0,
      deductionAmount: 0,
      currentBalance: 4_000_000,
      outstandingAmount: 1_000_000,
      status: "held",
      receivedAt: TODAY,
      transactions: [],
      updatedAt: TODAY,
    };
    const carry = DepositService.computeCarryForward(dep, 7_000_000);
    expect(carry.oldDepositBalance).toBe(4_000_000);
    expect(carry.requiredAdditionalDeposit).toBe(3_000_000);
    expect(carry.excessDepositToResolve).toBe(0);
  });

  // TEST 10: 10×3M + 2×6M occupied + 8×6M vacant -> 42M revenue, 60% occupancy
  it("TEST 10: calculates actual operation revenue = 42M and occupancy = 60% (never 54M)", () => {
    const rooms: Room[] = [];
    const contracts: Contract[] = [];
    for (let i = 1; i <= 10; i++) {
      rooms.push(makeRoom({ id: `std-${i}`, code: `S${i}`, baseRent: 3_000_000, status: "OCCUPIED" }));
      contracts.push(makeBaseContract({ id: `c-std-${i}`, roomId: `std-${i}`, monthlyRent: 3_000_000 }));
    }
    for (let i = 1; i <= 10; i++) {
      const occ = i <= 2;
      rooms.push(makeRoom({ id: `prm-${i}`, code: `P${i}`, baseRent: 6_000_000, status: occ ? "OCCUPIED" : "AVAILABLE" }));
      if (occ) {
        contracts.push(makeBaseContract({ id: `c-prm-${i}`, roomId: `prm-${i}`, monthlyRent: 6_000_000 }));
      }
    }
    const kpi = ProfitabilityService.calculateActualOperationKPIs({
      period: PERIOD,
      rooms,
      contracts,
      invoices: [],
      payments: [],
      expenses: [],
      commissionEntitlements: [],
      financialPostings: [],
    });
    expect(kpi.contractedRevenue).toBe(42_000_000);
    expect(kpi.recognizedRevenue).toBe(42_000_000);
    expect(kpi.occupiedRooms).toBe(12);
    expect(kpi.occupancyRate).toBe(60);
  });

  // TEST 11: Owner debt 50M, fund 100M, pay 20M -> fund 80M, debt 30M
  it("TEST 11: atomically updates owner debt (50M -> 30M) and cash fund (100M -> 80M)", () => {
    const settlement: OwnerSettlementRecord = {
      id: "os-1",
      settlementCode: "OS-2026-01",
      organizationId: "org-1",
      propertyId: "prop-1",
      ownerId: "own-1",
      period: PERIOD,
      formula: "PERCENT_REVENUE",
      basisType: "ACCRUED",
      openingBalance: 0,
      eligibleRevenue: 60_000_000,
      eligibleExpenses: 5_000_000,
      managementFee: 5_000_000,
      adjustments: 0,
      ownerEntitledAmount: 50_000_000,
      paidAmount: 0,
      remainingAmount: 50_000_000,
      closingBalance: 50_000_000,
      status: "APPROVED",
      lockedSnapshot: true,
      history: [],
      createdAt: TODAY,
    };
    const fund: CashAccount = {
      id: "ca-100",
      organizationId: "org-1",
      name: "Quỹ vận hành",
      type: "bank",
      openingBalance: 100_000_000,
    };
    const res = OwnerPayoutCoordinator.executePayout({
      settlement,
      cashAccount: fund,
      amount: 20_000_000,
      requestId: "req-t11",
      method: "bank_transfer",
      actor: "Host",
      existingOwnerPayments: [],
      existingCashTransactions: [],
      existingPostings: [],
      depositsHeld: [],
    });
    expect(res.ok).toBe(true);
    expect(res.updatedSettlement?.remainingAmount).toBe(30_000_000);
    expect(res.cashTransaction?.amount).toBe(20_000_000);
    expect(fund.openingBalance - (res.cashTransaction?.amount || 0)).toBe(80_000_000);
  });

  // TEST 12: Stock 100, cost 5k, sale 8k, sell 10 on ROOM_DEBT -> stock 90, rev 80k, COGS 50k, GP 30k, debt 80k
  it("TEST 12: tracks Mini Mart ROOM_DEBT exact unit economics with no double-counting once billed", () => {
    const prod: StoreProductRecord = {
      id: "prd-12",
      organizationId: "org-1",
      warehouseId: "wh-1",
      sku: "SKU-12",
      name: "Nước suối",
      category: "Nước",
      unit: "Chai",
      costPrice: 5_000,
      salePrice: 8_000,
      stockQty: 100,
      isReturnableContainer: false,
      depositAmount: 0,
    };
    const created = MiniMartService.createOrder({
      requestId: "req-t12",
      organizationId: "org-1",
      warehouseId: "wh-1",
      roomId: "rm-101",
      tenantId: "ten-1",
      customerName: "P101",
      channel: "POS",
      paymentMethod: "ROOM_DEBT",
      lines: [{ product: prod, quantity: 10 }],
      existingOrders: [],
      activeContract: makeBaseContract(),
      existingRoomDebt: 0,
      actor: "Host",
      actorRole: "landlord",
    });
    expect(created.ok).toBe(true);
    const fulfilled = MiniMartService.fulfillAndPostOrder({
      order: created.order!,
      products: [prod],
      containerLedgers: [],
      existingPostings: [],
      actor: "Host",
      actorRole: "landlord",
    });
    expect(fulfilled.ok).toBe(true);
    expect(fulfilled.updatedProducts![0].stockQty).toBe(90);
    const kpiUnbilled = MiniMartService.summarizeRetailKPIs(
      [fulfilled.updatedOrder!],
      fulfilled.updatedProducts!,
      []
    );
    expect(kpiUnbilled.revenue).toBe(80_000);
    expect(kpiUnbilled.cogs).toBe(50_000);
    expect(kpiUnbilled.grossProfit).toBe(30_000);
    expect(kpiUnbilled.unbilledRoomDebt).toBe(80_000);

    // Once attached to monthly invoice, unbilledRoomDebt drops to 0 and revenue stays 80k (no double count)
    const kpiBilled = MiniMartService.summarizeRetailKPIs(
      [{ ...fulfilled.updatedOrder!, billedOnInvoiceId: "inv-001" }],
      fulfilled.updatedProducts!,
      []
    );
    expect(kpiBilled.revenue).toBe(80_000);
    expect(kpiBilled.unbilledRoomDebt).toBe(0);
  });

  // TEST 13: Room vacant 1 day does NOT trigger 30-day rule
  it("TEST 13: does not trigger ROOM_VACANT_LONG (30 days) for a room vacant only 1 day", () => {
    const oneDayAgo = new Date(Date.now() - 1 * 86_400_000).toISOString();
    const fortyDaysAgo = new Date(Date.now() - 40 * 86_400_000).toISOString();
    const baseState = generateInitialDemoState();
    const testState: AppStateData = {
      ...baseState,
      rooms: [
        makeRoom({ id: "r-new", organizationId: "org-1", status: "AVAILABLE", vacantSince: oneDayAgo, lastConfirmedAt: oneDayAgo }),
        makeRoom({ id: "r-old", organizationId: "org-1", status: "AVAILABLE", vacantSince: fortyDaysAgo, lastConfirmedAt: fortyDaysAgo }),
      ],
    };
    const match = AutomationEngineService.evaluateMatches(testState, {
      id: "wf-vac",
      organizationId: "org-1",
      name: "Phòng trống 30 ngày",
      trigger: "ROOM_VACANT_LONG",
      conditionSummary: ">= 30 ngày",
      thresholdValue: 30,
      action: "SUGGEST_PRICE_ADJUSTMENT",
      requiresApproval: true,
      enabled: true,
      runCount: 0,
    });
    expect(match.matchedCount).toBe(1);
  });

  // TEST 14: Image changed, same price -> new listing version
  it("TEST 14: increments Connect listing version when images change even if price is unchanged", () => {
    const room = makeRoom();
    const listingV1: Listing = {
      id: "lst-1",
      organizationId: "org-1",
      buildingId: "bld-1",
      roomId: room.id,
      category: "studio",
      title: "Studio Q1",
      slug: "studio-q1",
      publicAddress: "Q1",
      legacyArea: "Q1",
      ward: "Bến Nghé",
      city: "TP.HCM",
      lat: 10.77,
      lng: 106.7,
      area: 25,
      bedrooms: 1,
      bathrooms: 1,
      maxOccupants: 2,
      minLeaseMonths: 6,
      baseRent: 5_000_000,
      depositAmount: 5_000_000,
      amenities: ["AC"],
      images: ["https://example.com/a.jpg"],
      hasVideo: false,
      hasTour360: false,
      isVerified: true,
      verificationBadges: [],
      isSponsored: false,
      publisherType: "owner",
      status: "AVAILABLE",
      lastConfirmedAt: TODAY,
      availableFrom: TODAY,
      feeRules: [],
      description: "Demo",
      houseRules: [],
      rating: null,
      reviewCount: 0,
      priceHistory: [],
      nearbyLandmarks: [],
      publishedAt: TODAY,
      isDemoData: true,
    };
    const p1 = NestraConnectService.publishListing({
      room,
      listing: listingV1,
      occurredAt: "2026-12-01T10:00:00.000Z",
      existingLinks: [],
      existingQueue: [],
    });
    expect(p1.ok).toBe(true);
    expect(p1.updatedLinks![0].version).toBe(1);

    const p2 = NestraConnectService.publishListing({
      room,
      listing: { ...listingV1, images: ["https://example.com/a.jpg", "https://example.com/b.jpg"] },
      occurredAt: "2026-12-01T11:00:00.000Z",
      existingLinks: p1.updatedLinks!,
      existingQueue: p1.updatedQueue!,
    });
    expect(p2.ok).toBe(true);
    expect(p2.updatedLinks![0].version).toBe(2);
    expect(p2.updatedLinks![0].publicPrice).toBe(5_000_000);
  });

  // TEST 15: Older event arrives after newer -> does NOT overwrite newer version
  it("TEST 15: ignores out-of-order stale availability events", () => {
    const room = makeRoom({ status: "AVAILABLE" });
    const pub = NestraConnectService.publishListing({
      room,
      occurredAt: "2026-12-10T10:00:00.000Z",
      existingLinks: [],
      existingQueue: [],
    });
    const newer = NestraConnectService.syncAvailabilityEvent({
      type: "ContractActivated",
      organizationId: "org-1",
      roomId: room.id,
      occurredAt: "2026-12-10T12:00:00.000Z",
      existingLinks: pub.updatedLinks!,
      existingQueue: pub.updatedQueue!,
    });
    expect(newer.updatedLinks[0].availabilityStatus).toBe("OCCUPIED");

    const stale = NestraConnectService.syncAvailabilityEvent({
      type: "RoomVacated",
      organizationId: "org-1",
      roomId: room.id,
      occurredAt: "2026-12-10T11:00:00.000Z", // OLDER than 12:00
      existingLinks: newer.updatedLinks,
      existingQueue: newer.updatedQueue,
    });
    expect(stale.ok).toBe(true);
    expect(stale.staleIgnored).toBe(true);
    expect(stale.updatedLinks[0].availabilityStatus).toBe("OCCUPIED");
  });

  // TEST 16: Migration 3× -> zero loss/duplication
  it("TEST 16: runs migrateStateToV30 three times with zero record loss or duplication", () => {
    const initial = generateInitialDemoState();
    const m1 = migrateStateToV30(initial).state;
    const m2 = migrateStateToV30(m1).state;
    const m3 = migrateStateToV30(m2).state;
    expect(m3.rooms.length).toBe(m1.rooms.length);
    expect(m3.contracts.length).toBe(m1.contracts.length);
    expect(m3.invoices.length).toBe(m1.invoices.length);
    expect(Array.isArray(m3.idempotencyRegistry)).toBe(true);
  });

  // TEST 17: Reversal posting failure on return -> zero change to stock/debt/rev/status
  it("TEST 17: aborts returnOrder atomically when reversal posting fails", () => {
    const prod: StoreProductRecord = {
      id: "prd-17",
      organizationId: "org-1",
      warehouseId: "wh-1",
      sku: "SKU-17",
      name: "Bình nước",
      category: "Nước",
      unit: "Bình",
      costPrice: 30_000,
      salePrice: 50_000,
      stockQty: 10,
      isReturnableContainer: true,
      containerType: "WATER_19L",
      depositAmount: 50_000,
    };
    const c = MiniMartService.createOrder({
      requestId: "req-t17",
      organizationId: "org-1",
      warehouseId: "wh-1",
      roomId: "rm-101",
      tenantId: "ten-1",
      customerName: "P101",
      channel: "POS",
      paymentMethod: "CASH_DEMO",
      lines: [{ product: prod, quantity: 2 }],
      existingOrders: [],
      actor: "Host",
      actorRole: "landlord",
    });
    const f = MiniMartService.fulfillAndPostOrder({
      order: c.order!,
      products: [prod],
      containerLedgers: [],
      existingPostings: [],
      actor: "Host",
      actorRole: "landlord",
    });
    const ret = MiniMartService.returnOrder({
      order: f.updatedOrder!,
      products: f.updatedProducts!,
      containerLedgers: f.updatedContainers,
      existingPostings: [f.posting!],
      reason: "Test lỗi bút toán đảo",
      actor: "Host",
      actorRole: "landlord",
      postingExecutor: () => ({ ok: false, error: "Posting failed (simulated)" }),
    });
    expect(ret.ok).toBe(false);
    expect(f.updatedOrder!.status).toBe("DELIVERED");
    expect(f.updatedProducts![0].stockQty).toBe(8);
  });

  // TEST 18: Provider A accessing Provider B -> denied
  it("TEST 18: denies Provider A from accessing Provider B service scope", () => {
    const providerA = {
      id: "prov-A",
      organizationId: "org-1",
      code: "PRV-A",
      name: "NCC A",
      categories: ["CLEANING"],
      phoneMasked: "090***000",
      email: "a@demo.local",
      platformFeePercent: 10,
      referralPercent: 5,
      rating: 4.5,
      status: "ACTIVE" as const,
      createdAt: TODAY,
    };
    const providerB = {
      id: "prov-B",
      organizationId: "org-2",
      code: "PRV-B",
      name: "NCC B",
      categories: ["LAUNDRY"],
      phoneMasked: "090***001",
      email: "b@demo.local",
      platformFeePercent: 10,
      referralPercent: 5,
      rating: 4.5,
      status: "ACTIVE" as const,
      createdAt: TODAY,
    };
    const result = AccessScopeService.resolveAuthorizedProvider(
      {
        id: "acc-prov-a",
        name: "NCC A",
        email: "a@demo.local",
        role: "service_provider",
        roleLabel: "Nhà cung cấp dịch vụ",
        organizationId: "org-1",
        providerId: "prov-B", // Attempt to reference Provider B in another org
        defaultPath: "/provider/dashboard",
        description: "Test Provider A",
      },
      [providerA, providerB]
    );
    expect(result.check.allowed).toBe(false);
    expect(result.provider).toBeUndefined();
  });

  // TEST 19: Future-scheduled room transfer keeps old room OCCUPIED and old contract ACTIVE
  it("TEST 19: keeps old room OCCUPIED and old contract ACTIVE when transfer is scheduled for the future", () => {
    const futureDate = new Date(Date.now() + 20 * 86_400_000).toISOString().slice(0, 10);
    const fromRoom = makeRoom({ id: "rm-old", code: "P101", status: "OCCUPIED", currentTenantId: "ten-1" });
    const toRoom = makeRoom({ id: "rm-new", code: "P202", status: "AVAILABLE" });
    const contract = makeBaseContract({ roomId: fromRoom.id, endDate: "2027-12-31" });
    const res = OperationsService.executeRoomTransfer({
      contract,
      fromRoom,
      toRoom,
      transferDate: futureDate,
      newMonthlyRent: 4_000_000,
      existingContracts: [contract],
      actor: "Host",
    });
    expect(res.ok).toBe(true);
    expect(res.updatedFromRoom?.status).toBe("OCCUPIED");
    expect(res.closedContract?.status).toBe("ACTIVE");
    expect(res.newContract?.status).toBe("SCHEDULED");
    expect(res.updatedToRoom?.status).toBe("RESERVED");
  });

  // TEST 20: Zero API keys -> Functional Demo AI Intelligence still works locally
  it("TEST 20: runs LocalRuleProvider intelligence report with zero API keys", async () => {
    const demoState = generateInitialDemoState();
    const provider = AIPropertyIntelligenceService.getProvider("LOCAL_RULE");
    const report = await provider.generateBriefing({
      state: demoState,
      organizationId: demoState.organizations[0].id,
    });
    expect(report.provider).toBe("LOCAL_RULE");
    expect(report.highlights.length).toBeGreaterThan(0);
  });
});
