import { describe, expect, it } from "vitest";
import { generateInitialDemoState } from "@/src/data/seed/generateSeed";
import { OperationsService } from "@/src/services/OperationsService";
import { DepositService } from "@/src/services/DepositService";
import { FinancialPostingService } from "@/src/services/FinancialPostingService";
import { QRService } from "@/src/services/QRService";
import { RentalBusinessService } from "@/src/services/RentalBusinessService";
import { BrokerNetworkService, hashContactPII } from "@/src/services/BrokerNetworkService";
import { CommissionService } from "@/src/services/CommissionService";
import { FinanceEngineService, computeSafeNextDueDate } from "@/src/services/FinanceEngineService";
import { FutureFoundationService } from "@/src/services/FutureFoundationService";
import { migrateStateToV13, SCHEMA_VERSION } from "@/src/repositories/indexeddb/IndexedDBRepository";
import { CommissionPolicy, Contract, DepositRecord, Room } from "@/src/types/domain";

function makeFutureISO(daysAhead: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return d.toISOString().slice(0, 10);
}

describe("NESTRA PRO V1.3.0 — Group A Core Defect Fixes", () => {
  it("A01: future room transfer preserves current contract ACTIVE and current room OCCUPIED", () => {
    const contract: Contract = {
      id: "c1",
      code: "HD-001",
      organizationId: "org-1",
      roomId: "r1",
      tenantId: "t1",
      monthlyRent: 4000000,
      depositAmount: 4000000,
      startDate: "2026-01-01",
      endDate: makeFutureISO(180),
      paymentDay: 5,
      status: "ACTIVE",
      version: 1,
      signatureType: "demo_simulated",
      createdAt: "2026-01-01",
    };
    const fromRoom: Room = {
      id: "r1",
      buildingId: "bld-1",
      organizationId: "org-1",
      code: "P101",
      floor: 1,
      roomType: "studio",
      area: 25,
      maxOccupants: 2,
      baseRent: 4000000,
      depositAmount: 4000000,
      status: "OCCUPIED",
      occupancyState: "OCCUPIED",
      availableFrom: "2026-01-01",
      lastConfirmedAt: new Date().toISOString(),
      confirmationSource: "host_one_tap",
      currentTenantId: "t1",
    };
    const toRoom: Room = {
      ...fromRoom,
      id: "r2",
      code: "P201",
      status: "AVAILABLE",
      occupancyState: "VACANT",
      currentTenantId: undefined,
    };

    const res = OperationsService.executeRoomTransfer({
      contract,
      fromRoom,
      toRoom,
      transferDate: makeFutureISO(30),
      newMonthlyRent: 5000000,
      existingContracts: [contract],
      actor: "Host Test",
    });

    expect(res.ok).toBe(true);
    expect(res.closedContract?.status).toBe("ACTIVE");
    expect(res.updatedFromRoom?.occupancyState).toBe("OCCUPIED");
    expect(res.updatedFromRoom?.currentTenantId).toBe("t1");
    expect(res.newContract?.status).toBe("SCHEDULED");
    expect(res.updatedToRoom?.status).toBe("RESERVED");
  });

  it("A01: RoomTransferOrder lifecycle supports create, approve, cancel & prevents double execution", () => {
    const state = generateInitialDemoState();
    const contract = state.contracts.find((c) => c.organizationId === "org-1" && c.status === "ACTIVE")!;
    const fromRoom = state.rooms.find((r) => r.id === contract.roomId)!;
    const toRoom = state.rooms.find((r) => r.organizationId === "org-1" && r.status === "AVAILABLE" && r.id !== fromRoom.id)!;

    const created = OperationsService.createTransferOrder({
      contract,
      fromRoom,
      toRoom,
      scheduledTransferDate: makeFutureISO(15),
      newMonthlyRent: toRoom.baseRent,
      oldDepositBalance: 3000000,
      newDepositRequirement: 5000000,
      existingContracts: state.contracts,
      existingOrders: [],
      actor: "Host",
      reason: "Nâng cấp phòng",
    });
    expect(created.ok).toBe(true);
    expect(created.order?.requiredAdditionalDeposit).toBe(2000000);
    expect(created.reservedToRoom?.status).toBe("RESERVED");

    const cancelled = OperationsService.cancelTransferOrder(created.order!, created.reservedToRoom!, "Host");
    expect(cancelled.ok).toBe(true);
    expect(cancelled.order?.status).toBe("CANCELLED");
    expect(cancelled.releasedToRoom?.status).toBe("AVAILABLE");

    const approved = OperationsService.approveTransferOrder(created.order!, "Host");
    const exec1 = OperationsService.executeTransferOrder({
      order: approved,
      contract,
      fromRoom,
      toRoom: created.reservedToRoom!,
      existingContracts: state.contracts,
      actor: "Host",
    });
    expect(exec1.ok).toBe(true);
    if (exec1.ok) {
      const exec2 = OperationsService.executeTransferOrder({
        order: exec1.order,
        contract,
        fromRoom,
        toRoom,
        existingContracts: state.contracts,
        actor: "Host",
      });
      expect(exec2.ok).toBe(false);
    }
  });

  it("A02: Deposit carry forward transfers ONLY valid actual balance and computes shortfall/excess", () => {
    const dep: DepositRecord = {
      id: "dep-1",
      organizationId: "org-1",
      contractId: "c1",
      roomId: "r1",
      tenantId: "t1",
      requiredAmount: 5000000,
      receivedAmount: 3500000,
      refundedAmount: 0,
      deductionAmount: 500000,
      currentBalance: 3000000,
      outstandingAmount: 1500000,
      status: "PARTIALLY_RECEIVED",
      receivedAt: "2026-01-01",
      transactions: [],
    };
    const res = DepositService.executeDepositTransfer({
      sourceDeposit: dep,
      destinationContractId: "c2",
      destinationRoomId: "r2",
      newDepositRequirement: 4500000,
      transferReferenceId: "rto-1",
      performedBy: "Accountant",
      reason: "CP-2026-001",
    });
    expect(res.ok).toBe(true);
    expect(res.summary?.oldDepositBalance).toBe(3000000);
    expect(res.summary?.amountCarried).toBe(3000000);
    expect(res.summary?.requiredAdditionalDeposit).toBe(1500000);
    expect(res.destinationDeposit?.currentBalance).toBe(3000000);
    expect(res.transferRecords?.map((t) => t.type)).toEqual(["TRANSFER_OUT", "TRANSFER_IN"]);
  });

  it("A03: FinancialPostingService is idempotent, balanced, excludes deposits from revenue & reverses cleanly", () => {
    const p1 = FinancialPostingService.postTransaction([], {
      organizationId: "org-1",
      type: "TENANT_DEPOSIT_RECEIPT",
      sourceModule: "Deposit",
      sourceEntity: "DepositRecord",
      sourceId: "d1",
      referenceCode: "DEP-1",
      amount: 5000000,
      transactionDate: "2026-12-01",
      idempotencyKey: "dep:d1",
      createdBy: "Tester",
    });
    expect(p1.ok).toBe(true);
    const pDup = FinancialPostingService.postTransaction([p1.posting!], {
      organizationId: "org-1",
      type: "TENANT_DEPOSIT_RECEIPT",
      sourceModule: "Deposit",
      sourceEntity: "DepositRecord",
      sourceId: "d1",
      referenceCode: "DEP-1",
      amount: 5000000,
      transactionDate: "2026-12-01",
      idempotencyKey: "dep:d1",
      createdBy: "Tester",
    });
    expect(pDup.duplicate).toBe(true);
    expect(pDup.posting?.id).toBe(p1.posting?.id);

    const summary = FinancialPostingService.summarizePostings([p1.posting!]);
    expect(summary.operatingRevenue).toBe(0);
    expect(summary.netDepositLiability).toBe(5000000);

    const rev = FinancialPostingService.reversePosting(p1.posting!, "Admin", "Sai số");
    expect(rev.ok).toBe(true);
    expect(rev.updatedOriginal?.status).toBe("REVERSED");
    expect(rev.reversalPosting?.type).toBe("REVERSAL");
    expect(rev.reversalPosting?.lines[0].credit).toBe(5000000);
  });

  it("A04: QRService uses CSPRNG opaque tokens, canonical /qr/:token URLs, enforces revocation/expiry/auth", () => {
    const qr1 = QRService.createRecord({
      organizationId: "org-1",
      type: "CONTRACT",
      targetId: "ctr-1",
      targetLabel: "HĐ 001",
    });
    const qr2 = QRService.createRecord({
      organizationId: "org-1",
      type: "CONTRACT",
      targetId: "ctr-1",
      targetLabel: "HĐ 001",
    });
    expect(qr1.codeToken).not.toBe(qr2.codeToken);
    expect(QRService.buildSafePayloadUrl(qr1, "https://nestra.vn")).toBe(`https://nestra.vn/qr/${qr1.codeToken}`);
    expect(qr1.isPublic).toBe(false);

    const state = { ...generateInitialDemoState(), qrCodes: [qr1] };
    expect(QRService.resolveToken(qr1.codeToken, state, undefined).outcome).toBe("DENIED_AUTH");
    const revoked = QRService.revokeToken(qr1);
    expect(QRService.resolveToken(revoked.codeToken, { ...state, qrCodes: [revoked] }).outcome).toBe("DENIED_REVOKED");
    const rotated = QRService.regenerateToken(revoked);
    expect(rotated.codeToken).not.toBe(qr1.codeToken);
    expect(rotated.revoked).toBe(false);
  });

  it("A05: Commission types RENTAL, SERVICE, and PRODUCT stay strictly isolated (no hardcoded 0.12)", () => {
    const state = generateInitialDemoState();
    const policies = state.commissionPolicies || [];
    const svcComm = CommissionService.calculateServiceOrderCommission(policies, "org-1", 1000000);
    expect(svcComm.amount).toBe(120000);

    // Changing policy to 18% immediately changes result
    const modified: CommissionPolicy[] = policies.map((p) =>
      p.commissionType === "SERVICE_COMMISSION" ? { ...p, percentage: 18 } : p
    );
    expect(CommissionService.calculateServiceOrderCommission(modified, "org-1", 1000000).amount).toBe(180000);

    const rentalPolicy = CommissionService.resolvePolicy(policies, {
      organizationId: "org-1",
      commissionType: "RENTAL_COMMISSION",
    });
    const productPolicy = CommissionService.resolvePolicy(policies, {
      organizationId: "org-1",
      commissionType: "PRODUCT_COMMISSION",
    });
    expect(rentalPolicy?.commissionType).toBe("RENTAL_COMMISSION");
    expect(productPolicy?.commissionType).toBe("PRODUCT_COMMISSION");
    expect(rentalPolicy?.id).not.toBe(productPolicy?.id);
  });
});

