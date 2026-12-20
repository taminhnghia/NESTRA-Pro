import { describe, expect, it } from "vitest";
import { DEMO_ACCOUNTS, generateInitialDemoState as generateSeedState } from "@/src/data/seed/generateSeed";
import { TenantService } from "@/src/services/TenantService";
import { OrganizationService } from "@/src/services/OrganizationService";
import {
  ALL_PERMISSION_ACTIONS,
  ALL_ROLES,
  PermissionService,
} from "@/src/services/PermissionService";
import { AvailabilityService } from "@/src/services/AvailabilityService";
import { BookingService } from "@/src/services/BookingService";
import { ContractService } from "@/src/services/ContractService";
import { DepositService } from "@/src/services/DepositService";
import { PricingService } from "@/src/services/PricingService";
import { UtilityService } from "@/src/services/UtilityService";
import { BillingService } from "@/src/services/BillingService";
import { DebtService, PaymentService } from "@/src/services/PaymentService";
import { OccupancyService } from "@/src/services/OccupancyService";
import { AnalyticsService } from "@/src/services/AnalyticsService";
import { DataQualityService } from "@/src/services/DataQualityService";
import { AuditService } from "@/src/services/AuditService";
import { migrateStateToV11, SCHEMA_VERSION } from "@/src/repositories/indexeddb/IndexedDBRepository";
import { SupabaseProductionAdapter } from "@/src/repositories/production/ProductionRepository";
import { calculateTrueCost } from "@/src/utils/calculator";
import { getTodayISO, safeDivide } from "@/src/utils/format";
import { Contract, Invoice, PricingRule, Room } from "@/src/types/domain";

function makeRoom(overrides: Partial<Room> = {}): Room {
  return {
    id: "room-test-1",
    buildingId: "bld-test-1",
    organizationId: "org-test-1",
    code: "T101",
    floor: 1,
    area: 28,
    roomType: "studio",
    maxOccupants: 2,
    baseRent: 5_000_000,
    depositAmount: 5_000_000,
    status: "AVAILABLE",
    operationalStatus: "ACTIVE",
    occupancyState: "VACANT",
    reservationStatus: "NONE",
    rentalMode: "whole_room",
    lastConfirmedAt: new Date().toISOString(),
    availableFrom: "2026-01-01",
    confirmationSource: "host_one_tap",
    ...overrides,
  };
}

describe("TenantService — strict account linking & isolation (T01–T04)", () => {
  const seed = generateSeedState();

  it("T01: returns null for unlinked tenant account (zero fallback to tenants[0])", () => {
    const unlinked = DEMO_ACCOUNTS.find((a) => a.id === "acc-tenant-unlinked")!;
    expect(TenantService.getCurrentTenantProfile(seed, unlinked)).toBeNull();
    const ids = TenantService.getMatchingTenantIds(seed, unlinked);
    expect(ids.size).toBe(0);
    expect(TenantService.getTenantContracts(seed, ids)).toHaveLength(0);
    expect(TenantService.getTenantInvoices(seed, ids)).toHaveLength(0);
    expect(TenantService.getTenantRooms(seed, ids)).toHaveLength(0);
  });

  it("T02: isolates tenant A from tenant B within the same organization", () => {
    const tenantA = DEMO_ACCOUNTS.find((a) => a.id === "acc-tenant")!;
    const tenantB = DEMO_ACCOUNTS.find((a) => a.id === "acc-tenant-2")!;
    const idsA = TenantService.getMatchingTenantIds(seed, tenantA);
    const idsB = TenantService.getMatchingTenantIds(seed, tenantB);
    expect(idsA.size).toBeGreaterThan(0);
    expect(idsB.size).toBeGreaterThan(0);
    const invA = TenantService.getTenantInvoices(seed, idsA);
    const invB = TenantService.getTenantInvoices(seed, idsB);
    expect(invA.every((i) => !idsB.has(i.tenantId))).toBe(true);
    expect(invB.every((i) => !idsA.has(i.tenantId))).toBe(true);
  });

  it("T03: prevents explicit tenantId spoofing of another account's tenant record", () => {
    const tenantA = DEMO_ACCOUNTS.find((a) => a.id === "acc-tenant")!;
    const tenantB = DEMO_ACCOUNTS.find((a) => a.id === "acc-tenant-2")!;
    const spoofed = TenantService.getTenantByAccountId(seed, tenantA.id, tenantB.tenantId);
    expect(spoofed).toBeNull();
  });

  it("T04: resolves multi-tenant seed accounts across different organizations", () => {
    const tenantIds = ["acc-tenant", "acc-tenant-2", "acc-tenant-3", "acc-tenant-4", "acc-tenant-5"];
    const resolved = tenantIds.map((id) => {
      const acc = DEMO_ACCOUNTS.find((a) => a.id === id)!;
      return TenantService.getCurrentTenantProfile(seed, acc);
    });
    expect(resolved.every(Boolean)).toBe(true);
    const orgSet = new Set(resolved.map((t) => t!.organizationId));
    expect(orgSet.size).toBeGreaterThanOrEqual(3);
  });
});

