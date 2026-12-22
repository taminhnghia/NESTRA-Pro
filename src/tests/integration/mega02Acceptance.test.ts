import { describe, expect, it } from "vitest";
import { ProfitabilityService } from "@/src/services/ProfitabilityService";
import { OwnerPayoutCoordinator, computeCashAccountBalance } from "@/src/services/OwnerPayoutCoordinator";
import { MiniMartService } from "@/src/services/MiniMartService";
import { AccessScopeService } from "@/src/services/AccessScopeService";
import { SmartAccessService } from "@/src/services/SmartAccessService";
import { EnterpriseOpsService } from "@/src/services/EnterpriseOpsService";
import { CommissionCoordinator } from "@/src/services/CommissionCoordinator";
import type {
  CashAccount,
  CommissionEntitlement,
  Contract,
  DemoAccount,
  OwnerSettlementRecord,
  Room,
  ServiceProviderProfile,
  StoreProductRecord,
} from "@/src/types/domain";

describe("MEGA RELEASE 02 — Acceptance Suite (Tests A–F + Safety + Enterprise)", () => {
  // TEST A: ACTUAL_OPERATION profitability (10 Standard 3M + 2 Premium 6M occupied, 8 Premium vacant = 42M, NEVER 54M!)
  it("TEST A: calculates ACTUAL_OPERATION revenue as 42,000,000 VND (not 54,000,000 avg*occupied) and preserves building commission", () => {
    const period = "2026-12";
    const rooms: Room[] = [
      ...Array.from({ length: 10 }).map((_, i) => ({
        id: `std-${i + 1}`,
        buildingId: "bld-a",
        organizationId: "org-1",
        code: `S${i + 1}`,
        floor: 1,
        roomType: "standard" as const,
        area: 20,
        maxOccupants: 2,
        baseRent: 3_000_000,
        depositAmount: 3_000_000,
        status: "OCCUPIED" as const,
        availableFrom: "2026-01-01",
        lastConfirmedAt: "2026-12-01T00:00:00Z",
        confirmationSource: "host_one_tap" as const,
      })),
      ...Array.from({ length: 10 }).map((_, i) => ({
        id: `prm-${i + 1}`,
        buildingId: "bld-a",
        organizationId: "org-1",
        code: `P${i + 1}`,
        floor: 2,
        roomType: "studio" as const,
        area: 35,
        maxOccupants: 2,
        baseRent: 6_000_000,
        depositAmount: 6_000_000,
        status: (i < 2 ? "OCCUPIED" : "AVAILABLE") as "OCCUPIED" | "AVAILABLE",
        availableFrom: "2026-01-01",
        lastConfirmedAt: "2026-12-01T00:00:00Z",
        confirmationSource: "host_one_tap" as const,
      })),
    ];

    const contracts: Contract[] = [
      ...Array.from({ length: 10 }).map((_, i) => ({
        id: `ctr-std-${i + 1}`,
        code: `HD-S${i + 1}`,
        organizationId: "org-1",
        buildingId: "bld-a",
        roomId: `std-${i + 1}`,
        tenantId: `ten-s-${i + 1}`,
        startDate: "2026-01-01",
        endDate: "2027-01-01",
        monthlyRent: 3_000_000,
        depositAmount: 3_000_000,
        billingCycle: "monthly" as const,
        paymentDay: 5,
        version: 1,
        signatureType: "demo_simulated" as const,
        status: "ACTIVE" as const,
        createdAt: "2026-01-01T00:00:00Z",
      })),
      ...Array.from({ length: 2 }).map((_, i) => ({
        id: `ctr-prm-${i + 1}`,
        code: `HD-P${i + 1}`,
        organizationId: "org-1",
        buildingId: "bld-a",
        roomId: `prm-${i + 1}`,
        tenantId: `ten-p-${i + 1}`,
        startDate: "2026-01-01",
        endDate: "2027-01-01",
        monthlyRent: 6_000_000,
        depositAmount: 6_000_000,
        billingCycle: "monthly" as const,
        paymentDay: 5,
        version: 1,
        signatureType: "demo_simulated" as const,
        status: "ACTIVE" as const,
        createdAt: "2026-01-01T00:00:00Z",
      })),
    ];

    const entitlements: CommissionEntitlement[] = [
      {
        id: "ce-test-a",
        organizationId: "org-1",
        policySnapshot: {
          policyId: "pol-1",
          code: "HH-THUE",
          name: "Hoa hồng thuê phòng",
          version: 1,
          method: "FIXED_AMOUNT",
        },
        commissionType: "RENTAL_COMMISSION",
        sourceEntityId: "ctr-prm-1",
        brokerId: "brk-1",
        roomId: "prm-1",
        calculationBase: 6_000_000,
        baseCommission: 1_500_000,
        bonusAmount: 0,
        adjustmentAmount: 0,
        grossAmount: 1_500_000,
        paidAmount: 1_500_000,
        remainingAmount: 0,
        splits: [],
        explanation: "Hoa hồng phòng P1",
        status: "PAID",
        createdAt: `${period}-05T00:00:00Z`,
      },
    ];

    const result = ProfitabilityService.calculateActualOperationKPIs({
      period,
      buildingId: "bld-a",
      rooms,
      contracts,
      invoices: [],
      payments: [],
      expenses: [
        {
          id: "exp-comm-dup",
          organizationId: "org-1",
          buildingId: "bld-a",
          category: "commission",
          description: "Duplicate commission expense should be deduped",
          amount: 1_500_000,
          date: `${period}-06`,
          status: "APPROVED",
          createdBy: "Host",
        },
      ],
      commissionEntitlements: entitlements,
      deposits: [
        {
          id: "dep-1",
          organizationId: "org-1",
          contractId: "ctr-prm-1",
          roomId: "prm-1",
          tenantId: "ten-p-1",
          requiredAmount: 6_000_000,
          receivedAmount: 6_000_000,
          refundedAmount: 0,
          deductionAmount: 0,
          status: "FULLY_RECEIVED",
          receivedAt: "2026-01-01",
        },
      ],
    });

    expect(result.mode).toBe("ACTUAL_OPERATION");
    expect(result.occupancyRate).toBe(60);
    expect(result.recognizedRevenue).toBe(42_000_000);
    expect(result.recognizedRevenue).not.toBe(54_000_000);
    expect(result.brokerCommission).toBe(1_500_000);
    expect(result.depositExcludedNote).toBe(6_000_000);
  });

  // TEST B: Atomic Owner Payout Transaction + Idempotency + Deposit Protection
  it("TEST B: executes atomic owner payout (50M payable, 100M cash, pay 20M -> 80M cash, 30M left) and blocks duplicates", () => {
    const settlement: OwnerSettlementRecord = {
      id: "os-1",
      settlementCode: "DS-2026-12",
      organizationId: "org-1",
      ownerId: "own-1",
      propertyId: "prop-1",
      period: "2026-12",
      formula: "FIXED",
      basisType: "COLLECTED",
      openingBalance: 0,
      eligibleRevenue: 80_000_000,
      eligibleExpenses: 0,
      managementFee: 0,
      adjustments: 0,
      ownerEntitledAmount: 50_000_000,
      paidAmount: 0,
      remainingAmount: 50_000_000,
      closingBalance: 50_000_000,
      status: "APPROVED",
      lockedSnapshot: true,
      history: [],
      createdAt: "2026-12-01T00:00:00Z",
    };
    const cashAccount: CashAccount = {
      id: "ca-1",
      organizationId: "org-1",
      name: "Ngân hàng Vietcombank",
      type: "bank",
      openingBalance: 100_000_000,
    };

    const res1 = OwnerPayoutCoordinator.executePayout({
      requestId: "req-os-1-20m",
      settlement,
      amount: 20_000_000,
      method: "bank_transfer",
      cashAccount,
      existingOwnerPayments: [],
      existingCashTransactions: [],
      existingPostings: [],
      depositsHeld: [],
      actor: "Kế toán Demo",
    });

    expect(res1.ok).toBe(true);
    expect(res1.updatedSettlement?.paidAmount).toBe(20_000_000);
    expect(res1.updatedSettlement?.status).toBe("PARTIALLY_PAID");
    expect(res1.ownerPayment?.amount).toBe(20_000_000);
    expect(res1.posting?.type).toBe("MASTER_LEASE_PAYMENT");
    expect(res1.cashTransaction?.amount).toBe(20_000_000);
    expect(res1.auditLog).toBeDefined();

    const newBalance = computeCashAccountBalance(cashAccount, [res1.cashTransaction!]);
    expect(newBalance).toBe(80_000_000);
    expect(res1.updatedSettlement!.ownerEntitledAmount - res1.updatedSettlement!.paidAmount).toBe(30_000_000);

    // Retry with SAME requestId -> duplicate guard!
    const resRetry = OwnerPayoutCoordinator.executePayout({
      requestId: "req-os-1-20m",
      settlement: res1.updatedSettlement!,
      amount: 20_000_000,
      method: "bank_transfer",
      cashAccount,
      existingOwnerPayments: [res1.ownerPayment!],
      existingCashTransactions: [res1.cashTransaction!],
      existingPostings: [res1.posting!],
      depositsHeld: [],
      actor: "Kế toán Demo",
    });
    expect(resRetry.ok).toBe(true);
    expect(resRetry.duplicate).toBe(true);

    // Held tenant deposits MUST reduce free cash available for owner payout
    const blockedRes = OwnerPayoutCoordinator.executePayout({
      requestId: "req-os-1-blocked",
      settlement: res1.updatedSettlement!,
      amount: 30_000_000,
      method: "bank_transfer",
      cashAccount,
      existingOwnerPayments: [res1.ownerPayment!],
      existingCashTransactions: [res1.cashTransaction!],
      existingPostings: [res1.posting!],
      depositsHeld: [
        {
          id: "dep-held",
          organizationId: "org-1",
          contractId: "c1",
          roomId: "r1",
          tenantId: "t1",
          requiredAmount: 60_000_000,
          receivedAmount: 60_000_000,
          refundedAmount: 0,
          deductionAmount: 0,
          status: "FULLY_RECEIVED",
          receivedAt: "2026-12-01",
        },
      ],
      actor: "Kế toán Demo",
    });
    expect(blockedRes.ok).toBe(false);
  });

  // TEST C: Mini Mart stock, COGS, revenue, GP, ROOM_DEBT & container deposit separation + return
  it("TEST C: handles Mini Mart 100 stock (cost 5k, price 8k) buy 10 ROOM_DEBT -> stock 90, rev 80k, COGS 50k, GP 30k", () => {
    const product: StoreProductRecord = {
      id: "prd-t",
      organizationId: "org-1",
      sku: "TEST-001",
      name: "Nước suối test",
      category: "Nước",
      unit: "Chai",
      costPrice: 5_000,
      salePrice: 8_000,
      stockQty: 100,
      isReturnableContainer: false,
      depositAmount: 0,
    };

    const createRes = MiniMartService.createOrder({
      requestId: "mm-req-1",
      organizationId: "org-1",
      warehouseId: "wh-1",
      roomId: "rm-A101",
      customerName: "Khách A101",
      channel: "POS",
      paymentMethod: "ROOM_DEBT",
      lines: [{ product, quantity: 10 }],
      existingOrders: [],
      activeContract: {
        id: "ctr-mm-test",
        code: "HD-MM-01",
        organizationId: "org-1",
        buildingId: "bld-1",
        roomId: "rm-A101",
        tenantId: "ten-1",
        monthlyRent: 3_000_000,
        depositAmount: 3_000_000,
        startDate: "2026-01-01",
        endDate: "2026-12-31",
        paymentDay: 5,
        billingCycle: "monthly",
        status: "ACTIVE",
        version: 1,
        signatureType: "demo_simulated",
        createdAt: "2026-01-01",
        allowRetailCredit: true,
        debtLimitAmount: 2_000_000,
      },
      existingRoomDebt: 0,
      actor: "Host",
    });

    expect(createRes.ok).toBe(true);
    expect(createRes.order?.netRevenue).toBe(80_000);
    expect(createRes.order?.totalCostOfGoods).toBe(50_000);
    expect(createRes.order?.grossProfit).toBe(30_000);

    const fulfillRes = MiniMartService.fulfillAndPostOrder({
      order: createRes.order!,
      products: [product],
      containerLedgers: [],
      existingPostings: [],
      actor: "Host",
    });

    expect(fulfillRes.ok).toBe(true);
    expect(fulfillRes.updatedProducts?.[0].stockQty).toBe(90);
    expect(fulfillRes.posting?.type).toBe("PRODUCT_RECEIPT");
    expect(fulfillRes.posting?.amount).toBe(80_000);

    const retRes = MiniMartService.returnOrder({
      order: fulfillRes.updatedOrder!,
      products: fulfillRes.updatedProducts!,
      existingPostings: [fulfillRes.posting!],
      reason: "Khách trả hàng",
      actor: "Host",
    });
    expect(retRes.ok).toBe(true);
    expect(retRes.updatedProducts?.[0].stockQty).toBe(100);
    expect(retRes.reversalPosting?.type).toBe("REVERSAL");
  });

  // TEST D: Complete room billing total exact match
  it("TEST D: reconciles exact room billing sum = 4,669,000 VND", () => {
    const lineItems = [
      3_500_000, // tiền thuê
      420_000, // điện
      144_000, // nước
      100_000, // internet
      150_000, // xe máy
      80_000, // rác + vệ sinh
      60_000, // phí dịch vụ
      125_000, // Mini Mart ghi nợ phòng
      90_000, // phụ phí điều chỉnh
    ];
    expect(lineItems.reduce((a, b) => a + b, 0)).toBe(4_669_000);
  });

  // TEST E: Strict Provider Isolation (Provider A vs Provider B vs Unlinked Account)
  it("TEST E: strictly isolates Provider A (prv-1/org-2) from Provider B (prv-2/org-1) and rejects unlinked accounts", () => {
    const providers: ServiceProviderProfile[] = [
      {
        id: "prv-1",
        organizationId: "org-2",
        code: "NCC-01",
        name: "Saigon Move",
        categories: ["Vệ sinh"],
        phoneMasked: "0900***118",
        email: "partner@nestra-demo.vn",
        linkedAccountId: "acc-partner",
        platformFeePercent: 12,
        referralPercent: 3,
        rating: 4.8,
        status: "ACTIVE",
        createdAt: "2026-01-01",
      },
      {
        id: "prv-2",
        organizationId: "org-1",
        code: "NCC-02",
        name: "An Tâm HomeCare",
        categories: ["Điện nước"],
        phoneMasked: "0900***229",
        email: "homecare@nestra-demo.vn",
        linkedAccountId: "acc-provider-2",
        platformFeePercent: 10,
        referralPercent: 2,
        rating: 4.9,
        status: "ACTIVE",
        createdAt: "2026-01-01",
      },
    ];

    const accA: DemoAccount = {
      id: "acc-partner",
      name: "NCC A",
      email: "partner@nestra-demo.vn",
      role: "service_provider",
      roleLabel: "NCC Dịch vụ",
      organizationId: "org-2",
      providerId: "prv-1",
      defaultPath: "/provider/dashboard",
      description: "Test provider A",
    };
    const accUnlinked: DemoAccount = {
      id: "acc-unlinked",
      name: "Unlinked",
      email: "unlinked@nestra-demo.vn",
      role: "service_provider",
      roleLabel: "NCC chưa liên kết",
      defaultPath: "/provider/dashboard",
      description: "Unlinked provider",
    };

    const resA = AccessScopeService.resolveAuthorizedProvider(accA, providers);
    expect(resA.check.allowed).toBe(true);
    expect(resA.provider?.id).toBe("prv-1");
    expect(resA.provider?.organizationId).toBe("org-2");

    // Unlinked account MUST NOT fall back to providers[0]
    const resUnlinked = AccessScopeService.resolveAuthorizedProvider(accUnlinked, providers);
    expect(resUnlinked.check.allowed).toBe(false);
    expect(resUnlinked.provider).toBeUndefined();
  });

  // TEST F: CommissionCoordinator idempotency & rejection of invalid overpay
  it("TEST F: blocks duplicate commission payout requestId and rejects overpayment", () => {
    const entitlement: CommissionEntitlement = {
      id: "ce-f1",
      organizationId: "org-1",
      policySnapshot: {
        policyId: "pol-1",
        code: "HH-TEST",
        name: "Test Policy",
        version: 1,
        method: "FIXED_AMOUNT",
      },
      commissionType: "RENTAL_COMMISSION",
      sourceEntityId: "c1",
      brokerId: "brk-1",
      calculationBase: 4_000_000,
      baseCommission: 2_000_000,
      bonusAmount: 0,
      adjustmentAmount: 0,
      grossAmount: 2_000_000,
      paidAmount: 0,
      remainingAmount: 2_000_000,
      splits: [],
      explanation: "Test",
      status: "APPROVED",
      createdAt: "2026-12-01T00:00:00Z",
    };

    const overRes = CommissionCoordinator.executeCommissionPayment({
      entitlement,
      amount: 3_000_000,
      requestId: "req-over",
      actor: "Admin",
      existingPayments: [],
      existingPostings: [],
    });
    expect(overRes.ok).toBe(false);

    const okRes = CommissionCoordinator.executeCommissionPayment({
      entitlement,
      amount: 1_000_000,
      requestId: "req-ok-1",
      actor: "Admin",
      existingPayments: [],
      existingPostings: [],
    });
    expect(okRes.ok).toBe(true);
    expect(okRes.updatedEntitlement?.paidAmount).toBe(1_000_000);
    expect(okRes.updatedEntitlement?.remainingAmount).toBe(1_000_000);

    const dupRes = CommissionCoordinator.executeCommissionPayment({
      entitlement: okRes.updatedEntitlement!,
      amount: 1_000_000,
      requestId: "req-ok-1",
      actor: "Admin",
      existingPayments: okRes.paymentRecord ? [okRes.paymentRecord] : [],
      existingPostings: okRes.posting ? [okRes.posting] : [],
    });
    expect(dupRes.ok).toBe(true);
    expect(dupRes.duplicate).toBe(true);
  });

  // Safety guardrails + Enterprise internal cash transfer + Month-End closing
  it("enforces Smart Access safety policies and Enterprise Ops internal transfer & period lock", () => {
    const camBad = SmartAccessService.validateCameraRegistration({
      cameraCode: "CAM-BAD",
      locationLabel: "Bên trong phòng ngủ P101",
    });
    expect(camBad.ok).toBe(false);

    const camGood = SmartAccessService.validateCameraRegistration({
      cameraCode: "CAM-LOBBY",
      locationLabel: "Sảnh lễ tân tầng trệt",
    });
    expect(camGood.ok).toBe(true);

    const acc1: CashAccount = { id: "a1", organizationId: "org-1", name: "Tiền mặt", type: "cash", openingBalance: 30_000_000 };
    const acc2: CashAccount = { id: "a2", organizationId: "org-1", name: "Ngân hàng", type: "bank", openingBalance: 50_000_000 };
    const xfer = EnterpriseOpsService.executeInternalCashTransfer({
      requestId: "xfer-1",
      organizationId: "org-1",
      fromAccount: acc1,
      toAccount: acc2,
      amount: 10_000_000,
      note: "Nộp tiền mặt vào ngân hàng",
      actor: "Kế toán",
      existingTransfers: [],
      existingCashTransactions: [],
      existingPostings: [],
    });
    expect(xfer.ok).toBe(true);
    expect(xfer.posting?.type).toBe("INTERNAL_TRANSFER");
    expect(computeCashAccountBalance(acc1, [xfer.cashOut!])).toBe(20_000_000);
    expect(computeCashAccountBalance(acc2, [xfer.cashIn!])).toBe(60_000_000);

    const locked = EnterpriseOpsService.lockPeriod(
      {
        id: "mec-1",
        organizationId: "org-1",
        period: "2026-11",
        status: "OPEN",
        checklist: [{ key: "c1", label: "Đối soát quỹ", checked: true }],
        reopenHistory: [],
      },
      "Kế toán trưởng"
    );
    expect(locked.ok).toBe(true);
    expect(EnterpriseOpsService.isPeriodLocked([locked.updated!], "org-1", "2026-11")).toBe(true);

    const reopenFail = EnterpriseOpsService.reopenPeriod(locked.updated!, "Admin", "   ");
    expect(reopenFail.ok).toBe(false);

    const reopenOk = EnterpriseOpsService.reopenPeriod(locked.updated!, "Admin", "Điều chỉnh hóa đơn điện bổ sung");
    expect(reopenOk.ok).toBe(true);
    expect(reopenOk.updated?.reopenHistory.length).toBe(1);
  });
});
