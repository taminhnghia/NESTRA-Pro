import type { V2AppStateExtensions } from "./v2";
import type { V28AppStateExtensions } from "./v28";
import type { V35AppStateExtensions } from "./v35";
export * from "./v2";
export * from "./v28";
export * from "./v35";

export type Language = "vi" | "en";

export type UserRole =
  | "guest"
  | "seeker"
  | "tenant"
  | "landlord"
  | "org_owner"
  | "property_manager"
  | "building_manager"
  | "receptionist"
  | "accountant"
  | "maintenance"
  | "sales_staff"
  | "broker"
  | "service_provider"
  | "verification_staff"
  | "customer_support"
  | "admin"
  | "super_admin"
  | "property_owner"
  | "rental_operator"
  | "agency_owner"
  | "agency_manager"
  | "referrer";

export type PermissionAction =
  | "VIEW"
  | "CREATE"
  | "UPDATE"
  | "DELETE"
  | "APPROVE"
  | "CANCEL"
  | "ASSIGN"
  | "EXPORT"
  | "PUBLISH"
  | "COLLECT_PAYMENT"
  | "REFUND"
  | "MANAGE_DEPOSIT"
  | "MANAGE_STAFF"
  | "MANAGE_SETTINGS"
  | "MANAGE_ORGANIZATION"
  | "VIEW_FINANCIAL_REPORTS";

export type RoomOperationalStatus =
  | "ACTIVE"
  | "MAINTENANCE"
  | "INACTIVE"
  | "UNDER_RENOVATION";

export type RoomOccupancyState =
  | "VACANT"
  | "OCCUPIED"
  | "PARTIALLY_OCCUPIED"
  | "MOVE_OUT_PENDING";

export type ReservationStatus =
  | "NONE"
  | "HELD"
  | "RESERVED"
  | "EXPIRED"
  | "CANCELLED";

export type ListingLifecycleStatus =
  | "DRAFT"
  | "PENDING_REVIEW"
  | "PUBLISHED"
  | "PAUSED"
  | "REJECTED"
  | "EXPIRED"
  | "ARCHIVED";

export type ConfirmationStatus = "CONFIRMED" | "EXPIRING" | "UNCONFIRMED";

/** Derived unified display status computed by AvailabilityService */
export type OccupancyStatus =
  | "AVAILABLE"
  | "AVAILABLE_SOON"
  | "RESERVED"
  | "OCCUPIED"
  | "MAINTENANCE"
  | "INACTIVE"
  | "UNCONFIRMED";

export type BookingStatus =
  | "PENDING"
  | "CONFIRMED"
  | "RESCHEDULED"
  | "CANCELLED"
  | "COMPLETED"
  | "NO_SHOW"
  | "DECLINED"
  | "EXPIRED";

export type ContractStatus =
  | "DRAFT"
  | "PENDING_REVIEW"
  | "PENDING_SIGNATURE"
  | "SIGNED"
  | "SCHEDULED"
  | "ACTIVE"
  | "EXPIRING_SOON"
  | "RENEWED"
  | "TERMINATED"
  | "EXPIRED"
  | "SETTLED"
  | "CANCELLED";

export type InvoiceStatus =
  | "DRAFT"
  | "PENDING_DATA"
  | "PENDING_APPROVAL"
  | "ISSUED"
  | "PARTIALLY_PAID"
  | "PAID"
  | "OVERDUE"
  | "CANCELLED"
  | "ADJUSTED"
  | "REFUNDED";

export type PaymentStatus =
  | "PENDING"
  | "CONFIRMED"
  | "FAILED"
  | "CANCELLED"
  | "PARTIALLY_REFUNDED"
  | "REFUNDED"
  | "REVERSED";

export type DepositStatus =
  | "NOT_REQUIRED"
  | "PENDING"
  | "PARTIALLY_RECEIVED"
  | "FULLY_RECEIVED"
  | "PARTIALLY_REFUNDED"
  | "REFUNDED"
  | "PARTIALLY_DEDUCTED"
  | "SETTLED"
  | "DISPUTED";

export type DepositTransactionType =
  | "RECEIPT"
  | "REFUND"
  | "DEDUCTION"
  | "REVERSAL"
  | "ADJUSTMENT";

export type MeterReadingStatus =
  | "DRAFT"
  | "PENDING_APPROVAL"
  | "APPROVED"
  | "BILLED"
  | "CORRECTED"
  | "CANCELLED"
  // Legacy compatibility aliases
  | "pending"
  | "approved";