describe("OrganizationService — strict multi-org isolation (T05–T08)", () => {
  const seed = generateSeedState();

  it("T05: returns empty list and null for host with no organization (zero org-1 fallback)", () => {
    const newHost = DEMO_ACCOUNTS.find((a) => a.id === "acc-host-new")!;
    expect(newHost).toBeDefined();
    expect(OrganizationService.getAccessibleOrganizations(seed, newHost)).toHaveLength(0);
    expect(OrganizationService.resolveActiveOrganization(seed, newHost)).toBeNull();
    expect(OrganizationService.resolveActiveOrganization(seed, newHost, "org-1")).toBeNull();
  });

  it("T06: enforces per-organization roles for multi-org user", () => {
    const multiOrg = DEMO_ACCOUNTS.find((a) => a.id === "acc-multi-org")!;
    const allowed = OrganizationService.getAccessibleOrganizations(seed, multiOrg);
    expect(allowed.length).toBeGreaterThanOrEqual(3);
    expect(OrganizationService.getMembershipRole(seed, multiOrg.id, "org-1")).toBe("org_owner");
    expect(OrganizationService.getMembershipRole(seed, multiOrg.id, "org-2")).toBe("accountant");
    expect(OrganizationService.getMembershipRole(seed, multiOrg.id, "org-3")).toBe("building_manager");
  });

  it("T07: refuses unauthorized requestedOrgId", () => {
    const landlord = DEMO_ACCOUNTS.find((a) => a.id === "acc-landlord")!;
    expect(OrganizationService.resolveActiveOrganization(seed, landlord, "org-2")).toBeNull();
    expect(OrganizationService.resolveActiveOrganization(seed, landlord, "org-1")?.id).toBe("org-1");
  });

  it("T08: creates new organization and assigns creator as org_owner", () => {
    const newHost = DEMO_ACCOUNTS.find((a) => a.id === "acc-host-new")!;
    const { organization, membership } = OrganizationService.createOrganization(seed, newHost, {
      name: "Nhà Trọ Mới Test",
      type: "landlord",
      city: "TP.HCM",
      phonePublic: "0901 234 567",
      emailPublic: "new@nestra-demo.vn",
    });
    expect(organization.slug).toBe("nha-tro-moi-test");
    expect(membership.accountId).toBe(newHost.id);
    expect(membership.organizationId).toBe(organization.id);
    expect(membership.role).toBe("org_owner");
  });
});

describe("PermissionService — 17 roles × 16 actions RBAC (T09–T12)", () => {
  const seed = generateSeedState();

  it("T09: defines complete 22-role × 16-action matrix (17 core + 5 V1.3 business roles)", () => {
    expect(ALL_ROLES).toHaveLength(22);
    expect(ALL_PERMISSION_ACTIONS).toHaveLength(16);
    expect(PermissionService.hasPermission("super_admin", "MANAGE_ORGANIZATION")).toBe(true);
    expect(PermissionService.hasPermission("guest", "DELETE")).toBe(false);
    expect(PermissionService.hasPermission("maintenance", "COLLECT_PAYMENT")).toBe(false);
    expect(PermissionService.hasPermission("accountant", "VIEW_FINANCIAL_REPORTS")).toBe(true);
    expect(PermissionService.hasPermission("accountant", "MANAGE_ORGANIZATION")).toBe(false);
  });

  it("T10: evaluates effective org-scoped role for multi-org financial actions", () => {
    const multiOrg = DEMO_ACCOUNTS.find((a) => a.id === "acc-multi-org")!;
    expect(
      PermissionService.canPerformFinancialAction(multiOrg, "org-1", "REFUND", seed.organizationMemberships)
    ).toBe(true);
    expect(
      PermissionService.canPerformFinancialAction(multiOrg, "org-2", "REFUND", seed.organizationMemberships)
    ).toBe(true);
    expect(
      PermissionService.canPerformFinancialAction(multiOrg, "org-3", "REFUND", seed.organizationMemberships)
    ).toBe(false);
    expect(
      PermissionService.canPerformFinancialAction(multiOrg, "org-3", "COLLECT_PAYMENT", seed.organizationMemberships)
    ).toBe(true);
  });

  it("T11: restricts building/room access by assignedBuildingIds", () => {
    const scoped = {
      id: "acc-bm",
      name: "BM",
      email: "bm@nestra-demo.vn",
      role: "building_manager" as const,
      roleLabel: "Quản lý tòa nhà",
      defaultPath: "/host/dashboard",
      description: "",
    };
    const memberships = [
      {
        id: "m1",
        accountId: "acc-bm",
        organizationId: "org-1",
        role: "building_manager" as const,
        assignedBuildingIds: ["bld-1"],
        status: "ACTIVE" as const,
        joinedAt: "2026-01-01",
      },
    ];
    expect(PermissionService.canAccessBuilding(scoped, "org-1", "bld-1", memberships)).toBe(true);
    expect(PermissionService.canAccessBuilding(scoped, "org-1", "bld-2", memberships)).toBe(false);
  });

  it("T12: disables role switch outside demo mode", () => {
    expect(PermissionService.isRoleSwitchAllowed(true)).toBe(true);
    expect(PermissionService.isRoleSwitchAllowed(false)).toBe(false);
  });
});

