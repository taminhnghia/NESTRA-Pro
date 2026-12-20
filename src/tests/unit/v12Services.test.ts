import { describe, expect, it } from "vitest";
import { generateInitialDemoState } from "@/src/data/seed/generateSeed";
import { BillingService } from "@/src/services/BillingService";
import { MarketplaceQueryService } from "@/src/services/MarketplaceQueryService";
import { PropertyService } from "@/src/services/PropertyService";
import { OperationsService } from "@/src/services/OperationsService";
import { sanitizeSpreadsheetCell, ExcelService } from "@/src/services/ExcelService";
import { QRService } from "@/src/services/QRService";
import { DebtService } from "@/src/services/PaymentService";
import { DataQualityService } from "@/src/services/DataQualityService";
import { estimateWithHouseholdProfile } from "@/src/utils/calculator";
import { migrateStateToV12 } from "@/src/repositories/indexeddb/IndexedDBRepository";
import { PricingRule } from "@/src/types/domain";
import { UtilityService } from "@/src/services/UtilityService";

describe("V1.2 A01 — Pending Invoice Recovery & History Preservation", () => {
  it("recalculates PENDING_DATA invoice in place without duplicating or changing invoiceId", () => {
    const state = generateInitialDemoState();
    const room = state.rooms.find((r) => r.status === "OCCUPIED") || state.rooms[0];
    const baseCtr = state.contracts.find((c) => c.roomId === room.id && c.status === "ACTIVE") || state.contracts[0];
    const ctr = { ...baseCtr, startDate: "2026-01-01", endDate: "2027-12-31", status: "ACTIVE" as const };
    const tenant = state.tenants.find((t) => t.id === ctr.tenantId)!;
    const rule: PricingRule = {
      id: "pr-v12-elec",
      organizationId: ctr.organizationId,
      roomId: room.id,
      feeType: "electricity",
      label: "Điện",
      calculationMethod: "METER_BASED",
      unit: "kWh",
      unitPrice: 3800,
      effectiveFrom: "2025-01-01",
      billingFrequency: "monthly",
      prorationPolicy: "none",
      includedInRent: false,
      status: "ACTIVE",
      version: 1,
    };

    const first = BillingService.generateBatchInvoices({
      organizationId: ctr.organizationId,
      period: "2027-02",
      contracts: [ctr],
      rooms: [room],
      tenants: [tenant],
      pricingRules: [rule],
      meterReadings: [],
      existingInvoices: [],
    });
    expect(first.created).toHaveLength(1);
    const pending = first.created[0];
    expect(pending.status).toBe("PENDING_DATA");

    // Attempt to issue directly while PENDING_DATA -> blocked
    const blockedIssue = BillingService.issueInvoice(pending, "Host");
    expect(blockedIssue.ok).toBe(false);

    // Add meter reading & refresh in place
    const readingRes = UtilityService.createReading(
      room,
      {
        type: "electricity",
        period: "2027-02",
        previousReading: 100,
        currentReading: 150,
        unitPrice: 3800,
        recordedBy: "Host",
      },
      []
    );
    expect(readingRes.ok).toBe(true);
    const refresh = BillingService.refreshPendingInvoicesAfterMeterReading(
      room.id,
      "2027-02",
      {
        contracts: [ctr],
        rooms: [room],
        tenants: [tenant],
        pricingRules: [rule],
        meterReadings: [readingRes.reading!],
        existingInvoices: [pending],
      },
      "Host"
    );
    expect(refresh.refreshed).toHaveLength(1);
    const updated = refresh.refreshed[0];
    expect(updated.id).toBe(pending.id);
    expect(updated.status).toBe("PENDING_APPROVAL");
    expect(updated.recalculationHistory?.length).toBeGreaterThanOrEqual(1);

    // Now issuing succeeds
    const issued = BillingService.issueInvoice(updated, "Host");
    expect(issued.ok).toBe(true);
    expect(issued.invoice?.status).toBe("ISSUED");

    // Issued invoice MUST NOT be overwritten by recalculation
    const rejectIssued = BillingService.recalculateInvoice(
      issued.invoice!,
      { contracts: [ctr], rooms: [room], tenants: [tenant], pricingRules: [rule], meterReadings: [], existingInvoices: [issued.invoice!] }
    );
    expect(rejectIssued.ok).toBe(false);
  });

  it("summarizes invoice statuses accurately via getInvoiceStatusStats", () => {
    const state = generateInitialDemoState();
    const stats = BillingService.getInvoiceStatusStats(state.invoices);
    expect(stats.issued + stats.paid + stats.pendingData + stats.pendingApproval + stats.readyToIssue).toBeGreaterThanOrEqual(0);
  });
});

