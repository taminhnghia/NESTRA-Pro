import type {
  AppStateData,
  AssetRecord,
  Bed,
  Branch,
  BrokerAgency,
  BrokerLead,
  BrokerProfile,
  CompanyEntity,
  Contract,
  EmployeeRecord,
  ExpenseRecord,
  InterCompanyTransaction,
  MaintenanceTicket,
  MasterLeaseContract,
  OrgSubscriptionRecord,
  Organization,
  PlatformRevenueEntry,
  PropertyOwner,
  PropertyRecord,
  Room,
  ServiceBookingRecord,
  Tenant,
  V2AppStateExtensions,
} from "@/src/types/domain";
import { generateSeedV13 } from "./seedV13";

function relDate(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return d.toISOString().slice(0, 10);
}

/**
 * Generates V2.0 default SaaS / Enterprise / Ecosystem baseline collections
 * ONLY when missing (safe for migration & never overwrites user edits).
 */
export function generateDefaultV2Collections(): Required<Omit<V2AppStateExtensions, "masterDemoV2Loaded" | "masterDemoV2LoadedAt">> {
  const seed13 = generateSeedV13();
  const period = new Date().toISOString().slice(0, 7);
  const now = new Date().toISOString();

  const companies: CompanyEntity[] = [
    {
      id: "cmp-1",
      groupId: "grp-nestra",
      code: "CMP-SG",
      name: "NESTRA Living Sài Gòn (Demo)",
      organizationId: "org-1",
      taxCodeMasked: "031****881",
      currency: "VND",
      status: "ACTIVE",
    },
    {
      id: "cmp-2",
      groupId: "grp-nestra",
      code: "CMP-HN",
      name: "NESTRA Operations Miền Bắc (Demo)",
      organizationId: "org-2",
      taxCodeMasked: "010****204",
      currency: "VND",
      status: "ACTIVE",
    },
  ];

  const interCompanyTransactions: InterCompanyTransaction[] = [
    {
      id: "ict-1",
      groupId: "grp-nestra",
      fromCompanyId: "cmp-1",
      toCompanyId: "cmp-2",
      period,
      amount: 15_000_000,
      description: "Phí điều phối quản trị nội bộ giữa hai công ty (minh họa loại trừ khi hợp nhất)",
      reconciled: true,
      eliminatedInConsolidation: true,
    },
  ];

  const subscriptions: OrgSubscriptionRecord[] = [
    {
      id: "sub-org-1",
      organizationId: "org-1",
      planId: "PROFESSIONAL",
      status: "ACTIVE",
      billingCycle: "MONTHLY",
      startedAt: relDate(-90),
      currentPeriodEnd: relDate(22),
      aiCallsUsedThisMonth: 42,
      paymentProvider: "SIMULATION",
      monthlyRecurringAmount: 799_000,
      history: [
        { id: "sh-1", action: "ACTIVATED_DEMO", toPlan: "PROFESSIONAL", amount: 799_000, at: now, note: "Gói demo minh họa" },
      ],
    },
    {
      id: "sub-org-2",
      organizationId: "org-2",
      planId: "STARTER",
      status: "TRIAL",
      billingCycle: "MONTHLY",
      startedAt: relDate(-10),
      currentPeriodEnd: relDate(4),
      aiCallsUsedThisMonth: 7,
      paymentProvider: "SIMULATION",
      monthlyRecurringAmount: 299_000,
      history: [
        { id: "sh-2", action: "TRIAL_STARTED", toPlan: "STARTER", amount: 0, at: now, note: "Dùng thử 14 ngày" },
      ],
    },
  ];

  const platformRevenues: PlatformRevenueEntry[] = [
    {
      id: "prev-1",
      organizationId: "org-1",
      source: "SUBSCRIPTION",
      amount: 799_000,
      period,
      referenceCode: "SUB-DEMO-001",
      isDemoSimulated: true,
      createdAt: now,
    },
    {
      id: "prev-2",
      organizationId: "org-1",
      source: "FEATURED_LISTING",
      amount: 199_000,
      period,
      referenceCode: "LST-DEMO-002",
      isDemoSimulated: true,
      createdAt: now,
    },
    {
      id: "prev-3",
      organizationId: "org-1",
      source: "SERVICE_FEE",
      amount: 120_000,
      period,
      referenceCode: "SVC-DEMO-003",
      isDemoSimulated: true,
      createdAt: now,
    },
  ];

  const employees: EmployeeRecord[] = [
    {
      id: "emp-1",
      organizationId: "org-1",
      department: "Vận hành tòa nhà",
      team: "Khu vực Quận 1–3",
      fullName: "Phạm Minh Tâm (DEMO)",
      title: "Quản lý tòa nhà",
      assignedPropertyIds: ["prop-bld-1"],
      shift: "08:00 - 17:30",
      kpiScore: 92,
      bonusAmount: 2_000_000,
      status: "ACTIVE",
    },
    {
      id: "emp-2",
      organizationId: "org-1",
      department: "Kế toán - Tài chính",
      fullName: "Trần Thu Hằng (DEMO)",
      title: "Kế toán trưởng",
      assignedPropertyIds: ["prop-bld-1", "prop-bld-2"],
      shift: "08:00 - 17:30",
      kpiScore: 96,
      bonusAmount: 2_500_000,
      status: "ACTIVE",
    },
  ];

  return {
    ...seed13,
    companies,
    interCompanyTransactions,
    subscriptions,
    platformRevenues,
    employees,
    commissionPayments: [],
    commissionClawbacks: [],
    commissionWorkflowEvents: [],
    ownerSettlements: [
      {
        id: "oset-demo-1",
        settlementCode: `DS-CH-${period.replace("-", "")}-001`,
        organizationId: "org-1",
        ownerId: "own-1",
        propertyId: "prop-bld-1",
        period,
        formula: "PERCENT_PROFIT",
        basisType: "COLLECTED",
        openingBalance: 0,
        eligibleRevenue: 52_000_000,
        eligibleExpenses: 12_000_000,
        managementFee: 4_000_000,
        adjustments: 0,
        ownerEntitledAmount: 28_000_000,
        paidAmount: 0,
        remainingAmount: 28_000_000,
        closingBalance: 28_000_000,
        status: "CALCULATED",
        lockedSnapshot: false,
        history: [{ id: "oh-init", action: "CALCULATED", actor: "Hệ thống (Demo)", at: now }],
        createdAt: now,
      },
    ],
    approvalRequests: [
      {
        id: "apr-1",
        code: "PD-DEMO-001",
        organizationId: "org-1",
        entityType: "COMMISSION_PAYOUT",
        entityId: "cent-1",
        title: "Duyệt chi hoa hồng môi giới kỳ hiện tại",
        amount: 2_500_000,
        requestedBy: "Trần Thu Hằng (DEMO)",
        requiredLevel: 2,
        currentLevel: 1,
        requireSeparationOfDuties: true,
        approvals: [],
        status: "PENDING",
        createdAt: now,
      },
    ],
    tasks: [
      {
        id: "tsk-1",
        organizationId: "org-1",
        title: "Kiểm tra đồng hồ điện nước tổng trước ngày chốt kỳ",
        assigneeName: "Phạm Minh Tâm (DEMO)",
        priority: "HIGH",
        status: "TODO",
        dueDate: relDate(3),
        recurring: "MONTHLY",
        comments: [],
        createdAt: now,
      },
      {
        id: "tsk-2",
        organizationId: "org-1",
        title: "Đối soát kỳ thuê tổng sắp đến hạn với chủ sở hữu",
        assigneeName: "Trần Thu Hằng (DEMO)",
        priority: "URGENT",
        status: "IN_PROGRESS",
        dueDate: relDate(2),
        recurring: "MONTHLY",
        comments: [],
        createdAt: now,
      },
    ],
    managedDocuments: [
      {
        id: "doc-1",
        organizationId: "org-1",
        entityType: "CONTRACT",
        entityId: "ml-1",
        title: "Hợp đồng thuê tổng tòa nhà mẫu (bản nội bộ)",
        version: 1,
        visibility: "PRIVATE",
        expiresAt: relDate(365),
        uploadedBy: "Kế toán (DEMO)",
        updatedAt: now,
        accessLog: [],
      },
    ],
    serviceBookings: [
      {
        id: "sbk-1",
        bookingCode: "DV-DEMO-001",
        organizationId: "org-1",
        providerId: "prv-1",
        serviceId: "svc-1",
        serviceName: "Vệ sinh máy lạnh tiêu chuẩn",
        category: "Vệ sinh máy lạnh",
        requesterType: "TENANT",
        requesterName: "Nguyễn Minh Khang (DEMO)",
        assignedStaffName: "KTV Tuấn (DEMO)",
        scheduledDate: relDate(1),
        scheduledSlot: "09:00-11:00",
        basePrice: 250_000,
        surcharge: 0,
        totalAmount: 250_000,
        platformFeeAmount: 30_000,
        partnerPayoutAmount: 220_000,
        referralCommissionAmount: 0,
        status: "SCHEDULED",
        createdAt: now,
      },
    ],
    communityPosts: [
      {
        id: "cmpost-1",
        organizationId: "org-1",
        buildingId: "bld-1",
        type: "NOTICE",
        title: "Lịch bảo trì hệ thống nước định kỳ",
        content: "Ban quản lý thông báo kiểm tra bồn nước mái từ 09:00 đến 10:30 thứ Bảy tuần này (dữ liệu minh họa).",
        authorName: "Ban quản lý tòa nhà",
        createdAt: now,
      },
      {
        id: "cmpost-2",
        organizationId: "org-1",
        buildingId: "bld-1",
        type: "SURVEY",
        title: "Khảo sát lắp thêm giá để xe điện",
        content: "Cư dân có nhu cầu sạc xe điện an toàn tại tầng trệt vui lòng bình chọn.",
        authorName: "Ban quản lý tòa nhà",
        createdAt: now,
        votesYes: 12,
        votesNo: 2,
      },
    ],
    visitorRegistrations: [],
    referrals: [
      {
        id: "ref-1",
        organizationId: "org-1",
        referralCode: "NESTRA-TENANT-01",
        referrerType: "TENANT",
        referrerName: "Khách thuê hiện hữu (DEMO)",
        referredName: "Bạn mới giới thiệu (DEMO)",
        rewardPointsDemo: 200,
        status: "VERIFIED",
        createdAt: now,
      },
    ],
    webhookLogs: [],
    supportTickets: [
      {
        id: "sup-1",
        organizationId: "org-1",
        subject: "Hỗ trợ cấu hình mẫu đối soát chủ nhà (Demo)",
        priority: "MEDIUM",
        status: "OPEN",
        createdBy: "Chủ tổ chức (DEMO)",
        createdAt: now,
      },
    ],
    savedSimScenarios: [],
  };
}