describe("NESTRA PRO V1.3.0 — Groups B–F Business Engines", () => {
  it("B04/B05/B06/B11: Master Lease schedules, sublease blocking, owner deposit isolation & owner data privacy", () => {
    const state = generateInitialDemoState();
    const ml = state.masterLeases![0]; // 1 month rent-free, 5% escalation after 12m
    const sch = RentalBusinessService.generateMasterLeaseSchedule({
      ...ml,
      startDate: "2026-01-01",
      endDate: "2028-01-01",
      paymentFrequency: "MONTHLY",
      rentFreeMonths: 1,
      baseMonthlyRent: 10000000,
      escalation: { afterMonths: 12, type: "PERCENT", value: 5 },
    });
    expect(sch[0].totalPayable).toBe(0); // Month 1 rent-free
    expect(sch[1].totalPayable).toBe(10000000);
    expect(sch[12].totalPayable).toBe(10500000); // Year 2 escalated 5%

    // Sublease blocked on ml-2 (prop-bld-2)
    const blocked = RentalBusinessService.validateSubleaseRight({
      propertyId: "prop-bld-2",
      proposedEndDate: makeFutureISO(60),
      masterLeases: state.masterLeases || [],
      subleasePermissions: state.subleasePermissions || [],
    });
    expect(blocked.allowed).toBe(false);

    // Sublease past master lease end date is blocked
    const overrun = RentalBusinessService.validateSubleaseRight({
      propertyId: "prop-bld-1",
      proposedEndDate: makeFutureISO(2000),
      masterLeases: state.masterLeases || [],
      subleasePermissions: state.subleasePermissions || [],
    });
    expect(overrun.allowed).toBe(false);

    // Owner scoped view omits tenant PII & broker commission fields
    const ownerView = RentalBusinessService.getOwnerScopedView({
      ownerId: "own-1",
      owners: state.propertyOwners || [],
      properties: state.properties || [],
      buildings: state.buildings,
      rooms: state.rooms,
      contracts: state.contracts,
      invoices: state.invoices,
      payments: state.payments,
      expenses: state.expenses || [],
      masterLeases: state.masterLeases || [],
      masterLeaseSchedules: state.masterLeaseSchedules || [],
      ownerDeposits: state.ownerDeposits || [],
      agreements: state.managementAgreements || [],
      revenueSharingRules: state.revenueSharingRules || [],
    });
    expect(ownerView.owner?.id).toBe("own-1");
    expect("commissionEntitlements" in ownerView).toBe(false);
    expect("phoneMasked" in (ownerView.roomSummaries[0] || {})).toBe(false);
  });

  it("B09: Revenue sharing strictly excludes deposits", () => {
    const res = RentalBusinessService.calculateRevenueShare(
      {
        id: "r1",
        organizationId: "org-1",
        propertyId: "p1",
        ownerId: "o1",
        method: "OPERATING_PROFIT",
        ownerSharePercent: 70,
        operatorSharePercent: 30,
        deductEligibleExpenses: true,
        settlementPeriod: "MONTHLY",
        effectiveFrom: "2026-01-01",
        status: "ACTIVE",
      },
      { grossRentalRevenue: 50000000, netCollectedRevenue: 50000000, eligibleOperatingExpenses: 10000000 }
    );
    expect(res.depositsExcluded).toBe(true);
    expect(res.shareableBasis).toBe(40000000);
    expect(res.ownerPayout).toBe(28000000);
    expect(res.operatorShare).toBe(12000000);
  });

  it("C05: Lead protection blocks duplicates without revealing original broker customer PII", () => {
    const state = generateInitialDemoState();
    const dup = BrokerNetworkService.registerLeadWithProtection({
      organizationId: "org-1",
      brokerId: "brk-2", // Different broker
      customerName: "Duplicate Test",
      rawPhoneOrEmail: "0908-555-312", // Matches brk-1 lead in seedV13
      preferredArea: "Quận 3",
      budgetMax: 5000000,
      occupants: 1,
      vehicles: 1,
      protectionHours: 72,
      consentGranted: true,
      existingRegistrations: state.leadRegistrations || [],
    });
    expect(dup.ok).toBe(false);
    expect(dup.duplicate).toBe(true);
    expect(dup.error).not.toContain("Nguyễn Bảo Vy");
    expect(dup.error).not.toContain("0908");
    expect(hashContactPII("0908 555 312")).toBe(hashContactPII("0908-555-312"));
  });

  it("D02/D05: Commission scope priority & multi-party split sum exactly to 100%", () => {
    const policies: CommissionPolicy[] = [
      {
        id: "p-org",
        code: "ORG",
        name: "Org",
        organizationId: "org-1",
        commissionType: "RENTAL_COMMISSION",
        scope: "ORG_DEFAULT",
        method: "FIRST_MONTH_PERCENTAGE",
        percentage: 50,
        eligibilityEvents: [],
        waitingDays: 0,
        effectiveFrom: "2026-01-01",
        priority: 100,
        status: "ACTIVE",
        version: 1,
      },
      {
        id: "p-room",
        code: "ROOM",
        name: "Room Override",
        organizationId: "org-1",
        commissionType: "RENTAL_COMMISSION",
        scope: "ROOM",
        targetId: "rm-9",
        method: "FIXED_AMOUNT",
        fixedAmount: 3000000,
        eligibilityEvents: [],
        waitingDays: 0,
        effectiveFrom: "2026-01-01",
        priority: 1,
        status: "ACTIVE",
        version: 1,
      },
    ];
    const winner = CommissionService.resolvePolicy(policies, {
      organizationId: "org-1",
      commissionType: "RENTAL_COMMISSION",
      roomId: "rm-9",
      asOfDate: "2026-06-01",
    });
    expect(winner?.id).toBe("p-room");

    const badSplit = CommissionService.splitCommission(1000000, [
      { recipientId: "a", recipientName: "A", recipientRole: "AGENCY", percent: 40 },
      { recipientId: "b", recipientName: "B", recipientRole: "BROKER", percent: 50 },
    ]);
    expect(badSplit.ok).toBe(false);

    const okSplit = CommissionService.splitCommission(1000001, [
      { recipientId: "a", recipientName: "A", recipientRole: "AGENCY", percent: 33.33 },
      { recipientId: "b", recipientName: "B", recipientRole: "TEAM_LEADER", percent: 33.33 },
      { recipientId: "c", recipientName: "C", recipientRole: "BROKER", percent: 33.34 },
    ]);
    expect(okSplit.ok).toBe(true);
    expect(okSplit.splits!.reduce((s, x) => s + x.amount, 0)).toBe(1000001);
  });

  it("E02/E08/E10: Recurring bill Feb clamping, safe break-even guard & utility reconciliation without double counting", () => {
    expect(computeSafeNextDueDate(2026, 2, 31)).toBe("2026-02-28");
    expect(computeSafeNextDueDate(2028, 2, 31)).toBe("2028-02-29");
    expect(computeSafeNextDueDate(2026, 4, 31)).toBe("2026-04-30");

    // Break-even negative contribution margin never returns Infinity/NaN
    const be = FinanceEngineService.calculateBreakEven({
      fixedMonthlyCosts: 20000000,
      totalRooms: 10,
      avgMonthlyRentPerRoom: 500000,
      variableCostPerRoom: 600000,
    });
    expect(be.isAchievable).toBe(false);
    expect(be.breakEvenRooms).toBeNull();
    expect(be.breakEvenOccupancyPercent).toBeNull();

    // Utility reconciliation excludes SUB_INTERMEDIATE
    const state = generateInitialDemoState();
    const period = new Date().toISOString().slice(0, 7);
    const rec = FinanceEngineService.reconcileUtilityMeters(
      state.utilityMeterNodes || [],
      "bld-1",
      period,
      "electricity"
    );
    expect(rec.intermediateExcluded).toBe(410);
    expect(rec.accountedTotal).toBe(rec.commonTotal + rec.roomTotal);
    expect(rec.mainTotal - rec.accountedTotal).toBe(rec.variance);
  });

  it("F01/F02/F06/Migration: Blocks debt lockout, strips private cameras, tracks containers & migrates idempotently", () => {
    expect(FutureFoundationService.canRevokeAccessGrant("DEBT_OVERDUE").allowed).toBe(false);
    expect(FutureFoundationService.canRevokeAccessGrant("LOST_CREDENTIAL").allowed).toBe(true);

    const cams = FutureFoundationService.getSafeCameraEntries([
      { id: "c1", organizationId: "org-1", buildingId: "b1", deviceCode: "C1", name: "Gate Cam", category: "CAMERA", zone: "MAIN_GATE", manufacturer: "X", model: "Y", status: "NOT_CONFIGURED" },
      { id: "c2", organizationId: "org-1", buildingId: "b1", deviceCode: "C2", name: "Private Room", category: "CAMERA", zone: "ROOM", manufacturer: "X", model: "Y", status: "OFFLINE" },
    ]);
    expect(cams).toHaveLength(1);
    expect(cams[0].streamStatus).toBe("NOT_CONFIGURED");

    const cont = FutureFoundationService.computeOutstandingContainers({
      id: "cl-1",
      organizationId: "org-1",
      roomId: "r1",
      containerType: "WATER_19L",
      deliveredCount: 10,
      returnedCount: 7,
      depositHeld: 150000,
      updatedAt: "2026-12-20",
    });
    expect(cont.outstandingCount).toBe(3);

    // Idempotent V1.3 migration
    const base = generateInitialDemoState();
    const m1 = migrateStateToV13(base);
    const m2 = migrateStateToV13(m1.state);
    expect(m1.state.schemaVersion).toBe(SCHEMA_VERSION);
    expect(m2.state.commissionPolicies?.length).toBe(m1.state.commissionPolicies?.length);
    expect(m2.state.masterLeases?.length).toBe(m1.state.masterLeases?.length);
  });
});