export type MeterType =
  | "electricity"
  | "water"
  | "shared_electricity"
  | "shared_water"
  | "main_meter"
  | "sub_meter";

export type MaintenanceStatus =
  | "OPEN"
  | "ASSIGNED"
  | "IN_PROGRESS"
  | "WAITING_PARTS"
  | "RESOLVED"
  | "CONFIRMED"
  | "CLOSED"
  | "CANCELLED";

export type FeeUnit =
  | "vnd_kwh"
  | "vnd_m3"
  | "vnd_person"
  | "vnd_room"
  | "vnd_vehicle"
  | "vnd_month"
  | "free"
  | "included"
  | "unknown";

export type FeeType =
  | "rent"
  | "electricity"
  | "water"
  | "internet"
  | "wifi"
  | "management"
  | "cleaning"
  | "trash"
  | "elevator"
  | "motorbike_parking"
  | "car_parking"
  | "bicycle_parking"
  | "ev_charging"
  | "pet"
  | "laundry"
  | "air_conditioner"
  | "furniture"
  | "shared_service"
  | "addon_service"
  | "other";

export type FeeCalculationMethod =
  | "FIXED_PER_ROOM"
  | "FIXED_PER_PERSON"
  | "FIXED_PER_VEHICLE"
  | "FIXED_PER_BED"
  | "FIXED_PER_AREA"
  | "METER_BASED"
  | "TIER_BASED"
  | "PERCENTAGE"
  | "SHARED_BY_ROOM"
  | "SHARED_BY_PERSON"
  | "SHARED_BY_AREA"
  | "ONE_TIME"
  | "INCLUDED"
  | "FREE"
  | "CUSTOM";

export interface PricingTier {
  upTo: number | null; // null = infinity
  unitPrice: number;
}

export interface PricingRule {
  id: string;
  organizationId: string;
  buildingId?: string;
  roomTypeId?: string;
  roomId?: string;
  contractId?: string;
  feeType: FeeType;
  label: string;
  calculationMethod: FeeCalculationMethod;
  unit: string;
  unitPrice: number | null; // null = unknown (never treat as 0)
  tiers?: PricingTier[];
  minimumCharge?: number;
  maximumCharge?: number;
  effectiveFrom: string;
  effectiveTo?: string;
  billingFrequency: "monthly" | "quarterly" | "yearly" | "one_time";
  prorationPolicy: "none" | "daily_actual" | "daily_30";
  includedInRent: boolean;
  taxPercent?: number;
  status: "ACTIVE" | "INACTIVE";
  version: number;
}

export interface FeeRule {
  id: string;
  key:
    | "electricity"
    | "water"
    | "internet"
    | "parking"
    | "management"
    | "trash"
    | "cleaning"
    | "pet"
    | "ev_charging"
    | "other";
  label: string;
  unit: FeeUnit;
  amount: number | null; // null = unknown (never treat as 0!)
  confirmed: boolean;
}

export interface PropertyCategory {
  id: string;
  slug: string;
  nameVi: string;
  nameEn: string;
  rentUnit: string;
  description: string;
  countHint: number;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  type: "landlord" | "company" | "agency";
  city: string;
  verified: boolean;
  planId: string;
  phonePublic: string;
  emailPublic: string;
  description: string;
  joinedAt: string;
  branchCount?: number;
  settings?: {
    defaultPaymentDay?: number;
    currency?: "VND";
    prorationPolicy?: "none" | "daily_actual" | "daily_30";
  };
}

export interface OrganizationMembership {
  id: string;
  accountId: string;
  organizationId: string;
  role: UserRole;
  assignedBuildingIds?: string[]; // empty/undefined = all buildings in org
  status: "ACTIVE" | "INVITED" | "SUSPENDED";
  joinedAt: string;
  invitedBy?: string;
}

export interface Branch {
  id: string;
  organizationId: string;
  name: string;
  city: string;
  address: string;
  status: "ACTIVE" | "INACTIVE";
}

export interface Building {
  id: string;
  organizationId: string;
  branchId?: string;
  name: string;
  slug: string;
  city: string;
  ward: string;
  legacyArea: string;
  streetAddress: string;
  lat: number;
  lng: number;
  locationConfirmed?: boolean;
  locationUpdatedAt?: string;
  floors: number;
  image: string;
  nearbyLandmarks: Array<{ name: string; type: string; straightKm: number; estMinutesDemo?: number }>;
  amenities: string[];
  workingHours?: { start: string; end: string; closedDays?: number[] };
}

