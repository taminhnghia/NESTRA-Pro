import { describe, expect, it } from "vitest";
import { generateInitialDemoState } from "@/src/data/seed/generateSeed";
import { buildMasterDemoV2State } from "@/src/data/seed/masterDemoV2";
import { migrateStateToV20, SCHEMA_VERSION } from "@/src/repositories/indexeddb/IndexedDBRepository";
import { previewImportJson, recordWebhookDryRun } from "@/src/repositories/adapters";
import { AccessScopeService } from "@/src/services/AccessScopeService";
import { OwnerSettlementService } from "@/src/services/OwnerSettlementService";
import { ProfitabilityService } from "@/src/services/ProfitabilityService";
import {
  BusinessCopilotService,
  EnterpriseService,
  FeatureEntitlementService,
  ServiceBookingEngine,
} from "@/src/services/V2PlatformServices";
import type { DemoAccount, OwnerSettlementFormula } from "@/src/types/domain";

describe("NESTRA PRO V2.0.0 — Unit Verification Suite", () => {
  it("Phase 0: AccessScopeService strictly blocks unlinked Owner & Broker accounts (NO fallback)", () => {
    const state = generateInitialDemoState();
    const unlinkedOwnerAcc: DemoAccount = {
      id: "acc-unlinked-own",
      name: "Unlinked Owner",
      email: "unlinked@nestra.vn",
      role: "property_owner",
      roleLabel: "Chủ sở hữu",
      description: "Test unlinked owner account",
      defaultPath: "/owner/dashboard",
      organizationId: "org-1",
    };
    const ownRes = AccessScopeService.resolveAuthorizedOwner(unlinkedOwnerAcc, state.propertyOwners || []);
    expect(ownRes.owner).toBeUndefined();
    expect(ownRes.check.allowed).toBe(false);
    expect(ownRes.check.code).toBe("MISSING_OWNER_LINK");

    const unlinkedBrokerAcc: DemoAccount = {
      id: "acc-unlinked-brk",
      name: "Unlinked Broker",
      email: "unlinked-brk@nestra.vn",
      role: "broker",
      roleLabel: "Môi giới",
      description: "Test unlinked broker account",
      defaultPath: "/broker/dashboard",
      organizationId: "org-1",
    };
    const brkRes = AccessScopeService.resolveAuthorizedBroker(unlinkedBrokerAcc, state.brokers || []);
    expect(brkRes.broker).toBeUndefined();
    expect(brkRes.check.allowed).toBe(false);
    expect(brkRes.check.code).toBe("MISSING_BROKER_LINK");
  });

  it("Phase 1: OwnerSettlementService computes all 7 formulas & enforces snapshot lock", () => {
    const formulas: OwnerSettlementFormula[] = [
      "FIXED",
      "PERCENT_REVENUE",
      "PERCENT_PROFIT",
      "MGMT_FIXED",
      "MGMT_PERCENT_REVENUE",
      "MIN_GUARANTEE",
      "HYBRID",
    ];
    for (const formula of formulas) {
      const calc = OwnerSettlementService.calculate({
        formula,
        basisType: "COLLECTED",
        openingBalance: 0,
        eligibleRevenue: 50_000_000,
        eligibleExpenses: 10_000_000,
        fixedAmount: 20_000_000,
        ownerPercent: 70,
        managementFixedFee: 4_000_000,
        managementPercent: 10,
        minimumGuarantee: 30_000_000,
      });
      expect(calc.ownerEntitledAmount).toBeGreaterThanOrEqual(0);
      expect(calc.closingBalance).toBe(calc.ownerEntitledAmount);
    }

    const created = OwnerSettlementService.createSettlement({
      organizationId: "org-1",
      ownerId: "own-1",
      propertyId: "prop-1",
      period: "2026-12",
      formula: "PERCENT_PROFIT",
      basisType: "COLLECTED",
      openingBalance: 0,
      eligibleRevenue: 50_000_000,
      eligibleExpenses: 10_000_000,
      ownerPercent: 70,
      actor: "Host Test",
    });
    expect(created.ownerEntitledAmount).toBe(28_000_000);

    const locked = OwnerSettlementService.approveAndLock(created, "Accountant");
    expect(locked.ok).toBe(true);
    expect(locked.updated?.lockedSnapshot).toBe(true);

    const blockedEdit = OwnerSettlementService.updateDraft(
      locked.updated!,
      { eligibleRevenue: 99_000_000 },
      "Host Test"
    );
    expect(blockedEdit.ok).toBe(false);
  });

  it("Phase 1: ProfitabilityService cost allocation preserves exact sum without rounding drift", () => {
    const out = ProfitabilityService.allocateSharedCost(10_000_000, "ROOMS", [
      { id: "b1", weight: 1 },
      { id: "b2", weight: 1 },
      { id: "b3", weight: 1 },
    ]);
    const total = out.reduce((s, x) => s + x.allocatedAmount, 0);
    expect(total).toBe(10_000_000);
  });

  it("Phase 3: BusinessCopilotService answers locally scoped to organizationId with citation", () => {
    const state = generateInitialDemoState();
    const ans = BusinessCopilotService.answer("Tháng này lời bao nhiêu?", state, "org-1");
    expect(ans.provider).toBe("LOCAL_RULE_BASED");
    expect(ans.source.length).toBeGreaterThan(0);
    expect(ans.formula.length).toBeGreaterThan(0);
  });

  it("Phase 4: SaaS quota blocks over-limit creation & computes live MRR/ARR from state", () => {
    const freeCheck = FeatureEntitlementService.checkQuota(
      {
        id: "s1",
        organizationId: "org-1",
        planId: "FREE",
        billingCycle: "MONTHLY",
        status: "ACTIVE",
        startedAt: "2026-01-01",
        currentPeriodEnd: "2026-02-01",
        monthlyRecurringAmount: 0,
        paymentProvider: "SIMULATION",
        aiCallsUsedThisMonth: 0,
        history: [],
      },
      "PROPERTIES",
      2
    );
    expect(freeCheck.allowed).toBe(false);

    const kpis = FeatureEntitlementService.computeSaaSKPIs(
      [
        {
          id: "s1",
          organizationId: "org-1",
          planId: "PROFESSIONAL",
          billingCycle: "MONTHLY",
          status: "ACTIVE",
          startedAt: "2026-01-01",
          currentPeriodEnd: "2026-02-01",
          monthlyRecurringAmount: 799_000,
          paymentProvider: "SIMULATION",
          aiCallsUsedThisMonth: 0,
          history: [],
        },
        {
          id: "s2",
          organizationId: "org-2",
          planId: "BUSINESS",
          billingCycle: "MONTHLY",
          status: "ACTIVE",
          startedAt: "2026-01-01",
          currentPeriodEnd: "2026-02-01",
          monthlyRecurringAmount: 1_990_000,
          paymentProvider: "SIMULATION",
          aiCallsUsedThisMonth: 0,
          history: [],
        },
      ],
      2
    );
    expect(kpis.mrr).toBe(2_789_000);
    expect(kpis.arr).toBe(2_789_000 * 12);
    expect(kpis.paidCount).toBe(2);
  });

  it("Phase 5: Enterprise eliminates inter-company txs & blocks maker-checker self-approval", () => {
    const cons = EnterpriseService.consolidateCompanies(
      [
        { id: "c1", groupId: "g1", code: "C1", name: "C1", organizationId: "org-1", taxCodeMasked: "1", currency: "VND", status: "ACTIVE" },
        { id: "c2", groupId: "g1", code: "C2", name: "C2", organizationId: "org-2", taxCodeMasked: "2", currency: "VND", status: "ACTIVE" },
      ],
      {
        c1: { revenue: 100_000_000, expense: 40_000_000 },
        c2: { revenue: 60_000_000, expense: 20_000_000 },
      },
      [
        {
          id: "ic1",
          groupId: "g1",
          fromCompanyId: "c1",
          toCompanyId: "c2",
          description: "Phí quản lý nội bộ",
          amount: 15_000_000,
          period: "2026-12",
          reconciled: true,
          eliminatedInConsolidation: true,
        },
      ]
    );
    expect(cons.consolidatedRevenue).toBe(145_000_000);
    expect(cons.consolidatedExpense).toBe(45_000_000);
    expect(cons.consolidatedProfit).toBe(100_000_000);

    const selfApprove = EnterpriseService.approveRequest(
      {
        id: "apr-test",
        code: "PD-1",
        organizationId: "org-1",
        entityType: "EXPENSE",
        entityId: "e1",
        title: "Chi phí thử nghiệm",
        amount: 5_000_000,
        requestedBy: "Nguyen A",
        requiredLevel: 1,
        currentLevel: 1,
        requireSeparationOfDuties: true,
        approvals: [],
        status: "PENDING",
        createdAt: new Date().toISOString(),
      },
      "Nguyen A",
      "APPROVED"
    );
    expect(selfApprove.ok).toBe(false);
  });

  it("Phase 6: ServiceBookingEngine prevents staff double-booking & splits fee cleanly", () => {
    const conflict = ServiceBookingEngine.checkStaffConflict(
      [
        {
          id: "b1",
          bookingCode: "DV-1",
          organizationId: "org-1",
          providerId: "p1",
          serviceId: "s1",
          serviceName: "AC Clean",
          category: "AC",
          requesterType: "TENANT",
          requesterName: "T1",
          assignedStaffName: "KTV An",
          scheduledDate: "2026-12-22",
          scheduledSlot: "09:00-11:00",
          basePrice: 250_000,
          surcharge: 0,
          totalAmount: 250_000,
          platformFeeAmount: 30_000,
          partnerPayoutAmount: 220_000,
          referralCommissionAmount: 0,
          status: "SCHEDULED",
          createdAt: new Date().toISOString(),
        },
      ],
      "KTV An",
      "2026-12-22",
      "09:00-11:00"
    );
    expect(conflict).toBe(true);

    const split = ServiceBookingEngine.computeSplit(500_000, 12, 3);
    expect(split.platformFeeAmount).toBe(60_000);
    expect(split.referralCommissionAmount).toBe(15_000);
    expect(split.partnerPayoutAmount).toBe(425_000);
  });

  it("Phase 7 & 10: Adapters, idempotent V2.0 migration, and Master Demo V2 counts", () => {
    const wh = recordWebhookDryRun({
      organizationId: "org-1",
      eventType: "invoice.paid",
      targetUrl: "https://example.invalid/hook",
      idempotencyKey: "k1",
    });
    expect(wh.status).toBe("LOCAL_DRY_RUN");

    const badImport = previewImportJson("{broken", new Set());
    expect(badImport.ok).toBe(false);

    const initial = generateInitialDemoState();
    const m1 = migrateStateToV20(initial);
    const m2 = migrateStateToV20(m1.state);
    expect(m1.state.schemaVersion).toBe(SCHEMA_VERSION);
    expect(m2.state.ownerSettlements?.length).toBe(m1.state.ownerSettlements?.length);

    const master = buildMasterDemoV2State(m1.state);
    expect(master.masterDemoV2Loaded).toBe(true);
    expect(master.organizations.length).toBeGreaterThanOrEqual(3);
    expect((master.properties || []).length).toBeGreaterThanOrEqual(25);
    expect(master.rooms.length).toBeGreaterThanOrEqual(150);
    expect((master.beds || []).length).toBeGreaterThanOrEqual(30);
    expect((master.brokers || []).length).toBeGreaterThanOrEqual(15);

    // Idempotent second call
    const masterAgain = buildMasterDemoV2State(master);
    expect(masterAgain.rooms.length).toBe(master.rooms.length);
  });
});
