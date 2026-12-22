// NESTRA PRO V2.1–V2.8 — Additive Domain Types (MEGA RELEASE 02)
// Strictly additive: preserves 100% of V1.0–V2.0.0 domain types & data records.

export type ProfitabilityMode = "ACTUAL_OPERATION" | "SIMULATION";

// --- V2.1: Owner Payout Coordinator ---
export interface OwnerPaymentRecord {
  id: string;
  requestId: string; // Stable client-generated idempotency key
  organizationId: string;
  settlementId: string;
  ownerId: string;
  propertyId?: string;
  cashAccountId: string;
  amount: number;
  method: "bank_transfer" | "cash" | "offset_demo";
  referenceCode?: string;
  adjustmentNote?: string;
  postingId: string;
  cashTransactionId: string;
  period: string; // YYYY-MM
  paidBy: string;
  paidAt: string;
  status: "COMPLETED" | "REVERSED";
}

// --- V2.1: Service Provider Registry (Strict Provider Isolation) ---
export interface ServiceProviderProfile {
  id: string;
  organizationId: string;
  code: string;
  name: string;
  categories: string[];
  phoneMasked: string;
  email: string;
  linkedAccountId?: string;
  platformFeePercent: number;
  referralPercent: number;
  rating: number | null;
  status: "ACTIVE" | "INACTIVE";
  createdAt: string;
}

// --- V2.2: Advanced Contract Types & Multiple Occupants ---
export type AdvancedContractType =
  | "WHOLE_HOUSE"
  | "APARTMENT"
  | "ROOM"
  | "BED"
  | "RETAIL_SPACE"
  | "OFFICE"
  | "WAREHOUSE"
  | "SHORT_TERM"
  | "LONG_TERM"
  | "SUBLEASE"
  | "MANAGEMENT"
  | "REVENUE_SHARE"
  | "PROFIT_SHARE";

export type FlexibleBillingCycle =
  | "DAILY"
  | "WEEKLY"
  | "MONTHLY"
  | "QUARTERLY"
  | "SEMI_ANNUAL"
  | "ANNUAL"
  | "CUSTOM";

export interface RoomOccupantRecord {
  id: string;
  organizationId: string;
  contractId: string;
  roomId: string;
  fullName: string;
  phoneMasked: string;
  role: "PRIMARY" | "MEMBER" | "ROOMMATE";
  moveInDate: string;
  moveOutDate?: string;
  vehiclesCount: number;
  billSharePercent: number;
  status: "ACTIVE" | "MOVED_OUT";
}

// --- V2.4: NESTRA Mini Mart & Retail Inventory ---
export interface WarehouseRecord {
  id: string;
  organizationId: string;
  buildingId: string;
  code: string;
  name: string;
  locationNote: string;
  status: "ACTIVE" | "INACTIVE";
}

export interface InventoryMovementRecord {
  id: string;
  organizationId: string;
  warehouseId: string;
  productId: string;
  sku: string;
  type:
    | "STOCK_IN"
    | "STOCK_OUT"
    | "TRANSFER_IN"
    | "TRANSFER_OUT"
    | "ADJUSTMENT"
    | "RETURN_SUPPLIER"
    | "DAMAGED"
    | "EXPIRED"
    | "CUSTOMER_RETURN";
  quantity: number; // positive magnitude
  direction: "IN" | "OUT";
  unitCost: number;
  totalCost: number;
  referenceId?: string;
  note?: string;
  actor: string;
  createdAt: string;
}

export type RetailOrderStatus =
  | "NEW"
  | "CONFIRMED"
  | "PICKING"
  | "DELIVERING"
  | "DELIVERED"
  | "COMPLETED"
  | "CANCELLED"
  | "PARTIALLY_RETURNED"
  | "RETURNED";

export type RetailPaymentMethod =
  | "CASH_DEMO"
  | "BANK_DEMO"
  | "QR_DEMO"
  | "ROOM_DEBT"
  | "PREPAID_BALANCE";

export interface RetailOrderItem {
  productId: string;
  sku: string;
  name: string;
  quantity: number;
  returnedQty?: number;
  unitCost: number;
  unitPrice: number;
  lineTotal: number;
  lineCost: number;
  isReturnableContainer?: boolean;
  containerType?: import("./v35").ReusableContainerType;
  containerDepositPerUnit?: number;
}