export interface Bed {
  id: string;
  roomId: string;
  buildingId: string;
  organizationId: string;
  code: string;
  monthlyRent: number;
  occupancyState: "VACANT" | "OCCUPIED" | "RESERVED";
  currentTenantId?: string;
}

export interface RoomStatusHistoryItem {
  id: string;
  timestamp: string;
  actor: string;
  field: "operationalStatus" | "occupancyState" | "reservationStatus" | "displayStatus";
  previousValue: string;
  newValue: string;
  reason?: string;
}

export interface Room {
  id: string;
  buildingId: string;
  organizationId: string;
  code: string;
  floor: number;
  roomType: string;
  area: number;
  maxOccupants: number;
  rentalMode?: "whole_room" | "per_bed";
  bedIds?: string[];
  baseRent: number;
  depositAmount: number;
  /** Unified display status (kept in sync with AvailabilityService) */
  status: OccupancyStatus;
  /** V1.1 separated status dimensions */
  operationalStatus?: RoomOperationalStatus;
  occupancyState?: RoomOccupancyState;
  reservationStatus?: ReservationStatus;
  availableFrom: string;
  vacantSince?: string;
  expectedMoveOutDate?: string;
  lastConfirmedAt: string;
  confirmationSource: "host_one_tap" | "inspection" | "system_demo";
  currentTenantId?: string;
  statusHistory?: RoomStatusHistoryItem[];
}

export interface RoomReservation {
  id: string;
  organizationId: string;
  roomId: string;
  bedId?: string;
  listingId?: string;
  prospectName: string;
  prospectPhone: string;
  startDate: string;
  endDate: string;
  expiresAt: string;
  holdFeeAmount: number;
  status: "HELD" | "RESERVED" | "EXPIRED" | "CANCELLED" | "CONVERTED";
  createdAt: string;
  note?: string;
}

export interface OccupancyRecord {
  id: string;
  organizationId: string;
  buildingId: string;
  roomId: string;
  bedId?: string;
  contractId: string;
  tenantId: string;
  moveInDate: string;
  expectedMoveOutDate?: string;
  actualMoveOutDate?: string;
  occupantsCount: number;
  vehiclesCount: number;
  status: "SCHEDULED" | "ACTIVE" | "MOVE_OUT_PENDING" | "COMPLETED" | "CANCELLED";
  moveInChecklist?: {
    depositChecked: boolean;
    startElecReading?: number;
    startWaterReading?: number;
    assetsInventoryNote?: string;
    existingDamageNote?: string;
    keysHandedOver: boolean;
    photosCount?: number;
    confirmedAt?: string;
    confirmedBy?: string;
  };
  moveOutChecklist?: {
    requestedAt?: string;
    approvedAt?: string;
    endElecReading?: number;
    endWaterReading?: number;
    assetsChecked: boolean;
    damageDeductionAmount?: number;
    damageNote?: string;
    settlementInvoiceId?: string;
    completedAt?: string;
    completedBy?: string;
  };
}

export interface Listing {
  id: string;
  slug: string;
  roomId: string;
  buildingId: string;
  organizationId: string;
  category: string;
  title: string;
  city: string;
  ward: string;
  legacyArea: string;
  publicAddress: string;
  lat: number;
  lng: number;
  locationConfirmed?: boolean;
  locationSource?: "DEMO" | "BUILDING_INHERITED" | "MANUAL_CONFIRMED";
  locationUpdatedAt?: string;
  baseRent: number;
  depositAmount: number;
  area: number;
  bedrooms: number;
  bathrooms: number;
  maxOccupants: number;
  availableFrom: string;
  minLeaseMonths: number;
  status: OccupancyStatus;
  listingStatus?: ListingLifecycleStatus;
  lastConfirmedAt: string;
  publisherType: "owner" | "manager" | "authorized_broker";
  isVerified: boolean;
  verificationBadges: string[];
  isSponsored: boolean;
  hasVideo: boolean;
  hasTour360: boolean;
  images: string[];
  amenities: string[];
  feeRules: FeeRule[];
  description: string;
  houseRules: string[];
  rating: number | null;
  reviewCount: number;
  priceHistory: Array<{ date: string; price: number }>;
  nearbyLandmarks: Array<{ name: string; type: string; straightKm: number; estMinutesDemo?: number }>;
  publishedAt: string;
  isDemoData: true;
}

export interface Tenant {
  id: string;
  accountId?: string;
  userId?: string;
  organizationId: string;
  fullName: string;
  phoneMasked: string;
  email: string;
  roomId: string;
  moveInDate: string;
  expectedMoveOutDate?: string;
  vehiclesCount: number;
  evVehiclesCount?: number;
  carsCount?: number;
  occupantsCount: number;
  status: "active" | "moving_out" | "former";
  linkStatus?: "LINKED" | "PENDING_APPROVAL" | "UNLINKED";
}