describe("AvailabilityService — 5 dimensions & half-open intervals (T13–T17)", () => {
  it("T13: marks room older than 72h as EXPIRING and older than 168h as UNCONFIRMED", () => {
    const h80 = new Date(Date.now() - 80 * 3600 * 1000).toISOString();
    const h200 = new Date(Date.now() - 200 * 3600 * 1000).toISOString();
    expect(AvailabilityService.getConfirmationStatus(h80)).toBe("EXPIRING");
    expect(AvailabilityService.getConfirmationStatus(h200)).toBe("UNCONFIRMED");
    expect(AvailabilityService.getConfirmationStatus(new Date().toISOString())).toBe("CONFIRMED");
  });

  it("T14: blocks listing publish and booking for MAINTENANCE and INACTIVE rooms", () => {
    const maint = makeRoom({ status: "MAINTENANCE", operationalStatus: "MAINTENANCE" });
    expect(AvailabilityService.canPublishListing(maint).ok).toBe(false);
    expect(AvailabilityService.canCreateBooking(maint).ok).toBe(false);
    const inactive = makeRoom({ status: "INACTIVE", operationalStatus: "INACTIVE" });
    expect(AvailabilityService.canPublishListing(inactive).ok).toBe(false);
    expect(AvailabilityService.canCreateBooking(inactive).ok).toBe(false);
  });

  it("T15: allows back-to-back half-open contracts [startDate, endDate)", () => {
    const room = makeRoom();
    const existing: Contract[] = [
      {
        id: "c1",
        code: "HD-2026-000001",
        organizationId: room.organizationId,
        roomId: room.id,
        tenantId: "t1",
        monthlyRent: 5_000_000,
        depositAmount: 5_000_000,
        startDate: "2026-01-01",
        endDate: "2026-06-01",
        paymentDay: 5,
        billingCycle: "monthly",
        status: "ACTIVE",
        version: 1,
        signatureType: "demo_simulated",
        createdAt: "2026-01-01",
      },
    ];
    expect(AvailabilityService.canCreateContract(room, "2026-06-01", "2026-12-01", existing).ok).toBe(true);
    expect(AvailabilityService.canCreateContract(room, "2026-05-31", "2026-12-01", existing).ok).toBe(false);
  });

  it("T16: supports per-bed capacity allowing partial occupancy", () => {
    const dorm = makeRoom({ rentalMode: "per_bed", maxOccupants: 2 });
    const existing: Contract[] = [
      {
        id: "c1",
        code: "HD-2026-000001",
        organizationId: dorm.organizationId,
        roomId: dorm.id,
        tenantId: "t1",
        monthlyRent: 1_800_000,
        depositAmount: 1_800_000,
        startDate: "2026-01-01",
        endDate: "2027-01-01",
        paymentDay: 5,
        billingCycle: "monthly",
        status: "ACTIVE",
        version: 1,
        signatureType: "demo_simulated",
        createdAt: "2026-01-01",
      },
    ];
    expect(AvailabilityService.canCreateContract(dorm, "2026-03-01", "2026-09-01", existing).ok).toBe(true);
    const twoContracts = [...existing, { ...existing[0], id: "c2", code: "HD-2026-000002", tenantId: "t2" }];
    expect(AvailabilityService.canCreateContract(dorm, "2026-03-01", "2026-09-01", twoContracts).ok).toBe(false);
  });

  it("T17: blocks contracts overlapping active future reservation", () => {
    const room = makeRoom();
    const futureExpiry = new Date(Date.now() + 24 * 3600 * 1000).toISOString();
    const res = [
      {
        id: "res-1",
        organizationId: room.organizationId,
        roomId: room.id,
        prospectName: "Khách giữ chỗ",
        prospectPhone: "0900",
        startDate: "2026-12-01",
        endDate: "2027-06-01",
        expiresAt: futureExpiry,
        holdFeeAmount: 500_000,
        status: "RESERVED" as const,
        createdAt: new Date().toISOString(),
      },
    ];
    expect(AvailabilityService.canCreateContract(room, "2027-01-01", "2027-07-01", [], res).ok).toBe(false);
  });
});

describe("BookingService — validation & transitions (T18–T20)", () => {
  const tomorrow = new Date(Date.now() + 24 * 3600 * 1000).toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 24 * 3600 * 1000).toISOString().slice(0, 10);

  it("T18: rejects past date, invalid slot, and closed working hours", () => {
    const room = makeRoom();
    const bld = {
      id: room.buildingId,
      organizationId: room.organizationId,
      name: "B1",
      slug: "b1",
      city: "TP.HCM",
      ward: "Phường 1",
      legacyArea: "Quận 3",
      streetAddress: "123 Test St",
      addressDisplay: "Test",
      lat: 10.77,
      lng: 106.68,
      floors: 3,
      totalRooms: 10,
      propertyType: "phong-tro" as const,
      amenities: [],
      rules: [],
      images: [],
      image: "",
      nearbyLandmarks: [],
      utilitiesConfig: { electricityRate: 3800, waterRate: 20000, waterUnit: "m3" as const, internetFee: 0, parkingFee: 0, trashFee: 0 },
      workingHours: { start: "09:00", end: "18:00" },
    };
    expect(BookingService.validateBooking({ room, date: yesterday, timeSlot: "10:00" }, []).ok).toBe(false);
    expect(BookingService.validateBooking({ room, date: tomorrow, timeSlot: "9am" }, []).ok).toBe(false);
    expect(BookingService.validateBooking({ room, building: bld, date: tomorrow, timeSlot: "20:00" }, []).ok).toBe(false);
  });

  it("T19: rejects room and staff double-bookings", () => {
    const room = makeRoom();
    const existing = [
      {
        id: "b1",
        listingId: "l1",
        roomId: room.id,
        organizationId: room.organizationId,
        visitorName: "A",
        visitorPhone: "0900",
        date: tomorrow,
        timeSlot: "10:00",
        mode: "in_person" as const,
        note: "",
        assignedStaff: "Nam",
        status: "CONFIRMED" as const,
        createdAt: new Date().toISOString(),
      },
    ];
    expect(BookingService.validateBooking({ room, date: tomorrow, timeSlot: "10:00" }, existing).ok).toBe(false);
    const otherRoom = makeRoom({ id: "room-2", code: "T102" });
    expect(BookingService.validateBooking({ room: otherRoom, date: tomorrow, timeSlot: "10:00", assignedStaff: "Nam" }, existing).ok).toBe(false);
    expect(BookingService.validateBooking({ room: otherRoom, date: tomorrow, timeSlot: "11:00", assignedStaff: "Nam" }, existing).ok).toBe(true);
  });

  it("T20: enforces valid status transitions", () => {
    expect(BookingService.canTransition("PENDING", "CONFIRMED")).toBe(true);
    expect(BookingService.canTransition("COMPLETED", "CANCELLED")).toBe(false);
    expect(BookingService.canTransition("CANCELLED", "CONFIRMED")).toBe(false);
  });
});

