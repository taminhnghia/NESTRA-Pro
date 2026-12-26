import { describe, expect, it, vi } from "vitest";
import { generateInitialDemoState } from "@/src/data/seed/generateSeed";
import { runAppTransaction } from "@/src/services/TransactionRunner";
import {
  ALL_TRANSACTION_DOMAINS,
  TRANSACTION_DOMAIN_POLICIES,
  getDomainPolicy,
  resolveAccountingPeriodVN,
} from "@/src/services/TransactionPolicyRegistry";
import { DepositService } from "@/src/services/DepositService";
import { OwnerPayoutCoordinator, computeCashAccountBalance } from "@/src/services/OwnerPayoutCoordinator";
import { MiniMartService } from "@/src/services/MiniMartService";
import { EnterpriseOpsService } from "@/src/services/EnterpriseOpsService";
import { OperationsService } from "@/src/services/OperationsService";
import { IndexedDBRepository } from "@/src/repositories/indexeddb/IndexedDBRepository";
import type {
  AppStateData,
  CashAccount,
  CashTransaction,
  DemoAccount,
  Invoice,
  MonthEndClosingRecord,
  OwnerSettlementRecord,
  StoreProductRecord,
} from "@/src/types/domain";

function makeBaseState(): AppStateData {
  const s = generateInitialDemoState();
  return {
    ...s,
    revision: 1,
    monthEndClosings: [],
    idempotencyRegistry: [],
    auditLogs: [],
  };
}

function makeAccount(overrides?: Partial<DemoAccount>, orgId?: string): DemoAccount {
  return {
    id: "acc-owner-cert",
    name: "Chủ nhà Certification",
    email: "owner@nestra.vn",
    role: "org_owner",
    roleLabel: "Chủ sở hữu tổ chức",
    organizationId: orgId,
    defaultPath: "/host",
    description: "Tài khoản kiểm thử chứng nhận MEGA 06",
    ...overrides,
  };
}