export interface TenantLinkRequest {
  id: string;
  accountId: string;
  organizationId?: string;
  contractCode: string;
  phoneLast4: string;
  tenantName: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  createdAt: string;
  resolvedAt?: string;
  resolvedBy?: string;
}

export interface ContractAppendix {
  id: string;
  version: number;
  title: string;
  effectiveDate: string;
  changesSummary: string;
  monthlyRentOverride?: number;
  createdAt: string;
  createdBy: string;
}

export interface Contract {
  id: string;
  code: string;
  organizationId: string;
  buildingId?: string;
  roomId: string;
  bedId?: string;
  tenantId: string;
  monthlyRent: number;
  depositAmount: number;
  startDate: string;
  endDate: string;
  signedAt?: string;
  moveInDate?: string;
  actualEndDate?: string;
  settledAt?: string;
  paymentDay: number;
  billingCycle?: "monthly" | "quarterly" | "daily" | "weekly" | "semi_annual" | "annual" | "custom";
  contractType?: import("./v28").AdvancedContractType;
  discountAmount?: number;
  rentFreeDays?: number;
  debtLimitAmount?: number;
  allowRetailCredit?: boolean;
  status: ContractStatus;
  version: number;
  signatureType: "demo_simulated" | "esign_provider";
  createdAt: string;
  feeScheduleSnapshot?: PricingRule[];
  appendices?: ContractAppendix[];
  notes?: string;
  terminationReason?: string;
  previousContractId?: string;
  renewedContractId?: string;
  renewalSequence?: number;
}

export interface MeterReading {
  id: string;
  organizationId: string;
  buildingId?: string;
  roomId: string;
  meterId?: string;
  period: string; // YYYY-MM
  type: MeterType;
  previousReading: number;
  currentReading: number;
  consumption: number;
  unitPrice: number;
  tariffVersion?: number;
  amount: number;
  recordedAt: string;
  recordedBy?: string;
  approvedBy?: string;
  meterReplaced?: boolean;
  replacementReason?: string;
  anomalyFlag?: boolean;
  anomalyNote?: string;
  imageRef?: string;
  status: MeterReadingStatus;
}

export interface InvoiceItem {
  label: string;
  amount: number;
  category: "rent" | "electricity" | "water" | "service" | "parking" | "discount" | "adjustment";
  quantity?: number;
  unit?: string;
  unitPrice?: number;
  feeRuleId?: string;
  tariffVersion?: number;
  sourceReference?: string;
  calculationDetails?: string;
}

export interface InvoiceRecalculationEntry {
  id: string;
  at: string;
  actor: string;
  previousStatus: InvoiceStatus;
  newStatus: InvoiceStatus;
  previousTotal: number;
  newTotal: number;
  reason: string;
}

export interface Invoice {
  id: string;
  code: string;
  organizationId: string;
  buildingId?: string;
  roomId: string;
  tenantId: string;
  contractId: string;
  invoiceType?: "MONTHLY" | "SETTLEMENT" | "ADJUSTMENT" | "DEPOSIT";
  period: string; // YYYY-MM
  dueDate: string;
  items: InvoiceItem[];
  totalAmount: number;
  paidAmount: number;
  previousBalance?: number;
  missingFields?: string[];
  status: InvoiceStatus;
  issuedAt: string;
  approvedBy?: string;
  approvedAt?: string;
  cancelReason?: string;
  snapshotVersion?: number;
  disputeNote?: string;
  recalculationHistory?: InvoiceRecalculationEntry[];
}

export interface PaymentAllocation {
  id: string;
  paymentId: string;
  invoiceId: string;
  amount: number;
  createdAt: string;
  reversed?: boolean;
}

export interface PaymentRecord {
  id: string;
  invoiceId: string; // Primary invoice for backward compatibility
  organizationId: string;
  tenantId?: string;
  amount: number;
  currency?: "VND";
  method: "cash" | "bank_transfer" | "qr_demo" | "gateway_demo";
  paidAt: string;
  reference: string;
  idempotencyKey: string;
  status?: PaymentStatus;
  collectedBy?: string;
  note?: string;
  allocations?: PaymentAllocation[];
  reversedAt?: string;
  reversalReason?: string;
  refundedAmount?: number;
}