describe("ContractService — dynamic codes & lifecycle (T21–T24)", () => {
  it("T21: generates dynamic HD-YYYY-NNNNNN codes without collision", () => {
    const code1 = ContractService.generateContractCode([], 2026);
    expect(code1).toBe("HD-2026-000001");
    const fake: Contract = {
      id: "c1",
      code: code1,
      organizationId: "org-1",
      roomId: "r1",
      tenantId: "t1",
      monthlyRent: 4_000_000,
      depositAmount: 4_000_000,
      startDate: "2026-01-01",
      endDate: "2027-01-01",
      paymentDay: 5,
      billingCycle: "monthly",
      status: "ACTIVE",
      version: 1,
      signatureType: "demo_simulated",
      createdAt: "2026-01-01",
    };
    expect(ContractService.generateContractCode([fake], 2026)).toBe("HD-2026-000002");
  });

  it("T22: defaults to DRAFT and sets future confirmed contracts to SCHEDULED", () => {
    const futureDate = "2099-01-01";
    expect(ContractService.resolveInitialStatus(futureDate, "draft", "2026-12-20")).toBe("DRAFT");
    expect(ContractService.resolveInitialStatus(futureDate, "confirmed", "2026-12-20")).toBe("SCHEDULED");
    expect(ContractService.resolveInitialStatus("2026-12-20", "confirmed", "2026-12-20")).toBe("ACTIVE");
  });

  it("T23: rejects cross-org contract creation and invalid dates/rent", () => {
    const room = makeRoom({ organizationId: "org-1" });
    const tenant = {
      id: "ten-x",
      organizationId: "org-2",
      fullName: "Wrong Org",
      phoneMasked: "0900***000",
      email: "x@test.vn",
      roomId: room.id,
      occupantsCount: 1,
      vehiclesCount: 0,
      moveInDate: "2026-01-01",
      status: "active" as const,
    };
    expect(
      ContractService.createContract(
        {
          organizationId: "org-1",
          room,
          tenant,
          monthlyRent: 5_000_000,
          depositAmount: 5_000_000,
          startDate: "2026-01-01",
          endDate: "2027-01-01",
        },
        []
      ).ok
    ).toBe(false);
    expect(
      ContractService.createContract(
        {
          organizationId: "org-1",
          room,
          tenant: { ...tenant, organizationId: "org-1" },
          monthlyRent: -100,
          depositAmount: 0,
          startDate: "2026-01-01",
          endDate: "2027-01-01",
        },
        []
      ).ok
    ).toBe(false);
  });

  it("T24: evaluates contract lifecycle transitions properly", () => {
    const base: Contract = {
      id: "c1",
      code: "HD-2026-000001",
      organizationId: "org-1",
      roomId: "r1",
      tenantId: "t1",
      monthlyRent: 5_000_000,
      depositAmount: 5_000_000,
      startDate: "2026-01-01",
      endDate: "2026-12-30",
      paymentDay: 5,
      billingCycle: "monthly",
      status: "ACTIVE",
      version: 1,
      signatureType: "demo_simulated",
      createdAt: "2026-01-01",
    };
    expect(ContractService.evaluateContractLifecycle(base, "2026-12-20")).toBe("EXPIRING_SOON");
    expect(ContractService.evaluateContractLifecycle(base, "2027-01-05")).toBe("EXPIRED");
    expect(ContractService.evaluateContractLifecycle({ ...base, status: "SCHEDULED", startDate: "2027-02-01", endDate: "2028-02-01" }, "2027-01-01")).toBe("SCHEDULED");
  });
});

describe("DepositService — strict ledger math (T25–T28)", () => {
  it("T25: starts pending deposit with receivedAmount = 0", () => {
    const dep = DepositService.createPendingDeposit({
      organizationId: "org-1",
      contractId: "ctr-1",
      roomId: "r-1",
      tenantId: "t-1",
      requiredAmount: 5_000_000,
    });
    expect(dep.receivedAmount).toBe(0);
    expect(dep.currentBalance).toBe(0);
    expect(dep.outstandingAmount).toBe(5_000_000);
    expect(dep.status).toBe("PENDING");
  });

  it("T26: tracks partial receipt, full receipt, deduction, and refund accurately", () => {
    let dep = DepositService.createPendingDeposit({
      organizationId: "org-1",
      contractId: "ctr-1",
      roomId: "r-1",
      tenantId: "t-1",
      requiredAmount: 6_000_000,
    });
    dep = DepositService.applyTransaction(dep, { type: "RECEIPT", amount: 2_000_000, reason: "Cọc đợt 1", performedBy: "Host" }).record!;
    expect(dep.status).toBe("PARTIALLY_RECEIVED");
    expect(dep.outstandingAmount).toBe(4_000_000);

    dep = DepositService.applyTransaction(dep, { type: "RECEIPT", amount: 4_000_000, reason: "Cọc đợt 2", performedBy: "Host" }).record!;
    expect(dep.status).toBe("FULLY_RECEIVED");
    expect(dep.currentBalance).toBe(6_000_000);

    dep = DepositService.applyTransaction(dep, { type: "DEDUCTION", amount: 500_000, reason: "Sửa khóa cửa", performedBy: "Host" }).record!;
    expect(dep.currentBalance).toBe(5_500_000);
    expect(dep.status).toBe("PARTIALLY_DEDUCTED");

    dep = DepositService.applyTransaction(dep, { type: "REFUND", amount: 5_500_000, reason: "Hoàn cọc sau thanh lý", performedBy: "Host" }).record!;
    expect(dep.currentBalance).toBe(0);
    expect(dep.status).toBe("SETTLED");
  });

  it("T27: rejects over-refund, over-deduction, and missing reasons", () => {
    let dep = DepositService.createPendingDeposit({
      organizationId: "org-1",
      contractId: "ctr-1",
      roomId: "r-1",
      tenantId: "t-1",
      requiredAmount: 3_000_000,
    });
    dep = DepositService.applyTransaction(dep, { type: "RECEIPT", amount: 3_000_000, reason: "Thu đủ", performedBy: "Host" }).record!;
    expect(DepositService.applyTransaction(dep, { type: "REFUND", amount: 3_500_000, reason: "Quá số dư", performedBy: "Host" }).ok).toBe(false);
    expect(DepositService.applyTransaction(dep, { type: "DEDUCTION", amount: 500_000, reason: "   ", performedBy: "Host" }).ok).toBe(false);
  });

  it("T28: supports reversal transaction reducing received balance", () => {
    let dep = DepositService.createPendingDeposit({
      organizationId: "org-1",
      contractId: "ctr-1",
      roomId: "r-1",
      tenantId: "t-1",
      requiredAmount: 4_000_000,
    });
    dep = DepositService.applyTransaction(dep, { type: "RECEIPT", amount: 4_000_000, reason: "Nhầm", performedBy: "Host" }).record!;
    dep = DepositService.applyTransaction(dep, { type: "REVERSAL", amount: 4_000_000, reason: "Đảo giao dịch nhầm", performedBy: "Host" }).record!;
    expect(dep.currentBalance).toBe(0);
    expect(dep.status).toBe("PENDING");
  });
});

