import {
  AppStateData,
  Booking,
  Branch,
  Building,
  Contract,
  DemoAccount,
  DepositRecord,
  ExpenseRecord,
  Invoice,
  Lead,
  Listing,
  MaintenanceTicket,
  MasterDataItem,
  MeterReading,
  OccupancyRecord,
  Organization,
  OrganizationMembership,
  PaymentRecord,
  PricingRule,
  Room,
  Tenant,
} from "@/src/types/domain";
import { DEFAULT_BRAND_CONFIG } from "@/src/config/brand";
import { DEFAULT_FEATURE_FLAGS } from "@/src/config/featureFlags";
import { DEFAULT_AVAILABILITY_CONFIG } from "@/src/services/AvailabilityService";
import { PROPERTY_IMAGES } from "./masterData";
import { generateSeedV13 } from "./seedV13";
import { generateDefaultV2Collections } from "./masterDemoV2";
import { generateExtraAssetsV28, generateSeedV28 } from "./seedV28";

function daysFromNow(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

function hoursAgo(h: number): string {
  const d = new Date(Date.now() - h * 60 * 60 * 1000);
  return d.toISOString();
}

export const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    id: "acc-seeker",
    name: "Minh Quân (Demo)",
    email: "seeker@nestra-demo.vn",
    role: "seeker",
    roleLabel: "Người tìm nhà",
    defaultPath: "/",
    description: "Tìm phòng, dùng NESTRA AI, so sánh chi phí và đặt lịch xem",
  },
  {
    id: "acc-tenant",
    name: "Thu Hà (Demo)",
    email: "tenant@nestra-demo.vn",
    role: "tenant",
    roleLabel: "Người thuê — P101 (org-1)",
    tenantId: "ten-1",
    organizationId: "org-1",
    defaultPath: "/tenant/dashboard",
    description: "Xem hợp đồng, hóa đơn, điện nước, gửi yêu cầu bảo trì",
  },
  {
    id: "acc-tenant-2",
    name: "Trần Đức Minh (Demo)",
    email: "tenant2@nestra-demo.vn",
    role: "tenant",
    roleLabel: "Người thuê — P202 (org-1)",
    tenantId: "ten-2",
    organizationId: "org-1",
    defaultPath: "/tenant/dashboard",
    description: "Kiểm thử cách ly dữ liệu giữa các khách thuê cùng tổ chức",
  },
  {
    id: "acc-tenant-3",
    name: "Hoàng Thảo Nhi (Demo)",
    email: "tenant3@nestra-demo.vn",
    role: "tenant",
    roleLabel: "Người thuê — GN502 (org-2)",
    tenantId: "ten-5",
    organizationId: "org-2",
    defaultPath: "/tenant/dashboard",
    description: "Khách thuê thuộc GreenNest Co-living (org-2)",
  },
  {
    id: "acc-tenant-4",
    name: "Đặng Mai Anh (Demo)",
    email: "tenant4@nestra-demo.vn",
    role: "tenant",
    roleLabel: "Người thuê — AC702 (org-3)",
    tenantId: "ten-7",
    organizationId: "org-3",
    defaultPath: "/tenant/dashboard",
    description: "Khách thuê thuộc An Cư Residence Hà Nội (org-3)",
  },
  {
    id: "acc-tenant-5",
    name: "Bùi Tiến Đạt (Demo)",
    email: "tenant5@nestra-demo.vn",
    role: "tenant",
    roleLabel: "Người thuê — SH803 (org-3)",
    tenantId: "ten-8",
    organizationId: "org-3",
    defaultPath: "/tenant/dashboard",
    description: "Khách thuê thuộc Sông Hàn Living Đà Nẵng (org-3)",
  },
  {
    id: "acc-tenant-unlinked",
    name: "Khách thuê chưa liên kết (Demo)",
    email: "unlinked@nestra-demo.vn",
    role: "tenant",
    roleLabel: "Người thuê (Chưa gắn HĐ)",
    defaultPath: "/tenant/dashboard",
    description: "Kiểm thử empty state & gửi yêu cầu liên kết mã hợp đồng",
  },
  {
    id: "acc-landlord",
    name: "Anh Khoa — Minh Anh House (Demo)",
    email: "host@nestra-demo.vn",
    role: "landlord",
    roleLabel: "Chủ nhà (Minh Anh House)",
    organizationId: "org-1",
    defaultPath: "/host/dashboard",
    description: "Quản lý tòa nhà, phòng trống, hợp đồng, hóa đơn, CRM, AI",
  },
  {
    id: "acc-multi-org",
    name: "Chị Lan — Đa Tổ Chức (Demo)",
    email: "multiorg@nestra-demo.vn",
    role: "property_manager",
    roleLabel: "Quản lý đa tổ chức",
    organizationId: "org-1",
    defaultPath: "/host/dashboard",
    description: "Owner tại org-1, Kế toán tại org-2, Quản lý tòa nhà tại org-3",
  },
  {
    id: "acc-host-new",
    name: "Chủ nhà mới (Chưa có tổ chức)",
    email: "newhost@nestra-demo.vn",
    role: "landlord",
    roleLabel: "Chủ nhà mới (Onboarding)",
    defaultPath: "/host/dashboard",
    description: "Kiểm thử màn hình onboarding khi tài khoản chưa thuộc tổ chức nào",
  },
  {
    id: "acc-partner",
    name: "Saigon Move & Living (Demo)",
    email: "partner@nestra-demo.vn",
    role: "service_provider",
    roleLabel: "Nhà cung cấp A (Saigon Move)",
    organizationId: "org-2",
    providerId: "prv-1",
    defaultPath: "/provider/dashboard",
    description: "Quản lý đơn dịch vụ, lịch thi công và đối soát riêng của Saigon Move (prv-1)",
  },
  {
    id: "acc-provider-2",
    name: "An Tâm HomeCare (Demo)",
    email: "homecare@nestra-demo.vn",
    role: "service_provider",
    roleLabel: "Nhà cung cấp B (An Tâm HomeCare)",
    organizationId: "org-1",
    providerId: "prv-2",
    defaultPath: "/provider/dashboard",
    description: "Kiểm thử cách ly dữ liệu giữa Nhà cung cấp A và Nhà cung cấp B (prv-2)",
  },
  {
    id: "acc-admin",
    name: "Quản trị viên Hệ thống (Demo)",
    email: "admin@nestra-demo.vn",
    role: "super_admin",
    roleLabel: "Super Admin",
    defaultPath: "/admin/dashboard",
    description: "Kiểm duyệt xác thực, cấu hình thương hiệu, feature flags, Data Quality & audit logs",
  },
  {
    id: "acc-owner",
    name: "Ông Nguyễn Hoàng Nam (Demo)",
    email: "owner.nam@nestra-demo.vn",
    role: "property_owner",
    roleLabel: "Chủ sở hữu BĐS (Owner Portal)",
    organizationId: "org-1",
    ownerId: "own-1",
    defaultPath: "/owner/dashboard",
    description: "Cổng Chủ sở hữu: xem tài sản, hợp đồng thuê tổng, lịch thanh toán, cọc chủ nhà & báo cáo tách biệt",
  },
  {
    id: "acc-operator",
    name: "Vận hành Thuê - Cho thuê lại (Demo)",
    email: "operator@nestra-demo.vn",
    role: "rental_operator",
    roleLabel: "Đơn vị vận hành (Sublease)",
    organizationId: "org-1",
    defaultPath: "/host/rental-business",
    description: "Quản lý hợp đồng thuê tổng, quyền sublease, môi giới, hoa hồng, công nợ phải trả & lợi nhuận",
  },
  {
    id: "acc-broker",
    name: "Phạm Minh Tuấn (Demo)",
    email: "broker.tuan@nestra-demo.vn",
    role: "broker",
    roleLabel: "Môi giới độc lập",
    organizationId: "org-1",
    brokerId: "brk-1",
    defaultPath: "/broker/dashboard",
    description: "Cổng Môi giới: kho phòng được giao, CRM khách, đăng ký bảo hộ lead, deal & hoa hồng",
  },
  {
    id: "acc-agency-owner",
    name: "Lê Ngọc Trâm — Saigon Home (Demo)",
    email: "agency@nestra-demo.vn",
    role: "agency_owner",
    roleLabel: "Chủ sàn môi giới",
    organizationId: "org-1",
    brokerId: "brk-2",
    agencyId: "ag-1",
    defaultPath: "/broker/dashboard",
    description: "Quản lý sàn môi giới, nhân sự, kho phòng độc quyền và quyết toán hoa hồng chia tỷ lệ",
  },
  {
    id: "acc-accountant",
    name: "Kế toán Tài chính (Demo)",
    email: "accountant@nestra-demo.vn",
    role: "accountant",
    roleLabel: "Kế toán",
    organizationId: "org-1",
    defaultPath: "/host/accounts-payable",
    description: "Công nợ phải trả (AP), chi phí định kỳ, đối soát tài chính & dòng tiền",
  },
];