export interface DepositTransaction {
  id: string;
  depositId: string;
  organizationId: string;
  contractId?: string;
  type: DepositTransactionType;
  amount: number; // Always positive magnitude
  reason: string;
  referenceCode: string;
  performedBy: string;
  createdAt: string;
  proofNote?: string;
}

export interface DepositRecord {
  id: string;
  organizationId: string;
  contractId?: string;
  roomId: string;
  tenantId: string;
  requiredAmount: number;
  receivedAmount: number;
  refundedAmount: number;
  deductionAmount: number;
  adjustmentNetAmount?: number;
  outstandingAmount?: number;
  currentBalance?: number;
  deductionReason?: string;
  status: DepositStatus | "held" | "partially_refunded" | "refunded" | "pending";
  receivedAt: string;
  updatedAt?: string;
  transactions?: DepositTransaction[];
}

export interface ExpenseRecord {
  id: string;
  organizationId: string;
  propertyId?: string;
  buildingId?: string;
  roomId?: string;
  category:
    | "maintenance"
    | "utility_common"
    | "staff"
    | "marketing"
    | "tax"
    | "master_lease"
    | "internet"
    | "cleaning"
    | "trash"
    | "security"
    | "asset_purchase"
    | "furniture"
    | "commission"
    | "bank_fee"
    | "admin"
    | "service"
    | "other";
  expenseClass?: "OPEX" | "CAPEX" | "REIMBURSABLE" | "SHARED" | "ONE_TIME" | "RECURRING";
  allocationMethod?: "building" | "room" | "person" | "area" | "custom";
  vendorName?: string;
  description: string;
  amount: number;
  date: string;
  paid?: boolean;
  status?: "DRAFT" | "APPROVED" | "PAID" | "CANCELLED";
  sourceRef?: string;
  createdBy: string;
  approvedBy?: string;
}

export interface Booking {
  id: string;
  listingId: string;
  roomId: string;
  organizationId: string;
  visitorName: string;
  visitorPhone: string;
  date: string; // YYYY-MM-DD
  timeSlot: string; // HH:mm
  mode: "in_person" | "online";
  note: string;
  assignedStaff?: string;
  checkInAt?: string;
  outcomeNote?: string;
  convertedLeadId?: string;
  status: BookingStatus;
  createdAt: string;
}

export interface MaintenanceTicket {
  id: string;
  code: string;
  organizationId: string;
  roomId: string;
  tenantId?: string;
  reporterName: string;
  category: "Điện" | "Nước" | "Máy lạnh" | "Nội thất" | "An ninh" | "Khác";
  priority: "low" | "medium" | "high";
  title: string;
  description: string;
  assignedTo: string;
  estimatedCost: number;
  actualCost: number;
  status: MaintenanceStatus;
  createdAt: string;
  resolvedAt?: string;
}

export interface Lead {
  id: string;
  organizationId: string;
  fullName: string;
  contact: string;
  source: "Marketplace" | "Facebook" | "Zalo" | "Referral" | "Website" | "Direct Call";
  budgetMax: number;
  preferredArea: string;
  stage: "NEW" | "CONTACTED" | "QUALIFIED" | "VIEWING_BOOKED" | "NEGOTIATING" | "WON" | "LOST";
  assignedStaff: string;
  note: string;
  createdAt: string;
  bookingId?: string;
  convertedContractId?: string;
}

export interface RoommateProfile {
  id: string;
  nickname: string;
  city: string;
  preferredAreas: string[];
  budgetMax: number;
  moveInDate: string;
  schedule: "Dậy sớm" | "Linh hoạt" | "Làm việc muộn";
  cleanliness: "Rất gọn gàng" | "Gọn gàng" | "Thoải mái";
  cooking: boolean;
  smoking: boolean;
  petFriendly: boolean;
  wfh: boolean;
  bio: string;
  seekingType: "find_roommate" | "find_room";
  liked?: boolean;
  matched?: boolean;
}

export interface ServiceItem {
  id: string;
  category: string;
  providerName: string;
  title: string;
  priceFrom: number;
  priceUnit: string;
  areas: string[];
  description: string;
  verified: boolean;
}

export interface GuideArticle {
  id: string;
  slug: string;
  category: string;
  title: string;
  excerpt: string;
  content: string[];
  readMinutes: number;
  publishedAt: string;
  image: string;
}

export interface ReviewItem {
  id: string;
  listingId: string;
  authorName: string;
  type: "verified_tenant" | "after_viewing";
  rating: number;
  text: string;
  createdAt: string;
  isDemoData: true;
}