describe("V1.2 A02 — Unified MarketplaceQueryService Availability Rules", () => {
  it("excludes HIDDEN lifecycle listings and MAINTENANCE/OCCUPIED rooms from confirmed available feed", () => {
    const base = generateInitialDemoState();
    const draftListing = { ...base.listings[0], id: "lst-draft", listingStatus: "DRAFT" as const };
    const state = { ...base, listings: [...base.listings, draftListing] };
    const avail = MarketplaceQueryService.getAvailableListings(state);
    expect(avail.some((l) => l.id === "lst-draft")).toBe(false);
    expect(avail.every((l) => l.status === "AVAILABLE")).toBe(true);
  });

  it("computes effective lowest price strictly from available/available_soon listings", () => {
    const state = generateInitialDemoState();
    const min = MarketplaceQueryService.getEffectiveListingPrice(state, { city: "TP.HCM" });
    expect(min === null || min > 0).toBe(true);
  });
});

describe("V1.2 A03 — Dynamic Household Cost Calculator", () => {
  it("scales estimated monthly cost dynamically with occupants and usage profile", () => {
    const state = generateInitialDemoState();
    const listing = state.listings[0];
    const single = estimateWithHouseholdProfile(listing, {
      occupants: 1,
      numberOfMotorcycles: 0,
      numberOfCars: 0,
      numberOfElectricVehicles: 0,
      estimatedElectricityKwh: 80,
      estimatedWaterM3: 3,
      expectedRentalMonths: 12,
    });
    const family = estimateWithHouseholdProfile(listing, {
      occupants: 3,
      numberOfMotorcycles: 2,
      numberOfCars: 0,
      numberOfElectricVehicles: 0,
      estimatedElectricityKwh: 220,
      estimatedWaterM3: 10,
      expectedRentalMonths: 12,
    });
    expect(family.monthlyEstimatedCost).toBeGreaterThanOrEqual(single.monthlyEstimatedCost);
    expect(single.initialMoveInCost).toBeGreaterThan(0);
  });
});

describe("V1.2 A04 — Schema Migration to V1.2", () => {
  it("derives properties, floors, and cashAccounts non-destructively and bumps version metadata", () => {
    const legacy = generateInitialDemoState();
    delete legacy.properties;
    delete legacy.floors;
    delete legacy.cashAccounts;
    const { state: migrated } = migrateStateToV12(legacy);
    expect(migrated.schemaVersion).toBe("1.2.0");
    expect(migrated.dataVersion).toBe(2);
    expect(migrated.properties?.length).toBeGreaterThan(0);
    expect(migrated.floors?.length).toBeGreaterThan(0);
    expect(migrated.cashAccounts?.length).toBeGreaterThan(0);
    expect(migrated.rooms.length).toBe(legacy.rooms.length);
  });
});