export function generateInitialDemoState(): AppStateData {
  const organizations: Organization[] = [
    {
      id: "org-1",
      name: "Minh Anh House",
      slug: "minh-anh-house",
      type: "landlord",
      city: "TP.HCM",
      verified: true,
      planId: "host-pro",
      phonePublic: "0900 111 222 (DEMO)",
      emailPublic: "minhanh@nestra-demo.vn",
      description: "Chuỗi căn hộ dịch vụ và phòng studio thiết kế thoáng sáng tại Quận 3, Bình Thạnh và TP. Thủ Đức.",
      joinedAt: "2024-03-15",
    },
    {
      id: "org-2",
      name: "GreenNest Co-living",
      slug: "greennest-coliving",
      type: "company",
      city: "TP.HCM",
      verified: true,
      planId: "host-business",
      phonePublic: "0900 333 444 (DEMO)",
      emailPublic: "hello@greennest-demo.vn",
      description: "Không gian co-living và ký túc xá cao cấp dành cho sinh viên và người đi làm trẻ.",
      joinedAt: "2024-06-02",
    },
    {
      id: "org-3",
      name: "An Cư Residence",
      slug: "an-cu-residence",
      type: "agency",
      city: "Hà Nội",
      verified: true,
      planId: "host-starter",
      phonePublic: "0900 555 666 (DEMO)",
      emailPublic: "ancu@nestra-demo.vn",
      description: "Đơn vị quản lý và môi giới được ủy quyền tại Hà Nội, Đà Nẵng và Cần Thơ.",
      joinedAt: "2024-09-10",
    },
  ];

  const buildings: Building[] = [
    {
      id: "bld-1",
      organizationId: "org-1",
      name: "Minh Anh Residence — Võ Thị Sáu",
      slug: "minh-anh-vo-thi-sau",
      city: "TP.HCM",
      ward: "Phường Võ Thị Sáu",
      legacyArea: "Quận 3",
      streetAddress: "142/8 Võ Thị Sáu (Địa chỉ mô phỏng)",
      lat: 10.7852,
      lng: 106.6889,
      floors: 5,
      image: PROPERTY_IMAGES.building,
      amenities: ["elevator", "security_camera", "motorbike_parking", "independent_access", "wifi"],
      nearbyLandmarks: [
        { name: "UEH Cơ sở A", type: "Trường đại học", straightKm: 1.1, estMinutesDemo: 6 },
        { name: "Ga Metro Bến Thành", type: "Metro", straightKm: 1.9, estMinutesDemo: 9 },
        { name: "Quận 1 Trung tâm", type: "Văn phòng", straightKm: 1.5, estMinutesDemo: 8 },
      ],
    },
    {
      id: "bld-2",
      organizationId: "org-1",
      name: "Minh Anh Loft — Điện Biên Phủ",
      slug: "minh-anh-dien-bien-phu",
      city: "TP.HCM",
      ward: "Phường 25",
      legacyArea: "Bình Thạnh",
      streetAddress: "68/14 D2 cũ — Nguyễn Gia Trí (Mô phỏng)",
      lat: 10.8015,
      lng: 106.7168,
      floors: 4,
      image: PROPERTY_IMAGES.loft,
      amenities: ["security_camera", "motorbike_parking", "independent_access", "wifi", "washing_machine"],
      nearbyLandmarks: [
        { name: "HUTECH Điện Biên Phủ", type: "Trường đại học", straightKm: 0.7, estMinutesDemo: 4 },
        { name: "Đại học Văn Lang CS3", type: "Trường đại học", straightKm: 4.2, estMinutesDemo: 16 },
        { name: "Tuyến Metro số 1 — Tân Cảng", type: "Metro", straightKm: 1.6, estMinutesDemo: 7 },
      ],
    },
    {
      id: "bld-3",
      organizationId: "org-2",
      name: "GreenNest Thảo Điền",
      slug: "greennest-thao-dien",
      city: "TP.HCM",
      ward: "Phường Thảo Điền",
      legacyArea: "TP. Thủ Đức",
      streetAddress: "24 Đường số 12 Thảo Điền (Mô phỏng)",
      lat: 10.8038,
      lng: 106.7351,
      floors: 6,
      image: PROPERTY_IMAGES.hero,
      amenities: ["elevator", "car_parking", "ev_charging", "pet_allowed", "security_camera", "wifi"],
      nearbyLandmarks: [
        { name: "Ga Metro Thảo Điền", type: "Metro", straightKm: 0.6, estMinutesDemo: 4 },
        { name: "Quận 1 Trung tâm", type: "Văn phòng", straightKm: 5.4, estMinutesDemo: 18 },
      ],
    },
    {
      id: "bld-4",
      organizationId: "org-2",
      name: "GreenNest Campus — Gò Vấp",
      slug: "greennest-campus-go-vap",
      city: "TP.HCM",
      ward: "Phường 5",
      legacyArea: "Gò Vấp",
      streetAddress: "110 Phan Văn Trị (Mô phỏng)",
      lat: 10.8241,
      lng: 106.6898,
      floors: 4,
      image: PROPERTY_IMAGES.coliving,
      amenities: ["security_camera", "motorbike_parking", "wifi", "washing_machine"],
      nearbyLandmarks: [
        { name: "Đại học Văn Lang CS3", type: "Trường đại học", straightKm: 0.9, estMinutesDemo: 5 },
        { name: "Khu công nghiệp Tân Bình", type: "Khu công nghiệp", straightKm: 6.1, estMinutesDemo: 20 },
      ],
    },
    {
      id: "bld-5",
      organizationId: "org-3",
      name: "An Cư Studio — Cầu Giấy",
      slug: "an-cu-cau-giay",
      city: "Hà Nội",
      ward: "Phường Dịch Vọng",
      legacyArea: "Cầu Giấy",
      streetAddress: "18 Ngõ 76 Duy Tân (Mô phỏng)",
      lat: 21.0315,
      lng: 105.7832,
      floors: 5,
      image: PROPERTY_IMAGES.studio,
      amenities: ["elevator", "security_camera", "wifi", "independent_access"],
      nearbyLandmarks: [
        { name: "Công viên Cầu Giấy", type: "Tiện ích", straightKm: 0.5, estMinutesDemo: 3 },
        { name: "Khu văn phòng Duy Tân", type: "Văn phòng", straightKm: 0.4, estMinutesDemo: 3 },
      ],
    },
    {
      id: "bld-6",
      organizationId: "org-3",
      name: "Sông Hàn Living — Hải Châu",
      slug: "song-han-living",
      city: "Đà Nẵng",
      ward: "Phường Thạch Thang",
      legacyArea: "Hải Châu",
      streetAddress: "45 Quang Trung (Mô phỏng)",
      lat: 16.0748,
      lng: 108.2215,
      floors: 5,
      image: PROPERTY_IMAGES.duplex,
      amenities: ["elevator", "balcony", "wifi", "motorbike_parking"],
      nearbyLandmarks: [
        { name: "Cầu Rồng Đà Nẵng", type: "Tiện ích", straightKm: 1.8, estMinutesDemo: 7 },
      ],
    },
  ];

  // Build realistic room inventory (24 rooms across 6 buildings, linked cleanly to tenants & listings)
  const roomTemplates: Array<{
    id: string;
    buildingId: string;
    code: string;
    floor: number;
    roomType: string;
    area: number;
    maxOccupants: number;
    baseRent: number;
    status: Room["status"];
    confirmedHoursAgo: number;
  }> = [
    // Minh Anh Võ Thị Sáu (Quận 3)
    { id: "rm-101", buildingId: "bld-1", code: "P101", floor: 1, roomType: "studio", area: 28, maxOccupants: 2, baseRent: 4900000, status: "OCCUPIED", confirmedHoursAgo: 12 },
    { id: "rm-102", buildingId: "bld-1", code: "P102", floor: 1, roomType: "phong-tro", area: 22, maxOccupants: 2, baseRent: 3700000, status: "AVAILABLE", confirmedHoursAgo: 2 },
    { id: "rm-201", buildingId: "bld-1", code: "P201", floor: 2, roomType: "studio", area: 32, maxOccupants: 2, baseRent: 5600000, status: "AVAILABLE", confirmedHoursAgo: 4 },
    { id: "rm-202", buildingId: "bld-1", code: "P202", floor: 2, roomType: "phong-tro", area: 24, maxOccupants: 2, baseRent: 4100000, status: "OCCUPIED", confirmedHoursAgo: 24 },
    { id: "rm-301", buildingId: "bld-1", code: "P301", floor: 3, roomType: "duplex", area: 38, maxOccupants: 3, baseRent: 7200000, status: "AVAILABLE_SOON", confirmedHoursAgo: 6 },
    { id: "rm-302", buildingId: "bld-1", code: "P302", floor: 3, roomType: "studio", area: 28, maxOccupants: 2, baseRent: 5200000, status: "MAINTENANCE", confirmedHoursAgo: 18 },
    // Minh Anh Loft (Bình Thạnh)
    { id: "rm-401", buildingId: "bld-2", code: "L101", floor: 1, roomType: "phong-tro", area: 25, maxOccupants: 2, baseRent: 3900000, status: "AVAILABLE", confirmedHoursAgo: 3 },
    { id: "rm-402", buildingId: "bld-2", code: "L102", floor: 1, roomType: "phong-tro", area: 23, maxOccupants: 2, baseRent: 3400000, status: "OCCUPIED", confirmedHoursAgo: 36 },
    { id: "rm-403", buildingId: "bld-2", code: "L201", floor: 2, roomType: "studio", area: 29, maxOccupants: 2, baseRent: 4800000, status: "AVAILABLE", confirmedHoursAgo: 5 },
    { id: "rm-404", buildingId: "bld-2", code: "L202", floor: 2, roomType: "co-living", area: 26, maxOccupants: 2, baseRent: 4200000, status: "OCCUPIED", confirmedHoursAgo: 10 },
    { id: "rm-405", buildingId: "bld-2", code: "L301", floor: 3, roomType: "phong-tro", area: 22, maxOccupants: 2, baseRent: 3200000, status: "UNCONFIRMED", confirmedHoursAgo: 192 }, // > 7 days!
    // GreenNest Thảo Điền
    { id: "rm-501", buildingId: "bld-3", code: "GN-301", floor: 3, roomType: "can-ho", area: 45, maxOccupants: 3, baseRent: 9800000, status: "AVAILABLE", confirmedHoursAgo: 1 },
    { id: "rm-502", buildingId: "bld-3", code: "GN-302", floor: 3, roomType: "duplex", area: 52, maxOccupants: 3, baseRent: 12500000, status: "OCCUPIED", confirmedHoursAgo: 16 },
    { id: "rm-503", buildingId: "bld-3", code: "GN-401", floor: 4, roomType: "studio", area: 35, maxOccupants: 2, baseRent: 7600000, status: "AVAILABLE", confirmedHoursAgo: 7 },
    { id: "rm-504", buildingId: "bld-3", code: "GN-402", floor: 4, roomType: "co-living", area: 28, maxOccupants: 2, baseRent: 6200000, status: "RESERVED", confirmedHoursAgo: 9 },
    // GreenNest Campus Gò Vấp
    { id: "rm-601", buildingId: "bld-4", code: "CP-101", floor: 1, roomType: "ky-tuc-xa", area: 36, maxOccupants: 4, baseRent: 1650000, status: "AVAILABLE", confirmedHoursAgo: 4 },
    { id: "rm-602", buildingId: "bld-4", code: "CP-102", floor: 1, roomType: "phong-tro", area: 21, maxOccupants: 2, baseRent: 2850000, status: "AVAILABLE", confirmedHoursAgo: 8 },
    { id: "rm-603", buildingId: "bld-4", code: "CP-201", floor: 2, roomType: "co-living", area: 24, maxOccupants: 2, baseRent: 3300000, status: "OCCUPIED", confirmedHoursAgo: 20 },
    // Hà Nội Cầu Giấy
    { id: "rm-701", buildingId: "bld-5", code: "HN-201", floor: 2, roomType: "studio", area: 30, maxOccupants: 2, baseRent: 5400000, status: "AVAILABLE", confirmedHoursAgo: 3 },
    { id: "rm-702", buildingId: "bld-5", code: "HN-202", floor: 2, roomType: "can-ho", area: 42, maxOccupants: 3, baseRent: 7900000, status: "OCCUPIED", confirmedHoursAgo: 15 },
    { id: "rm-703", buildingId: "bld-5", code: "HN-301", floor: 3, roomType: "phong-tro", area: 24, maxOccupants: 2, baseRent: 3800000, status: "AVAILABLE", confirmedHoursAgo: 6 },
    // Đà Nẵng Hải Châu
    { id: "rm-801", buildingId: "bld-6", code: "DN-301", floor: 3, roomType: "studio", area: 33, maxOccupants: 2, baseRent: 4600000, status: "AVAILABLE", confirmedHoursAgo: 5 },
    { id: "rm-802", buildingId: "bld-6", code: "DN-401", floor: 4, roomType: "duplex", area: 48, maxOccupants: 3, baseRent: 6800000, status: "AVAILABLE", confirmedHoursAgo: 11 },
    { id: "rm-803", buildingId: "bld-6", code: "DN-402", floor: 4, roomType: "nha-nguyen-can", area: 65, maxOccupants: 4, baseRent: 9200000, status: "OCCUPIED", confirmedHoursAgo: 22 },
  ];

  const bldMap = new Map(buildings.map((b) => [b.id, b]));

  const tenants: Tenant[] = [
    { id: "ten-1", accountId: "acc-tenant", userId: "acc-tenant", organizationId: "org-1", fullName: "Nguyễn Thu Hà", phoneMasked: "090• ••• 218", email: "tenant@nestra-demo.vn", roomId: "rm-101", moveInDate: "2026-04-01", vehiclesCount: 1, occupantsCount: 1, status: "active", linkStatus: "LINKED" },
    { id: "ten-2", accountId: "acc-tenant-2", userId: "acc-tenant-2", organizationId: "org-1", fullName: "Trần Đức Minh", phoneMasked: "091• ••• 642", email: "tenant2@nestra-demo.vn", roomId: "rm-202", moveInDate: "2026-01-15", vehiclesCount: 2, occupantsCount: 2, status: "active", linkStatus: "LINKED" },
    { id: "ten-3", organizationId: "org-1", fullName: "Lê Ngọc Vy", phoneMasked: "093• ••• 805", email: "vy.ln@nestra-demo.vn", roomId: "rm-402", moveInDate: "2026-03-01", vehiclesCount: 1, occupantsCount: 1, status: "active", linkStatus: "UNLINKED" },
    { id: "ten-4", organizationId: "org-1", fullName: "Phạm Gia Huy", phoneMasked: "098• ••• 491", email: "huy.pg@nestra-demo.vn", roomId: "rm-404", moveInDate: "2026-06-01", vehiclesCount: 2, occupantsCount: 2, status: "active", linkStatus: "UNLINKED" },
    { id: "ten-5", accountId: "acc-tenant-3", userId: "acc-tenant-3", organizationId: "org-2", fullName: "Hoàng Thảo Nhi", phoneMasked: "094• ••• 317", email: "tenant3@nestra-demo.vn", roomId: "rm-502", moveInDate: "2026-02-01", vehiclesCount: 1, occupantsCount: 2, status: "active", linkStatus: "LINKED" },
    { id: "ten-6", organizationId: "org-2", fullName: "Võ Quốc Bảo", phoneMasked: "097• ••• 120", email: "bao.vq@nestra-demo.vn", roomId: "rm-603", moveInDate: "2026-05-10", vehiclesCount: 1, occupantsCount: 1, status: "active", linkStatus: "UNLINKED" },
    { id: "ten-7", accountId: "acc-tenant-4", userId: "acc-tenant-4", organizationId: "org-3", fullName: "Đặng Mai Anh", phoneMasked: "096• ••• 739", email: "tenant4@nestra-demo.vn", roomId: "rm-702", moveInDate: "2026-04-20", vehiclesCount: 1, occupantsCount: 2, status: "active", linkStatus: "LINKED" },
    { id: "ten-8", accountId: "acc-tenant-5", userId: "acc-tenant-5", organizationId: "org-3", fullName: "Bùi Tiến Đạt", phoneMasked: "092• ••• 554", email: "tenant5@nestra-demo.vn", roomId: "rm-803", moveInDate: "2026-01-01", vehiclesCount: 2, occupantsCount: 3, status: "active", linkStatus: "LINKED" },
  ];

  const organizationMemberships: OrganizationMembership[] = [
    { id: "mem-1", accountId: "acc-landlord", organizationId: "org-1", role: "org_owner", status: "ACTIVE", joinedAt: "2024-03-15" },
    { id: "mem-2", accountId: "acc-multi-org", organizationId: "org-1", role: "org_owner", status: "ACTIVE", joinedAt: "2024-04-01" },
    { id: "mem-3", accountId: "acc-multi-org", organizationId: "org-2", role: "accountant", status: "ACTIVE", joinedAt: "2024-06-15" },
    { id: "mem-4", accountId: "acc-multi-org", organizationId: "org-3", role: "building_manager", status: "ACTIVE", joinedAt: "2024-10-01" },
    { id: "mem-5", accountId: "acc-partner", organizationId: "org-2", role: "service_provider", status: "ACTIVE", joinedAt: "2024-07-01" },
  ];

  const branches: Branch[] = [
    { id: "br-1", organizationId: "org-1", name: "Chi nhánh Quận 3", city: "TP.HCM", address: "Võ Thị Sáu, Quận 3", status: "ACTIVE" },
    { id: "br-2", organizationId: "org-1", name: "Chi nhánh Bình Thạnh", city: "TP.HCM", address: "Nguyễn Gia Trí, Bình Thạnh", status: "ACTIVE" },
    { id: "br-3", organizationId: "org-2", name: "Chi nhánh TP. Thủ Đức", city: "TP.HCM", address: "Thảo Điền, TP. Thủ Đức", status: "ACTIVE" },
    { id: "br-4", organizationId: "org-3", name: "Chi nhánh Miền Bắc", city: "Hà Nội", address: "Cầu Giấy, Hà Nội", status: "ACTIVE" },
  ];

  const tenantByRoom = new Map(tenants.map((t) => [t.roomId, t]));

  const rooms: Room[] = roomTemplates.map((t) => {
    const bld = bldMap.get(t.buildingId)!;
    return {
      id: t.id,
      buildingId: t.buildingId,
      organizationId: bld.organizationId,
      code: t.code,
      floor: t.floor,
      roomType: t.roomType,
      area: t.area,
      maxOccupants: t.maxOccupants,
      rentalMode: t.roomType === "ky-tuc-xa" ? "per_bed" : "whole_room",
      baseRent: t.baseRent,
      depositAmount: t.baseRent,
      status: t.status,
      operationalStatus:
        t.status === "MAINTENANCE" ? "MAINTENANCE" : t.status === "INACTIVE" ? "INACTIVE" : "ACTIVE",
      occupancyState:
        t.status === "OCCUPIED"
          ? "OCCUPIED"
          : t.status === "AVAILABLE_SOON"
            ? "MOVE_OUT_PENDING"
            : "VACANT",
      reservationStatus: t.status === "RESERVED" ? "RESERVED" : "NONE",
      availableFrom: t.status === "AVAILABLE_SOON" ? daysFromNow(14) : daysFromNow(0),
      expectedMoveOutDate: t.status === "AVAILABLE_SOON" ? daysFromNow(14) : undefined,
      lastConfirmedAt: hoursAgo(t.confirmedHoursAgo),
      confirmationSource: t.confirmedHoursAgo > 120 ? "system_demo" : "host_one_tap",
      currentTenantId: tenantByRoom.get(t.id)?.id,
    };
  });

  const pricingRules: PricingRule[] = organizations.flatMap((org) => [
    { id: `pr-${org.id}-elec`, organizationId: org.id, feeType: "electricity", label: "Điện sinh hoạt", calculationMethod: "METER_BASED", unit: "kWh", unitPrice: 3800, effectiveFrom: "2025-01-01", billingFrequency: "monthly", prorationPolicy: "none", includedInRent: false, status: "ACTIVE", version: 1 },
    { id: `pr-${org.id}-water`, organizationId: org.id, feeType: "water", label: "Nước sinh hoạt", calculationMethod: "METER_BASED", unit: "m³", unitPrice: 25000, effectiveFrom: "2025-01-01", billingFrequency: "monthly", prorationPolicy: "none", includedInRent: false, status: "ACTIVE", version: 1 },
    { id: `pr-${org.id}-mgmt`, organizationId: org.id, feeType: "management", label: "Phí quản lý & rác", calculationMethod: "FIXED_PER_ROOM", unit: "phòng", unitPrice: 150000, effectiveFrom: "2025-01-01", billingFrequency: "monthly", prorationPolicy: "daily_actual", includedInRent: false, status: "ACTIVE", version: 1 },
    { id: `pr-${org.id}-park`, organizationId: org.id, feeType: "motorbike_parking", label: "Gửi xe máy", calculationMethod: "FIXED_PER_VEHICLE", unit: "xe", unitPrice: 120000, effectiveFrom: "2025-01-01", billingFrequency: "monthly", prorationPolicy: "none", includedInRent: false, status: "ACTIVE", version: 1 },
    { id: `pr-${org.id}-wifi`, organizationId: org.id, feeType: "wifi", label: "Internet / Wifi", calculationMethod: "INCLUDED", unit: "phòng", unitPrice: 0, effectiveFrom: "2025-01-01", billingFrequency: "monthly", prorationPolicy: "none", includedInRent: true, status: "ACTIVE", version: 1 },
  ]);

  const makeFeeRules = (opts?: { elec?: number; water?: number | null; parking?: number; mgmt?: number; petFee?: number | null }) => [
    { id: "f-elec", key: "electricity" as const, label: "Điện sinh hoạt", unit: "vnd_kwh" as const, amount: opts?.elec ?? 3800, confirmed: true },
    { id: "f-water", key: "water" as const, label: "Nước sinh hoạt", unit: opts?.water === null ? ("unknown" as const) : ("vnd_person" as const), amount: opts?.water === undefined ? 100000 : opts.water, confirmed: opts?.water !== null },
    { id: "f-wifi", key: "internet" as const, label: "Internet / Wifi", unit: "included" as const, amount: 0, confirmed: true },
    { id: "f-park", key: "parking" as const, label: "Gửi xe máy", unit: opts?.parking === 0 ? ("free" as const) : ("vnd_vehicle" as const), amount: opts?.parking ?? 120000, confirmed: true },
    { id: "f-mgmt", key: "management" as const, label: "Phí quản lý & rác", unit: "vnd_room" as const, amount: opts?.mgmt ?? 150000, confirmed: true },
    ...(opts?.petFee !== undefined
      ? [{ id: "f-pet", key: "pet" as const, label: "Phí thú cưng", unit: opts.petFee === null ? ("unknown" as const) : ("vnd_month" as const), amount: opts.petFee, confirmed: opts.petFee !== null }]
      : []),
  ];

  const listingConfigs: Array<{
    id: string;
    roomId: string;
    title: string;
    slug: string;
    images: string[];
    amenities: string[];
    verified: boolean;
    sponsored?: boolean;
    hasVideo?: boolean;
    hasTour360?: boolean;
    rating: number | null;
    reviewCount: number;
    feeOpts?: Parameters<typeof makeFeeRules>[0];
    description: string;
  }> = [
    {
      id: "lst-1",
      roomId: "rm-102",
      title: "Phòng cửa sổ thoáng mát gần UEH Cơ sở A — Quận 3",
      slug: "phong-cua-so-thoang-mat-gan-ueh-quan-3",
      images: [PROPERTY_IMAGES.coliving, PROPERTY_IMAGES.building, PROPERTY_IMAGES.studio],
      amenities: ["air_conditioner", "window", "private_wc", "pet_allowed", "independent_access", "motorbike_parking", "security_camera", "wifi", "elevator"],
      verified: true,
      hasVideo: true,
      rating: 4.8,
      reviewCount: 14,
      feeOpts: { elec: 3800, water: 100000, parking: 100000, mgmt: 120000, petFee: 0 },
      description: "Phòng riêng sạch sẽ tầng 1, có cửa sổ hướng sân cây xanh, giờ giấc tự do không chung chủ. Phù hợp sinh viên UEH hoặc người đi làm tại Quận 1 và Quận 3.",
    },
    {
      id: "lst-2",
      roomId: "rm-201",
      title: "Studio có ban công nắng sáng, bếp riêng — Võ Thị Sáu",
      slug: "studio-ban-cong-nang-sang-vo-thi-sau",
      images: [PROPERTY_IMAGES.studio, PROPERTY_IMAGES.hero, PROPERTY_IMAGES.building],
      amenities: ["air_conditioner", "balcony", "window", "kitchen", "fridge", "washing_machine", "private_wc", "elevator", "independent_access", "wifi", "furnished"],
      verified: true,
      sponsored: true,
      hasVideo: true,
      hasTour360: true,
      rating: 4.9,
      reviewCount: 21,
      feeOpts: { elec: 4000, water: 120000, parking: 150000, mgmt: 200000 },
      description: "Studio hoàn thiện nội thất gỗ sồi tối giản, ban công đón nắng sáng và bàn bếp nấu ăn tiện lợi. Hệ thống khóa từ an ninh, thang máy kiểm soát tầng.",
    },
    {
      id: "lst-3",
      roomId: "rm-301",
      title: "Duplex thông tầng có góc làm việc — Sắp trống sau 14 ngày",
      slug: "duplex-thong-tang-goc-lam-viec-q3",
      images: [PROPERTY_IMAGES.duplex, PROPERTY_IMAGES.hero, PROPERTY_IMAGES.loft],
      amenities: ["air_conditioner", "mezzanine", "balcony", "window", "kitchen", "fridge", "washing_machine", "elevator", "independent_access", "wifi", "furnished"],
      verified: true,
      hasVideo: true,
      rating: 4.9,
      reviewCount: 9,
      feeOpts: { elec: 4000, water: 120000, parking: 150000, mgmt: 250000 },
      description: "Căn duplex 38m² tràn ngập ánh sáng tự nhiên, trần cao thoáng đãng, phù hợp 2-3 người đi làm cần không gian sinh hoạt tách biệt.",
    },
    {
      id: "lst-4",
      roomId: "rm-401",
      title: "Phòng có gác lửng gỗ sát HUTECH — Bình Thạnh",
      slug: "phong-gac-lung-go-sat-hutech-binh-thanh",
      images: [PROPERTY_IMAGES.loft, PROPERTY_IMAGES.coliving, PROPERTY_IMAGES.building],
      amenities: ["air_conditioner", "mezzanine", "window", "pet_allowed", "private_wc", "independent_access", "motorbike_parking", "washing_machine", "wifi"],
      verified: true,
      hasVideo: true,
      rating: 4.7,
      reviewCount: 16,
      feeOpts: { elec: 3600, water: 90000, parking: 100000, mgmt: 100000, petFee: 100000 },
      description: "Phòng gác lửng cao 1.9m, cầu thang gỗ chắc chắn, bàn học sát cửa sổ lớn. Cho nuôi mèo sạch sẽ có cam kết vệ sinh.",
    },
    {
      id: "lst-5",
      roomId: "rm-403",
      title: "Studio tối giản cách ga Metro Tân Cảng 1.6 km",
      slug: "studio-toi-gian-gan-metro-tan-cang",
      images: [PROPERTY_IMAGES.studio, PROPERTY_IMAGES.loft, PROPERTY_IMAGES.coliving],
      amenities: ["air_conditioner", "balcony", "kitchen", "fridge", "private_wc", "independent_access", "wifi", "security_camera", "furnished"],
      verified: true,
      rating: 4.6,
      reviewCount: 8,
      feeOpts: { elec: 3800, water: null, parking: 120000, mgmt: 120000 }, // Unknown water demo for True Cost!
      description: "Căn studio yên tĩnh hẻm xe hơi Nguyễn Gia Trí, dễ dàng di chuyển về Quận 1 hoặc TP. Thủ Đức qua tuyến Metro số 1.",
    },
    {
      id: "lst-6",
      roomId: "rm-501",
      title: "Căn hộ dịch vụ 1PN view xanh — Thảo Điền",
      slug: "can-ho-dich-vu-1pn-view-xanh-thao-dien",
      images: [PROPERTY_IMAGES.hero, PROPERTY_IMAGES.studio, PROPERTY_IMAGES.building],
      amenities: ["air_conditioner", "balcony", "window", "kitchen", "fridge", "washing_machine", "elevator", "pet_allowed", "car_parking", "ev_charging", "wifi", "furnished"],
      verified: true,
      sponsored: true,
      hasVideo: true,
      hasTour360: true,
      rating: 5.0,
      reviewCount: 12,
      feeOpts: { elec: 4000, water: 150000, parking: 0, mgmt: 300000, petFee: 0 },
      description: "Không gian sống 45m² ngập tràn mảng xanh, cách ga Metro Thảo Điền chỉ 600m. Có bãi đậu ô tô và trạm sạc xe điện tại tầng trệt.",
    },
    {
      id: "lst-7",
      roomId: "rm-503",
      title: "Studio cao cấp Thảo Điền cho nuôi thú cưng",
      slug: "studio-cao-cap-thao-dien-pet-friendly",
      images: [PROPERTY_IMAGES.coliving, PROPERTY_IMAGES.hero, PROPERTY_IMAGES.duplex],
      amenities: ["air_conditioner", "window", "kitchen", "fridge", "elevator", "pet_allowed", "ev_charging", "independent_access", "wifi", "furnished"],
      verified: true,
      hasVideo: true,
      rating: 4.8,
      reviewCount: 7,
      feeOpts: { elec: 4000, water: 120000, parking: 150000, mgmt: 200000 },
      description: "Thiết kế ấm cúng với bàn làm việc lớn sát kính, thích hợp cho người làm việc từ xa (WFH) và có nuôi chó/mèo nhỏ.",
    },
    {
      id: "lst-8",
      roomId: "rm-601",
      title: "Giường KTX cao cấp rèm riêng tư — Gần ĐH Văn Lang CS3",
      slug: "giuong-ktx-cao-cap-gan-van-lang-cs3",
      images: [PROPERTY_IMAGES.coliving, PROPERTY_IMAGES.loft],
      amenities: ["air_conditioner", "window", "washing_machine", "wifi", "security_camera", "motorbike_parking", "independent_access"],
      verified: true,
      rating: 4.5,
      reviewCount: 19,
      feeOpts: { elec: 3500, water: 80000, parking: 80000, mgmt: 0 },
      description: "Giường ngủ thiết kế riêng tư có đèn đọc sách, ổ cắm, tủ khóa cá nhân và phòng sinh hoạt chung yên tĩnh.",
    },
    {
      id: "lst-9",
      roomId: "rm-602",
      title: "Phòng trọ mới sơn dưới 3 triệu — Phan Văn Trị",
      slug: "phong-tro-moi-son-duoi-3-trieu-phan-van-tri",
      images: [PROPERTY_IMAGES.loft, PROPERTY_IMAGES.studio],
      amenities: ["air_conditioner", "window", "private_wc", "independent_access", "motorbike_parking", "wifi"],
      verified: false,
      rating: 4.3,
      reviewCount: 5,
      feeOpts: { elec: 3500, water: 90000, parking: 100000, mgmt: 50000 },
      description: "Lựa chọn tiết kiệm cho sinh viên hoặc nhân viên văn phòng khu vực Gò Vấp, điện nước công tơ riêng.",
    },
    {
      id: "lst-10",
      roomId: "rm-701",
      title: "Studio hiện đại phố Duy Tân — Cầu Giấy, Hà Nội",
      slug: "studio-hien-dai-duy-tan-cau-giay",
      images: [PROPERTY_IMAGES.studio, PROPERTY_IMAGES.coliving, PROPERTY_IMAGES.building],
      amenities: ["air_conditioner", "balcony", "kitchen", "fridge", "washing_machine", "elevator", "independent_access", "wifi", "furnished"],
      verified: true,
      hasVideo: true,
      rating: 4.8,
      reviewCount: 11,
      feeOpts: { elec: 3800, water: 100000, parking: 120000, mgmt: 150000 },
      description: "Chỉ 4 phút đi bộ ra tổ hợp văn phòng Duy Tân, đầy đủ nội thất giường tủ, bếp từ và máy hút mùi.",
    },
    {
      id: "lst-11",
      roomId: "rm-703",
      title: "Phòng trọ sáng thoáng cho 2 người — Dịch Vọng",
      slug: "phong-tro-sang-thoang-dich-vong-ha-noi",
      images: [PROPERTY_IMAGES.loft, PROPERTY_IMAGES.coliving],
      amenities: ["air_conditioner", "window", "private_wc", "washing_machine", "wifi", "security_camera", "independent_access"],
      verified: true,
      rating: 4.6,
      reviewCount: 6,
      feeOpts: { elec: 3700, water: 90000, parking: 100000, mgmt: 100000 },
      description: "Phòng gần công viên Cầu Giấy, khu dân trí cao, đường thoáng và có camera an ninh hành lang.",
    },
    {
      id: "lst-12",
      roomId: "rm-801",
      title: "Studio ban công gió mát gần Cầu Rồng — Đà Nẵng",
      slug: "studio-ban-cong-gan-cau-rong-da-nang",
      images: [PROPERTY_IMAGES.duplex, PROPERTY_IMAGES.studio, PROPERTY_IMAGES.hero],
      amenities: ["air_conditioner", "balcony", "kitchen", "fridge", "elevator", "pet_allowed", "wifi", "furnished"],
      verified: true,
      hasVideo: true,
      rating: 4.9,
      reviewCount: 10,
      feeOpts: { elec: 3800, water: 100000, parking: 0, mgmt: 100000 },
      description: "Căn hộ mini trung tâm Hải Châu, thích hợp cho chuyên gia và người làm việc tự do tại Đà Nẵng.",
    },
    {
      id: "lst-13",
      roomId: "rm-802",
      title: "Duplex 2 tầng full kính — Quang Trung, Hải Châu",
      slug: "duplex-2-tang-full-kinh-hai-chau",
      images: [PROPERTY_IMAGES.duplex, PROPERTY_IMAGES.hero],
      amenities: ["air_conditioner", "mezzanine", "balcony", "window", "kitchen", "fridge", "washing_machine", "elevator", "wifi", "furnished"],
      verified: true,
      hasTour360: true,
      rating: 4.9,
      reviewCount: 8,
      feeOpts: { elec: 3800, water: 100000, parking: 0, mgmt: 150000 },
      description: "Duplex thiết kế hiện đại với góc làm việc trên tầng lửng nhìn thẳng ra trung tâm thành phố.",
    },
    {
      id: "lst-14",
      roomId: "rm-405",
      title: "Phòng gác giá tốt Bình Thạnh (Cần xác nhận lại tình trạng)",
      slug: "phong-gac-gia-tot-binh-thanh-chua-xac-nhan",
      images: [PROPERTY_IMAGES.loft],
      amenities: ["air_conditioner", "mezzanine", "private_wc", "motorbike_parking"],
      verified: false,
      rating: null,
      reviewCount: 0,
      feeOpts: { elec: 3800, water: null, parking: 100000, mgmt: 100000 },
      description: "Tin đăng mẫu minh họa cơ chế Live Availability: đã quá 7 ngày chưa xác nhận lại nên tự động bị hạ khỏi danh sách đang trống xác nhận.",
    },
  ];

  const roomMap = new Map(rooms.map((r) => [r.id, r]));
  const listings: Listing[] = listingConfigs.map((cfg) => {
    const rm = roomMap.get(cfg.roomId)!;
    const bld = bldMap.get(rm.buildingId)!;
    const org = organizations.find((o) => o.id === bld.organizationId)!;
    return {
      id: cfg.id,
      slug: cfg.slug,
      roomId: rm.id,
      buildingId: bld.id,
      organizationId: bld.organizationId,
      category: rm.roomType,
      title: cfg.title,
      city: bld.city,
      ward: bld.ward,
      legacyArea: bld.legacyArea,
      publicAddress: `${bld.ward}, ${bld.legacyArea}, ${bld.city}`,
      lat: bld.lat + (Math.sin(cfg.id.charCodeAt(4)) * 0.004),
      lng: bld.lng + (Math.cos(cfg.id.charCodeAt(4)) * 0.004),
      baseRent: rm.baseRent,
      depositAmount: rm.depositAmount,
      area: rm.area,
      bedrooms: rm.roomType === "can-ho" ? 1 : rm.roomType === "duplex" ? 1 : 0,
      bathrooms: 1,
      maxOccupants: rm.maxOccupants,
      availableFrom: rm.availableFrom,
      minLeaseMonths: 6,
      status: rm.status,
      lastConfirmedAt: rm.lastConfirmedAt,
      publisherType: org.type === "agency" ? "authorized_broker" : org.type === "company" ? "manager" : "owner",
      isVerified: cfg.verified,
      verificationBadges: cfg.verified
        ? ["Xác thực SĐT", "Xác thực địa chỉ", "Hình ảnh thực tế", "Quyền cho thuê"]
        : ["Xác thực SĐT"],
      isSponsored: Boolean(cfg.sponsored),
      hasVideo: Boolean(cfg.hasVideo),
      hasTour360: Boolean(cfg.hasTour360),
      images: cfg.images,
      amenities: cfg.amenities,
      feeRules: makeFeeRules(cfg.feeOpts),
      description: cfg.description,
      houseRules: [
        "Thanh toán tiền thuê trước ngày 05 hàng tháng",
        "Giữ yên lặng khu vực chung sau 22:30",
        "Khai báo tạm trú đầy đủ theo quy định",
        "Không sử dụng thiết bị cháy nổ trong phòng",
      ],
      rating: cfg.rating,
      reviewCount: cfg.reviewCount,
      priceHistory: [
        { date: "2026-08-01", price: rm.baseRent + 200000 },
        { date: "2026-10-01", price: rm.baseRent + 100000 },
        { date: "2026-12-01", price: rm.baseRent },
      ],
      nearbyLandmarks: bld.nearbyLandmarks,
      publishedAt: daysFromNow(-12),
      isDemoData: true,
    };
  });

  // Contracts linked strictly to OCCUPIED rooms
  const contracts: Contract[] = tenants.map((ten, idx) => {
    const rm = roomMap.get(ten.roomId)!;
    return {
      id: `ctr-${idx + 1}`,
      code: `HD-2026-${String(idx + 1).padStart(6, "0")}`,
      organizationId: ten.organizationId,
      buildingId: rm.buildingId,
      roomId: rm.id,
      tenantId: ten.id,
      monthlyRent: rm.baseRent,
      depositAmount: rm.depositAmount,
      startDate: ten.moveInDate,
      endDate: idx === 0 ? daysFromNow(25) : idx === 2 ? daysFromNow(14) : daysFromNow(180 + idx * 20),
      signedAt: ten.moveInDate,
      moveInDate: ten.moveInDate,
      paymentDay: 5,
      billingCycle: "monthly",
      status: idx === 2 ? "EXPIRING_SOON" : "ACTIVE",
      version: 1,
      signatureType: "demo_simulated",
      createdAt: ten.moveInDate,
    };
  });

  const occupancies: OccupancyRecord[] = tenants.map((ten, idx) => {
    const rm = roomMap.get(ten.roomId)!;
    const ctr = contracts[idx];
    return {
      id: `occ-${idx + 1}`,
      organizationId: ten.organizationId,
      buildingId: rm.buildingId,
      roomId: rm.id,
      contractId: ctr.id,
      tenantId: ten.id,
      moveInDate: ten.moveInDate,
      expectedMoveOutDate: ctr.endDate,
      occupantsCount: ten.occupantsCount,
      vehiclesCount: ten.vehiclesCount,
      status: "ACTIVE",
      moveInChecklist: {
        depositChecked: true,
        startElecReading: 1100 + idx * 140,
        startWaterReading: 32 + idx * 12,
        keysHandedOver: true,
        confirmedAt: ten.moveInDate,
        confirmedBy: "Quản lý tòa nhà",
      },
    };
  });

  // Realistic Deposit Ledger mix (FULLY_RECEIVED, PARTIALLY_RECEIVED, PENDING)
  const deposits: DepositRecord[] = tenants.map((ten, idx) => {
    const rm = roomMap.get(ten.roomId)!;
    const ctr = contracts[idx];
    const received =
      idx === 3 ? 0 : idx === 5 ? Math.round(rm.depositAmount * 0.5) : rm.depositAmount;
    const status: DepositRecord["status"] =
      received === 0 ? "PENDING" : received < rm.depositAmount ? "PARTIALLY_RECEIVED" : "FULLY_RECEIVED";
    return {
      id: `dep-${idx + 1}`,
      organizationId: ten.organizationId,
      contractId: ctr.id,
      roomId: rm.id,
      tenantId: ten.id,
      requiredAmount: rm.depositAmount,
      receivedAmount: received,
      refundedAmount: 0,
      deductionAmount: 0,
      outstandingAmount: rm.depositAmount - received,
      currentBalance: received,
      status,
      receivedAt: received > 0 ? ten.moveInDate : "",
      updatedAt: ten.moveInDate,
      transactions:
        received > 0
          ? [
              {
                id: `dtx-seed-${idx + 1}`,
                depositId: `dep-${idx + 1}`,
                organizationId: ten.organizationId,
                contractId: ctr.id,
                type: "RECEIPT",
                amount: received,
                reason: idx === 5 ? "Thu cọc đợt 1 (50%)" : "Thu đủ tiền cọc nhận phòng",
                referenceCode: `DEP-SEED-${idx + 1}`,
                performedBy: "Quản lý tòa nhà",
                createdAt: ten.moveInDate,
              },
            ]
          : [],
    };
  });

  const meterReadings: MeterReading[] = tenants.flatMap((ten, idx) => [
    {
      id: `mtr-e-${idx + 1}`,
      organizationId: ten.organizationId,
      roomId: ten.roomId,
      period: "2026-12",
      type: "electricity",
      previousReading: 1200 + idx * 140,
      currentReading: 1200 + idx * 140 + 82 + (idx % 4) * 18,
      consumption: 82 + (idx % 4) * 18,
      unitPrice: 3800,
      amount: (82 + (idx % 4) * 18) * 3800,
      recordedAt: "2026-12-01",
      status: "approved",
    },
    {
      id: `mtr-w-${idx + 1}`,
      organizationId: ten.organizationId,
      roomId: ten.roomId,
      period: "2026-12",
      type: "water",
      previousReading: 40 + idx * 12,
      currentReading: 44 + idx * 12,
      consumption: 4,
      unitPrice: 25000,
      amount: 100000,
      recordedAt: "2026-12-01",
      status: "approved",
    },
  ]);

  // Consistent invoices and payments (deposits are NOT counted as rental revenue)
  const invoices: Invoice[] = [];
  const payments: PaymentRecord[] = [];
  tenants.forEach((ten, idx) => {
    const rm = roomMap.get(ten.roomId)!;
    const ctr = contracts[idx];
    const elec = meterReadings.find((m) => m.roomId === rm.id && m.type === "electricity")!;
    const water = meterReadings.find((m) => m.roomId === rm.id && m.type === "water")!;
    const total = rm.baseRent + elec.amount + water.amount + 150000 + ten.vehiclesCount * 120000;

    // Prior month PAID
    const prevInvId = `inv-prev-${idx + 1}`;
    const prevTotal = total - 38000;
    invoices.push({
      id: prevInvId,
      code: `PT-202611-${String(idx + 1).padStart(3, "0")}`,
      organizationId: ten.organizationId,
      roomId: rm.id,
      tenantId: ten.id,
      contractId: ctr.id,
      period: "2026-11",
      dueDate: "2026-11-05",
      items: [
        { label: "Tiền thuê phòng", amount: rm.baseRent, category: "rent" },
        { label: "Điện sinh hoạt", amount: elec.amount - 38000, category: "electricity" },
        { label: "Nước sinh hoạt", amount: water.amount, category: "water" },
        { label: "Phí quản lý & rác", amount: 150000, category: "service" },
        { label: `Gửi xe (${ten.vehiclesCount} xe)`, amount: ten.vehiclesCount * 120000, category: "parking" },
      ],
      totalAmount: prevTotal,
      paidAmount: prevTotal,
      status: "PAID",
      issuedAt: "2026-11-01",
    });
    payments.push({
      id: `pay-prev-${idx + 1}`,
      invoiceId: prevInvId,
      organizationId: ten.organizationId,
      amount: prevTotal,
      method: "bank_transfer",
      paidAt: "2026-11-04",
      reference: `CK-DEMO-11${idx + 1}`,
      idempotencyKey: `idem-prev-${idx + 1}`,
    });

    // Current month mix: PAID, PARTIALLY_PAID, ISSUED, OVERDUE
    const curInvId = `inv-cur-${idx + 1}`;
    const paidAmount = idx % 4 === 0 ? 0 : idx % 4 === 1 ? Math.round(total * 0.5) : idx % 4 === 2 ? total : 0;
    const status: Invoice["status"] =
      paidAmount >= total ? "PAID" : paidAmount > 0 ? "PARTIALLY_PAID" : idx % 4 === 3 ? "OVERDUE" : "ISSUED";

    invoices.push({
      id: curInvId,
      code: `PT-202612-${String(idx + 1).padStart(3, "0")}`,
      organizationId: ten.organizationId,
      roomId: rm.id,
      tenantId: ten.id,
      contractId: ctr.id,
      period: "2026-12",
      dueDate: idx % 4 === 3 ? "2026-12-05" : "2026-12-25",
      items: [
        { label: "Tiền thuê phòng", amount: rm.baseRent, category: "rent" },
        { label: "Điện sinh hoạt", amount: elec.amount, category: "electricity" },
        { label: "Nước sinh hoạt", amount: water.amount, category: "water" },
        { label: "Phí quản lý & rác", amount: 150000, category: "service" },
        { label: `Gửi xe (${ten.vehiclesCount} xe)`, amount: ten.vehiclesCount * 120000, category: "parking" },
      ],
      totalAmount: total,
      paidAmount,
      status,
      issuedAt: "2026-12-01",
    });

    if (paidAmount > 0) {
      payments.push({
        id: `pay-cur-${idx + 1}`,
        invoiceId: curInvId,
        organizationId: ten.organizationId,
        amount: paidAmount,
        method: "qr_demo",
        paidAt: "2026-12-06",
        reference: `QR-DEMO-12${idx + 1}`,
        idempotencyKey: `idem-cur-${idx + 1}`,
      });
    }
  });

  const bookings: Booking[] = [
    { id: "bk-1", listingId: "lst-1", roomId: "rm-102", organizationId: "org-1", visitorName: "Trần Hải Yến", visitorPhone: "090• ••• 912", date: daysFromNow(1), timeSlot: "10:00", mode: "in_person", note: "Muốn xem thêm chỗ để xe máy", status: "CONFIRMED", createdAt: hoursAgo(8) },
    { id: "bk-2", listingId: "lst-2", roomId: "rm-201", organizationId: "org-1", visitorName: "Phan Thanh Tùng", visitorPhone: "091• ••• 331", date: daysFromNow(2), timeSlot: "15:00", mode: "online", note: "Xin gọi video xem ban công", status: "PENDING", createdAt: hoursAgo(4) },
    { id: "bk-3", listingId: "lst-4", roomId: "rm-401", organizationId: "org-1", visitorName: "Đỗ Khánh Linh", visitorPhone: "093• ••• 408", date: daysFromNow(0), timeSlot: "18:00", mode: "in_person", note: "Đi làm về ghé xem phòng", status: "CONFIRMED", createdAt: hoursAgo(20) },
    { id: "bk-4", listingId: "lst-6", roomId: "rm-501", organizationId: "org-2", visitorName: "Nguyễn Hoàng Nam", visitorPhone: "098• ••• 710", date: daysFromNow(3), timeSlot: "09:30", mode: "in_person", note: "Cần xem chỗ sạc xe điện", status: "PENDING", createdAt: hoursAgo(2) },
  ];

  const maintenanceTickets: MaintenanceTicket[] = [
    { id: "mt-1", code: "BT-001", organizationId: "org-1", roomId: "rm-101", reporterName: "Nguyễn Thu Hà", category: "Máy lạnh", priority: "medium", title: "Máy lạnh làm mát chậm", description: "Đã bật 22 độ khoảng 20 phút nhưng phòng mát chậm, cần vệ sinh lưới lọc.", assignedTo: "KTV Tuấn Anh", estimatedCost: 250000, actualCost: 0, status: "ASSIGNED", createdAt: daysFromNow(-2) },
    { id: "mt-2", code: "BT-002", organizationId: "org-1", roomId: "rm-302", reporterName: "Quản lý tòa nhà", category: "Nước", priority: "high", title: "Thay vòi sen và ron bồn rửa", description: "Đang bảo trì toàn diện trước khi nhận khách mới.", assignedTo: "KTV Văn Hùng", estimatedCost: 650000, actualCost: 600000, status: "IN_PROGRESS", createdAt: daysFromNow(-3) },
    { id: "mt-3", code: "BT-003", organizationId: "org-1", roomId: "rm-402", reporterName: "Lê Ngọc Vy", category: "Điện", priority: "low", title: "Đèn ban công nhấp nháy", description: "Cần thay bóng LED chống ẩm.", assignedTo: "KTV Tuấn Anh", estimatedCost: 120000, actualCost: 120000, status: "RESOLVED", createdAt: daysFromNow(-5) },
  ];

  const leads: Lead[] = [
    { id: "ld-1", organizationId: "org-1", fullName: "Ngô Minh Châu", contact: "090• ••• 105", source: "Marketplace", budgetMax: 5000000, preferredArea: "Quận 3 gần UEH", stage: "VIEWING_BOOKED", assignedStaff: "Anh Khoa", note: "Cần dọn vào đầu tháng tới", createdAt: daysFromNow(-2) },
    { id: "ld-2", organizationId: "org-1", fullName: "Huỳnh Tấn Phát", contact: "091• ••• 224", source: "Zalo", budgetMax: 4200000, preferredArea: "Bình Thạnh", stage: "QUALIFIED", assignedStaff: "Anh Khoa", note: "Hỏi phòng có gác nuôi mèo", createdAt: daysFromNow(-3) },
    { id: "ld-3", organizationId: "org-1", fullName: "Trương Bảo Trâm", contact: "093• ••• 889", source: "Facebook", budgetMax: 6000000, preferredArea: "Quận 3", stage: "NEGOTIATING", assignedStaff: "Chị Lan", note: "Thích Studio P201, muốn hợp đồng 12 tháng", createdAt: daysFromNow(-5) },
    { id: "ld-4", organizationId: "org-1", fullName: "Lý Gia Kiệt", contact: "094• ••• 671", source: "Referral", budgetMax: 4000000, preferredArea: "Bình Thạnh", stage: "NEW", assignedStaff: "Anh Khoa", note: "Bạn của khách P202 giới thiệu", createdAt: daysFromNow(-1) },
  ];

  const expenses: ExpenseRecord[] = [
    { id: "exp-1", organizationId: "org-1", buildingId: "bld-1", category: "utility_common", description: "Điện hành lang & thang máy tháng 12", amount: 850000, date: daysFromNow(-5), createdBy: "Anh Khoa" },
    { id: "exp-2", organizationId: "org-1", buildingId: "bld-2", category: "staff", description: "Phụ cấp vệ sinh khu chung", amount: 1200000, date: daysFromNow(-8), createdBy: "Anh Khoa" },
    { id: "exp-3", organizationId: "org-2", buildingId: "bld-3", category: "marketing", description: "Quảng bá chiến dịch sinh viên", amount: 1500000, date: daysFromNow(-4), createdBy: "Chị Lan" },
  ];

  const nowIso = new Date().toISOString().slice(0, 10);
  const masterDataItems: MasterDataItem[] = [
    { id: "md-1", group: "Loại bất động sản", code: "STUDIO", nameVi: "Căn hộ Studio", nameEn: "Studio Apartment", description: "Không gian khép kín 20-40 m²", status: "ACTIVE", sortOrder: 1, effectiveDate: "2025-01-01", createdAt: nowIso, updatedAt: nowIso },
    { id: "md-2", group: "Loại bất động sản", code: "PHONG_TRO", nameVi: "Phòng trọ", nameEn: "Boarding Room", description: "Phòng trọ độc lập tiêu chuẩn", status: "ACTIVE", sortOrder: 2, effectiveDate: "2025-01-01", createdAt: nowIso, updatedAt: nowIso },
    { id: "md-3", group: "Loại bất động sản", code: "KTX", nameVi: "Ký túc xá / Giường", nameEn: "Dormitory / Bed", description: "Cho thuê theo giường", status: "ACTIVE", sortOrder: 3, effectiveDate: "2025-01-01", createdAt: nowIso, updatedAt: nowIso },
    { id: "md-4", group: "Phương thức thanh toán", code: "BANK_TRANSFER", nameVi: "Chuyển khoản ngân hàng", nameEn: "Bank Transfer", description: "Thanh toán qua QR/STK", status: "ACTIVE", sortOrder: 1, effectiveDate: "2025-01-01", createdAt: nowIso, updatedAt: nowIso },
    { id: "md-5", group: "Phương thức thanh toán", code: "CASH", nameVi: "Tiền mặt", nameEn: "Cash", description: "Thu trực tiếp có phiếu thu", status: "ACTIVE", sortOrder: 2, effectiveDate: "2025-01-01", createdAt: nowIso, updatedAt: nowIso },
    { id: "md-6", group: "Lý do khấu trừ cọc", code: "DAMAGE", nameVi: "Hư hỏng tài sản vượt hao mòn", nameEn: "Property Damage", description: "Cần biên bản hiện trạng và ảnh", status: "ACTIVE", sortOrder: 1, effectiveDate: "2025-01-01", createdAt: nowIso, updatedAt: nowIso },
    { id: "md-7", group: "Lý do khấu trừ cọc", code: "DEBT_OFFSET", nameVi: "Bù trừ công nợ điện nước kỳ cuối", nameEn: "Utility Debt Offset", description: "Đối chiếu chỉ số công tơ cuối", status: "ACTIVE", sortOrder: 2, effectiveDate: "2025-01-01", createdAt: nowIso, updatedAt: nowIso },
    { id: "md-8", group: "Lý do trả phòng", code: "RELOCATE", nameVi: "Chuyển nơi làm việc / học tập", nameEn: "Relocation", description: "Báo trước đúng hạn hợp đồng", status: "ACTIVE", sortOrder: 1, effectiveDate: "2025-01-01", createdAt: nowIso, updatedAt: nowIso },
  ];

  const seedAssets = [
    { id: "ast-1", code: "TS-P101-AC", name: "Máy lạnh Daikin Inverter 1HP", category: "Máy lạnh", brand: "Daikin", purchaseDate: "2024-06-01", purchasePrice: 8900000, warrantyEndDate: "2027-06-01", organizationId: "org-1", buildingId: "bld-1", roomId: "rm-101", condition: "GOOD" as const, status: "IN_USE" as const },
    { id: "ast-2", code: "TS-P101-FR", name: "Tủ lạnh Aqua 180L", category: "Tủ lạnh", brand: "Aqua", purchaseDate: "2024-06-01", purchasePrice: 4800000, warrantyEndDate: "2026-12-31", organizationId: "org-1", buildingId: "bld-1", roomId: "rm-101", condition: "GOOD" as const, status: "IN_USE" as const },
    { id: "ast-3", code: "TS-P102-WM", name: "Máy nước nóng Ferroli", category: "Máy nước nóng", brand: "Ferroli", purchaseDate: "2023-08-15", purchasePrice: 2600000, warrantyEndDate: "2026-08-15", organizationId: "org-1", buildingId: "bld-1", roomId: "rm-102", condition: "NORMAL" as const, status: "MAINTENANCE" as const },
    { id: "ast-4", code: "TS-P202-AC", name: "Máy lạnh Panasonic 1.5HP", category: "Máy lạnh", brand: "Panasonic", purchaseDate: "2025-01-10", purchasePrice: 10500000, warrantyEndDate: "2028-01-10", organizationId: "org-1", buildingId: "bld-1", roomId: "rm-202", condition: "NEW" as const, status: "IN_USE" as const },
  ];

  const seedStaff = [
    { id: "stf-1", employeeCode: "NV-001", organizationId: "org-1", name: "Anh Khoa", email: "host@nestra-demo.vn", phoneMasked: "0903***111", position: "Chủ nhà / Quản lý", role: "org_owner" as const, assignedBuildingIds: ["bld-1", "bld-2"], startDate: "2024-01-01", status: "ACTIVE" as const },
    { id: "stf-2", employeeCode: "NV-002", organizationId: "org-1", name: "Ngọc Linh", email: "accountant@nestra-demo.vn", phoneMasked: "0908***222", position: "Kế toán thu chi", role: "accountant" as const, assignedBuildingIds: ["bld-1", "bld-2"], startDate: "2024-06-01", status: "ACTIVE" as const },
    { id: "stf-3", employeeCode: "NV-003", organizationId: "org-1", name: "Minh Tuấn", email: "tech@nestra-demo.vn", phoneMasked: "0912***333", position: "Kỹ thuật & Ghi điện", role: "maintenance" as const, assignedBuildingIds: ["bld-1"], startDate: "2025-02-01", status: "ACTIVE" as const },
  ];

  const seedProperties = buildings.map((b, idx) => ({
    id: `prop-${b.id}`,
    code: `BDS-${String(idx + 1).padStart(3, "0")}`,
    name: b.name,
    propertyType: "boarding_house",
    organizationId: b.organizationId,
    managementType: "owned_operated" as const,
    province: b.city,
    ward: b.ward,
    addressDisplay: b.streetAddress,
    legacyAddress: b.legacyArea,
    lat: b.lat,
    lng: b.lng,
    images: b.image ? [b.image] : [],
    status: "ACTIVE" as const,
    createdAt: nowIso,
  }));

  const seenFloorKeys = new Set<string>();
  const seedFloors: NonNullable<AppStateData["floors"]> = [];
  for (const r of rooms) {
    const k = `${r.buildingId}-F${r.floor}`;
    if (seenFloorKeys.has(k)) continue;
    seenFloorKeys.add(k);
    seedFloors.push({
      id: `flr-${r.buildingId}-${r.floor}`,
      code: r.floor === 0 ? "G" : `F${r.floor}`,
      name: r.floor === 0 ? "Tầng trệt" : `Tầng ${r.floor}`,
      buildingId: r.buildingId,
      organizationId: r.organizationId,
      floorType: r.floor === 0 ? "ground" : "standard",
      sortOrder: r.floor,
      status: "ACTIVE",
    });
  }

  const seedCashAccounts = organizations.flatMap((o) => [
    { id: `ca-cash-${o.id}`, organizationId: o.id, name: "Quỹ tiền mặt", type: "cash" as const, openingBalance: o.id === "org-1" ? 12_000_000 : 5_000_000 },
    { id: `ca-bank-${o.id}`, organizationId: o.id, name: "TK Ngân hàng (Demo)", type: "bank" as const, accountNumberMasked: "****8888", openingBalance: o.id === "org-1" ? 45_000_000 : 20_000_000 },
  ]);

  const seedRoomTypeTemplates = [
    { id: "rtt-std-org-1", organizationId: "org-1", code: "STANDARD", name: "Phòng trọ tiêu chuẩn", defaultArea: 22, defaultCapacity: 2, defaultRent: 3_500_000, defaultDeposit: 3_500_000, defaultAmenities: ["wifi", "window", "ac"], defaultFurniture: ["Giường", "Tủ đồ"], status: "ACTIVE" as const },
    { id: "rtt-stu-org-1", organizationId: "org-1", code: "STUDIO", name: "Studio ban công", defaultArea: 30, defaultCapacity: 2, defaultRent: 5_500_000, defaultDeposit: 5_500_000, defaultAmenities: ["wifi", "ac", "balcony", "kitchen"], defaultFurniture: ["Giường", "Tủ lạnh", "Máy lạnh", "Bếp"], status: "ACTIVE" as const },
    { id: "rtt-dup-org-1", organizationId: "org-1", code: "DUPLEX", name: "Duplex gác lửng", defaultArea: 38, defaultCapacity: 3, defaultRent: 6_800_000, defaultDeposit: 6_800_000, defaultAmenities: ["wifi", "ac", "kitchen", "washer"], defaultFurniture: ["Sofa", "Giường", "Máy lạnh"], status: "ACTIVE" as const },
  ];

  const nowFullIso = new Date().toISOString();

  return {
    schemaVersion: "1.3.0",
    dataVersion: 3,
    revision: 1,
    seedVersion: "1.2.0",
    updatedAt: nowFullIso,
    migrationVersion: "1.2.0",
    migrationCompletedAt: nowFullIso,
    lastMigratedAt: nowFullIso,
    organizations,
    organizationMemberships,
    branches,
    properties: seedProperties,
    buildings,
    floors: seedFloors,
    roomTypeTemplates: seedRoomTypeTemplates,
    beds: [],
    rooms,
    reservations: [],
    occupancies,
    listings,
    tenants,
    tenantLinkRequests: [],
    contracts,
    pricingRules,
    priceHistory: [],
    meterReadings,
    invoices,
    payments,
    deposits,
    cashAccounts: seedCashAccounts,
    cashTransactions: [],
    expenses,
    debtPromises: [],
    assets: seedAssets,
    staffMembers: seedStaff,
    handovers: [],
    qrCodes: [],
    bookings,
    maintenanceTickets,
    leads,
    masterDataItems,
    availabilityConfig: DEFAULT_AVAILABILITY_CONFIG,
    roommates: [
      { id: "rmt-1", nickname: "Khánh An", city: "TP.HCM", preferredAreas: ["Quận 3", "Bình Thạnh"], budgetMax: 3000000, moveInDate: daysFromNow(15), schedule: "Dậy sớm", cleanliness: "Rất gọn gàng", cooking: true, smoking: false, petFriendly: true, wfh: false, bio: "Sinh viên năm 3 UEH, thích không gian yên tĩnh, chia sẻ điện nước rõ ràng.", seekingType: "find_roommate" },
      { id: "rmt-2", nickname: "Hoàng Lâm", city: "TP.HCM", preferredAreas: ["Phú Nhuận", "Quận 3"], budgetMax: 3500000, moveInDate: daysFromNow(10), schedule: "Linh hoạt", cleanliness: "Gọn gàng", cooking: true, smoking: false, petFriendly: false, wfh: true, bio: "Thiết kế đồ họa làm việc hybrid, muốn ghép căn hộ 2 phòng ngủ thoáng sáng.", seekingType: "find_room" },
      { id: "rmt-3", nickname: "Bảo Ngọc", city: "TP.HCM", preferredAreas: ["Thảo Điền", "Bình Thạnh"], budgetMax: 4000000, moveInDate: daysFromNow(20), schedule: "Dậy sớm", cleanliness: "Rất gọn gàng", cooking: false, smoking: false, petFriendly: true, wfh: true, bio: "Nhân viên marketing, có nuôi một bé mèo đã tiêm phòng đầy đủ.", seekingType: "find_roommate" },
      { id: "rmt-4", nickname: "Tuấn Kiệt", city: "Hà Nội", preferredAreas: ["Cầu Giấy", "Đống Đa"], budgetMax: 2800000, moveInDate: daysFromNow(7), schedule: "Làm việc muộn", cleanliness: "Gọn gàng", cooking: true, smoking: false, petFriendly: false, wfh: false, bio: "Lập trình viên đi làm gần Duy Tân, dễ tính, tôn trọng không gian riêng.", seekingType: "find_room" },
    ],
    services: [
      { id: "svc-1", category: "Chuyển nhà", providerName: "Saigon Move (Demo)", title: "Chuyển phòng trọn gói xe tải 500kg", priceFrom: 450000, priceUnit: "chuyến", areas: ["TP.HCM"], description: "Hỗ trợ bọc đồ, khuân vác cầu thang và lắp đặt cơ bản.", verified: true },
      { id: "svc-2", category: "Vệ sinh máy lạnh", providerName: "CoolCare VN (Demo)", title: "Vệ sinh & kiểm tra gas máy lạnh", priceFrom: 180000, priceUnit: "máy", areas: ["TP.HCM", "Hà Nội"], description: "Kỹ thuật viên đến đúng giờ, bảo hành rò nước 30 ngày.", verified: true },
      { id: "svc-3", category: "Vệ sinh nhà ở", providerName: "CleanHome (Demo)", title: "Dọn dẹp phòng trước khi nhận / trả", priceFrom: 250000, priceUnit: "lần", areas: ["TP.HCM", "Đà Nẵng"], description: "Làm sạch bếp, toilet, cửa kính và sàn bằng dung dịch dịu nhẹ.", verified: true },
      { id: "svc-4", category: "Lắp Internet", providerName: "NetLink Partner (Demo)", title: "Lắp đặt wifi cáp quang tốc độ cao", priceFrom: 195000, priceUnit: "tháng", areas: ["TP.HCM", "Hà Nội", "Đà Nẵng"], description: "Miễn phí hòa mạng khi đăng ký gói 6-12 tháng.", verified: true },
      { id: "svc-5", category: "Thuê nội thất", providerName: "OakRent (Demo)", title: "Combo bàn làm việc & ghế công thái học", priceFrom: 220000, priceUnit: "tháng", areas: ["TP.HCM"], description: "Phù hợp người làm việc từ xa thuê phòng trống.", verified: false },
      { id: "svc-6", category: "Sửa điện nước", providerName: "FixFast (Demo)", title: "Kiểm tra & sửa chữa sự cố khẩn cấp", priceFrom: 150000, priceUnit: "lượt", areas: ["TP.HCM", "Hà Nội"], description: "Hỗ trợ thay ổ cắm, vòi nước, bóng đèn trong 2 giờ.", verified: true },
    ],
    guides: [
      {
        id: "gd-1",
        slug: "checklist-di-xem-phong-tro-lan-dau",
        category: "Kinh nghiệm thuê",
        title: "Checklist 12 điểm cần kiểm tra trước khi đặt cọc phòng trọ",
        excerpt: "Từ áp lực nước, cách tính điện nước đến điều kiện hoàn cọc giúp bạn tránh phát sinh ngoài ý muốn.",
        content: [
          "Luôn xác minh rõ tổng chi phí hàng tháng bao gồm tiền thuê, điện, nước, gửi xe, internet và phí rác trước khi chuyển tiền giữ chỗ.",
          "Kiểm tra ánh sáng tự nhiên vào buổi chiều, độ ồn giao thông, sóng điện thoại và áp lực nước trong nhà vệ sinh.",
          "Chụp lại chỉ số điện nước, hiện trạng tường, máy lạnh, thiết bị vệ sinh và ghi rõ vào biên bản bàn giao có xác nhận hai bên.",
        ],
        readMinutes: 5,
        publishedAt: "2026-12-08",
        image: PROPERTY_IMAGES.studio,
      },
      {
        id: "gd-2",
        slug: "cach-tinh-tong-chi-phi-song-o-tphcm",
        category: "Tài chính",
        title: "Cách tính tổng chi phí thuê nhà thực tế cho người đi làm",
        excerpt: "Tại sao giá niêm yết 3,8 triệu có thể thành 4,9 triệu/tháng và cách lập dự toán chính xác.",
        content: [
          "Ngoài tiền thuê cố định, các chi phí dễ bị bỏ sót gồm điện điều hòa mùa nóng, nước theo đầu người, gửi xe và phí quản lý.",
          "Nếu sống 2 người hoặc chọn phòng có ban công hướng mát, chi phí bình quân đầu người có thể giảm 25–35%.",
        ],
        readMinutes: 4,
        publishedAt: "2026-12-12",
        image: PROPERTY_IMAGES.hero,
      },
      {
        id: "gd-3",
        slug: "kinh-nghiem-tim-phong-gan-ueh-hutech",
        category: "Khu vực",
        title: "Gợi ý khu vực thuê phòng tối ưu gần UEH, HUTECH và ĐH Văn Lang",
        excerpt: "So sánh mặt bằng giá, thời gian di chuyển và mật độ phòng trống theo từng nhóm trường.",
        content: [
          "Khu vực Võ Thị Sáu (Quận 3) và Nguyễn Gia Trí (Bình Thạnh) thuận tiện di chuyển nhưng nên ưu tiên xác minh trước giờ giấc tự do.",
          "Với ngân sách tiết kiệm hơn dưới 3 triệu/tháng, Gò Vấp và các tuyến ký túc xá gần Văn Lang là lựa chọn hợp lý.",
        ],
        readMinutes: 6,
        publishedAt: "2026-12-15",
        image: PROPERTY_IMAGES.loft,
      },
    ],
    reviews: [
      { id: "rev-1", listingId: "lst-1", authorName: "Minh Thư (DEMO)", type: "verified_tenant", rating: 5, text: "Phòng sạch y hình, chủ nhà xác nhận điện nước hàng tháng rất rõ ràng và phản hồi sửa chữa nhanh.", createdAt: "2026-11-28", isDemoData: true },
      { id: "rev-2", listingId: "lst-2", authorName: "Quốc Khánh (DEMO)", type: "after_viewing", rating: 5, text: "Ban công đón nắng đẹp, hẻm yên tĩnh. Chỉ có lưu ý phí gửi xe hơi cao nếu đi 2 xe.", createdAt: "2026-12-03", isDemoData: true },
      { id: "rev-3", listingId: "lst-4", authorName: "Hoàng Yến (DEMO)", type: "verified_tenant", rating: 4.5, text: "Gác lửng thoáng, nuôi mèo thoải mái. Đi học HUTECH chỉ vài phút.", createdAt: "2026-12-01", isDemoData: true },
    ],
    notifications: [
      { id: "ntf-1", title: "Lịch xem phòng đã xác nhận", body: "Phòng P102 (Minh Anh Residence) đã xác nhận lịch lúc 10:00 ngày mai.", type: "booking", read: false, createdAt: hoursAgo(3) },
      { id: "ntf-2", title: "Hợp đồng sắp hết hạn", body: "Hợp đồng HD-2026-003 (Phòng L102) sẽ hết hạn trong 14 ngày tới.", type: "contract", read: false, createdAt: hoursAgo(10) },
      { id: "ntf-3", title: "Nhắc xác nhận phòng trống", body: "Phòng L301 đã quá 7 ngày chưa xác nhận lại trạng thái.", type: "availability", read: true, createdAt: hoursAgo(26) },
    ],
    auditLogs: [
      { id: "aud-1", actor: "Anh Khoa", role: "Chủ nhà", action: "Xác nhận phòng trống", target: "P102, P201, L101", timestamp: hoursAgo(2) },
      { id: "aud-2", actor: "Nguyễn Thu Hà", role: "Người thuê", action: "Gửi yêu cầu bảo trì", target: "BT-001 (Máy lạnh)", timestamp: hoursAgo(48) },
      { id: "aud-3", actor: "Quản trị viên", role: "Super Admin", action: "Phê duyệt xác thực", target: "Minh Anh House", timestamp: hoursAgo(72) },
    ],
    favorites: ["lst-1", "lst-2"],
    compareIds: ["lst-1", "lst-2", "lst-4"],
    tourPlanIds: ["lst-1", "lst-4"],
    savedSearches: [
      { id: "ss-1", label: "Gần UEH dưới 5tr", query: "UEH dưới 5 triệu có máy lạnh", createdAt: daysFromNow(-4) },
    ],
    activePlanByOrg: {
      "org-1": "host-pro",
      "org-2": "host-business",
      "org-3": "host-starter",
    },
    brandConfig: DEFAULT_BRAND_CONFIG,
    featureFlags: DEFAULT_FEATURE_FLAGS,
    serviceOrders: [
      { id: "so-1", serviceId: "svc-2", title: "Vệ sinh & kiểm tra gas máy lạnh", customerName: "Nguyễn Thu Hà (P101)", scheduledDate: daysFromNow(2), status: "CONFIRMED", amount: 180000 },
      { id: "so-2", serviceId: "svc-1", title: "Chuyển phòng trọn gói xe tải 500kg", customerName: "Trần Hải Yến", scheduledDate: daysFromNow(5), status: "REQUESTED", amount: 450000 },
    ],
    sharedExpenses: [
      { id: "se-1", title: "Tiền nước uống bình & vật dụng vệ sinh", amount: 180000, paidBy: "Thu Hà", splitCount: 2, date: daysFromNow(-3), settled: false },
      { id: "se-2", title: "Mua bộ phát wifi mesh dùng chung", amount: 640000, paidBy: "Khánh An", splitCount: 2, date: daysFromNow(-12), settled: true },
    ],
    verificationRequests: [
      { id: "vr-1", listingId: "lst-9", title: "Phòng trọ mới sơn dưới 3 triệu — Phan Văn Trị", type: "Xác thực địa chỉ & ảnh thực tế", status: "PENDING", submittedAt: daysFromNow(-1) },
      { id: "vr-2", listingId: "lst-14", title: "Phòng gác giá tốt Bình Thạnh", type: "Xác thực quyền cho thuê", status: "PENDING", submittedAt: daysFromNow(-2) },
    ],
    abuseReports: [
      { id: "rp-1", listingId: "lst-14", reason: "Chưa xác nhận phòng trống", detail: "Tin đã quá 7 ngày chưa được chủ nhà xác nhận lại.", status: "OPEN", createdAt: daysFromNow(-1) },
    ],
    ...(() => {
      const s13 = generateSeedV13();
      const v2 = generateDefaultV2Collections();
      const v28 = generateSeedV28();
      const extra = generateExtraAssetsV28();
      const mergeById = <T extends { id: string }>(base: T[], added: T[]): T[] => {
        const seen = new Set(base.map((x) => x.id));
        return [...base, ...added.filter((x) => !seen.has(x.id))];
      };
      return {
        ...s13,
        ...v2,
        ...v28,
        suppliers: mergeById(s13.suppliers || [], extra.suppliers),
        vehicleRegistrations: mergeById(s13.vehicleRegistrations || [], extra.vehicles),
        iotDevices: mergeById(s13.iotDevices || [], extra.locks),
        serviceBookings: mergeById(v2.serviceBookings || [], extra.serviceBookings),
        storeProducts: mergeById(s13.storeProducts || [], extra.storeProducts),
      };
    })(),
  };
}