export interface AppNotification {
  id: string;
  organizationId?: string;
  recipientAccountId?: string;
  recipientTenantId?: string;
  title: string;
  body: string;
  type: "booking" | "invoice" | "maintenance" | "availability" | "contract" | "deposit" | "system";
  read: boolean;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  eventId?: string;
  actorId?: string;
  actor: string;
  role: string;
  organizationId?: string;
  action: string;
  entityType?: string;
  entityId?: string;
  target: string;
  previousValue?: string;
  newValue?: string;
  reason?: string;
  source?: "UI" | "SERVICE" | "SYSTEM" | "MIGRATION" | "API";
  timestamp: string;
}

export interface MasterDataItem {
  id: string;
  group: string;
  code: string;
  nameVi: string;
  nameEn: string;
  description: string;
  status: "ACTIVE" | "INACTIVE";
  sortOrder: number;
  effectiveDate: string;
  organizationId?: string; // undefined = global
  createdAt: string;
  updatedAt: string;
}

export interface AvailabilityConfig {
  confirmedMaxHours: number; // default 72
  expiringMaxHours: number; // default 168 (7 days)
}

export interface SubscriptionPlan {
  id: string;
  audience: "host" | "tenant";
  name: string;
  monthlyPrice: number;
  roomLimit: number | null;
  highlight?: boolean;
  features: string[];
}

export interface DemoAccount {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  roleLabel: string;
  organizationId?: string;
  tenantId?: string;
  ownerId?: string;
  brokerId?: string;
  agencyId?: string;
  providerId?: string;
  branchId?: string;
  assignedPropertyIds?: string[];
  defaultPath: string;
  description: string;
}

// ======================================================
// V1.2 ADVANCED PROPERTY MANAGEMENT & OPERATIONS MODELS
// ======================================================

export type CostScenario = "ECONOMY" | "STANDARD" | "HIGH_USAGE" | "CUSTOM";

export interface HouseholdProfile {
  occupants: number;
  numberOfMotorcycles: number;
  numberOfCars: number;
  numberOfElectricVehicles: number;
  estimatedElectricityKwh: number;
  estimatedWaterM3: number;
  expectedMoveInDate?: string;
  expectedRentalMonths: number;
  maximumMonthlyBudget: number | null;
  maximumPerPersonBudget: number | null;
  maximumMoveInBudget: number | null;
  selectedServices: string[];
  costScenario: CostScenario;
}

export type PropertyManagementType =
  | "self_owned"
  | "owned_operated"
  | "master_lease"
  | "third_party_managed"
  | "partnership";

export interface PropertyRecord {
  id: string;
  code: string;
  name: string;
  propertyType: string;
  organizationId: string;
  branchId?: string;
  managementType: PropertyManagementType;
  province: string;
  ward: string;
  addressDisplay: string;
  legacyAddress?: string;
  lat?: number;
  lng?: number;
  landArea?: number;
  constructionArea?: number;
  ownerName?: string;
  managerName?: string;
  managementStartDate?: string;
  managementEndDate?: string;
  description?: string;
  images: string[];
  status: "ACTIVE" | "PAUSED" | "ARCHIVED";
  createdAt: string;
}

export interface FloorRecord {
  id: string;
  code: string;
  name: string;
  buildingId: string;
  organizationId: string;
  floorType: "basement" | "ground" | "mezzanine" | "standard" | "rooftop" | "zone";
  sortOrder: number;
  floorArea?: number;
  description?: string;
  status: "ACTIVE" | "INACTIVE";
}

export interface RoomTypeTemplate {
  id: string;
  organizationId: string;
  code: string;
  name: string;
  defaultArea: number;
  defaultCapacity: number;
  defaultRent: number;
  defaultDeposit: number;
  defaultAmenities: string[];
  defaultFurniture: string[];
  description?: string;
  status: "ACTIVE" | "INACTIVE";
}

export type AssetStatus = "IN_STOCK" | "IN_USE" | "MAINTENANCE" | "DAMAGED" | "LOST" | "RETIRED";

export interface AssetRecord {
  id: string;
  code: string;
  name: string;
  category: string;
  brand?: string;
  model?: string;
  serialNumber?: string;
  supplier?: string;
  purchaseDate?: string;
  purchasePrice: number;
  warrantyEndDate?: string;
  usefulLifeMonths?: number;
  organizationId: string;
  propertyId?: string;
  buildingId?: string;
  floorId?: string;
  roomId?: string;
  condition: "NEW" | "GOOD" | "NORMAL" | "DAMAGED" | "MISSING";
  status: AssetStatus;
  notes?: string;
  repairHistory?: Array<{ id: string; date: string; description: string; cost: number; actor: string }>;
}