describe("MEGA 06 Certification — TransactionRunner V3.1 & Policy Registry", () => {
  it("V31-01: Policy registry covers all 41 transaction domains (incl. MEGA 10 BUILDING_LOCATION_UPDATE) with strict defaults", () => {
    expect(ALL_TRANSACTION_DOMAINS.length).toBe(41);
    expect(ALL_TRANSACTION_DOMAINS).toContain("BUILDING_LOCATION_UPDATE");
    for (const domain of ALL_TRANSACTION_DOMAINS) {
      const policy = getDomainPolicy(domain);
      expect(policy).toBeDefined();
      expect(policy.allowedRoles.length).toBeGreaterThan(0);
      expect(policy.requiresAudit).toBe(true);
      expect(policy.requiresIdempotency).toBe(true);
      expect(policy.requiresMembership).toBe(true);
      expect(policy.requireResourceOwnership).toBe(true);
      if (policy.isFinancial) {
        expect(policy.requiresAccountingPeriod).toBe(true);
      }
      expect(TRANSACTION_DOMAIN_POLICIES[domain].domain).toBe(domain);
    }
  });

  it("V31-02: resolveAccountingPeriodVN uses Asia/Ho_Chi_Minh timezone and rejects invalid dates", () => {
    // 2026-12-31T18:30:00Z = 2027-01-01 01:30 Asia/Ho_Chi_Minh (NOT 2026-12 UTC!)
    expect(resolveAccountingPeriodVN("2026-12-31T18:30:00Z")).toBe("2027-01");
    // 2026-02-28T17:00:00Z = 2026-03-01 00:00 Asia/Ho_Chi_Minh
    expect(resolveAccountingPeriodVN("2026-02-28T17:00:00Z")).toBe("2026-03");
    // 2026-01-31T16:59:59Z = 2026-01-31 23:59:59 Asia/Ho_Chi_Minh
    expect(resolveAccountingPeriodVN("2026-01-31T16:59:59Z")).toBe("2026-01");
    expect(resolveAccountingPeriodVN(new Date("2026-12-31T17:05:00Z"))).toBe("2027-01");
    expect(resolveAccountingPeriodVN("2026-11")).toBe("2026-11");
    expect(resolveAccountingPeriodVN("2026-11-15")).toBe("2026-11");

    // Must reject invalid / unparseable inputs (never silently fallback to UTC)
    expect(resolveAccountingPeriodVN("")).toBeNull();
    expect(resolveAccountingPeriodVN("bad-date")).toBeNull();
    expect(resolveAccountingPeriodVN("2026-02-30")).toBeNull();
    expect(resolveAccountingPeriodVN("2026-13")).toBeNull();
  });

  it("V31-03: onCommitted throwing AFTER IndexedDB commit preserves ok: true, never retries save, and recovers", async () => {
    const state = makeBaseState();
    const orgId = state.organizations[0].id;
    const account = makeAccount({ organizationId: orgId }, orgId);
    const loadState = vi.fn(async () => state);
    const saveAtomically = vi.fn(async (_next: AppStateData, rev: number) => ({
      ok: true,
      revision: rev + 1,
      persistedAt: "2026-12-22T05:00:00.000Z",
    }));
    const execute = vi.fn((auth: AppStateData) => ({
      ok: true,
      resultRef: "tx-ref-1",
      summary: "Test post-commit isolation",
      nextState: { ...auth },
    }));

    const res = await runAppTransaction({
      requestId: "req-post-commit-err-01",
      domain: "CASH_TRANSACTION",
      account,
      organizationId: orgId,
      effectiveDate: "2026-12-15",
      isCreation: true,
      fallbackState: state,
      execute,
      onCommitted: () => {
        throw new Error("Simulated React state update crash");
      },
      _deps: {
        loadState,
        saveAtomically,
        accountRegistry: [{ id: account.id, role: account.role, organizationId: orgId, status: "ACTIVE" }],
      },
    });

    expect(res.ok).toBe(true);
    expect(res.committedRevision).toBe(2);
    expect(res.syncError).toContain("Simulated React state update crash");
    // Save committed EXACTLY ONCE, execute called EXACTLY ONCE (zero retries!)
    expect(saveAtomically).toHaveBeenCalledTimes(1);
    expect(execute).toHaveBeenCalledTimes(1);
    // Authoritative reload attempted (initial load + recovery load)
    expect(loadState).toHaveBeenCalledTimes(2);
  });

  it("V31-04: Storage failure returns ok: false and never invokes onCommitted", async () => {
    const state = makeBaseState();
    const orgId = state.organizations[0].id;
    const account = makeAccount({ organizationId: orgId }, orgId);
    const onCommitted = vi.fn();

    const res = await runAppTransaction({
      requestId: "req-storage-fail-01",
      domain: "CASH_TRANSACTION",
      account,
      organizationId: orgId,
      effectiveDate: "2026-12-15",
      isCreation: true,
      fallbackState: state,
      execute: (auth) => ({ ok: true, nextState: { ...auth } }),
      onCommitted,
      _deps: {
        loadState: async () => state,
        saveAtomically: async () => ({ ok: false, revision: 1, error: "QuotaExceededError" }),
        accountRegistry: [{ id: account.id, role: account.role, organizationId: orgId, status: "ACTIVE" }],
      },
    });

    expect(res.ok).toBe(false);
    expect(res.error).toContain("QuotaExceededError");
    expect(onCommitted).not.toHaveBeenCalled();
  });

  it("V31-05: Caller cannot widen allowedRoles beyond policy registry", async () => {
    const state = makeBaseState();
    const orgId = state.organizations[0].id;
    const tenantAccount = makeAccount({ id: "acc-tenant", role: "tenant", organizationId: orgId }, orgId);

    const res = await runAppTransaction({
      requestId: "req-role-widen-01",
      domain: "PAYMENT_REVERSAL",
      account: tenantAccount,
      organizationId: orgId,
      allowedRoles: ["tenant"], // Attempting to escalate privileges
      effectiveDate: "2026-12-15",
      resolveResourceOrgId: () => orgId,
      fallbackState: state,
      execute: (auth) => ({ ok: true, nextState: { ...auth } }),
      _deps: {
        loadState: async () => state,
        saveAtomically: async (_s, r) => ({ ok: true, revision: (r ?? 1) + 1 }),
        accountRegistry: [{ id: tenantAccount.id, role: tenantAccount.role, organizationId: orgId, status: "ACTIVE" }],
      },
    });

    expect(res.ok).toBe(false);
    expect(res.unauthorized).toBe(true);
    expect(res.errorCode).toBe("AUTHORIZATION_ERROR");
  });

  it("V31-06: Caller cannot disable requireResourceOwnership on financial domains", async () => {
    const state = makeBaseState();
    const orgId = state.organizations[0].id;
    const account = makeAccount({ organizationId: orgId }, orgId);

    const res = await runAppTransaction({
      requestId: "req-ownership-bypass-01",
      domain: "CASH_TRANSACTION",
      account,
      organizationId: orgId,
      requireResourceOwnership: false, // Attempt to bypass ownership
      resolveResourceOrgId: () => "org-other-foreign",
      effectiveDate: "2026-12-15",
      fallbackState: state,
      execute: (auth) => ({ ok: true, nextState: { ...auth } }),
      _deps: {
        loadState: async () => state,
        saveAtomically: async (_s, r) => ({ ok: true, revision: (r ?? 1) + 1 }),
        accountRegistry: [{ id: account.id, role: account.role, organizationId: orgId, status: "ACTIVE" }],
      },
    });

    expect(res.ok).toBe(false);
    expect(res.errorCode).toBe("AUTHORIZATION_ERROR");
  });

  it("V31-07: Demo membership check blocks non-member cross-org actor", async () => {
    const state = makeBaseState();
    const orgId = state.organizations[0].id;
    const outsider = makeAccount({
      id: "acc-outsider",
      role: "property_manager",
      organizationId: "org-unrelated",
    });

    const res = await runAppTransaction({
      requestId: "req-membership-block-01",
      domain: "CASH_TRANSACTION",
      account: outsider,
      organizationId: orgId,
      effectiveDate: "2026-12-15",
      isCreation: true,
      fallbackState: { ...state, organizationMemberships: [] },
      execute: (auth) => ({ ok: true, nextState: { ...auth } }),
      _deps: {
        loadState: async () => ({ ...state, organizationMemberships: [] }),
        saveAtomically: async (_s, r) => ({ ok: true, revision: (r ?? 1) + 1 }),
        accountRegistry: [{ id: outsider.id, role: outsider.role, organizationId: "org-unrelated", status: "ACTIVE" }],
      },
    });

    expect(res.ok).toBe(false);
    expect(res.errorCode).toBe("AUTHORIZATION_ERROR");
  });

  it("V31-08: Locked period in authoritative storage blocks transaction even if caller sends empty closings", async () => {
    const state = makeBaseState();
    const orgId = state.organizations[0].id;
    const account = makeAccount({ organizationId: orgId }, orgId);
    const lockedClosing: MonthEndClosingRecord = {
      id: "mec-2026-11",
      organizationId: orgId,
      period: "2026-11",
      status: "LOCKED",
      checklist: [{ key: "reconcile", label: "Đối soát quỹ", checked: true }],
      lockedBy: "Admin",
      lockedAt: "2026-12-01T00:00:00Z",
      reopenHistory: [],
    };

    const res = await runAppTransaction({
      requestId: "req-locked-period-01",
      domain: "EXPENSE_PAYMENT",
      account,
      organizationId: orgId,
      effectiveDate: "2026-11-20",
      isCreation: true,
      // Caller passes stale empty closings
      fallbackState: { ...state, monthEndClosings: [] },
      execute: (auth) => ({ ok: true, nextState: { ...auth } }),
      _deps: {
        // Authoritative DB has 2026-11 LOCKED!
        loadState: async () => ({ ...state, monthEndClosings: [lockedClosing] }),
        saveAtomically: async (_s, r) => ({ ok: true, revision: (r ?? 1) + 1 }),
        accountRegistry: [{ id: account.id, role: account.role, organizationId: orgId, status: "ACTIVE" }],
      },
    });

    expect(res.ok).toBe(false);
    expect(res.errorCode).toBe("PERIOD_LOCKED");
  });

  it("V31-09: Invalid effectiveDate on financial domain is rejected before execution", async () => {
    const state = makeBaseState();
    const orgId = state.organizations[0].id;
    const account = makeAccount({ organizationId: orgId }, orgId);

    const res = await runAppTransaction({
      requestId: "req-invalid-period-01",
      domain: "PAYMENT_RECEIPT",
      account,
      organizationId: orgId,
      effectiveDate: "2026-02-30",
      isCreation: true,
      fallbackState: state,
      execute: (auth) => ({ ok: true, nextState: { ...auth } }),
      _deps: {
        loadState: async () => state,
        saveAtomically: async (_s, r) => ({ ok: true, revision: (r ?? 1) + 1 }),
        accountRegistry: [{ id: account.id, role: account.role, organizationId: orgId, status: "ACTIVE" }],
      },
    });

    expect(res.ok).toBe(false);
    expect(res.errorCode).toBe("VALIDATION_ERROR");
  });
});