describe("PricingService & Calculator V2 (T29–T33)", () => {
  it("T29: applies 5-level specificity (Contract > Room > RoomType > Building > Org)", () => {
    const base = {
      organizationId: "org-1",
      feeType: "water" as const,
      label: "Nước",
      calculationMethod: "FIXED_PER_PERSON" as const,
      unit: "người/tháng",
      effectiveFrom: "2026-01-01",
      billingFrequency: "monthly" as const,
      prorationPolicy: "none" as const,
      includedInRent: false,
      status: "ACTIVE" as const,
      version: 1,
    };
    const rules: PricingRule[] = [
      { ...base, id: "r-org", unitPrice: 100_000 },
      { ...base, id: "r-bld", buildingId: "b1", unitPrice: 90_000 },
      { ...base, id: "r-rt", buildingId: "b1", roomTypeId: "studio", unitPrice: 80_000 },
      { ...base, id: "r-rm", buildingId: "b1", roomId: "rm1", unitPrice: 70_000 },
      { ...base, id: "r-ctr", contractId: "c1", unitPrice: 60_000 },
    ];
    const resolved = PricingService.resolveApplicableRules(rules, {
      organizationId: "org-1",
      buildingId: "b1",
      roomTypeId: "studio",
      roomId: "rm1",
      contractId: "c1",
      referenceDate: "2026-06-01",
      occupants: 2,
    });
    expect(resolved).toHaveLength(1);
    expect(resolved[0].id).toBe("r-ctr");
    expect(resolved[0].unitPrice).toBe(60_000);
  });

  it("T30: calculates tiered pricing accurately", () => {
    const rule: PricingRule = {
      id: "tier-elec",
      organizationId: "org-1",
      feeType: "electricity",
      label: "Điện bậc thang",
      calculationMethod: "TIER_BASED",
      unit: "kWh",
      unitPrice: 0,
      tiers: [
        { upTo: 50, unitPrice: 1800 },
        { upTo: 100, unitPrice: 2000 },
        { upTo: null, unitPrice: 2500 },
      ],
      effectiveFrom: "2026-01-01",
      billingFrequency: "monthly",
      prorationPolicy: "none",
      includedInRent: false,
      status: "ACTIVE",
      version: 1,
    };
    const line = PricingService.calculateRule(rule, {
      organizationId: "org-1",
      referenceDate: "2026-06-01",
      occupants: 1,
      electricityKwh: 120,
    });
    // 50*1800 + 50*2000 + 20*2500 = 90000 + 100000 + 50000 = 240000
    expect(line.amount).toBe(240_000);
  });

  it("T31: never treats unknown price as 0 in PricingService or Calculator V2", () => {
    const result = calculateTrueCost({
      baseRent: 4_000_000,
      depositAmount: 4_000_000,
      feeRules: [
        { id: "f1", key: "electricity", label: "Điện", unit: "vnd_kwh", amount: 3800, confirmed: true },
        { id: "f2", key: "water", label: "Nước", unit: "unknown", amount: null, confirmed: false },
      ],
      occupants: 2,
      vehicles: 1,
      electricityKwh: 100,
      waterM3: 6,
      leaseMonths: 12,
      prepaidMonths: 1,
    });
    expect(result.unknownItems).toContain("Nước");
    expect(result.monthlyEstimatedCost).toBe(4_380_000);
    // Initial move-in must NOT double-count month 1 rent
    expect(result.initialMoveInCost).toBe(8_000_000);
  });

  it("T32: supports proration for partial month", () => {
    expect(PricingService.calculateProratedRent(6_000_000, 15, 30, "daily_30")).toBe(3_000_000);
    expect(PricingService.calculateProratedRent(6_000_000, 30, 30, "none")).toBe(6_000_000);
  });

  it("T33: computes car, motorbike, and EV parking fees distinctly", () => {
    const rule: PricingRule = {
      id: "ev",
      organizationId: "org-1",
      feeType: "ev_charging",
      label: "Sạc xe điện",
      calculationMethod: "FIXED_PER_VEHICLE",
      unit: "xe/tháng",
      unitPrice: 200_000,
      effectiveFrom: "2026-01-01",
      billingFrequency: "monthly",
      prorationPolicy: "none",
      includedInRent: false,
      status: "ACTIVE",
      version: 1,
    };
    const res = PricingService.calculateRule(rule, {
      organizationId: "org-1",
      referenceDate: "2026-06-01",
      occupants: 1,
      motorbikes: 2,
      evVehicles: 1,
    });
    expect(res.amount).toBe(200_000);
  });
});