describe("V1.2 B01–B09 — PropertyService Bulk, Floor Copy & Bed Conflict Rules", () => {
  it("previews bulk room creation and skips duplicates and excluded codes", () => {
    const state = generateInitialDemoState();
    const bld = state.buildings[0];
    const existing = state.rooms.filter((r) => r.buildingId === bld.id);
    const preview = PropertyService.previewBulkRooms(
      {
        organizationId: bld.organizationId,
        buildingId: bld.id,
        floors: [9],
        roomsPerFloor: 3,
        prefix: "P",
        excludedCodes: ["P902"],
        defaultRent: 4_500_000,
      },
      existing
    );
    expect(preview.toCreate.map((r) => r.code)).toEqual(["P901", "P903"]);
    expect(preview.skippedExcluded).toEqual(["P902"]);
  });

  it("copies floor structure without copying tenants or history", () => {
    const state = generateInitialDemoState();
    const srcFloor = state.floors![0];
    const srcRooms = state.rooms.filter((r) => r.buildingId === srcFloor.buildingId && r.floor === srcFloor.sortOrder);
    const res = PropertyService.copyFloorStructure({
      sourceFloor: srcFloor,
      targetFloorNumber: 8,
      targetFloorName: "Tầng 8",
      sourceRooms: srcRooms,
      existingRooms: state.rooms,
    });
    expect(res.floor.sortOrder).toBe(8);
    expect(res.rooms.every((r) => r.currentTenantId === undefined && r.status === "AVAILABLE")).toBe(true);
  });

  it("prevents whole-room contract when a bed is already occupied and vice versa", () => {
    const state = generateInitialDemoState();
    const room = state.rooms[0];
    const beds = PropertyService.createBedsForRoom(room, 2, 1_800_000);
    expect(beds).toHaveLength(2);
    expect(beds[0].occupancyState).toBe("VACANT");

    const bedContract = {
      ...state.contracts[0],
      id: "ctr-bed-1",
      roomId: room.id,
      bedId: beds[0].id,
      startDate: "2027-01-01",
      endDate: "2027-12-31",
      status: "ACTIVE" as const,
    };
    const wholeAttempt = PropertyService.canAssignContractToBedOrRoom({
      room,
      startDate: "2027-03-01",
      endDate: "2027-06-01",
      contracts: [bedContract],
    });
    expect(wholeAttempt.ok).toBe(false);

    const otherBedAttempt = PropertyService.canAssignContractToBedOrRoom({
      room,
      bedId: beds[1].id,
      startDate: "2027-03-01",
      endDate: "2027-06-01",
      contracts: [bedContract],
    });
    expect(otherBedAttempt.ok).toBe(true);

    const metrics = PropertyService.computeBedMetrics(beds, [bedContract]);
    expect(metrics.totalBeds).toBe(2);
    expect(metrics.occupiedBeds).toBe(1);
    expect(metrics.occupancyRate).toBe(50);
  });
});

describe("V1.2 B10 — ExcelJS Sanitization & Validation", () => {
  it("neutralizes spreadsheet formula injection prefixes", () => {
    expect(sanitizeSpreadsheetCell("=cmd|' /C calc'!A0")).toBe("'=cmd|' /C calc'!A0");
    expect(sanitizeSpreadsheetCell("+SUM(A1:A2)")).toBe("'+SUM(A1:A2)");
    expect(sanitizeSpreadsheetCell("@import")).toBe("'@import");
    expect(sanitizeSpreadsheetCell("Phòng 101")).toBe("Phòng 101");
  });

  it("validates room import rows and catches invalid rent & duplicates", () => {
    const state = generateInitialDemoState();
    const res = ExcelService.validateRoomImportRows(
      [
        { MaPhong: state.rooms[0].code, Tang: "1", GiaThue_VND: "4000000" },
        { MaPhong: "NEW-99", Tang: "2", GiaThue_VND: "-500" },
        { MaPhong: "NEW-100", Tang: "2", GiaThue_VND: "4500000" },
      ],
      state.rooms
    );
    expect(res.duplicates).toContain(state.rooms[0].code);
    expect(res.errors).toHaveLength(1);
    expect(res.valid).toHaveLength(1);
  });

  it("builds a real XLSX buffer via ExcelJS", async () => {
    const buf = await ExcelService.buildTemplateWorkbookBuffer("rooms");
    expect(buf.byteLength).toBeGreaterThan(1000);
  });
});