export interface RetailOrderRecord {
  id: string;
  orderCode: string;
  requestId: string; // idempotency guard
  organizationId: string;
  warehouseId: string;
  buildingId?: string;
  roomId?: string;
  tenantId?: string;
  customerName: string;
  channel: "POS" | "TENANT_STORE";
  paymentMethod: RetailPaymentMethod;
  deliverySlot?: string;
  items: RetailOrderItem[];
  subtotalRevenue: number; // Excludes container deposits!
  discountAmount: number;
  netRevenue: number; // Recognized retail revenue (NO double counting on monthly invoice!)
  totalCostOfGoods: number;
  grossProfit: number;
  containerDepositTotal: number; // Liability — NEVER counted as revenue!
  returnedRevenue?: number;
  returnedCostOfGoods?: number;
  returnedContainerDeposit?: number;
  status: RetailOrderStatus;
  postedRevenue: boolean; // True once stock out + revenue posting executed on DELIVERED/COMPLETED
  billedOnInvoiceId?: string; // Reference only when ROOM_DEBT is attached to monthly invoice
  rating?: number;
  reviewNote?: string;
  createdBy: string;
  createdAt: string;
  deliveredAt?: string;
}

export interface ContainerTransactionRecord {
  id: string;
  organizationId: string;
  roomId: string;
  tenantId?: string;
  orderId?: string;
  containerType: import("./v35").ReusableContainerType;
  action: "DELIVERED" | "RETURNED" | "DEPOSIT_COLLECTED" | "DEPOSIT_REFUNDED";
  quantity: number;
  depositAmount: number; // Informational liability — NEVER revenue
  actor: string;
  createdAt: string;
}

// --- V2.5: Smart Access, Cameras, Parking Logs & Emergency Center ---
export interface CameraDeviceRecord {
  id: string;
  organizationId: string;
  buildingId: string;
  cameraCode: string;
  locationLabel: string; // Common areas ONLY — never private rooms
  vendor: string;
  status: "ONLINE" | "OFFLINE" | "MAINTENANCE" | "DEMO";
  retentionDays: number;
  allowedRoles: string[];
  lastEventAt?: string;
}

export interface ParkingLogRecord {
  id: string;
  organizationId: string;
  buildingId: string;
  vehicleId: string;
  plateMasked: string;
  direction: "IN" | "OUT";
  isGuest?: boolean;
  timestamp: string;
  note?: string;
}

export interface EmergencyIncidentRecord {
  id: string;
  organizationId: string;
  buildingId: string;
  code: string;
  category: "FIRE_DRILL" | "EQUIPMENT_CHECK" | "POWER_OUTAGE" | "SECURITY" | "WATER_LEAK" | "MEDICAL";
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  title: string;
  assignedTo: string;
  status: "OPEN" | "IN_PROGRESS" | "RESOLVED";
  createdAt: string;
  resolvedAt?: string;
}

// --- V2.6: Enterprise OS (Procurement, Cash Transfer, Month-End Closing, Budget) ---
export type ProcurementStatus =
  | "REQUESTED"
  | "APPROVED"
  | "QUOTED"
  | "ORDERED"
  | "RECEIVED"
  | "INVOICED"
  | "PAID"
  | "CLOSED"
  | "CANCELLED";

export interface ProcurementOrderRecord {
  id: string;
  poCode: string;
  organizationId: string;
  buildingId?: string;
  warehouseId?: string;
  supplierId: string;
  supplierName: string;
  title: string;
  items: Array<{ name: string; quantity: number; unitPrice: number; productId?: string }>;
  totalAmount: number;
  quotationCount: number;
  status: ProcurementStatus;
  payableId?: string;
  requestedBy: string;
  approvedBy?: string;
  createdAt: string;
}

export interface CashTransferRecord {
  id: string;
  requestId: string;
  organizationId: string;
  fromAccountId: string;
  toAccountId: string;
  amount: number;
  note: string;
  actor: string;
  createdAt: string;
}

export interface MonthEndClosingRecord {
  id: string;
  organizationId: string;
  period: string; // YYYY-MM
  status: "OPEN" | "LOCKED";
  checklist: Array<{ key: string; label: string; checked: boolean }>;
  lockedBy?: string;
  lockedAt?: string;
  reopenHistory: Array<{ actor: string; reason: string; at: string }>;
}

export interface BudgetLineRecord {
  id: string;
  organizationId: string;
  buildingId?: string;
  department: string;
  category: string;
  period: string; // YYYY-MM
  budgetAmount: number;
  note?: string;
}

export interface V28AppStateExtensions {
  ownerPayments?: OwnerPaymentRecord[];
  serviceProviders?: ServiceProviderProfile[];
  roomOccupants?: RoomOccupantRecord[];
  warehouses?: WarehouseRecord[];
  inventoryMovements?: InventoryMovementRecord[];
  retailOrders?: RetailOrderRecord[];
  containerTransactions?: ContainerTransactionRecord[];
  cameras?: CameraDeviceRecord[];
  parkingLogs?: ParkingLogRecord[];
  emergencyIncidents?: EmergencyIncidentRecord[];
  procurementOrders?: ProcurementOrderRecord[];
  cashTransfers?: CashTransferRecord[];
  monthEndClosings?: MonthEndClosingRecord[];
  budgetLines?: BudgetLineRecord[];
}