export interface StaffMember {
  id: string;
  employeeCode: string;
  organizationId: string;
  name: string;
  email: string;
  phoneMasked: string;
  position: string;
  role: UserRole;
  assignedPropertyIds?: string[];
  assignedBuildingIds?: string[];
  assignedFloorIds?: string[];
  startDate: string;
  status: "ACTIVE" | "INVITED" | "SUSPENDED" | "INACTIVE";
}

export type HandoverCondition = "NEW" | "GOOD" | "NORMAL" | "DAMAGED" | "MISSING" | "NOT_APPLICABLE";

export interface HandoverItem {
  category: string;
  label: string;
  condition: HandoverCondition;
  note?: string;
}

export interface HandoverRecord {
  id: string;
  code: string;
  organizationId: string;
  buildingId?: string;
  roomId: string;
  contractId: string;
  tenantId: string;
  type: "MOVE_IN" | "MOVE_OUT" | "TRANSFER" | "ASSET" | "KEY";
  date: string;
  staffName: string;
  elecReading?: number;
  waterReading?: number;
  keysCount: number;
  accessCardsCount: number;
  items: HandoverItem[];
  existingDamageNote?: string;
  notes?: string;
  hostConfirmed: boolean;
  tenantConfirmed: boolean;
  signatureLabel: "demo_simulated";
  createdAt: string;
}

export interface CashAccount {
  id: string;
  organizationId: string;
  name: string;
  type: "cash" | "bank";
  accountNumberMasked?: string;
  openingBalance: number;
}

export interface CashTransaction {
  id: string;
  voucherNumber: string;
  organizationId: string;
  buildingId?: string;
  accountId: string;
  toAccountId?: string; // For internal transfers
  type: "RECEIPT" | "PAYMENT" | "TRANSFER";
  category: string;
  amount: number;
  date: string;
  counterparty: string;
  paymentMethod: "cash" | "bank_transfer" | "qr_demo";
  referenceType?:
    | "INVOICE_PAYMENT"
    | "DEPOSIT_TX"
    | "EXPENSE"
    | "MANUAL"
    | "TRANSFER"
    | "COMMISSION"
    | "MASTER_LEASE"
    | "PAYABLE"
    | "OWNER_DEPOSIT";
  referenceId?: string;
  description: string;
  createdBy: string;
  approvedBy?: string;
  status: "CONFIRMED" | "PENDING" | "CANCELLED";
}

export interface DebtPromise {
  id: string;
  organizationId: string;
  invoiceId: string;
  tenantId: string;
  promisedDate: string;
  promisedAmount: number;
  note: string;
  reminderTemplate?: string;
  createdAt: string;
  createdBy: string;
  status: "OPEN" | "FULFILLED" | "BROKEN";
}

export interface PriceAdjustmentRecord {
  id: string;
  organizationId: string;
  roomId: string;
  roomCode: string;
  oldPrice: number;
  newPrice: number;
  effectiveDate: string;
  reason: string;
  source: "manual" | "bulk" | "renewal" | "room_type";
  approvedBy: string;
  createdAt: string;
}

export type QRCodeType =
  | "BUILDING"
  | "ROOM"
  | "TENANT_INVITE"
  | "CONTRACT"
  | "INVOICE"
  | "METER"
  | "ASSET"
  | "MAINTENANCE"
  | "BOOKING"
  | "HANDOVER"
  | "BROKER_REFERRAL"
  | "PRODUCT";

export interface QRCodeRecord {
  id: string;
  organizationId: string;
  type: QRCodeType;
  targetId: string;
  targetLabel: string;
  isPublic: boolean;
  codeToken: string;
  expiresAt?: string;
  revoked: boolean;
  createdAt: string;
}