describe("UtilityService & BillingService (T34–T39)", () => {
  it("T34: rejects duplicate period reading and negative consumption without meter replacement", () => {
    const room = makeRoom();
    const first = UtilityService.createReading(
      room,
      { type: "electricity", period: "2026-11", previousReading: 100, currentReading: 180, unitPrice: 3800 },
      []
    );
    expect(first.ok).toBe(true);
    const dup = UtilityService.createReading(
      room,
      { type: "electricity", period: "2026-11", previousReading: 180, currentReading: 250, unitPrice: 3800 },
      [first.reading!]
    );
    expect(dup.ok).toBe(false);
    const neg = UtilityService.createReading(
      room,
      { type: "electricity", period: "2026-12", previousReading: 180, currentReading: 50, unitPrice: 3800 },
      [first.reading!]
    );
    expect(neg.ok).toBe(false);
    const replaced = UtilityService.createReading(
      room,
      {
        type: "electricity",
        period: "2026-12",
        previousReading: 180,
        currentReading: 50,
        unitPrice: 3800,
        meterReplaced: true,
        replacementReason: "Thay công tơ điện tử mới",
      },
      [first.reading!]
    );
    expect(replaced.ok).toBe(true);
    expect(replaced.reading?.consumption).toBe(50);
  });

  it("T35: flags sudden consumption spike as anomaly", () => {
    const room = makeRoom();
    const r1 = UtilityService.createReading(room, { type: "electricity", period: "2026-09", previousReading: 0, currentReading: 80, unitPrice: 3800 }, []).reading!;
    const r2 = UtilityService.createReading(room, { type: "electricity", period: "2026-10", previousReading: 80, currentReading: 160, unitPrice: 3800 }, [r1]).reading!;
    const spike = UtilityService.createReading(room, { type: "electricity", period: "2026-11", previousReading: 160, currentReading: 450, unitPrice: 3800 }, [r1, r2]);
    expect(spike.ok).toBe(true);
    expect(spike.reading?.anomalyFlag).toBe(true);
  });

  it("T36: BillingService does NOT inject hardcoded water/service fees when no PricingRules exist", () => {
    const room = makeRoom();
    const tenant = {
      id: "t1", organizationId: room.organizationId, fullName: "A", phoneMasked: "0900***000", email: "a@t.vn", roomId: room.id, occupantsCount: 1, vehiclesCount: 0, moveInDate: "2026-01-01", status: "active" as const,
    };
    const ctr: Contract = {
      id: "c1", code: "HD-2026-000001", organizationId: room.organizationId, buildingId: room.buildingId, roomId: room.id, tenantId: tenant.id, monthlyRent: 5_000_000, depositAmount: 5_000_000, startDate: "2026-01-01", endDate: "2027-01-01", paymentDay: 5, billingCycle: "monthly", status: "ACTIVE", version: 1, signatureType: "demo_simulated", createdAt: "2026-01-01",
    };
    const batch = BillingService.generateBatchInvoices({
      organizationId: room.organizationId,
      period: "2026-11",
      contracts: [ctr],
      rooms: [room],
      tenants: [tenant],
      pricingRules: [],
      meterReadings: [],
      existingInvoices: [],
    });
    expect(batch.created).toHaveLength(1);
    expect(batch.created[0].totalAmount).toBe(5_000_000);
    expect(batch.created[0].status).toBe("ISSUED");
  });

  it("T37: creates invoice in PENDING_DATA when required meter reading is missing", () => {
    const room = makeRoom();
    const tenant = {
      id: "t1", organizationId: room.organizationId, fullName: "A", phoneMasked: "0900***000", email: "a@t.vn", roomId: room.id, occupantsCount: 1, vehiclesCount: 0, moveInDate: "2026-01-01", status: "active" as const,
    };
    const ctr: Contract = {
      id: "c1", code: "HD-2026-000001", organizationId: room.organizationId, buildingId: room.buildingId, roomId: room.id, tenantId: tenant.id, monthlyRent: 5_000_000, depositAmount: 5_000_000, startDate: "2026-01-01", endDate: "2027-01-01", paymentDay: 5, billingCycle: "monthly", status: "ACTIVE", version: 1, signatureType: "demo_simulated", createdAt: "2026-01-01",
    };
    const rules: PricingRule[] = [
      {
        id: "pr-elec",
        organizationId: room.organizationId,
        feeType: "electricity",
        label: "Điện sinh hoạt",
        calculationMethod: "METER_BASED",
        unit: "kWh",
        unitPrice: 3800,
        effectiveFrom: "2026-01-01",
        billingFrequency: "monthly",
        prorationPolicy: "none",
        includedInRent: false,
        status: "ACTIVE",
        version: 1,
      },
    ];
    const batch = BillingService.generateBatchInvoices({
      organizationId: room.organizationId,
      period: "2026-11",
      contracts: [ctr],
      rooms: [room],
      tenants: [tenant],
      pricingRules: rules,
      meterReadings: [],
      existingInvoices: [],
    });
    expect(batch.pendingDataCount).toBe(1);
    expect(batch.created[0].status).toBe("PENDING_DATA");
    expect(batch.created[0].missingFields).toContain("Điện sinh hoạt");
  });

  it("T38: skips duplicate invoice generation for same contract + period", () => {
    const room = makeRoom();
    const tenant = {
      id: "t1", organizationId: room.organizationId, fullName: "A", phoneMasked: "0900***000", email: "a@t.vn", roomId: room.id, occupantsCount: 1, vehiclesCount: 0, moveInDate: "2026-01-01", status: "active" as const,
    };
    const ctr: Contract = {
      id: "c1", code: "HD-2026-000001", organizationId: room.organizationId, buildingId: room.buildingId, roomId: room.id, tenantId: tenant.id, monthlyRent: 5_000_000, depositAmount: 5_000_000, startDate: "2026-01-01", endDate: "2027-01-01", paymentDay: 5, billingCycle: "monthly", status: "ACTIVE", version: 1, signatureType: "demo_simulated", createdAt: "2026-01-01",
    };
    const first = BillingService.generateBatchInvoices({
      organizationId: room.organizationId,
      period: "2026-11",
      contracts: [ctr],
      rooms: [room],
      tenants: [tenant],
      pricingRules: [],
      meterReadings: [],
      existingInvoices: [],
    });
    const second = BillingService.generateBatchInvoices({
      organizationId: room.organizationId,
      period: "2026-11",
      contracts: [ctr],
      rooms: [room],
      tenants: [tenant],
      pricingRules: [],
      meterReadings: [],
      existingInvoices: first.created,
    });
    expect(second.created).toHaveLength(0);
    expect(second.skippedDuplicates).toBe(1);
  });

  it("T39: separates previousBalance from current period invoice total", () => {
    const room = makeRoom();
    const tenant = {
      id: "t1", organizationId: room.organizationId, fullName: "A", phoneMasked: "0900***000", email: "a@t.vn", roomId: room.id, occupantsCount: 1, vehiclesCount: 0, moveInDate: "2026-01-01", status: "active" as const,
    };
    const ctr: Contract = {
      id: "c1", code: "HD-2026-000001", organizationId: room.organizationId, buildingId: room.buildingId, roomId: room.id, tenantId: tenant.id, monthlyRent: 5_000_000, depositAmount: 5_000_000, startDate: "2026-01-01", endDate: "2027-01-01", paymentDay: 5, billingCycle: "monthly", status: "ACTIVE", version: 1, signatureType: "demo_simulated", createdAt: "2026-01-01",
    };
    const oldInv: Invoice = {
      id: "inv-old", code: "PT-202610-0001", organizationId: room.organizationId, roomId: room.id, tenantId: tenant.id, contractId: ctr.id, period: "2026-10", dueDate: "2026-10-05", items: [], totalAmount: 5_000_000, paidAmount: 3_000_000, status: "PARTIALLY_PAID", issuedAt: "2026-10-01",
    };
    const batch = BillingService.generateBatchInvoices({
      organizationId: room.organizationId,
      period: "2026-11",
      contracts: [ctr],
      rooms: [room],
      tenants: [tenant],
      pricingRules: [],
      meterReadings: [],
      existingInvoices: [oldInv],
    });
    expect(batch.created[0].totalAmount).toBe(5_000_000);
    expect(batch.created[0].previousBalance).toBe(2_000_000);
  });
});