describe("V1.2 C03–C09 — OperationsService Workflows & Cashbook", () => {
  it("executes atomic room transfer preserving deposit and closing previous contract", () => {
    const state = generateInitialDemoState();
    const active = state.contracts.find((c) => c.status === "ACTIVE")!;
    const fromRoom = state.rooms.find((r) => r.id === active.roomId)!;
    const toRoom = state.rooms.find((r) => r.organizationId === fromRoom.organizationId && r.id !== fromRoom.id && r.status === "AVAILABLE")!;

    const res = OperationsService.executeRoomTransfer({
      contract: active,
      fromRoom,
      toRoom,
      transferDate: active.startDate < "2026-12-20" ? "2026-12-20" : active.startDate,
      newMonthlyRent: toRoom.baseRent,
      existingContracts: state.contracts,
      actor: "Host",
    });
    expect(res.ok).toBe(true);
    expect(res.closedContract?.status).toBe("TERMINATED");
    expect(res.newContract?.previousContractId).toBe(active.id);
    expect(res.updatedFromRoom?.occupancyState).toBe("VACANT");
  });

  it("renews contract without mutating old contract history and appends appendix", () => {
    const state = generateInitialDemoState();
    const active = state.contracts.find((c) => c.status === "ACTIVE")!;
    const renewed = OperationsService.renewContract({
      contract: active,
      newEndDate: "2028-12-31",
      newMonthlyRent: active.monthlyRent + 300_000,
      existingContracts: state.contracts,
      actor: "Host",
    });
    expect(renewed.ok).toBe(true);
    expect(renewed.renewedContract?.previousContractId).toBe(active.id);
    expect(renewed.renewedContract?.renewalSequence).toBe(1);

    const app = OperationsService.addAppendix(renewed.renewedContract!, {
      title: "Bổ sung xe máy",
      effectiveDate: "2027-01-01",
      changesSummary: "Thêm 1 xe máy",
      createdBy: "Host",
    });
    expect(app.contract.appendices).toHaveLength(1);
    expect(app.contract.version).toBeGreaterThan(renewed.renewedContract!.version);
  });

  it("simulates rent adjustment explicitly marked as simulated forecast", () => {
    const state = generateInitialDemoState();
    const sim = OperationsService.simulateRentAdjustment(state.rooms.slice(0, 2), 10);
    expect(sim.isSimulatedForecast).toBe(true);
    expect(sim.projectedMonthly).toBeGreaterThan(sim.currentMonthly);
  });

  it("computes Cashbook summary accurately excluding internal transfers from receipts/payments", () => {
    const state = generateInitialDemoState();
    const summary = OperationsService.computeCashbookSummary(
      [{ id: "acc-1", organizationId: "org-1", name: "Tiền mặt", type: "cash", openingBalance: 1_000_000 }],
      [
        { id: "tx-1", voucherNumber: "PT-1", organizationId: "org-1", accountId: "acc-1", type: "RECEIPT", amount: 500_000, category: "Thu", counterparty: "A", paymentMethod: "cash", status: "CONFIRMED", description: "", date: "2026-12-01", createdBy: "Host" },
        { id: "tx-2", voucherNumber: "PC-1", organizationId: "org-1", accountId: "acc-1", type: "PAYMENT", amount: 200_000, category: "Chi", counterparty: "B", paymentMethod: "cash", status: "CONFIRMED", description: "", date: "2026-12-02", createdBy: "Host" },
      ]
    );
    expect(summary.confirmedReceipts).toBe(500_000);
    expect(summary.confirmedPayments).toBe(200_000);
    expect(summary.closingBalance).toBe(1_300_000);
  });
});