export interface AppStateData extends V2AppStateExtensions, V28AppStateExtensions, V35AppStateExtensions {
  schemaVersion?: string;
  dataVersion?: number;
  revision?: number;
  seedVersion?: string;
  updatedAt?: string;
  lastPersistedAt?: string;
  migrationVersion?: string;
  migrationCompletedAt?: string;
  lastMigratedAt?: string;
  organizations: Organization[];
  organizationMemberships?: OrganizationMembership[];
  branches?: Branch[];
  properties?: PropertyRecord[];
  buildings: Building[];
  floors?: FloorRecord[];
  roomTypeTemplates?: RoomTypeTemplate[];
  beds?: Bed[];
  rooms: Room[];
  reservations?: RoomReservation[];
  occupancies?: OccupancyRecord[];
  listings: Listing[];
  tenants: Tenant[];
  tenantLinkRequests?: TenantLinkRequest[];
  contracts: Contract[];
  pricingRules?: PricingRule[];
  priceHistory?: PriceAdjustmentRecord[];
  meterReadings: MeterReading[];
  invoices: Invoice[];
  payments: PaymentRecord[];
  deposits: DepositRecord[];
  cashAccounts?: CashAccount[];
  cashTransactions?: CashTransaction[];
  expenses?: ExpenseRecord[];
  debtPromises?: DebtPromise[];
  assets?: AssetRecord[];
  staffMembers?: StaffMember[];
  handovers?: HandoverRecord[];
  qrCodes?: QRCodeRecord[];
  bookings: Booking[];
  maintenanceTickets: MaintenanceTicket[];
  leads: Lead[];
  roommates: RoommateProfile[];
  services: ServiceItem[];
  guides: GuideArticle[];
  reviews: ReviewItem[];
  notifications: AppNotification[];
  auditLogs: AuditLog[];
  masterDataItems?: MasterDataItem[];
  availabilityConfig?: AvailabilityConfig;
  favorites: string[];
  compareIds: string[];
  tourPlanIds: string[];
  savedSearches: Array<{ id: string; label: string; query: string; createdAt: string }>;
  activePlanByOrg: Record<string, string>;
  brandConfig: import("@/src/config/brand").BrandConfig;
  featureFlags: Record<import("@/src/config/featureFlags").FeatureFlagKey, boolean>;
  serviceOrders: Array<{ id: string; serviceId: string; title: string; customerName: string; scheduledDate: string; status: string; amount: number }>;
  sharedExpenses: Array<{ id: string; title: string; amount: number; paidBy: string; splitCount: number; date: string; settled: boolean }>;
  verificationRequests: Array<{ id: string; listingId: string; title: string; type: string; status: "PENDING" | "VERIFIED" | "REJECTED"; submittedAt: string }>;
  abuseReports: Array<{ id: string; listingId: string; reason: string; detail: string; status: "OPEN" | "RESOLVED"; createdAt: string }>;
  // ======================================================
  // V1.3.0 COLLECTIONS (Optional for backward compatibility)
  // ======================================================
  roomTransferOrders?: import("./v13").RoomTransferOrder[];
  depositTransfers?: import("./v13").DepositTransferRecord[];
  financialPostings?: import("./v13").FinancialPosting[];
  qrResolutionEvents?: import("./v13").QRResolutionEvent[];
  propertyOwners?: import("./v13").PropertyOwner[];
  ownershipShares?: import("./v13").PropertyOwnershipShare[];
  businessModels?: import("./v13").BusinessModelConfig[];
  masterLeases?: import("./v13").MasterLeaseContract[];
  subleasePermissions?: import("./v13").SubleasePermission[];
  ownerDeposits?: import("./v13").OwnerDepositRecord[];
  masterLeaseSchedules?: import("./v13").MasterLeasePaymentSchedule[];
  managementAgreements?: import("./v13").ManagementAgreement[];
  revenueSharingRules?: import("./v13").RevenueSharingRule[];
  propertyInvestments?: import("./v13").PropertyInvestment[];
  brokerAgencies?: import("./v13").BrokerAgency[];
  brokers?: import("./v13").BrokerProfile[];
  brokerAssignments?: import("./v13").BrokerListingAssignment[];
  brokerLeads?: import("./v13").BrokerLead[];
  leadRegistrations?: import("./v13").LeadRegistration[];
  brokerDeals?: import("./v13").BrokerDeal[];
  leadDisputes?: import("./v13").LeadDisputeCase[];
  commissionPolicies?: import("./v13").CommissionPolicy[];
  commissionEntitlements?: import("./v13").CommissionEntitlement[];
  commissionSettlements?: import("./v13").CommissionSettlement[];
  commissionDisputes?: import("./v13").CommissionDispute[];
  suppliers?: import("./v13").SupplierRecord[];
  payables?: import("./v13").PayableRecord[];
  recurringBills?: import("./v13").RecurringBillRule[];
  utilityMeterNodes?: import("./v13").UtilityMeterNode[];
  iotDevices?: import("./v13").IoTDeviceRecord[];
  accessGrants?: import("./v13").AccessGrantRecord[];
  vehicleRegistrations?: import("./v13").VehicleRegistrationRecord[];
  storeProducts?: import("./v13").StoreProductRecord[];
  containerLedgers?: import("./v13").ContainerLedgerRecord[];
  automationRules?: import("./v13").AutomationRuleFoundation[];
}

export * from "./v13";

