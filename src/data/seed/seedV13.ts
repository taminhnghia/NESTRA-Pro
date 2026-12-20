import { AppStateData } from "@/src/types/domain";
import { RentalBusinessService } from "@/src/services/RentalBusinessService";
import { FutureFoundationService } from "@/src/services/FutureFoundationService";
import { hashContactPII } from "@/src/services/BrokerNetworkService";
import { QRService } from "@/src/services/QRService";

function isoOffset(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function monthStr(offsetMonths = 0): string {
  const d = new Date();
  d.setMonth(d.getMonth() + offsetMonths);
  return d.toISOString().slice(0, 7);
}

export type V13Collections = Pick<
  AppStateData,
  | "roomTransferOrders"
  | "depositTransfers"
  | "financialPostings"
  | "qrResolutionEvents"
  | "propertyOwners"
  | "ownershipShares"
  | "businessModels"
  | "masterLeases"
  | "subleasePermissions"
  | "ownerDeposits"
  | "masterLeaseSchedules"
  | "managementAgreements"
  | "revenueSharingRules"
  | "propertyInvestments"
  | "brokerAgencies"
  | "brokers"
  | "brokerAssignments"
  | "brokerLeads"
  | "leadRegistrations"
  | "brokerDeals"
  | "leadDisputes"
  | "commissionPolicies"
  | "commissionEntitlements"
  | "commissionSettlements"
  | "commissionDisputes"
  | "suppliers"
  | "payables"
  | "recurringBills"
  | "utilityMeterNodes"
  | "iotDevices"
  | "accessGrants"
  | "vehicleRegistrations"
  | "storeProducts"
  | "containerLedgers"
  | "automationRules"
>;

export function generateSeedV13(): V13Collections {
  const today = isoOffset(0);
  const currentPeriod = monthStr(0);

  const propertyOwners: NonNullable<AppStateData["propertyOwners"]> = [
    {
      id: "own-1",
      ownerCode: "CSH-001",
      organizationId: "org-1",
      accountId: "acc-owner",
      name: "Ông Nguyễn Hoàng Nam (Demo)",
      ownerType: "INDIVIDUAL",
      phone: "0903 *** 881",
      email: "owner.nam@nestra-demo.vn",
      preferredChannel: "portal",
      paymentAccountRef: "VCB ****4521",
      status: "ACTIVE",
      notes: "Chủ sở hữu tòa nhà Minh Anh Residence — Võ Thị Sáu (cho thuê tổng 36 tháng).",
      createdAt: "2025-01-10",
    },
    {
      id: "own-2",
      ownerCode: "CSH-002",
      organizationId: "org-2",
      name: "Công ty CP Đầu tư Địa ốc Thành Công (Demo)",
      ownerType: "COMPANY",
      phone: "028 3800 ****",
      email: "owner.tc@nestra-demo.vn",
      preferredChannel: "email",
      paymentAccountRef: "ACB ****9002",
      authorizedRepresentative: "Bà Trần Mỹ Linh",
      status: "ACTIVE",
      notes: "Ủy thác vận hành theo mô hình chia sẻ doanh thu 70/30.",
      createdAt: "2025-03-01",
    },
  ];

  const ownershipShares: NonNullable<AppStateData["ownershipShares"]> = [
    {
      id: "os-1",
      organizationId: "org-1",
      propertyId: "prop-bld-1",
      ownerId: "own-1",
      ownershipPercent: 100,
      payoutPercent: 100,
      effectiveFrom: "2025-01-15",
    },
    {
      id: "os-2",
      organizationId: "org-2",
      propertyId: "prop-bld-3",
      ownerId: "own-2",
      ownershipPercent: 100,
      payoutPercent: 100,
      effectiveFrom: "2025-04-01",
    },
  ];

  const masterLeases: NonNullable<AppStateData["masterLeases"]> = [
    {
      id: "ml-1",
      contractNumber: "ML-2026-001",
      organizationId: "org-1",
      ownerId: "own-1",
      propertyId: "prop-bld-1",
      coveredBuildingIds: ["bld-1"],
      contractDate: isoOffset(-180),
      startDate: isoOffset(-180),
      endDate: isoOffset(900),
      handoverDate: isoOffset(-175),
      baseMonthlyRent: 28000000,
      paymentFrequency: "MONTHLY",
      paymentDueDay: 5,
      requiredDeposit: 56000000,
      depositPaid: 56000000,
      rentFreeMonths: 1,
      renovationMonths: 1,
      escalation: { afterMonths: 12, type: "PERCENT", value: 5 },
      subleaseAllowed: true,
      renovationPermission: true,
      maintenanceResponsibility: "OPERATOR",
      utilityResponsibility: "OPERATOR",
      earlyTerminationTerms: "Báo trước 60 ngày, giữ cọc nếu chấm dứt trước 12 tháng đầu.",
      status: "ACTIVE",
      notes: "Hợp đồng thuê tổng tòa nhà Minh Anh Võ Thị Sáu (Demo).",
    },
    {
      id: "ml-2",
      contractNumber: "ML-2026-002",
      organizationId: "org-1",
      ownerId: "own-1",
      propertyId: "prop-bld-2",
      coveredBuildingIds: ["bld-2"],
      contractDate: isoOffset(-30),
      startDate: isoOffset(-15),
      endDate: isoOffset(700),
      baseMonthlyRent: 22000000,
      paymentFrequency: "QUARTERLY",
      paymentDueDay: 10,
      requiredDeposit: 44000000,
      depositPaid: 22000000,
      rentFreeMonths: 0,
      escalation: { afterMonths: 12, type: "FIXED", value: 2000000 },
      subleaseAllowed: false, // Intentional demo to test sublease block!
      maintenanceResponsibility: "SHARED",
      utilityResponsibility: "OPERATOR",
      status: "ACTIVE",
      notes: "Đang chờ chủ nhà ký phụ lục cấp quyền cho thuê lại (subleaseBlocked demo).",
    },
  ];

  const subleasePermissions: NonNullable<AppStateData["subleasePermissions"]> = [
    {
      id: "sp-1",
      organizationId: "org-1",
      masterLeaseId: "ml-1",
      ownerId: "own-1",
      propertyId: "prop-bld-1",
      subleaseAllowed: true,
      allowedRentalTypes: ["phong-tro", "studio", "can-ho", "duplex"],
      effectiveFrom: isoOffset(-180),
      effectiveTo: isoOffset(900),
      maxCapacityUnits: 20,
      supportingDocRef: "PL-SUBLEASE-001 (Demo)",
      approvalDate: isoOffset(-178),
      status: "AUTHORIZED",
    },
    {
      id: "sp-2",
      organizationId: "org-1",
      masterLeaseId: "ml-2",
      ownerId: "own-1",
      propertyId: "prop-bld-2",
      subleaseAllowed: false,
      allowedRentalTypes: [],
      effectiveFrom: isoOffset(-15),
      effectiveTo: isoOffset(700),
      maxCapacityUnits: 10,
      status: "PENDING_REVIEW",
      notes: "Chờ văn bản đồng ý cho thuê lại từ chủ sở hữu.",
    },
  ];

  const ownerDeposits: NonNullable<AppStateData["ownerDeposits"]> = [
    {
      id: "od-1",
      organizationId: "org-1",
      ownerId: "own-1",
      masterLeaseId: "ml-1",
      propertyId: "prop-bld-1",
      requiredAmount: 56000000,
      paidAmount: 56000000,
      refundedAmount: 0,
      deductedAmount: 0,
      expectedRefundDate: isoOffset(900),
      status: "PAID",
      transactions: [
        {
          id: "odtx-init-1",
          ownerDepositId: "od-1",
          type: "PAYMENT",
          amount: 56000000,
          reason: "Đặt cọc 2 tháng thuê tổng tòa nhà Minh Anh Võ Thị Sáu",
          referenceCode: "OD-2026-001",
          performedBy: "Kế toán (Demo)",
          createdAt: isoOffset(-180),
        },
      ],
    },
    {
      id: "od-2",
      organizationId: "org-1",
      ownerId: "own-1",
      masterLeaseId: "ml-2",
      propertyId: "prop-bld-2",
      requiredAmount: 44000000,
      paidAmount: 22000000,
      refundedAmount: 0,
      deductedAmount: 0,
      expectedRefundDate: isoOffset(700),
      status: "PARTIALLY_PAID",
      transactions: [
        {
          id: "odtx-init-2",
          ownerDepositId: "od-2",
          type: "PAYMENT",
          amount: 22000000,
          reason: "Đặt cọc đợt 1 (50%) thuê tổng",
          referenceCode: "OD-2026-002",
          performedBy: "Kế toán (Demo)",
          createdAt: isoOffset(-15),
        },
      ],
    },
  ];

  const masterLeaseSchedules = masterLeases.flatMap((ml) =>
    RentalBusinessService.generateMasterLeaseSchedule(ml).slice(0, 6)
  );
  // Mark first schedule of ml-1 as PAID to reflect realistic ongoing lease
  if (masterLeaseSchedules[0]) {
    masterLeaseSchedules[0] = {
      ...masterLeaseSchedules[0],
      paidAmount: masterLeaseSchedules[0].totalPayable,
      remainingAmount: 0,
      status: "PAID",
    };
  }

  const businessModels: NonNullable<AppStateData["businessModels"]> = [
    {
      id: "bm-1",
      organizationId: "org-1",
      propertyId: "prop-bld-1",
      ownerId: "own-1",
      businessModel: "SUBLEASE_OPERATOR",
      effectiveFrom: isoOffset(-180),
      masterLeaseId: "ml-1",
      revenueOwner: "OPERATOR",
      operatingCostResponsibility: "OPERATOR",
      utilityResponsibility: "TENANT",
      maintenanceResponsibility: "OPERATOR",
      depositHolder: "OPERATOR",
      commissionPayer: "OPERATOR",
      reportingPermission: "OWNER_STATEMENT_ONLY",
    },
    {
      id: "bm-2",
      organizationId: "org-2",
      propertyId: "prop-bld-3",
      ownerId: "own-2",
      businessModel: "REVENUE_SHARING",
      effectiveFrom: isoOffset(-120),
      revenueOwner: "SHARED",
      operatingCostResponsibility: "SHARED",
      utilityResponsibility: "TENANT",
      maintenanceResponsibility: "OWNER",
      depositHolder: "OPERATOR",
      commissionPayer: "SHARED",
      reportingPermission: "SUMMARY",
    },
  ];

  const managementAgreements: NonNullable<AppStateData["managementAgreements"]> = [
    {
      id: "ma-1",
      code: "HĐQL-2026-001",
      organizationId: "org-2",
      ownerId: "own-2",
      propertyId: "prop-bld-3",
      feeMethod: "PERCENTAGE_OF_COLLECTIONS",
      percentageRate: 10,
      expenseApprovalLimit: 3000000,
      reportingCycle: "MONTHLY",
      effectiveFrom: isoOffset(-120),
      effectiveTo: isoOffset(600),
      status: "ACTIVE",
    },
  ];

  const revenueSharingRules: NonNullable<AppStateData["revenueSharingRules"]> = [
    {
      id: "rsr-1",
      organizationId: "org-2",
      propertyId: "prop-bld-3",
      ownerId: "own-2",
      method: "OPERATING_PROFIT",
      ownerSharePercent: 70,
      operatorSharePercent: 30,
      minimumGuarantee: 15000000,
      deductEligibleExpenses: true,
      settlementPeriod: "MONTHLY",
      effectiveFrom: isoOffset(-120),
      status: "ACTIVE",
    },
  ];

  const propertyInvestments: NonNullable<AppStateData["propertyInvestments"]> = [
    {
      id: "invst-1",
      investmentCode: "DT-2026-001",
      organizationId: "org-1",
      propertyId: "prop-bld-1",
      buildingId: "bld-1",
      category: "renovation",
      title: "Cải tạo nội thất & sơn mới tầng 2-3",
      budgetAmount: 120000000,
      actualCost: 114500000,
      supplierName: "Nội thất An Phú (Demo)",
      purchaseDate: isoOffset(-165),
      inServiceDate: isoOffset(-150),
      usefulLifeMonths: 36,
      fundingSource: "OWN_CAPITAL",
      approvalStatus: "APPROVED",
    },
    {
      id: "invst-2",
      investmentCode: "DT-2026-002",
      organizationId: "org-1",
      propertyId: "prop-bld-1",
      buildingId: "bld-1",
      category: "furniture",
      title: "Lắp đặt 4 máy lạnh inverter & nệm cao su",
      budgetAmount: 48000000,
      actualCost: 46200000,
      supplierName: "Điện máy Gia Hưng (Demo)",
      purchaseDate: isoOffset(-155),
      usefulLifeMonths: 48,
      fundingSource: "OWN_CAPITAL",
      approvalStatus: "APPROVED",
    },
  ];

  // Group C — Broker Agencies & Brokers
  const brokerAgencies: NonNullable<AppStateData["brokerAgencies"]> = [
    {
      id: "ag-1",
      code: "SAN-001",
      name: "Saigon Home Partners (Demo)",
      ownerBrokerId: "brk-2",
      branchName: "Chi nhánh Quận 3",
      workingAreas: ["Quận 3", "Bình Thạnh", "Phú Nhuận"],
      monthlyTargetDeals: 12,
      status: "ACTIVE",
      createdAt: "2025-06-01",
    },
    {
      id: "ag-2",
      code: "SAN-002",
      name: "Urban Stay Brokers (Demo)",
      ownerBrokerId: "brk-4",
      branchName: "Chi nhánh Thủ Đức",
      workingAreas: ["TP. Thủ Đức", "Bình Thạnh"],
      monthlyTargetDeals: 8,
      status: "ACTIVE",
      createdAt: "2025-09-10",
    },
  ];

  const brokers: NonNullable<AppStateData["brokers"]> = [
    {
      id: "brk-1",
      brokerCode: "MG-001",
      accountId: "acc-broker",
      fullName: "Phạm Minh Tuấn (Demo)",
      brokerType: "INDEPENDENT_BROKER",
      phone: "0912 *** 441",
      email: "broker.tuan@nestra-demo.vn",
      workingAreas: ["Quận 3", "Bình Thạnh"],
      specialization: ["studio", "can-ho"],
      referralCode: "TUAN-Q3",
      verificationStatus: "VERIFIED",
      status: "ACTIVE",
      joinedDate: "2025-05-12",
    },
    {
      id: "brk-2",
      brokerCode: "MG-002",
      accountId: "acc-agency-owner",
      fullName: "Lê Ngọc Trâm (Demo)",
      brokerType: "AGENCY_OWNER",
      agencyId: "ag-1",
      teamName: "Team Trung Tâm",
      phone: "0988 *** 112",
      email: "agency@nestra-demo.vn",
      workingAreas: ["Quận 3", "Quận 1", "Phú Nhuận"],
      specialization: ["studio", "duplex", "can-ho"],
      referralCode: "SHP-TRAM",
      verificationStatus: "VERIFIED",
      status: "ACTIVE",
      joinedDate: "2025-06-01",
    },
    {
      id: "brk-3",
      brokerCode: "MG-003",
      fullName: "Đỗ Hoàng Long (Demo)",
      brokerType: "AGENCY_AGENT",
      agencyId: "ag-1",
      teamName: "Team Trung Tâm",
      phone: "0977 *** 889",
      email: "long.shp@nestra-demo.vn",
      workingAreas: ["Bình Thạnh", "Gò Vấp"],
      specialization: ["phong-tro", "studio"],
      referralCode: "SHP-LONG",
      verificationStatus: "VERIFIED",
      status: "ACTIVE",
      joinedDate: "2025-07-15",
    },
    {
      id: "brk-4",
      brokerCode: "MG-004",
      fullName: "Võ Thanh Hà (Demo)",
      brokerType: "REFERRAL_PARTNER",
      agencyId: "ag-2",
      phone: "0933 *** 225",
      email: "ha.ref@nestra-demo.vn",
      workingAreas: ["TP. Thủ Đức"],
      specialization: ["ky-tuc-xa", "co-living"],
      referralCode: "CTV-HA",
      verificationStatus: "VERIFIED",
      status: "ACTIVE",
      joinedDate: "2025-10-01",
    },
  ];

  // 6 Commission Policies (A05 strict separation!)
  const commissionPolicies: NonNullable<AppStateData["commissionPolicies"]> = [
    {
      id: "pol-rent-pct",
      code: "HH-THUE-50",
      name: "Hoa hồng thuê phòng 50% tháng đầu (Mặc định)",
      organizationId: "org-1",
      commissionType: "RENTAL_COMMISSION",
      scope: "ORG_DEFAULT",
      method: "FIRST_MONTH_PERCENTAGE",
      percentage: 50,
      minAmount: 1000000,
      eligibilityEvents: ["CONTRACT_SIGNED", "DEPOSIT_CONFIRMED", "FIRST_RENT_COLLECTED", "MOVED_IN"],
      waitingDays: 0,
      effectiveFrom: "2025-01-01",
      priority: 10,
      status: "ACTIVE",
      version: 1,
    },
    {
      id: "pol-rent-term",
      code: "HH-THUE-KYHAN",
      name: "Hoa hồng bậc thang theo kỳ hạn thuê",
      organizationId: "org-1",
      commissionType: "RENTAL_COMMISSION",
      scope: "BUILDING",
      targetId: "bld-1",
      method: "RENTAL_TERM_TIER",
      termTiers: [
        { min: 1, max: 5, rateType: "PERCENT", value: 25 },
        { min: 6, max: 11, rateType: "PERCENT", value: 45 },
        { min: 12, max: null, rateType: "PERCENT", value: 65 },
      ],
      vacancyBonus30: 300000,
      vacancyBonus60: 700000,
      eligibilityEvents: ["CONTRACT_SIGNED", "DEPOSIT_CONFIRMED"],
      waitingDays: 7,
      effectiveFrom: "2025-01-01",
      priority: 20,
      status: "ACTIVE",
      version: 1,
    },
    {
      id: "pol-rent-vol",
      code: "HH-THUE-SANLUONG",
      name: "Hoa hồng bậc thang sản lượng môi giới",
      organizationId: "org-2",
      commissionType: "RENTAL_COMMISSION",
      scope: "ORG_DEFAULT",
      method: "DEAL_COUNT_TIER",
      volumeTiers: [
        { min: 1, max: 3, rateType: "PERCENT", value: 40 },
        { min: 4, max: 7, rateType: "PERCENT", value: 55 },
        { min: 8, max: null, rateType: "PERCENT", value: 70 },
      ],
      eligibilityEvents: ["CONTRACT_SIGNED", "DEPOSIT_CONFIRMED", "MOVED_IN"],
      waitingDays: 0,
      effectiveFrom: "2025-01-01",
      priority: 10,
      status: "ACTIVE",
      version: 1,
    },
    {
      id: "pol-rent-vac",
      code: "HH-CTV-REF",
      name: "Phí giới thiệu cộng tác viên (cố định)",
      organizationId: "org-1",
      commissionType: "RENTAL_COMMISSION",
      scope: "BROKER",
      targetId: "brk-4",
      method: "REFERRAL_FEE",
      fixedAmount: 800000,
      eligibilityEvents: ["MOVED_IN"],
      waitingDays: 0,
      effectiveFrom: "2025-01-01",
      priority: 30,
      status: "ACTIVE",
      version: 1,
    },
    {
      id: "pol-service",
      code: "HH-DICHVU-12",
      name: "Hoa hồng đối tác dịch vụ (Demo cấu hình 12%)",
      organizationId: "*",
      commissionType: "SERVICE_COMMISSION",
      scope: "ORG_DEFAULT",
      method: "FIRST_MONTH_PERCENTAGE",
      percentage: 12,
      eligibilityEvents: ["WAITING_COMPLETED"],
      waitingDays: 0,
      effectiveFrom: "2025-01-01",
      priority: 10,
      status: "ACTIVE",
      version: 1,
    },
    {
      id: "pol-product",
      code: "HH-SANPHAM-10",
      name: "Hoa hồng bán sản phẩm NESTRA MART (Demo 10%)",
      organizationId: "*",
      commissionType: "PRODUCT_COMMISSION",
      scope: "ORG_DEFAULT",
      method: "FIRST_MONTH_PERCENTAGE",
      percentage: 10,
      eligibilityEvents: ["WAITING_COMPLETED"],
      waitingDays: 0,
      effectiveFrom: "2025-01-01",
      priority: 10,
      status: "ACTIVE",
      version: 1,
    },
  ];

  const brokerAssignments: NonNullable<AppStateData["brokerAssignments"]> = [
    {
      id: "ba-1",
      organizationId: "org-1",
      propertyId: "prop-bld-1",
      buildingId: "bld-1",
      roomId: "rm-2",
      listingId: "lst-2",
      commissionPolicyId: "pol-rent-term",
      startDate: isoOffset(-30),
      exclusivity: "OPEN",
      bonusAmount: 300000,
      status: "ACTIVE",
    },
    {
      id: "ba-2",
      organizationId: "org-1",
      propertyId: "prop-bld-1",
      buildingId: "bld-1",
      roomId: "rm-3",
      listingId: "lst-3",
      brokerId: "brk-1",
      commissionPolicyId: "pol-rent-term",
      startDate: isoOffset(-20),
      exclusivity: "EXCLUSIVE_BROKER",
      status: "ACTIVE",
    },
    {
      id: "ba-3",
      organizationId: "org-1",
      propertyId: "prop-bld-2",
      buildingId: "bld-2",
      roomId: "rm-6",
      listingId: "lst-6",
      agencyId: "ag-1",
      commissionPolicyId: "pol-rent-pct",
      startDate: isoOffset(-10),
      exclusivity: "EXCLUSIVE_AGENCY",
      status: "ACTIVE",
    },
  ];

  const brokerLeads: NonNullable<AppStateData["brokerLeads"]> = [
    {
      id: "bld-1",
      leadCode: "LD-2026-001",
      organizationId: "org-1",
      brokerId: "brk-1",
      customerName: "Nguyễn Bảo Vy (Demo)",
      contactMasked: "0908****312",
      contactHash: hashContactPII("0908555312"),
      consentGranted: true,
      preferredArea: "Quận 3",
      budgetMax: 5500000,
      targetMoveInDate: isoOffset(14),
      occupants: 2,
      vehicles: 1,
      source: "referral",
      notes: "Cần phòng có ban công, giờ giấc tự do.",
      status: "VIEWING_BOOKED",
      createdAt: new Date(Date.now() - 2 * 86400_000).toISOString(),
      updatedAt: new Date(Date.now() - 1 * 86400_000).toISOString(),
    },
    {
      id: "bld-2",
      leadCode: "LD-2026-002",
      organizationId: "org-1",
      brokerId: "brk-2",
      agencyId: "ag-1",
      customerName: "Trần Quốc Bảo (Demo)",
      contactMasked: "0919****776",
      contactHash: hashContactPII("0919444776"),
      consentGranted: true,
      preferredArea: "Bình Thạnh",
      budgetMax: 4800000,
      targetMoveInDate: isoOffset(7),
      occupants: 1,
      vehicles: 1,
      source: "social",
      status: "CONTRACT_PENDING",
      createdAt: new Date(Date.now() - 5 * 86400_000).toISOString(),
      updatedAt: new Date(Date.now() - 12 * 3600_000).toISOString(),
    },
  ];

  const leadRegistrations: NonNullable<AppStateData["leadRegistrations"]> = [
    {
      id: "lreg-1",
      organizationId: "org-1",
      leadId: "bld-1",
      brokerId: "brk-1",
      roomId: "rm-2",
      customerHash: hashContactPII("0908555312"),
      registeredAt: new Date(Date.now() - 2 * 86400_000).toISOString(),
      protectionHours: 168,
      protectionExpiresAt: new Date(Date.now() + 5 * 86400_000).toISOString(),
      status: "ACTIVE",
    },
    {
      id: "lreg-2",
      organizationId: "org-1",
      leadId: "bld-2",
      brokerId: "brk-2",
      roomId: "rm-6",
      customerHash: hashContactPII("0919444776"),
      registeredAt: new Date(Date.now() - 5 * 86400_000).toISOString(),
      protectionHours: 168,
      protectionExpiresAt: new Date(Date.now() + 2 * 86400_000).toISOString(),
      status: "ACTIVE",
    },
  ];

  const brokerDeals: NonNullable<AppStateData["brokerDeals"]> = [
    {
      id: "deal-1",
      dealNumber: "DL-2026-001",
      organizationId: "org-1",
      brokerId: "brk-1",
      leadId: "bld-1",
      buildingId: "bld-1",
      roomId: "rm-2",
      monthlyRent: 4900000,
      rentalTermMonths: 12,
      depositRequired: 4900000,
      depositReceived: 0,
      commissionPolicyId: "pol-rent-term",
      estimatedCommission: 3185000,
      eligibleCommission: 0,
      approvedCommission: 0,
      paidCommission: 0,
      stage: "VIEWING_CONFIRMED",
      createdAt: isoOffset(-2),
    },
    {
      id: "deal-2",
      dealNumber: "DL-2026-002",
      organizationId: "org-1",
      brokerId: "brk-2",
      agencyId: "ag-1",
      leadId: "bld-2",
      buildingId: "bld-2",
      roomId: "rm-6",
      monthlyRent: 4200000,
      rentalTermMonths: 12,
      depositRequired: 4200000,
      depositReceived: 4200000,
      commissionPolicyId: "pol-rent-pct",
      estimatedCommission: 2100000,
      eligibleCommission: 2100000,
      approvedCommission: 2100000,
      paidCommission: 0,
      stage: "COMMISSION_ELIGIBLE",
      createdAt: isoOffset(-5),
    },
  ];

  const commissionEntitlements: NonNullable<AppStateData["commissionEntitlements"]> = [
    {
      id: "cent-1",
      organizationId: "org-1",
      dealId: "deal-2",
      sourceEntityId: "deal-2",
      commissionType: "RENTAL_COMMISSION",
      brokerId: "brk-2",
      agencyId: "ag-1",
      roomId: "rm-6",
      policySnapshot: {
        policyId: "pol-rent-pct",
        code: "HH-THUE-50",
        name: "Hoa hồng thuê phòng 50% tháng đầu (Mặc định)",
        version: 1,
        method: "FIRST_MONTH_PERCENTAGE",
      },
      calculationBase: 4200000,
      baseCommission: 2100000,
      bonusAmount: 0,
      adjustmentAmount: 0,
      grossAmount: 2100000,
      paidAmount: 0,
      remainingAmount: 2100000,
      splits: [
        { recipientId: "ag-1", recipientName: "Saigon Home Partners", recipientRole: "AGENCY", percent: 25, amount: 525000 },
        { recipientId: "brk-2", recipientName: "Lê Ngọc Trâm", recipientRole: "BROKER", percent: 75, amount: 1575000 },
      ],
      explanation: "50% × 4.200.000 đ = 2.100.000 đ (chia 25% Sàn / 75% Môi giới).",
      status: "APPROVED",
      createdAt: isoOffset(-3),
      approvedBy: "Anh Khoa (Demo)",
    },
  ];

  const commissionSettlements: NonNullable<AppStateData["commissionSettlements"]> = [
    {
      id: "cset-1",
      settlementCode: "QT-HH-202612-001",
      organizationId: "org-1",
      brokerId: "brk-2",
      agencyId: "ag-1",
      periodLabel: currentPeriod,
      entitlementIds: ["cent-1"],
      totalAmount: 2100000,
      paidAmount: 0,
      status: "APPROVED",
      createdAt: isoOffset(-2),
      approvedBy: "Anh Khoa (Demo)",
    },
  ];

  // Group E — Suppliers, AP, Recurring Bills, Utility Reconciliation
  const suppliers: NonNullable<AppStateData["suppliers"]> = [
    { id: "sup-1", organizationId: "org-1", code: "NCC-001", name: "EVN TP.HCM (Demo)", category: "utility_common", phone: "1900545454", status: "ACTIVE" },
    { id: "sup-2", organizationId: "org-1", code: "NCC-002", name: "VNPT Fiber (Demo)", category: "internet", phone: "18001166", status: "ACTIVE" },
    { id: "sup-3", organizationId: "org-1", code: "NCC-003", name: "Dịch vụ Vệ sinh Xanh (Demo)", category: "cleaning", phone: "0909 *** 771", status: "ACTIVE" },
  ];

  const payables: NonNullable<AppStateData["payables"]> = [
    {
      id: "ap-1",
      payableCode: "PC-2026-001",
      organizationId: "org-1",
      propertyId: "prop-bld-1",
      buildingId: "bld-1",
      counterpartyName: "Ông Nguyễn Hoàng Nam (Master Lease)",
      sourceType: "MASTER_LEASE",
      sourceId: "ml-1",
      category: "master_lease",
      invoiceDate: isoOffset(-5),
      dueDate: isoOffset(5),
      totalAmount: 28000000,
      paidAmount: 0,
      remainingAmount: 28000000,
      status: "DUE_SOON",
    },
    {
      id: "ap-2",
      payableCode: "PC-2026-002",
      organizationId: "org-1",
      buildingId: "bld-1",
      counterpartyName: "VNPT Fiber (Demo)",
      supplierId: "sup-2",
      sourceType: "RECURRING_BILL",
      sourceId: "rb-1",
      category: "internet",
      invoiceDate: isoOffset(-10),
      dueDate: isoOffset(-2),
      totalAmount: 1200000,
      paidAmount: 0,
      remainingAmount: 1200000,
      status: "OVERDUE",
    },
    {
      id: "ap-3",
      payableCode: "PC-2026-003",
      organizationId: "org-1",
      counterpartyName: "Saigon Home Partners / Lê Ngọc Trâm",
      sourceType: "COMMISSION",
      sourceId: "cent-1",
      category: "commission",
      invoiceDate: isoOffset(-2),
      dueDate: isoOffset(7),
      totalAmount: 2100000,
      paidAmount: 0,
      remainingAmount: 2100000,
      status: "APPROVED",
    },
  ];

  const recurringBills: NonNullable<AppStateData["recurringBills"]> = [
    {
      id: "rb-1",
      organizationId: "org-1",
      propertyId: "prop-bld-1",
      buildingId: "bld-1",
      supplierId: "sup-2",
      name: "Internet cáp quang tòa nhà Võ Thị Sáu",
      category: "internet",
      amountType: "FIXED",
      fixedAmount: 1200000,
      estimatedAmount: 1200000,
      billingCycle: "MONTHLY",
      dueDay: 31, // Safe month-end clamping test (Feb 28/29!)
      startDate: "2026-01-01",
      nextDueDate: isoOffset(12),
      status: "ACTIVE",
    },
    {
      id: "rb-2",
      organizationId: "org-1",
      propertyId: "prop-bld-1",
      buildingId: "bld-1",
      supplierId: "sup-3",
      name: "Vệ sinh khu vực chung & thu gom rác",
      category: "cleaning",
      amountType: "FIXED",
      fixedAmount: 2500000,
      estimatedAmount: 2500000,
      billingCycle: "MONTHLY",
      dueDay: 15,
      startDate: "2026-01-01",
      nextDueDate: isoOffset(6),
      status: "ACTIVE",
    },
  ];

  const utilityMeterNodes: NonNullable<AppStateData["utilityMeterNodes"]> = [
    { id: "umn-1", organizationId: "org-1", buildingId: "bld-1", period: currentPeriod, type: "electricity", level: "MAIN", label: "Công tơ tổng EVN bld-1", consumption: 1240 },
    { id: "umn-2", organizationId: "org-1", buildingId: "bld-1", period: currentPeriod, type: "electricity", level: "COMMON", label: "Đèn hành lang + thang máy + bơm", consumption: 165 },
    { id: "umn-3", organizationId: "org-1", buildingId: "bld-1", period: currentPeriod, type: "electricity", level: "SUB_INTERMEDIATE", label: "Tủ nhánh tầng 2 (không cộng trùng)", consumption: 410 },
    { id: "umn-4", organizationId: "org-1", buildingId: "bld-1", period: currentPeriod, type: "electricity", level: "ROOM", roomId: "rm-1", label: "Phòng P101", consumption: 245 },
    { id: "umn-5", organizationId: "org-1", buildingId: "bld-1", period: currentPeriod, type: "electricity", level: "ROOM", roomId: "rm-2", label: "Phòng P102", consumption: 290 },
    { id: "umn-6", organizationId: "org-1", buildingId: "bld-1", period: currentPeriod, type: "electricity", level: "ROOM", roomId: "rm-3", label: "Phòng P201", consumption: 265 },
    { id: "umn-7", organizationId: "org-1", buildingId: "bld-1", period: currentPeriod, type: "electricity", level: "ROOM", roomId: "rm-4", label: "Phòng P202", consumption: 225 },
  ];

  // Initial balanced FinancialPostings (deposit separated from revenue!)
  const financialPostings: NonNullable<AppStateData["financialPostings"]> = [
    {
      id: "fp-seed-1",
      transactionId: "TXN-SEED-001",
      organizationId: "org-1",
      propertyId: "prop-bld-1",
      buildingId: "bld-1",
      roomId: "rm-1",
      type: "RENT_RECEIPT",
      sourceModule: "Billing",
      sourceEntity: "Invoice",
      sourceId: "inv-seed-1",
      referenceCode: "PT-SEED-001",
      amount: 14500000,
      currency: "VND",
      transactionDate: today,
      accountingPeriod: currentPeriod,
      status: "POSTED",
      idempotencyKey: "seed:rent:bld-1",
      lines: [
        { accountCode: "CASH_BANK", accountName: "Tiền mặt / Ngân hàng", debit: 14500000, credit: 0 },
        { accountCode: "RENTAL_REVENUE", accountName: "Doanh thu tiền thuê", debit: 0, credit: 14500000 },
      ],
      createdBy: "Hệ thống Demo",
      createdAt: new Date().toISOString(),
    },
    {
      id: "fp-seed-2",
      transactionId: "TXN-SEED-002",
      organizationId: "org-1",
      propertyId: "prop-bld-1",
      buildingId: "bld-1",
      type: "TENANT_DEPOSIT_RECEIPT",
      sourceModule: "Deposit",
      sourceEntity: "DepositRecord",
      sourceId: "dep-seed-1",
      referenceCode: "DEP-SEED-001",
      amount: 4500000,
      currency: "VND",
      transactionDate: today,
      accountingPeriod: currentPeriod,
      status: "POSTED",
      idempotencyKey: "seed:dep:bld-1",
      lines: [
        { accountCode: "CASH_BANK", accountName: "Tiền mặt / Ngân hàng", debit: 4500000, credit: 0 },
        { accountCode: "TENANT_DEPOSIT_LIABILITY", accountName: "Cọc khách giữ hộ (Nợ phải trả)", debit: 0, credit: 4500000 },
      ],
      createdBy: "Hệ thống Demo",
      createdAt: new Date().toISOString(),
    },
  ];

  // Group F — Safe Future Module Foundation Records
  const iotDevices: NonNullable<AppStateData["iotDevices"]> = [
    { id: "dev-1", organizationId: "org-1", buildingId: "bld-1", deviceCode: "LOCK-G01", name: "Khóa vân tay cổng chính (Demo)", category: "SMART_LOCK", zone: "MAIN_GATE", manufacturer: "Generic TTLock-Ready", model: "Demo-Gate-V1", status: "DEMO" },
    { id: "dev-2", organizationId: "org-1", buildingId: "bld-1", deviceCode: "CAM-PK01", name: "Camera bãi xe tầng trệt (Demo)", category: "CAMERA", zone: "PARKING", manufacturer: "Generic ONVIF", model: "Not Connected", status: "NOT_CONFIGURED" },
    { id: "dev-3", organizationId: "org-1", buildingId: "bld-1", roomId: "rm-1", deviceCode: "MTR-P101", name: "Công tơ điện P101 (Demo)", category: "SMART_METER", zone: "ROOM", manufacturer: "Modbus-Ready", model: "EM-Demo", status: "DEMO" },
  ];

  const accessGrants: NonNullable<AppStateData["accessGrants"]> = [
    { id: "agnt-1", organizationId: "org-1", deviceId: "dev-1", subjectType: "TENANT", subjectId: "ten-1", credentialRef: "CRD-REF-8841", validFrom: isoOffset(-60), status: "ACTIVE" },
  ];

  const vehicleRegistrations: NonNullable<AppStateData["vehicleRegistrations"]> = [
    { id: "veh-1", organizationId: "org-1", buildingId: "bld-1", roomId: "rm-1", tenantId: "ten-1", vehicleType: "MOTORBIKE", plateMasked: "59X3-***82", parkingSlotCode: "A-04", monthlyFee: 120000, status: "ACTIVE" },
    { id: "veh-2", organizationId: "org-1", buildingId: "bld-1", roomId: "rm-4", tenantId: "ten-2", vehicleType: "EV_BIKE", plateMasked: "59M1-***19", parkingSlotCode: "EV-02", monthlyFee: 180000, status: "ACTIVE" },
  ];

  const storeProducts: NonNullable<AppStateData["storeProducts"]> = [
    { id: "prd-1", organizationId: "org-1", sku: "NM-WATER-19L", name: "Bình nước tinh khiết 19L (đổi vỏ)", category: "Nước uống", unit: "bình", costPrice: 28000, salePrice: 45000, stockQty: 24, isReturnableContainer: true, depositAmount: 50000 },
    { id: "prd-2", organizationId: "org-1", sku: "NM-TISSUE-10", name: "Lốc giấy vệ sinh 10 cuộn", category: "Nhu yếu phẩm", unit: "lốc", costPrice: 52000, salePrice: 75000, stockQty: 14 },
    { id: "prd-3", organizationId: "org-1", sku: "NM-DET-3KG", name: "Nước giặt 3.2kg", category: "Giặt giũ", unit: "túi", costPrice: 95000, salePrice: 129000, stockQty: 4 },
  ];

  const containerLedgers: NonNullable<AppStateData["containerLedgers"]> = [
    { id: "cl-1", organizationId: "org-1", roomId: "rm-1", containerType: "WATER_19L", deliveredCount: 6, returnedCount: 4, depositHeld: 100000, updatedAt: today },
  ];

  const automationRules = FutureFoundationService.getDefaultAutomationTemplates("org-1");

  // Extra canonical QR sample codes
  void QRService;

  return {
    roomTransferOrders: [],
    depositTransfers: [],
    financialPostings,
    qrResolutionEvents: [],
    propertyOwners,
    ownershipShares,
    businessModels,
    masterLeases,
    subleasePermissions,
    ownerDeposits,
    masterLeaseSchedules,
    managementAgreements,
    revenueSharingRules,
    propertyInvestments,
    brokerAgencies,
    brokers,
    brokerAssignments,
    brokerLeads,
    leadRegistrations,
    brokerDeals,
    leadDisputes: [],
    commissionPolicies,
    commissionEntitlements,
    commissionSettlements,
    commissionDisputes: [],
    suppliers,
    payables,
    recurringBills,
    utilityMeterNodes,
    iotDevices,
    accessGrants,
    vehicleRegistrations,
    storeProducts,
    containerLedgers,
    automationRules,
  };
}