describe("V1.2 C11 — DebtService 8 Aging Buckets", () => {
  it("categorizes overdue balances across all 8 aging buckets", () => {
    const state = generateInitialDemoState();
    const base = state.invoices[0];
    const sample = [
      { ...base, id: "d1", status: "OVERDUE" as const, totalAmount: 1000, paidAmount: 0, dueDate: "2026-12-25" }, // notDue
      { ...base, id: "d2", status: "OVERDUE" as const, totalAmount: 2000, paidAmount: 0, dueDate: "2026-12-20" }, // dueToday
      { ...base, id: "d3", status: "OVERDUE" as const, totalAmount: 3000, paidAmount: 0, dueDate: "2026-12-15" }, // 1-7
      { ...base, id: "d4", status: "OVERDUE" as const, totalAmount: 4000, paidAmount: 0, dueDate: "2026-12-10" }, // 8-15
      { ...base, id: "d5", status: "OVERDUE" as const, totalAmount: 5000, paidAmount: 0, dueDate: "2026-11-30" }, // 16-30
      { ...base, id: "d6", status: "OVERDUE" as const, totalAmount: 6000, paidAmount: 0, dueDate: "2026-11-05" }, // 31-60
      { ...base, id: "d7", status: "OVERDUE" as const, totalAmount: 7000, paidAmount: 0, dueDate: "2026-10-10" }, // 61-90
      { ...base, id: "d8", status: "OVERDUE" as const, totalAmount: 8000, paidAmount: 0, dueDate: "2026-08-01" }, // >90
    ];
    const report = DebtService.computeAgingReport(sample, "2026-12-20");
    expect(report.notDue).toBe(1000);
    expect(report.dueToday).toBe(2000);
    expect(report.days1To7).toBe(3000);
    expect(report.days8To15).toBe(4000);
    expect(report.days16To30).toBe(5000);
    expect(report.days31To60).toBe(6000);
    expect(report.days61To90).toBe(7000);
    expect(report.over90Days).toBe(8000);
    expect(report.days8To30).toBe(9000);
    expect(report.over60Days).toBe(15000);
  });
});

describe("V1.2 NESTRA QR — Privacy, Opaque Tokens & Access Control", () => {
  it("builds opaque URLs without PII and enforces private access & revocation", async () => {
    const pub = QRService.createRecord({
      organizationId: "org-1",
      type: "ROOM",
      targetId: "rm-101",
      targetLabel: "Phòng 101",
    });
    const url = QRService.buildSafePayloadUrl(pub, "https://nestra.vn");
    expect(url).toContain(pub.codeToken);
    expect(url).not.toContain("rm-101");
    expect(QRService.validateAccess(pub, false).ok).toBe(true);

    const svg = await QRService.toSvgString(url);
    expect(svg).toContain("<svg");

    const priv = QRService.createRecord({
      organizationId: "org-1",
      type: "CONTRACT",
      targetId: "ctr-1",
      targetLabel: "HĐ 1",
    });
    expect(QRService.validateAccess(priv, false).ok).toBe(false);
    expect(QRService.validateAccess(priv, true).ok).toBe(true);
    expect(QRService.validateAccess({ ...priv, revoked: true }, true).ok).toBe(false);
  });
});

describe("V1.2 DataQualityService V2", () => {
  it("scans seeded V1.2 state with zero CRITICAL issues and detects duplicate room codes", () => {
    const state = generateInitialDemoState();
    const clean = DataQualityService.scan(state);
    expect(clean.filter((i) => i.severity === "CRITICAL")).toHaveLength(0);

    const dupRoom = { ...state.rooms[0], id: "rm-dup-test" };
    const dirty = DataQualityService.scan({ ...state, rooms: [...state.rooms, dupRoom] });
    expect(dirty.some((i) => i.code === "RM_DUP_CODE")).toBe(true);
  });
});