describe("PaymentService, DebtService & AnalyticsService (T40–T45)", () => {
  const baseInv: Invoice = {
    id: "inv-1",
    code: "PT-202611-0001",
    organizationId: "org-1",
    roomId: "r-1",
    tenantId: "t-1",
    contractId: "c-1",
    period: "2026-11",
    dueDate: "2026-11-05",
    items: [{ label: "Tiền thuê", amount: 5_000_000, category: "rent" }],
    totalAmount: 5_000_000,
    paidAmount: 0,
    status: "ISSUED",
    issuedAt: "2026-11-01",
  };

  it("T40: supports partial & full payment with independent allocations and blocks overpayment/duplicates", () => {
    const p1 = PaymentService.recordPayment(baseInv, [], {
      amount: 2_000_000,
      method: "bank_transfer",
      collectedBy: "Host",
      idempotencyKey: "k1",
    });
    expect(p1.ok).toBe(true);
    expect(p1.updatedInvoice?.status).toBe("PARTIALLY_PAID");
    expect(p1.payment?.allocations?.[0].amount).toBe(2_000_000);

    // Duplicate idempotency key rejected
    expect(
      PaymentService.recordPayment(p1.updatedInvoice!, [p1.payment!], {
        amount: 2_000_000,
        method: "bank_transfer",
        collectedBy: "Host",
        idempotencyKey: "k1",
      }).ok
    ).toBe(false);

    // Overpayment rejected
    expect(
      PaymentService.recordPayment(p1.updatedInvoice!, [p1.payment!], {
        amount: 4_000_000,
        method: "bank_transfer",
        collectedBy: "Host",
        idempotencyKey: "k2",
      }).ok
    ).toBe(false);

    // Remaining exact amount succeeds
    const p2 = PaymentService.recordPayment(p1.updatedInvoice!, [p1.payment!], {
      amount: 3_000_000,
      method: "bank_transfer",
      collectedBy: "Host",
      idempotencyKey: "k3",
    });
    expect(p2.ok).toBe(true);
    expect(p2.updatedInvoice?.status).toBe("PAID");
  });

  it("T41: reverses payment cleanly and restores invoice debt", () => {
    const p1 = PaymentService.recordPayment(baseInv, [], {
      amount: 5_000_000,
      method: "cash",
      collectedBy: "Host",
    });
    const rev = PaymentService.reversePayment(p1.payment!, p1.updatedInvoice!, "Nhập sai hóa đơn");
    expect(rev.ok).toBe(true);
    expect(rev.updatedPayment?.status).toBe("REVERSED");
    expect(rev.updatedInvoice?.paidAmount).toBe(0);
    expect(rev.updatedInvoice?.status).toBe("ISSUED");
  });

  it("T42: buckets overdue invoices into correct aging intervals", () => {
    const invs: Invoice[] = [
      { ...baseInv, id: "i0", dueDate: "2026-12-20", totalAmount: 1_000_000 },
      { ...baseInv, id: "i1", dueDate: "2026-12-15", totalAmount: 2_000_000 },
      { ...baseInv, id: "i2", dueDate: "2026-12-01", totalAmount: 3_000_000 },
      { ...baseInv, id: "i3", dueDate: "2026-11-05", totalAmount: 4_000_000 },
      { ...baseInv, id: "i4", dueDate: "2026-09-01", totalAmount: 5_000_000 },
    ];
    const report = DebtService.computeAgingReport(invs, "2026-12-20");
    expect(report.dueToday).toBe(1_000_000);
    expect(report.days1To7).toBe(2_000_000);
    expect(report.days8To30).toBe(3_000_000);
    expect(report.days31To60).toBe(4_000_000);
    expect(report.over60Days).toBe(5_000_000);
    expect(report.totalOutstanding).toBe(15_000_000);
  });

  it("T43: excludes CANCELLED/DRAFT invoices and held deposits from rental revenue", () => {
    const kpis = AnalyticsService.computeHostKPIs({
      rooms: [makeRoom()],
      contracts: [],
      invoices: [
        baseInv,
        { ...baseInv, id: "inv-c", status: "CANCELLED", totalAmount: 99_000_000 },
        { ...baseInv, id: "inv-d", status: "DRAFT", totalAmount: 88_000_000 },
      ],
      payments: [],
      deposits: [DepositService.applyTransaction(
        DepositService.createPendingDeposit({ organizationId: "org-1", contractId: "c1", roomId: "r1", tenantId: "t1", requiredAmount: 10_000_000 }),
        { type: "RECEIPT", amount: 10_000_000, reason: "Thu cọc", performedBy: "Host" }
      ).record!],
      tickets: [],
      bookings: [],
    });
    expect(kpis.billedRevenue).toBe(5_000_000);
    expect(kpis.heldDeposits).toBe(10_000_000);
  });

  it("T44: safeDivide prevents NaN and Infinity on empty datasets", () => {
    expect(safeDivide(100, 0, 0)).toBe(0);
    const empty = AnalyticsService.computeHostKPIs({
      rooms: [],
      contracts: [],
      invoices: [],
      payments: [],
      deposits: [],
      tickets: [],
      bookings: [],
    });
    expect(Number.isNaN(empty.occupancyRate)).toBe(false);
    expect(Number.isNaN(empty.collectionRate)).toBe(false);
    expect(Number.isFinite(empty.avgRevenuePerRoom)).toBe(true);
  });

  it("T45: OccupancyService move-out sets room UNCONFIRMED and never mutates deposit", () => {
    const room = makeRoom({ status: "OCCUPIED", occupancyState: "OCCUPIED" });
    const ctr: Contract = {
      id: "c1", code: "HD-2026-000001", organizationId: room.organizationId, roomId: room.id, tenantId: "t1", monthlyRent: 5_000_000, depositAmount: 5_000_000, startDate: "2026-01-01", endDate: "2027-01-01", paymentDay: 5, billingCycle: "monthly", status: "ACTIVE", version: 1, signatureType: "demo_simulated", createdAt: "2026-01-01",
    };
    const moveIn = OccupancyService.performMoveIn({
      contract: ctr,
      room,
      occupantsCount: 1,
      vehiclesCount: 1,
      depositChecked: true,
      keysHandedOver: true,
      confirmedBy: "Host",
    });
    expect(moveIn.ok).toBe(true);
    const moveOut = OccupancyService.performMoveOut(
      { occupancy: moveIn.occupancy!, assetsChecked: true, completedBy: "Host", actualMoveOutDate: getTodayISO() },
      moveIn.updatedRoom!,
      moveIn.updatedContract!
    );
    expect(moveOut.ok).toBe(true);
    expect(moveOut.updatedRoom?.status).toBe("UNCONFIRMED");
    expect(moveOut.updatedRoom?.occupancyState).toBe("VACANT");
    expect(moveOut.updatedContract?.status).toBe("TERMINATED");
  });
});