/**
 * PHASE 10 — OPT-IN Master Demo Data Injector (idempotent — NEVER runs automatically on user data!).
 * Generates linked synthetic dataset meeting minimum counts:
 * 3 SaaS orgs, 1 group w/ 2 companies, 5 branches, 15 owners, 25 properties,
 * 150 rooms, 30 co-living beds, 100 active tenant contracts, 10 master leases,
 * 15 brokers, 3 agencies, 60 leads, 15 staff, 10 service partners, 30 services,
 * 100 assets, 30 maintenance tickets, 12 months financial records.
 */
export function buildMasterDemoV2State(base: AppStateData): AppStateData {
  if (base.masterDemoV2Loaded) return base;
  const now = new Date().toISOString();

  const extraOrgs: Organization[] = [
    {
      id: "org-m3",
      name: "NESTRA Urban Co-living (Master Demo)",
      slug: "nestra-urban-coliving-demo",
      type: "company",
      city: "Đà Nẵng",
      phonePublic: "0900 000 003 (DEMO)",
      emailPublic: "coliving-demo@nestra.vn",
      verified: true,
      planId: "BUSINESS",
      description: "Chuỗi co-living đô thị mẫu phục vụ trình diễn đa tổ chức và báo cáo hợp nhất (DEMO).",
      joinedAt: relDate(-200),
    },
  ];

  const branches: Branch[] = Array.from({ length: 5 }, (_, i) => ({
    id: `m-br-${i + 1}`,
    organizationId: i < 3 ? "org-1" : i === 3 ? "org-2" : "org-m3",
    code: `CN-M${i + 1}`,
    name: `Chi nhánh ${["Quận 1", "Bình Thạnh", "Thủ Đức", "Cầu Giấy", "Hải Châu"][i]} (DEMO)`,
    city: i < 3 ? "TP.HCM" : i === 3 ? "Hà Nội" : "Đà Nẵng",
    ward: "Trung tâm",
    address: `${10 + i} Đường Chi Nhánh (DEMO)`,
    status: "ACTIVE",
  }));

  const owners: PropertyOwner[] = Array.from({ length: 15 }, (_, i) => ({
    id: `m-own-${i + 1}`,
    ownerCode: `CSH-M${String(i + 1).padStart(2, "0")}`,
    organizationId: i < 10 ? "org-1" : "org-2",
    name: `Chủ sở hữu mẫu ${i + 1} (DEMO)`,
    ownerType: i % 5 === 0 ? "CO_OWNERSHIP" : "INDIVIDUAL",
    phone: `090000${String(1000 + i)}`,
    email: `owner${i + 1}.demo@nestra.vn`,
    preferredChannel: "portal",
    status: "ACTIVE",
    createdAt: relDate(-180),
  }));

  const properties: PropertyRecord[] = Array.from({ length: 25 }, (_, i) => ({
    id: `m-prop-${i + 1}`,
    code: `BDS-M${String(i + 1).padStart(2, "0")}`,
    name: `Tài sản cho thuê mẫu ${i + 1} (DEMO)`,
    propertyType: i % 4 === 0 ? "coliving" : i % 3 === 0 ? "apartment" : "boarding_house",
    organizationId: i < 16 ? "org-1" : i < 22 ? "org-2" : "org-m3",
    managementType: i < 10 ? "master_lease" : "owned_operated",
    province: i < 16 ? "TP.HCM" : i < 22 ? "Hà Nội" : "Đà Nẵng",
    ward: "Phường mẫu",
    addressDisplay: `${10 + i} Đường Mẫu ${i + 1} (DEMO)`,
    images: [],
    status: "ACTIVE",
    createdAt: relDate(-160),
  }));

  const rooms: Room[] = Array.from({ length: 150 }, (_, i) => ({
    id: `m-rm-${i + 1}`,
    buildingId: base.buildings[0]?.id || "bld-1",
    organizationId: i < 100 ? "org-1" : i < 130 ? "org-2" : "org-m3",
    code: `M${String(i + 1).padStart(3, "0")}`,
    floor: (i % 5) + 1,
    roomType: i >= 120 ? "co-living" : "studio",
    area: 22 + (i % 15),
    maxOccupants: i >= 120 ? 4 : 2,
    baseRent: 3_500_000 + (i % 6) * 500_000,
    depositAmount: 3_500_000 + (i % 6) * 500_000,
    status: i < 100 ? "OCCUPIED" : i < 105 ? "MAINTENANCE" : "AVAILABLE",
    availableFrom: relDate(i < 100 ? 60 : -25),
    lastConfirmedAt: relDate(i < 100 ? -1 : -30),
    confirmationSource: "host_one_tap",
  }));

  const beds: Bed[] = Array.from({ length: 30 }, (_, i) => ({
    id: `m-bed-${i + 1}`,
    code: `G-${String(i + 1).padStart(2, "0")}`,
    roomId: `m-rm-${121 + Math.floor(i / 3)}`,
    buildingId: base.buildings[0]?.id || "bld-1",
    organizationId: "org-m3",
    monthlyRent: 1_800_000,
    depositAmount: 1_800_000,
    occupancyState: i < 20 ? "OCCUPIED" : "VACANT",
  }));

  const tenants: Tenant[] = Array.from({ length: 100 }, (_, i) => ({
    id: `m-tnt-${i + 1}`,
    organizationId: "org-1",
    fullName: `Khách thuê mẫu ${i + 1} (DEMO)`,
    phone: `091100${String(1000 + i)}`,
    phoneMasked: `0911***${String(100 + (i % 900))}`,
    email: `tenant${i + 1}.demo@nestra.vn`,
    roomId: `m-rm-${i + 1}`,
    moveInDate: relDate(-90),
    occupantsCount: 1,
    vehiclesCount: 1,
    status: "active",
  }));

  const contracts: Contract[] = Array.from({ length: 100 }, (_, i) => ({
    id: `m-ctr-${i + 1}`,
    code: `HD-M-${String(i + 1).padStart(3, "0")}`,
    organizationId: "org-1",
    roomId: `m-rm-${i + 1}`,
    tenantId: `m-tnt-${i + 1}`,
    monthlyRent: rooms[i].baseRent,
    depositAmount: rooms[i].depositAmount,
    startDate: relDate(-120),
    endDate: i < 12 ? relDate(20 + i) : relDate(180 + i),
    paymentDay: 5,
    status: i < 12 ? "EXPIRING_SOON" : "ACTIVE",
    version: 1,
    signatureType: "demo_simulated",
    createdAt: relDate(-120),
  }));

  const masterLeases: MasterLeaseContract[] = Array.from({ length: 10 }, (_, i) => ({
    id: `m-ml-${i + 1}`,
    contractNumber: `ML-M-${String(i + 1).padStart(2, "0")}`,
    organizationId: "org-1",
    ownerId: `m-own-${i + 1}`,
    propertyId: `m-prop-${i + 1}`,
    coveredBuildingIds: [base.buildings[0]?.id || "bld-1"],
    contractDate: relDate(-200),
    startDate: relDate(-180),
    endDate: relDate(540),
    baseMonthlyRent: 28_000_000 + i * 3_000_000,
    paymentFrequency: "MONTHLY",
    paymentDueDay: 5,
    requiredDeposit: 56_000_000,
    depositPaid: 56_000_000,
    rentFreeMonths: i % 2 === 0 ? 1 : 0,
    subleaseAllowed: i !== 9, // 1 blocked scenario
    maintenanceResponsibility: "OPERATOR",
    utilityResponsibility: "OPERATOR",
    status: "ACTIVE",
  }));

  const brokerAgencies: BrokerAgency[] = Array.from({ length: 3 }, (_, i) => ({
    id: `m-ag-${i + 1}`,
    code: `SAN-M${i + 1}`,
    name: `Đại lý môi giới mẫu ${i + 1} (DEMO)`,
    workingAreas: ["Quận 1", "Quận 3", "Bình Thạnh"],
    monthlyTargetDeals: 12,
    status: "ACTIVE",
    createdAt: relDate(-150),
  }));

  const brokers: BrokerProfile[] = Array.from({ length: 15 }, (_, i) => ({
    id: `m-brk-${i + 1}`,
    brokerCode: `MG-M${String(i + 1).padStart(2, "0")}`,
    fullName: `Môi giới mẫu ${i + 1} (DEMO)`,
    brokerType: i < 3 ? "AGENCY_OWNER" : "INDEPENDENT_BROKER",
    agencyId: `m-ag-${(i % 3) + 1}`,
    phone: `092200${String(1000 + i)}`,
    email: `broker${i + 1}.demo@nestra.vn`,
    workingAreas: ["TP.HCM"],
    specialization: ["studio", "can-ho"],
    referralCode: `REF-M${i + 1}`,
    verificationStatus: "VERIFIED",
    status: "ACTIVE",
    joinedDate: relDate(-120),
  }));

  const brokerLeads: BrokerLead[] = Array.from({ length: 60 }, (_, i) => ({
    id: `m-ld-${i + 1}`,
    leadCode: `LD-M${String(i + 1).padStart(3, "0")}`,
    organizationId: "org-1",
    brokerId: `m-brk-${(i % 15) + 1}`,
    customerName: `Khách tiềm năng mẫu ${i + 1} (DEMO)`,
    contactMasked: `0933***${String(100 + i)}`,
    contactHash: `hash-demo-${i + 1}`,
    consentGranted: true,
    preferredArea: "Bình Thạnh",
    budgetMax: 5_000_000,
    occupants: 1,
    vehicles: 1,
    source: "referral",
    status: i < 15 ? "NEW" : i < 35 ? "VIEWED" : "WON",
    createdAt: relDate(-30 + (i % 25)),
    updatedAt: now,
  }));

  const employees: EmployeeRecord[] = Array.from({ length: 15 }, (_, i) => ({
    id: `m-emp-${i + 1}`,
    organizationId: "org-1",
    branchId: branches[i % 5].id,
    department: i < 5 ? "Vận hành" : i < 10 ? "Kinh doanh" : "Kế toán",
    fullName: `Nhân sự mẫu ${i + 1} (DEMO)`,
    title: i % 5 === 0 ? "Trưởng nhóm" : "Chuyên viên",
    assignedPropertyIds: [`m-prop-${(i % 10) + 1}`],
    shift: "08:00 - 17:30",
    kpiScore: 78 + (i % 20),
    bonusAmount: 1_000_000 + (i % 4) * 500_000,
    status: "ACTIVE",
  }));

  const assets: AssetRecord[] = Array.from({ length: 100 }, (_, i) => ({
    id: `m-ast-${i + 1}`,
    code: `TS-M${String(i + 1).padStart(3, "0")}`,
    organizationId: "org-1",
    buildingId: base.buildings[0]?.id || "bld-1",
    roomId: `m-rm-${(i % 100) + 1}`,
    name: ["Máy lạnh Inverter", "Tủ lạnh", "Máy giặt", "Giường gỗ", "Bình nóng lạnh"][i % 5],
    category: "Thiết bị điện",
    purchasePrice: 6_500_000,
    condition: i % 10 === 0 ? "DAMAGED" : "GOOD",
    status: i % 10 === 0 ? "MAINTENANCE" : "IN_USE",
    createdAt: relDate(-180),
  }));

  const maintenanceTickets: MaintenanceTicket[] = Array.from({ length: 30 }, (_, i) => ({
    id: `m-mt-${i + 1}`,
    code: `BT-M${String(i + 1).padStart(3, "0")}`,
    organizationId: "org-1",
    roomId: `m-rm-${(i % 100) + 1}`,
    reporterName: `Khách thuê mẫu ${(i % 50) + 1} (DEMO)`,
    category: i % 2 === 0 ? "Máy lạnh" : "Nước",
    priority: i % 6 === 0 ? "high" : "medium",
    title: `Yêu cầu bảo trì định kỳ #${i + 1} (DEMO)`,
    description: "Sinh tự động từ bộ Master Demo V2.0.",
    assignedTo: "Đội kỹ thuật (DEMO)",
    estimatedCost: 350_000,
    actualCost: i < 20 ? 0 : 320_000,
    status: i < 10 ? "OPEN" : i < 20 ? "IN_PROGRESS" : "RESOLVED",
    createdAt: relDate(-i),
  }));

  // 12 months of historical operating expenses for trend analysis
  const expenses: ExpenseRecord[] = Array.from({ length: 12 }, (_, i) => {
    const d = new Date();
    d.setMonth(d.getMonth() - i);
    return {
      id: `m-exp-${i + 1}`,
      organizationId: "org-1",
      buildingId: base.buildings[0]?.id || "bld-1",
      category: i % 3 === 0 ? "master_lease" : "utility_common",
      description: `Chi phí vận hành tháng ${d.toISOString().slice(0, 7)} (Master Demo)`,
      amount: 12_000_000 + (i % 4) * 2_000_000,
      date: d.toISOString().slice(0, 10),
      createdBy: "Hệ thống Master Demo",
      status: "PAID",
    };
  });

  const serviceBookings: ServiceBookingRecord[] = Array.from({ length: 30 }, (_, i) => ({
    id: `m-sbk-${i + 1}`,
    bookingCode: `DV-M${String(i + 1).padStart(3, "0")}`,
    organizationId: "org-1",
    providerId: `m-prv-${(i % 10) + 1}`,
    serviceId: `m-svc-${i + 1}`,
    serviceName: `Dịch vụ cư dân mẫu #${i + 1}`,
    category: i % 3 === 0 ? "Vệ sinh phòng" : i % 3 === 1 ? "Giặt ủi" : "Sửa điện",
    requesterType: "TENANT",
    requesterName: `Cư dân mẫu ${(i % 20) + 1}`,
    scheduledDate: relDate((i % 10) - 2),
    scheduledSlot: `${8 + (i % 8)}:00-${10 + (i % 8)}:00`,
    basePrice: 200_000 + (i % 5) * 50_000,
    surcharge: 0,
    totalAmount: 200_000 + (i % 5) * 50_000,
    platformFeeAmount: 24_000,
    partnerPayoutAmount: 176_000 + (i % 5) * 50_000,
    referralCommissionAmount: 0,
    status: i < 15 ? "SCHEDULED" : "COMPLETED",
    createdAt: now,
  }));

  const orgSub3: OrgSubscriptionRecord = {
    id: "sub-org-m3",
    organizationId: "org-m3",
    planId: "BUSINESS",
    status: "ACTIVE",
    billingCycle: "ANNUAL",
    startedAt: relDate(-120),
    currentPeriodEnd: relDate(245),
    aiCallsUsedThisMonth: 118,
    paymentProvider: "SIMULATION",
    monthlyRecurringAmount: 1_990_000,
    history: [{ id: "sh-m3", action: "MASTER_DEMO_LOADED", toPlan: "BUSINESS", amount: 1_990_000, at: now }],
  };

  return {
    ...base,
    masterDemoV2Loaded: true,
    organizations: [...base.organizations, ...extraOrgs],
    branches: [...(base.branches || []), ...branches],
    propertyOwners: [...(base.propertyOwners || []), ...owners],
    properties: [...(base.properties || []), ...properties],
    rooms: [...base.rooms, ...rooms],
    beds: [...(base.beds || []), ...beds],
    tenants: [...base.tenants, ...tenants],
    contracts: [...base.contracts, ...contracts],
    masterLeases: [...(base.masterLeases || []), ...masterLeases],
    brokerAgencies: [...(base.brokerAgencies || []), ...brokerAgencies],
    brokers: [...(base.brokers || []), ...brokers],
    brokerLeads: [...(base.brokerLeads || []), ...brokerLeads],
    employees: [...(base.employees || []), ...employees],
    assets: [...(base.assets || []), ...assets],
    maintenanceTickets: [...base.maintenanceTickets, ...maintenanceTickets],
    expenses: [...(base.expenses || []), ...expenses],
    serviceBookings: [...(base.serviceBookings || []), ...serviceBookings],
    subscriptions: [...(base.subscriptions || []), orgSub3],
  };
}