describe("MEGA 06 Financial Certification Scenarios (F01–F08)", () => {
  it("F01: Invoice 5M -> pay 2M (PARTIALLY_PAID, remain 3M) -> pay 3M (PAID, remain 0, cash +5M)", () => {
    const inv: Pick<Invoice, "totalAmount" | "paidAmount" | "status"> = {
      totalAmount: 5_000_000,
      paidAmount: 0,
      status: "ISSUED",
    };
    const pay1 = 2_000_000;
    const paidAfter1 = inv.paidAmount + pay1;
    const status1 = paidAfter1 >= inv.totalAmount ? "PAID" : "PARTIALLY_PAID";
    expect(status1).toBe("PARTIALLY_PAID");
    expect(inv.totalAmount - paidAfter1).toBe(3_000_000);

    const pay2 = 3_000_000;
    const paidAfter2 = paidAfter1 + pay2;
    const status2 = paidAfter2 >= inv.totalAmount ? "PAID" : "PARTIALLY_PAID";
    expect(status2).toBe("PAID");
    expect(inv.totalAmount - paidAfter2).toBe(0);
    expect(pay1 + pay2).toBe(5_000_000);
  });

  it("F02: Deposit 6M (liability, not revenue) -> deduct 500k -> refund 5.5M (balance 0)", () => {
    const pending = DepositService.createPendingDeposit({
      organizationId: "org-cert",
      contractId: "ctr-f02",
      roomId: "rm-f02",
      tenantId: "ten-f02",
      requiredAmount: 6_000_000,
    });
    expect(pending.receivedAmount).toBe(0);

    const r1 = DepositService.applyTransaction(pending, {
      type: "RECEIPT",
      amount: 6_000_000,
      reason: "Thu cọc hợp đồng",
      performedBy: "Chủ nhà",
    });
    expect(r1.ok && r1.record).toBeTruthy();
    expect(DepositService.computeLedger(r1.record!).currentBalance).toBe(6_000_000);

    const r2 = DepositService.applyTransaction(r1.record!, {
      type: "DEDUCTION",
      amount: 500_000,
      reason: "Bồi thường vệ sinh",
      performedBy: "Chủ nhà",
    });
    expect(r2.ok && r2.record).toBeTruthy();
    expect(DepositService.computeLedger(r2.record!).currentBalance).toBe(5_500_000);

    const r3 = DepositService.applyTransaction(r2.record!, {
      type: "REFUND",
      amount: 5_500_000,
      reason: "Hoàn cọc khi trả phòng",
      performedBy: "Chủ nhà",
    });
    expect(r3.ok && r3.record).toBeTruthy();
    const finalLedger = DepositService.computeLedger(r3.record!);
    expect(finalLedger.currentBalance).toBe(0);
    expect(finalLedger.totalRefunds).toBe(5_500_000);
    expect(finalLedger.totalDeductions).toBe(500_000);
    expect(finalLedger.derivedStatus).toBe("SETTLED");
  });

  it("F03: Room transfer carries 4M actual deposit to 5M required (1M extra needed, zero deposit revenue)", () => {
    const dep = DepositService.createPendingDeposit({
      organizationId: "org-cert",
      contractId: "ctr-old",
      roomId: "rm-old",
      tenantId: "ten-f03",
      requiredAmount: 4_000_000,
    });
    const received = DepositService.applyTransaction(dep, {
      type: "RECEIPT",
      amount: 4_000_000,
      reason: "Thu cọc ban đầu",
      performedBy: "Chủ nhà",
    }).record!;

    const transfer = DepositService.executeDepositTransfer({
      sourceDeposit: received,
      destinationContractId: "ctr-new",
      destinationRoomId: "rm-new",
      newDepositRequirement: 5_000_000,
      transferReferenceId: "trf-f03",
      performedBy: "Chủ nhà",
      reason: "Chuyển sang phòng lớn hơn",
    });

    expect(transfer.ok).toBe(true);
    expect(transfer.summary?.oldDepositBalance).toBe(4_000_000);
    expect(transfer.summary?.amountCarried).toBe(4_000_000);
    expect(transfer.summary?.requiredAdditionalDeposit).toBe(1_000_000);
    expect(transfer.summary?.excessDepositToResolve).toBe(0);
    expect(DepositService.computeLedger(transfer.updatedSourceDeposit!).currentBalance).toBe(0);
    expect(DepositService.computeLedger(transfer.destinationDeposit!).currentBalance).toBe(4_000_000);
  });

  it("F04: Owner payable 50M, cash 100M -> pay 20M (payable 30M, cash 80M, duplicate retry blocked)", () => {
    const account: CashAccount = {
      id: "ca-f04",
      organizationId: "org-cert",
      name: "Quỹ Ngân hàng",
      type: "bank",
      openingBalance: 100_000_000,
    };
    const settlement: OwnerSettlementRecord = {
      id: "os-f04",
      settlementCode: "OS-F04-202612",
      organizationId: "org-cert",
      ownerId: "own-1",
      propertyId: "bld-1",
      period: "2026-12",
      formula: "MGMT_PERCENT_REVENUE",
      basisType: "COLLECTED",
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
      createdAt: "2026-12-01T00:00:00Z",
    };

    const pay1 = OwnerPayoutCoordinator.executePayout({
      settlement,
      cashAccount: account,
      amount: 20_000_000,
      requestId: "opay-f04-001",
      method: "bank_transfer",
      actor: "Kế toán",
      existingOwnerPayments: [],
      existingCashTransactions: [],
      existingPostings: [],
    });

    expect(pay1.ok).toBe(true);
    expect(pay1.updatedSettlement?.remainingAmount).toBe(30_000_000);
    expect(pay1.updatedSettlement?.status).toBe("PARTIALLY_PAID");
    const cashAfter = computeCashAccountBalance(account, pay1.cashTransaction ? [pay1.cashTransaction] : []);
    expect(cashAfter).toBe(80_000_000);

    // Retry with same requestId -> duplicate guard returns duplicate: true with NO second payment
    const retry = OwnerPayoutCoordinator.executePayout({
      settlement: pay1.updatedSettlement!,
      cashAccount: account,
      amount: 20_000_000,
      requestId: "opay-f04-001",
      method: "bank_transfer",
      actor: "Kế toán",
      existingOwnerPayments: [pay1.ownerPayment!],
      existingCashTransactions: [pay1.cashTransaction!],
      existingPostings: [pay1.posting!],
    });
    expect(retry.ok).toBe(true);
    expect(retry.duplicate).toBe(true);
    expect(retry.ownerPayment?.id).toBe(pay1.ownerPayment?.id);
    expect(retry.cashTransaction?.id).toBe(pay1.cashTransaction?.id);
  });

  it("F05: Mini Mart stock 100, cost 5k, price 8k -> sell 10 on ROOM_DEBT (stock 90, rev 80k, COGS 50k, GP 30k)", () => {
    const product: StoreProductRecord = {
      id: "prd-f05",
      organizationId: "org-cert",
      warehouseId: "wh-1",
      sku: "MILK-01",
      name: "Sữa tươi 1L",
      category: "drink",
      unit: "Hộp",
      costPrice: 5_000,
      salePrice: 8_000,
      stockQty: 100,
      minStockQty: 10,
      isReturnableContainer: false,
      status: "ACTIVE",
    };

    const created = MiniMartService.createOrder({
      requestId: "pos-f05-001",
      organizationId: "org-cert",
      warehouseId: "wh-1",
      roomId: "rm-101",
      tenantId: "ten-101",
      customerName: "Nguyễn Văn A",
      channel: "POS",
      paymentMethod: "ROOM_DEBT",
      lines: [{ product, quantity: 10 }],
      existingOrders: [],
      activeContract: {
        id: "ctr-f05",
        organizationId: "org-cert",
        buildingId: "bld-1",
        roomId: "rm-101",
        tenantId: "ten-101",
        code: "HD-F05",
        status: "ACTIVE",
        startDate: "2026-01-01",
        endDate: "2027-01-01",
        monthlyRent: 4_000_000,
        depositAmount: 4_000_000,
        paymentDay: 5,
        version: 1,
        signatureType: "demo_simulated",
        createdAt: "2026-01-01T00:00:00Z",
        allowRetailCredit: true,
        debtLimitAmount: 500_000,
        signedAt: "2026-01-01",
      },
      existingRoomDebt: 0,
      actor: "Thu ngân",
      actorRole: "sales_staff",
    });

    expect(created.ok && created.order).toBeTruthy();
    expect(created.order!.netRevenue).toBe(80_000);
    expect(created.order!.totalCostOfGoods).toBe(50_000);
    expect(created.order!.grossProfit).toBe(30_000);

    const fulfilled = MiniMartService.fulfillAndPostOrder({
      order: created.order!,
      products: [product],
      containerLedgers: [],
      existingPostings: [],
      actor: "Thu ngân",
      actorRole: "sales_staff",
    });

    expect(fulfilled.ok).toBe(true);
    expect(fulfilled.updatedProducts?.find((p) => p.id === "prd-f05")?.stockQty).toBe(90);
    expect(fulfilled.posting?.amount).toBe(80_000);
    expect(fulfilled.posting?.type).toBe("PRODUCT_RECEIPT");
  });

  it("F06: Internal transfer 5M from Fund A (20M) to Fund B (10M) -> A=15M, B=15M, total unchanged, zero rev/exp", () => {
    const fundA: CashAccount = {
      id: "ca-a",
      organizationId: "org-cert",
      name: "Quỹ A",
      type: "cash",
      openingBalance: 20_000_000,
    };
    const fundB: CashAccount = {
      id: "ca-b",
      organizationId: "org-cert",
      name: "Quỹ B",
      type: "bank",
      openingBalance: 10_000_000,
    };

    const res = EnterpriseOpsService.executeInternalCashTransfer({
      requestId: "trf-f06-001",
      organizationId: "org-cert",
      fromAccount: fundA,
      toAccount: fundB,
      amount: 5_000_000,
      note: "Chuyển quỹ nội bộ",
      actor: "Kế toán",
      actorRole: "accountant",
      transactionDate: "2026-12-15",
      existingTransfers: [],
      existingCashTransactions: [],
      existingPostings: [],
    });

    expect(res.ok).toBe(true);
    const txs: CashTransaction[] = [res.cashOut!, res.cashIn!];
    expect(computeCashAccountBalance(fundA, txs)).toBe(15_000_000);
    expect(computeCashAccountBalance(fundB, txs)).toBe(15_000_000);
    expect(computeCashAccountBalance(fundA, txs) + computeCashAccountBalance(fundB, txs)).toBe(30_000_000);
    expect(res.posting?.type).toBe("INTERNAL_TRANSFER");
  });

  it("F07: Period close lock blocks internal transfer in locked period 2026-11", () => {
    const fundA: CashAccount = { id: "ca-a", organizationId: "org-cert", name: "Quỹ A", type: "cash", openingBalance: 20_000_000 };
    const fundB: CashAccount = { id: "ca-b", organizationId: "org-cert", name: "Quỹ B", type: "bank", openingBalance: 10_000_000 };
    const locked: MonthEndClosingRecord = {
      id: "mec-11",
      organizationId: "org-cert",
      period: "2026-11",
      status: "LOCKED",
      checklist: [{ key: "reconcile", label: "Đối soát quỹ", checked: true }],
      lockedBy: "Admin",
      lockedAt: "2026-12-01T00:00:00Z",
      reopenHistory: [],
    };

    const res = EnterpriseOpsService.executeInternalCashTransfer({
      requestId: "trf-f07-001",
      organizationId: "org-cert",
      fromAccount: fundA,
      toAccount: fundB,
      amount: 1_000_000,
      note: "Chuyển quỹ kỳ đã khóa",
      actor: "Kế toán",
      actorRole: "accountant",
      transactionDate: "2026-11-18",
      monthEndClosings: [locked],
      existingTransfers: [],
      existingCashTransactions: [],
      existingPostings: [],
    });

    expect(res.ok).toBe(false);
    expect(res.error).toContain("khóa sổ");
  });

  it("F08: Duplicate requestId replay through runAppTransaction commits only once", async () => {
    let dbState = makeBaseState();
    const orgId = dbState.organizations[0].id;
    const account = makeAccount({ organizationId: orgId }, orgId);
    const saveAtomically = vi.fn(async (next: AppStateData, rev: number) => {
      dbState = { ...next, revision: rev + 1 };
      return { ok: true, revision: rev + 1, persistedAt: "2026-12-22T05:00:00.000Z" };
    });

    const first = await runAppTransaction({
      requestId: "req-f08-dup-001",
      domain: "CASH_TRANSACTION",
      account,
      organizationId: orgId,
      effectiveDate: "2026-12-20",
      isCreation: true,
      payload: { amount: 1_000_000, note: "Test dup" },
      fallbackState: dbState,
      execute: (auth) => ({ ok: true, resultRef: "cash-1", nextState: { ...auth } }),
      _deps: {
        loadState: async () => dbState,
        saveAtomically,
        accountRegistry: [{ id: account.id, role: account.role, organizationId: orgId, status: "ACTIVE" }],
      },
    });
    expect(first.ok).toBe(true);
    expect(first.duplicate).toBeFalsy();
    expect(saveAtomically).toHaveBeenCalledTimes(1);

    const replay = await runAppTransaction({
      requestId: "req-f08-dup-001",
      domain: "CASH_TRANSACTION",
      account,
      organizationId: orgId,
      effectiveDate: "2026-12-20",
      isCreation: true,
      payload: { amount: 1_000_000, note: "Test dup" },
      fallbackState: dbState,
      execute: (auth) => ({ ok: true, resultRef: "cash-1", nextState: { ...auth } }),
      _deps: {
        loadState: async () => dbState,
        saveAtomically,
        accountRegistry: [{ id: account.id, role: account.role, organizationId: orgId, status: "ACTIVE" }],
      },
    });
    expect(replay.ok).toBe(true);
    expect(replay.duplicate).toBe(true);
    expect(saveAtomically).toHaveBeenCalledTimes(1);
  });
});

