import type {
  BudgetLineRecord,
  CameraDeviceRecord,
  ContainerTransactionRecord,
  EmergencyIncidentRecord,
  IoTDeviceRecord,
  MonthEndClosingRecord,
  ParkingLogRecord,
  ProcurementOrderRecord,
  RetailOrderRecord,
  RoomOccupantRecord,
  ServiceBookingRecord,
  ServiceProviderProfile,
  StoreProductRecord,
  SupplierRecord,
  V28AppStateExtensions,
  VehicleRegistrationRecord,
  WarehouseRecord,
} from "@/src/types/domain";

function relDate(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

/**
 * Generates idempotent, linked V2.8 Demo Seed collections.
 * Called ONLY when collections are missing during migration — never overwrites user edits.
 */
export function generateSeedV28Products(): StoreProductRecord[] {
  const period = new Date().toISOString().slice(0, 7);
  const categories = [
    "Nước bình",
    "Nước đóng chai",
    "Nước giải khát",
    "Cà phê",
    "Mì gói",
    "Gạo",
    "Thực phẩm đóng gói",
    "Giấy vệ sinh",
    "Nước giặt",
    "Đồ dùng sinh hoạt",
    "Gas",
    "Phụ kiện",
  ];

  const productNames = [
    "Bình nước LaVie 19L", "Bình nước Vĩnh Hảo 20L", "Nước suối Aquafina 500ml", "Nước suối Dasani 1.5L", "Trà xanh Không Độ 455ml",
    "Coca-Cola lon 320ml", "Sting dâu lon 320ml", "Nước yến đóng lon", "Cà phê sữa Highlands lon", "Cà phê đen G7 hộp",
    "Mì Hảo Hảo tôm chua cay", "Mì Omachi sườn hầm", "Phở Vifon bò", "Bún tươi khô 500g", "Miến dong gói 250g",
    "Gạo ST25 túi 5kg", "Gạo thơm Jasmine 2kg", "Cá ngừ hộp 170g", "Xúc xích tiệt trùng lốc 5", "Cháo tươi gói",
    "Giấy vệ sinh Pulppy 10 cuộn", "Khăn giấy rút Bless You", "Giấy ướt kháng khuẩn", "Nước giặt OMO 2.4kg", "Nước xả Downy túi 1.8L",
    "Nước rửa chén Sunlight 750g", "Nước lau sàn Gift 1L", "Xà phòng Lifebuoy", "Dầu gội Clear 650g", "Sữa tắm Dove 500g",
    "Kem đánh răng P/S", "Bàn chải đánh răng", "Túi rác tự hủy cuộn", "Băng keo trong", "Pin AA Energizer cặp",
    "Gas mini du lịch lon", "Bình gas gia đình 12kg", "Bóng đèn LED 9W", "Ổ cắm điện 3 chấu", "Cáp sạc Type-C 1m",
    "Khăn tắm cotton", "Dép đi trong nhà", "Móc treo quần áo (10 cái)", "Nước súc miệng Listerine", "Sữa tươi Vinamilk lốc 4",
    "Sữa đậu nành Fami lốc 6", "Trà đào đóng chai", "Bánh quy Cosy hộp", "Hạt điều rang muối", "Nước rửa tay Lifebuoy",
  ];

  const items: StoreProductRecord[] = productNames.map((name, i) => {
    const isContainer = i === 0 || i === 1 || i === 36;
    const cost = isContainer ? (i === 36 ? 280000 : 32000) : 5000 + (i % 8) * 6000;
    const sale = isContainer ? (i === 36 ? 390000 : 55000) : Math.round((cost * 1.45) / 1000) * 1000;
    return {
      id: `prd-v28-${String(i + 1).padStart(2, "0")}`,
      organizationId: i >= 40 ? "org-2" : "org-1",
      warehouseId: i >= 40 ? "wh-3" : i >= 20 ? "wh-2" : "wh-1",
      sku: `MM-${String(i + 1).padStart(3, "0")}`,
      barcode: `89300000${String(1000 + i)}`,
      name,
      category: categories[i % categories.length],
      unit: isContainer ? "Bình" : "Đơn vị",
      costPrice: cost,
      salePrice: sale,
      stockQty: 18 + (i * 7) % 85,
      minStockQty: 15,
      supplierId: `sup-v28-${String((i % 10) + 1).padStart(2, "0")}`,
      batchCode: `LO-${period.replace("-", "")}-${String((i % 5) + 1)}`,
      expiryDate: relDate(12 + (i % 18) * 15),
      locationNote: `Kệ ${String.fromCharCode(65 + (i % 4))}-${(i % 6) + 1}`,
      status: "ACTIVE",
      isReturnableContainer: isContainer,
      containerType: i === 0 ? "WATER_19L" : i === 1 ? "WATER_20L" : i === 36 ? "GAS_CYLINDER" : undefined,
      depositAmount: isContainer ? (i === 36 ? 300000 : 50000) : 0,
    };
  });

  if (items[4]) items[4].stockQty = 6;
  if (items[9]) items[9].expiryDate = relDate(10);
  return items;
}

export function generateSeedV28(): Required<V28AppStateExtensions> {
  const now = new Date().toISOString();
  const period = now.slice(0, 7);

  const serviceProviders: ServiceProviderProfile[] = [
    {
      id: "prv-1",
      organizationId: "org-2",
      code: "NCC-01",
      name: "Saigon Move & Living",
      categories: ["Vệ sinh căn hộ", "Chuyển phòng", "Bảo trì máy lạnh"],
      phoneMasked: "0900 *** 118",
      email: "partner@nestra-demo.vn",
      linkedAccountId: "acc-partner",
      platformFeePercent: 12,
      referralPercent: 3,
      rating: 4.8,
      status: "ACTIVE",
      createdAt: relDate(-120),
    },
    {
      id: "prv-2",
      organizationId: "org-1",
      code: "NCC-02",
      name: "An Tâm HomeCare",
      categories: ["Điện nước", "Giặt sấy tận phòng", "Khử khuẩn"],
      phoneMasked: "0900 *** 229",
      email: "homecare@nestra-demo.vn",
      linkedAccountId: "acc-provider-2",
      platformFeePercent: 10,
      referralPercent: 2,
      rating: 4.9,
      status: "ACTIVE",
      createdAt: relDate(-95),
    },
  ];

  const warehouses: WarehouseRecord[] = [
    { id: "wh-1", organizationId: "org-1", buildingId: "bld-1", code: "KHO-MA1", name: "Kho Mini Mart — Minh Anh Q3", locationNote: "Tầng trệt, sảnh lễ tân", status: "ACTIVE" },
    { id: "wh-2", organizationId: "org-1", buildingId: "bld-2", code: "KHO-MA2", name: "Kho Mini Mart — Bình Thạnh", locationNote: "Tầng trệt, phòng kỹ thuật", status: "ACTIVE" },
    { id: "wh-3", organizationId: "org-2", buildingId: "bld-3", code: "KHO-GN1", name: "Kho Mini Mart — GreenNest", locationNote: "Khu sinh hoạt chung", status: "ACTIVE" },
  ];

  const storeProducts = generateSeedV28Products();

  const retailOrders: RetailOrderRecord[] = Array.from({ length: 30 }).map((_, idx) => {
    const prod = storeProducts[idx % 20];
    const qty = (idx % 3) + 1;
    const isRoomDebt = idx < 20;
    const lineTotal = prod.salePrice * qty;
    const lineCost = prod.costPrice * qty;
    const containerDep = prod.isReturnableContainer ? (prod.depositAmount || 0) * qty : 0;
    const isDelivered = idx < 26;
    return {
      id: `rord-v28-${String(idx + 1).padStart(2, "0")}`,
      orderCode: `MM-${period.replace("-", "")}-${String(idx + 1).padStart(3, "0")}`,
      requestId: `seed-rord-${idx + 1}`,
      organizationId: "org-1",
      warehouseId: idx % 2 === 0 ? "wh-1" : "wh-2",
      buildingId: idx % 2 === 0 ? "bld-1" : "bld-2",
      roomId: idx % 3 === 0 ? "rm-101" : idx % 3 === 1 ? "rm-102" : "rm-201",
      tenantId: idx % 2 === 0 ? "ten-1" : "ten-2",
      customerName: idx % 2 === 0 ? "Thu Hà (P101)" : "Trần Đức Minh (P202)",
      channel: idx % 2 === 0 ? "TENANT_STORE" : "POS",
      paymentMethod: isRoomDebt ? "ROOM_DEBT" : idx % 2 === 0 ? "QR_DEMO" : "CASH_DEMO",
      deliverySlot: "17:00-19:00",
      items: [
        {
          productId: prod.id,
          sku: prod.sku,
          name: prod.name,
          quantity: qty,
          unitCost: prod.costPrice,
          unitPrice: prod.salePrice,
          lineTotal,
          lineCost,
          isReturnableContainer: prod.isReturnableContainer,
          containerDepositPerUnit: prod.depositAmount || 0,
        },
      ],
      subtotalRevenue: lineTotal,
      discountAmount: 0,
      netRevenue: lineTotal,
      totalCostOfGoods: lineCost,
      grossProfit: lineTotal - lineCost,
      containerDepositTotal: containerDep,
      status: isDelivered ? "DELIVERED" : "NEW",
      postedRevenue: isDelivered,
      createdBy: "Minh Anh House",
      createdAt: relDate(-(idx % 20)) + "T09:30:00.000Z",
      deliveredAt: isDelivered ? relDate(-(idx % 20)) + "T11:00:00.000Z" : undefined,
    };
  });

  const containerTransactions: ContainerTransactionRecord[] = Array.from({ length: 10 }).map((_, idx) => ({
    id: `ctrx-v28-${idx + 1}`,
    organizationId: "org-1",
    roomId: idx % 2 === 0 ? "rm-101" : "rm-201",
    containerType: idx === 8 ? "GAS_CYLINDER" : "WATER_19L",
    action: idx % 3 === 0 ? "RETURNED" : "DELIVERED",
    quantity: 1,
    depositAmount: idx === 8 ? 300000 : 50000,
    actor: "Minh Anh House",
    createdAt: relDate(-idx * 2) + "T10:00:00.000Z",
  }));

  const cameras: CameraDeviceRecord[] = [
    { id: "cam-1", organizationId: "org-1", buildingId: "bld-1", cameraCode: "CAM-MA1-GATE", locationLabel: "Cổng chính (Khu vực chung)", vendor: "Hikvision (DEMO)", status: "DEMO", retentionDays: 14, allowedRoles: ["landlord", "property_manager"], lastEventAt: now },
    { id: "cam-2", organizationId: "org-1", buildingId: "bld-1", cameraCode: "CAM-MA1-PARK", locationLabel: "Bãi giữ xe tầng trệt", vendor: "Dahua (DEMO)", status: "DEMO", retentionDays: 14, allowedRoles: ["landlord", "property_manager"], lastEventAt: now },
    { id: "cam-3", organizationId: "org-1", buildingId: "bld-1", cameraCode: "CAM-MA1-HALL2", locationLabel: "Hành lang tầng 2", vendor: "Hikvision (DEMO)", status: "ONLINE", retentionDays: 7, allowedRoles: ["landlord", "property_manager"], lastEventAt: now },
    { id: "cam-4", organizationId: "org-1", buildingId: "bld-2", cameraCode: "CAM-MA2-GATE", locationLabel: "Cổng chính Bình Thạnh", vendor: "Imou (DEMO)", status: "DEMO", retentionDays: 14, allowedRoles: ["landlord", "property_manager"], lastEventAt: now },
    { id: "cam-5", organizationId: "org-2", buildingId: "bld-3", cameraCode: "CAM-GN1-LOBBY", locationLabel: "Sảnh sinh hoạt chung GreenNest", vendor: "EZVIZ (DEMO)", status: "ONLINE", retentionDays: 14, allowedRoles: ["landlord", "property_manager"], lastEventAt: now },
  ];

  const parkingLogs: ParkingLogRecord[] = Array.from({ length: 12 }).map((_, i) => ({
    id: `pkl-v28-${i + 1}`,
    organizationId: "org-1",
    buildingId: i % 2 === 0 ? "bld-1" : "bld-2",
    vehicleId: `veh-v28-${(i % 10) + 1}`,
    plateMasked: `59-X1 ***${String(10 + i)}`,
    direction: i % 2 === 0 ? "IN" : "OUT",
    isGuest: i === 11,
    timestamp: relDate(-(i % 5)) + `T${String(7 + (i % 12)).padStart(2, "0")}:15:00.000Z`,
  }));

  const emergencyIncidents: EmergencyIncidentRecord[] = [
    { id: "emg-1", organizationId: "org-1", buildingId: "bld-1", code: "SC-PCCC-01", category: "FIRE_DRILL", severity: "LOW", title: "Kiểm tra bình chữa cháy & đèn thoát hiểm định kỳ Q4", assignedTo: "KTV Tuấn (Demo)", status: "RESOLVED", createdAt: relDate(-15), resolvedAt: relDate(-14) },
    { id: "emg-2", organizationId: "org-1", buildingId: "bld-2", code: "SC-PCCC-02", category: "EQUIPMENT_CHECK", severity: "MEDIUM", title: "Kiểm tra van khóa gas tổng tầng trệt", assignedTo: "KTV Hùng (Demo)", status: "OPEN", createdAt: relDate(-2) },
  ];

  const procurementOrders: ProcurementOrderRecord[] = [
    {
      id: "po-v28-1",
      poCode: `PO-${period.replace("-", "")}-001`,
      organizationId: "org-1",
      buildingId: "bld-1",
      warehouseId: "wh-1",
      supplierId: "sup-v28-01",
      supplierName: "NPP Nước Khoáng Sài Gòn",
      title: "Nhập bổ sung nước bình & mì gói tháng này",
      items: [
        { name: "Bình nước LaVie 19L", quantity: 40, unitPrice: 32000, productId: "prd-v28-01" },
        { name: "Mì Hảo Hảo tôm chua cay", quantity: 100, unitPrice: 4000, productId: "prd-v28-11" },
      ],
      totalAmount: 1_680_000,
      quotationCount: 3,
      status: "RECEIVED",
      requestedBy: "Quản lý tòa nhà",
      approvedBy: "Anh Khoa",
      createdAt: relDate(-5),
    },
    {
      id: "po-v28-2",
      poCode: `PO-${period.replace("-", "")}-002`,
      organizationId: "org-1",
      buildingId: "bld-2",
      supplierId: "sup-v28-04",
      supplierName: "Thiết bị điện lạnh Gia Phú",
      title: "Bảo dưỡng & thay vật tư máy lạnh 5 phòng",
      items: [{ name: "Gói bảo trì & bơm gas R32", quantity: 5, unitPrice: 450000 }],
      totalAmount: 2_250_000,
      quotationCount: 2,
      status: "APPROVED",
      requestedBy: "Kỹ thuật viên",
      approvedBy: "Anh Khoa",
      createdAt: relDate(-2),
    },
  ];

  const monthEndClosings: MonthEndClosingRecord[] = [
    {
      id: `mec-org1-${period}`,
      organizationId: "org-1",
      period,
      status: "OPEN",
      checklist: [
        { key: "meters", label: "Chốt toàn bộ chỉ số điện nước", checked: true },
        { key: "invoices", label: "Kiểm tra & phát hành hóa đơn tháng", checked: true },
        { key: "receipts", label: "Đối chiếu tiền thực thu & sao kê", checked: false },
        { key: "debts", label: "Rà soát công nợ & tuổi nợ 6 bậc", checked: false },
        { key: "owner_settlement", label: "Đối soát chủ nhà & khóa snapshot", checked: false },
        { key: "commission", label: "Đối soát hoa hồng môi giới", checked: false },
        { key: "inventory", label: "Kiểm kê kho Mini Mart & vỏ bình", checked: false },
        { key: "cash", label: "Kiểm kê quỹ tiền mặt & tài khoản", checked: false },
        { key: "profit", label: "Kiểm tra P&L ACTUAL_OPERATION", checked: false },
        { key: "approve", label: "Phê duyệt khóa sổ kỳ kế toán", checked: false },
      ],
      reopenHistory: [],
    },
  ];

  const budgetLines: BudgetLineRecord[] = [
    { id: "bdg-1", organizationId: "org-1", buildingId: "bld-1", department: "Vận hành", category: "maintenance", period, budgetAmount: 8_000_000, note: "Quỹ sửa chữa định kỳ Q3" },
    { id: "bdg-2", organizationId: "org-1", buildingId: "bld-1", department: "Vận hành", category: "utilities", period, budgetAmount: 12_000_000, note: "Điện nước khu vực chung" },
    { id: "bdg-3", organizationId: "org-1", buildingId: "bld-2", department: "Vận hành", category: "cleaning", period, budgetAmount: 4_500_000, note: "Vệ sinh & thu gom rác" },
    { id: "bdg-4", organizationId: "org-1", department: "Kinh doanh", category: "marketing", period, budgetAmount: 6_000_000, note: "Ngân sách đẩy lấp đầy phòng trống" },
  ];

  const roomOccupants: RoomOccupantRecord[] = [
    { id: "occ-1", organizationId: "org-1", contractId: "ctr-1", roomId: "rm-101", fullName: "Thu Hà", phoneMasked: "0909 *** 123", role: "PRIMARY", moveInDate: relDate(-90), vehiclesCount: 1, billSharePercent: 100, status: "ACTIVE" },
    { id: "occ-2", organizationId: "org-1", contractId: "ctr-2", roomId: "rm-202", fullName: "Trần Đức Minh", phoneMasked: "0908 *** 456", role: "PRIMARY", moveInDate: relDate(-60), vehiclesCount: 1, billSharePercent: 50, status: "ACTIVE" },
    { id: "occ-3", organizationId: "org-1", contractId: "ctr-2", roomId: "rm-202", fullName: "Nguyễn Hải Yến", phoneMasked: "0907 *** 789", role: "ROOMMATE", moveInDate: relDate(-45), vehiclesCount: 1, billSharePercent: 50, status: "ACTIVE" },
  ];

  return {
    ownerPayments: [],
    serviceProviders,
    roomOccupants,
    warehouses,
    inventoryMovements: [],
    retailOrders,
    containerTransactions,
    cameras,
    parkingLogs,
    emergencyIncidents,
    procurementOrders,
    cashTransfers: [],
    monthEndClosings,
    budgetLines,
  };
}

/**
 * Helper suppliers/vehicles/locks for opt-in enrichment (kept separate so existing IDs never collide).
 */
export function generateExtraAssetsV28(): {
  suppliers: SupplierRecord[];
  vehicles: VehicleRegistrationRecord[];
  locks: IoTDeviceRecord[];
  serviceBookings: ServiceBookingRecord[];
  storeProducts: StoreProductRecord[];
} {
  const suppliers: SupplierRecord[] = Array.from({ length: 10 }).map((_, i) => ({
    id: `sup-v28-${String(i + 1).padStart(2, "0")}`,
    organizationId: i >= 8 ? "org-2" : "org-1",
    code: `NCC-${String(i + 1).padStart(2, "0")}`,
    name: [
      "NPP Nước Khoáng Sài Gòn", "Tạp Hóa Sỉ Minh Phát", "Gas An Toàn Petro", "Thiết bị điện lạnh Gia Phú", "Internet FPT Doanh nghiệp",
      "Dịch vụ Vệ sinh Xanh", "Nội thất Gỗ Việt", "Vật tư Điện nước Hoàng Long", "Giặt Sấy Nhanh 24h", "Phụ kiện Gia dụng Eco",
    ][i],
    category: ["Hàng hóa", "Hàng hóa", "Gas", "Bảo trì", "Internet", "Vệ sinh", "Nội thất", "Điện nước", "Dịch vụ", "Thiết bị"][i],
    phone: `028 3800 ${String(1000 + i)}`,
    email: `supplier${i + 1}@nestra-demo.vn`,
    status: "ACTIVE",
  }));

  const vehicles: VehicleRegistrationRecord[] = Array.from({ length: 20 }).map((_, i) => ({
    id: `veh-v28-${i + 1}`,
    organizationId: i >= 15 ? "org-2" : "org-1",
    buildingId: i >= 15 ? "bld-3" : i % 2 === 0 ? "bld-1" : "bld-2",
    roomId: i % 3 === 0 ? "rm-101" : i % 3 === 1 ? "rm-102" : "rm-201",
    tenantId: i % 2 === 0 ? "ten-1" : "ten-2",
    vehicleType: i === 0 ? "CAR" : i % 5 === 0 ? "EV_BIKE" : i % 7 === 0 ? "BICYCLE" : "MOTORBIKE",
    plateMasked: i % 7 === 0 ? "Không biển số" : `59-X${(i % 9) + 1} ***${String(10 + i)}`,
    parkingSlotCode: `B1-${String(i + 1).padStart(2, "0")}`,
    monthlyFee: i === 0 ? 1_200_000 : i % 7 === 0 ? 50_000 : 150_000,
    status: "ACTIVE",
  }));

  const locks: IoTDeviceRecord[] = Array.from({ length: 10 }).map((_, i) => ({
    id: `iot-lock-v28-${i + 1}`,
    organizationId: i >= 8 ? "org-2" : "org-1",
    buildingId: i >= 8 ? "bld-3" : i % 2 === 0 ? "bld-1" : "bld-2",
    roomId: `rm-${101 + (i % 5)}`,
    deviceCode: `LOCK-DEMO-${String(i + 1).padStart(2, "0")}`,
    name: `Khóa thông minh Phòng ${101 + (i % 5)} (${["Vân tay", "Thẻ từ", "PIN", "QR", "Bluetooth"][i % 5]} Demo)`,
    category: i % 4 === 0 ? "RFID_READER" : i % 3 === 0 ? "KEYPAD" : "SMART_LOCK",
    zone: i === 0 ? "MAIN_GATE" : "ROOM",
    manufacturer: ["Yale (SIM)", "Kaadas (SIM)", "TTLock (SIM)", "Aqara (SIM)"][i % 4],
    model: "SIM-V2",
    status: "DEMO",
    lastSeenAt: new Date().toISOString(),
  }));

  const serviceBookings: ServiceBookingRecord[] = [
    {
      id: "sbk-v28-a1",
      bookingCode: "DV-A101",
      organizationId: "org-2",
      providerId: "prv-1",
      serviceId: "svc-clean-1",
      serviceName: "Vệ sinh căn hộ định kỳ",
      category: "Vệ sinh",
      requesterType: "TENANT",
      requesterName: "Hoàng Thảo Nhi (GN502)",
      assignedStaffName: "KTV Tuấn (Demo)",
      scheduledDate: relDate(1),
      scheduledSlot: "09:00-11:00",
      basePrice: 350_000,
      surcharge: 0,
      totalAmount: 350_000,
      platformFeeAmount: 42_000,
      partnerPayoutAmount: 297_500,
      referralCommissionAmount: 10_500,
      status: "SCHEDULED",
      createdAt: relDate(-1),
    },
    {
      id: "sbk-v28-b1",
      bookingCode: "DV-B202",
      organizationId: "org-1",
      providerId: "prv-2",
      serviceId: "svc-ac-2",
      serviceName: "Vệ sinh & bảo trì máy lạnh",
      category: "Điện nước",
      requesterType: "TENANT",
      requesterName: "Thu Hà (P101)",
      assignedStaffName: "KTV Hùng (Demo)",
      scheduledDate: relDate(2),
      scheduledSlot: "13:00-15:00",
      basePrice: 250_000,
      surcharge: 0,
      totalAmount: 250_000,
      platformFeeAmount: 25_000,
      partnerPayoutAmount: 220_000,
      referralCommissionAmount: 5_000,
      status: "ACCEPTED",
      createdAt: relDate(-1),
    },
  ];

  return { suppliers, vehicles, locks, serviceBookings, storeProducts: generateSeedV28Products() };
}