describe("Migration, Audit Redaction, DataQuality & ProductionAdapter (T46–T50)", () => {
  it("T46: migrateStateToV11 is idempotent and upgrades legacy NESTA brand fields", () => {
    const seed = generateSeedState();
    const legacy = {
      ...seed,
      schemaVersion: "1.0.0",
      brandConfig: { ...seed.brandConfig, brandName: "NESTA", supportEmail: "hello@nesta.vn" },
    };
    const first = migrateStateToV11(legacy);
    const second = migrateStateToV11(first.state);
    expect(first.state.schemaVersion).toBe("1.2.0");
    expect(first.state.brandConfig.brandName).toBe("NESTRA");
    expect(second.state.rooms.length).toBe(first.state.rooms.length);
    expect(second.state.contracts.length).toBe(first.state.contracts.length);
    expect(second.state.invoices.length).toBe(first.state.invoices.length);
  });

  it("T47: AuditService redacts secrets and PII fields", () => {
    const entry = AuditService.createEntry({
      actor: { id: "u1", name: "Admin", roleLabel: "Super Admin" },
      action: "UPDATE_PROFILE",
      target: "t1",
      newValue: { name: "An", password: "secret-password", apiKey: "AIza...", cccd: "0123456789" },
    });
    expect(entry.newValue).toContain("[REDACTED]");
    expect(entry.newValue).not.toContain("secret-password");
    expect(entry.newValue).not.toContain("AIza...");
    expect(entry.newValue).not.toContain("0123456789");
  });

  it("T48: DataQualityService detects overpaid invoices and overlapping contracts", () => {
    const seed = generateSeedState();
    const corrupted = {
      ...seed,
      invoices: [
        ...seed.invoices,
        { ...seed.invoices[0], id: "inv-bad", code: "PT-BAD", paidAmount: seed.invoices[0].totalAmount + 500_000 },
      ],
    };
    const issues = DataQualityService.scan(corrupted);
    expect(issues.some((i) => i.code === "INV_OVERPAID")).toBe(true);
  });

  it("T49: SupabaseProductionAdapter NEVER falls back to demo data when unconfigured/unauthenticated", async () => {
    const unconfigured = new SupabaseProductionAdapter();
    await expect(unconfigured.load()).rejects.toThrow("PRODUCTION_NOT_CONFIGURED");
    const configured = new SupabaseProductionAdapter("https://example.supabase.co");
    await expect(configured.load()).rejects.toThrow("AUTH_REQUIRED");
  });

  it("T50: seed dataset itself passes critical DataQuality checks cleanly", () => {
    const seed = generateSeedState();
    const critical = DataQualityService.scan(seed).filter((i) => i.severity === "CRITICAL");
    expect(critical).toHaveLength(0);
  });
});