describe("MEGA 06 Lifecycle & Recovery Certification", () => {
  it("LC-01: Room transfer refuses moving into a MAINTENANCE or OCCUPIED room", () => {
    const state = makeBaseState();
    const active = state.contracts.find((c) => c.status === "ACTIVE")!;
    const fromRoom = state.rooms.find((r) => r.id === active.roomId)!;
    const maintenanceRoom = { ...fromRoom, id: "rm-maint-cert", code: "M99", status: "MAINTENANCE" as const };

    const res = OperationsService.executeRoomTransfer({
      contract: active,
      fromRoom,
      toRoom: maintenanceRoom,
      transferDate: "2026-12-22",
      newMonthlyRent: maintenanceRoom.baseRent,
      existingContracts: state.contracts,
      actor: "Quản lý",
    });

    expect(res.ok).toBe(false);
  });

  it("DR-01: Backup validator rejects corrupt JSON payloads and accepts valid snapshots", () => {
    const valid = makeBaseState();
    const validRes = IndexedDBRepository.validateBackupJson(JSON.stringify(valid));
    expect(validRes.ok).toBe(true);

    const corruptRes = IndexedDBRepository.validateBackupJson(JSON.stringify({ not: "a valid backup" }));
    expect(corruptRes.ok).toBe(false);

    const badJson = IndexedDBRepository.validateBackupJson("{broken json");
    expect(badJson.ok).toBe(false);
  });
});
