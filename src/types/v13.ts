// NESTRA PRO V1.3.0 — Domain Types
// Groups A–F: Room Transfer Orders, Deposit Carry Forward, Financial Posting,
// Rental Business / Master Lease / Owner Portal, Broker Network, Commission Engine,
// Accounts Payable / Recurring Bills / Cash Flow / Profitability / Utility Reconciliation,
// and Future Module Foundations (Smart Access, Camera, Parking, IoT, NESTRA MART, Containers, Automation).

// --- A01: Future Room Transfer ---
export type RoomTransferStatus =
  | "DRAFT"
  | "PENDING_APPROVAL"
  | "APPROVED"
  | "SCHEDULED"
  | "READY"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CANCELLED"
  | "REJECTED";

export interface RoomTransferOrder {
  id: string;
  transferCode: string;
  organizationId: string;
  tenantId: string;
  sourceRoomId: string;
  destinationRoomId: string;
  sourceBedId?: string;
  destinationBedId?: string;
  sourceContractId: string;
  destinationContractId?: string;
  reservationId?: string;
  requestedAt: string;
  scheduledTransferDate: string;
  actualTransferDate?: string;
  oldRent: number;
  newRent: number;
  oldDepositBalance: number;
  newDepositRequirement: number;
  requiredAdditionalDeposit: number;
  excessDepositToResolve: number;
  status: RoomTransferStatus;
  reason: string;
  createdBy: string;
  approvedBy?: string;
  completedBy?: string;
  cancelledBy?: string;
  createdAt: string;
  updatedAt: string;
}

// --- A02: Deposit Carry Forward ---
export type DepositTransferType =
  | "TRANSFER_OUT"
  | "TRANSFER_IN"
  | "ADDITIONAL_RECEIPT"
  | "PARTIAL_REFUND"
  | "AUTHORIZED_DEDUCTION"
  | "REVERSAL";

export interface DepositTransferRecord {
  id: string;
  transferReferenceId: string;
  organizationId: string;
  sourceDepositId: string;
  destinationDepositId: string;
  sourceContractId: string;
  destinationContractId: string;
  type: DepositTransferType;
  amount: number;
  beforeSourceBalance: number;
  afterSourceBalance: number;
  beforeDestBalance: number;
  afterDestBalance: number;
  reason: string;
  performedBy: string;
  createdAt: string;
}

// --- A03 & E05: Financial Posting Engine ---
export type FinancialTransactionType =
  | "RENT_RECEIPT"
  | "UTILITY_RECEIPT"
  | "SERVICE_RECEIPT"
  | "PRODUCT_RECEIPT"
  | "TENANT_DEPOSIT_RECEIPT"
  | "TENANT_DEPOSIT_REFUND"
  | "OWNER_DEPOSIT_PAYMENT"
  | "OWNER_DEPOSIT_RECOVERY"
  | "MASTER_LEASE_PAYMENT"
  | "COMMISSION_PAYMENT"
  | "SUPPLIER_PAYMENT"
  | "OPERATING_EXPENSE"
  | "ASSET_PURCHASE"
  | "REFUND"
  | "INTERNAL_TRANSFER"
  | "REVERSAL";

export interface FinancialPostingLine {
  accountCode: string; // e.g., CASH, BANK, RENTAL_REVENUE, DEPOSIT_LIABILITY, AP_COMMISSION
  accountName: string;
  debit: number;
  credit: number;
  memo?: string;
}

export interface FinancialPosting {
  id: string;
  transactionId: string;
  organizationId: string;
  propertyId?: string;
  buildingId?: string;
  roomId?: string;
  type: FinancialTransactionType;
  sourceModule: string;
  sourceEntity: string;
  sourceId: string;
  referenceCode: string;
  amount: number;
  currency: "VND";
  cashAccountId?: string;
  transactionDate: string;
  accountingPeriod: string; // YYYY-MM
  status: "POSTED" | "REVERSED";
  reversedByPostingId?: string;
  reversalOfPostingId?: string;
  idempotencyKey: string;
  lines: FinancialPostingLine[];
  approvedBy?: string;
  createdBy: string;
  createdAt: string;
  note?: string;
}

// --- A04: QR Resolution Event ---
export interface QRResolutionEvent {
  id: string;
  qrId: string;
  codeToken: string;
  organizationId: string;
  outcome: "RESOLVED" | "DENIED_AUTH" | "DENIED_EXPIRED" | "DENIED_REVOKED" | "NOT_FOUND";
  actorId?: string;
  scannedAt: string;
  sourcePath: string;
}

// --- B01–B03: Business Models & Property Owners ---
export type BusinessModelType =
  | "SELF_OWNED"
  | "MASTER_LEASE"
  | "SUBLEASE_OPERATOR"
  | "MANAGEMENT_SERVICE"
  | "REVENUE_SHARING"
  | "HYBRID";

export type OwnerType =
  | "INDIVIDUAL"
  | "COMPANY"
  | "CO_OWNERSHIP"
  | "AUTHORIZED_REPRESENTATIVE";

export interface PropertyOwner {
  id: string;
  ownerCode: string;
  organizationId: string;
  accountId?: string;
  name: string;
  ownerType: OwnerType;
  phone: string;
  email: string;
  preferredChannel: "phone" | "zalo" | "email" | "portal";
  paymentAccountRef?: string; // Masked ref only
  authorizedRepresentative?: string;
  status: "ACTIVE" | "INACTIVE";
  notes?: string;
  createdAt: string;
}

export interface PropertyOwnershipShare {
  id: string;
  organizationId: string;
  propertyId: string;
  ownerId: string;
  ownershipPercent: number; // 0..100
  payoutPercent: number; // 0..100
  effectiveFrom: string;
  effectiveTo?: string;
}

export interface BusinessModelConfig {
  id: string;
  organizationId: string;
  propertyId: string;
  ownerId: string;
  businessModel: BusinessModelType;
  effectiveFrom: string;
  effectiveTo?: string;
  masterLeaseId?: string;
  revenueOwner: "OWNER" | "OPERATOR" | "SHARED";
  operatingCostResponsibility: "OWNER" | "OPERATOR" | "SHARED";
  utilityResponsibility: "OWNER" | "OPERATOR" | "TENANT";
  maintenanceResponsibility: "OWNER" | "OPERATOR" | "SHARED";
  depositHolder: "OWNER" | "OPERATOR";
  commissionPayer: "OWNER" | "OPERATOR" | "SHARED";
  reportingPermission: "FULL" | "SUMMARY" | "OWNER_STATEMENT_ONLY";
}

// --- B04–B07: Master Leases, Sublease Rights & Owner Deposits ---
export type MasterLeaseStatus =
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

export type MasterPaymentFrequency =
  | "MONTHLY"
  | "BIMONTHLY"
  | "QUARTERLY"
  | "SEMI_ANNUAL"
  | "ANNUAL";

export interface MasterLeaseEscalation {
  afterMonths: number;
  type: "PERCENT" | "FIXED";
  value: number; // e.g., 5 for 5% or 2_000_000 for fixed
}

export interface MasterLeaseContract {
  id: string;
  contractNumber: string;
  organizationId: string;
  ownerId: string;
  propertyId: string;
  coveredBuildingIds: string[];
  contractDate: string;
  startDate: string;
  endDate: string;
  handoverDate?: string;
  baseMonthlyRent: number;
  paymentFrequency: MasterPaymentFrequency;
  paymentDueDay: number;
  requiredDeposit: number;
  depositPaid: number;
  rentFreeMonths: number;
  renovationMonths?: number;
  escalation?: MasterLeaseEscalation;
  subleaseAllowed: boolean;
  renovationPermission?: boolean;
  maintenanceResponsibility: "OWNER" | "OPERATOR" | "SHARED";
  utilityResponsibility: "OWNER" | "OPERATOR" | "SHARED";
  earlyTerminationTerms?: string;
  status: MasterLeaseStatus;
  notes?: string;
}

export type SubleaseRightStatus =
  | "NOT_CONFIGURED"
  | "PENDING_REVIEW"
  | "AUTHORIZED"
  | "RESTRICTED"
  | "EXPIRED"
  | "REVOKED";

export interface SubleasePermission {
  id: string;
  organizationId: string;
  masterLeaseId: string;
  ownerId: string;
  propertyId: string;
  subleaseAllowed: boolean;
  allowedRentalTypes: string[];
  effectiveFrom: string;
  effectiveTo: string;
  maxCapacityUnits: number;
  supportingDocRef?: string;
  approvalDate?: string;
  status: SubleaseRightStatus;
  notes?: string;
}

export interface OwnerDepositTransaction {
  id: string;
  ownerDepositId: string;
  type: "PAYMENT" | "ADDITIONAL_PAYMENT" | "RECOVERY" | "DEDUCTION" | "TRANSFER" | "ADJUSTMENT" | "REVERSAL";
  amount: number;
  reason: string;
  referenceCode: string;
  performedBy: string;
  createdAt: string;
}

export interface OwnerDepositRecord {
  id: string;
  organizationId: string;
  ownerId: string;
  masterLeaseId: string;
  propertyId: string;
  requiredAmount: number;
  paidAmount: number;
  refundedAmount: number;
  deductedAmount: number;
  expectedRefundDate?: string;
  status: "PENDING" | "PARTIALLY_PAID" | "PAID" | "RECOVERING" | "RECOVERED" | "DISPUTED";
  transactions: OwnerDepositTransaction[];
}

export type MasterScheduleStatus =
  | "UPCOMING"
  | "DUE_SOON"
  | "DUE_TODAY"
  | "PARTIALLY_PAID"
  | "PAID"
  | "OVERDUE"
  | "DISPUTED"
  | "CANCELLED";

export interface MasterLeasePaymentSchedule {
  id: string;
  masterLeaseId: string;
  organizationId: string;
  ownerId: string;
  propertyId: string;
  periodStart: string;
  periodEnd: string;
  dueDate: string;
  baseRent: number;
  escalationAdjustment: number;
  rentFreeAdjustment: number;
  otherCharges: number;
  totalPayable: number;
  paidAmount: number;
  remainingAmount: number;
  status: MasterScheduleStatus;
}

// --- B08–B10: Management Agreements, Revenue Sharing & Investments ---
export type ManagementFeeMethod =
  | "FIXED_MANAGEMENT_FEE"
  | "PERCENTAGE_OF_REVENUE"
  | "PERCENTAGE_OF_COLLECTIONS"
  | "PER_OCCUPIED_ROOM"
  | "PER_PROPERTY"
  | "HYBRID";

export interface ManagementAgreement {
  id: string;
  code: string;
  organizationId: string;
  ownerId: string;
  propertyId: string;
  feeMethod: ManagementFeeMethod;
  fixedFeeAmount?: number;
  percentageRate?: number;
  perRoomFee?: number;
  expenseApprovalLimit: number;
  reportingCycle: "MONTHLY" | "QUARTERLY";
  effectiveFrom: string;
  effectiveTo: string;
  status: "ACTIVE" | "EXPIRED" | "CANCELLED";
}

export type RevenueShareMethod =
  | "GROSS_RENTAL_REVENUE"
  | "NET_COLLECTED_REVENUE"
  | "OPERATING_PROFIT"
  | "FIXED_MIN_GUARANTEE"
  | "FIXED_PLUS_VARIABLE"
  | "TIERED";

export interface RevenueSharingRule {
  id: string;
  organizationId: string;
  propertyId: string;
  ownerId: string;
  method: RevenueShareMethod;
  ownerSharePercent: number;
  operatorSharePercent: number;
  minimumGuarantee?: number;
  deductEligibleExpenses: boolean;
  settlementPeriod: "MONTHLY" | "QUARTERLY";
  effectiveFrom: string;
  status: "ACTIVE" | "INACTIVE";
}

export interface PropertyInvestment {
  id: string;
  investmentCode: string;
  organizationId: string;
  propertyId: string;
  buildingId?: string;
  roomId?: string;
  category:
    | "renovation"
    | "construction"
    | "painting"
    | "furniture"
    | "appliances"
    | "smart_lock"
    | "camera"
    | "utilities_infra"
    | "opening_cost"
    | "other";
  title: string;
  budgetAmount: number;
  actualCost: number;
  supplierName: string;
  purchaseDate: string;
  inServiceDate?: string;
  usefulLifeMonths: number;
  fundingSource: "OWN_CAPITAL" | "OWNER_FUND" | "FINANCING" | "MIXED";
  approvalStatus: "DRAFT" | "PENDING" | "APPROVED" | "REJECTED";
  linkedAssetId?: string;
}

// --- C01–C12: Broker Network & Agencies ---
export type BrokerType =
  | "INDEPENDENT_BROKER"
  | "AGENCY_OWNER"
  | "AGENCY_MANAGER"
  | "AGENCY_AGENT"
  | "INTERNAL_SALES"
  | "REFERRAL_PARTNER";

export interface BrokerAgency {
  id: string;
  code: string;
  name: string;
  ownerBrokerId?: string;
  branchName?: string;
  teamName?: string;
  workingAreas: string[];
  monthlyTargetDeals: number;
  status: "ACTIVE" | "INACTIVE";
  createdAt: string;
}

export interface BrokerProfile {
  id: string;
  brokerCode: string;
  accountId?: string;
  fullName: string;
  brokerType: BrokerType;
  agencyId?: string;
  teamName?: string;
  phone: string;
  email: string;
  workingAreas: string[];
  specialization: string[];
  referralCode: string;
  verificationStatus: "PENDING" | "VERIFIED" | "REJECTED";
  status: "PENDING" | "ACTIVE" | "SUSPENDED" | "INACTIVE" | "TERMINATED";
  joinedDate: string;
}

export interface BrokerListingAssignment {
  id: string;
  organizationId: string;
  propertyId?: string;
  buildingId: string;
  roomId: string;
  listingId?: string;
  brokerId?: string; // undefined = open to all active brokers
  agencyId?: string;
  commissionPolicyId: string;
  startDate: string;
  endDate?: string;
  exclusivity: "OPEN" | "EXCLUSIVE_BROKER" | "EXCLUSIVE_AGENCY";
  bonusAmount?: number;
  status: "ACTIVE" | "PAUSED" | "REVOKED";
}

export type BrokerLeadStatus =
  | "NEW"
  | "REGISTERED"
  | "CONTACTED"
  | "QUALIFIED"
  | "MATCHED"
  | "VIEWING_BOOKED"
  | "VIEWED"
  | "NEGOTIATING"
  | "DEPOSIT_PENDING"
  | "DEPOSIT_RECEIVED"
  | "CONTRACT_PENDING"
  | "SIGNED"
  | "MOVED_IN"
  | "WON"
  | "LOST"
  | "CANCELLED";

export interface BrokerLead {
  id: string;
  leadCode: string;
  organizationId: string;
  brokerId: string;
  agencyId?: string;
  customerName: string;
  contactMasked: string;
  contactHash: string; // Used for PII-safe duplicate detection
  consentGranted: boolean;
  preferredArea: string;
  budgetMax: number;
  targetMoveInDate?: string;
  occupants: number;
  vehicles: number;
  source: "referral" | "marketplace" | "walk_in" | "social" | "direct_contact";
  notes?: string;
  status: BrokerLeadStatus;
  createdAt: string;
  updatedAt: string;
}

export interface LeadRegistration {
  id: string;
  organizationId: string;
  leadId: string;
  brokerId: string;
  propertyId?: string;
  roomId?: string;
  customerHash: string;
  registeredAt: string;
  protectionHours: number; // 24, 48, 72, 168, 360, 720
  protectionExpiresAt: string;
  status: "ACTIVE" | "EXPIRED" | "RELEASED" | "DISPUTED";
  evidenceNote?: string;
}

export interface BrokerDeal {
  id: string;
  dealNumber: string;
  organizationId: string;
  brokerId: string;
  agencyId?: string;
  leadId: string;
  propertyId?: string;
  buildingId: string;
  roomId: string;
  tenantId?: string;
  contractId?: string;
  bookingId?: string;
  monthlyRent: number;
  rentalTermMonths: number;
  depositRequired: number;
  depositReceived: number;
  commissionPolicyId?: string;
  estimatedCommission: number;
  eligibleCommission: number;
  approvedCommission: number;
  paidCommission: number;
  stage:
    | "LEAD_REGISTERED"
    | "VIEWING_CONFIRMED"
    | "NEGOTIATION"
    | "DEPOSIT"
    | "CONTRACT_SIGNED"
    | "MOVED_IN"
    | "COMMISSION_ELIGIBLE"
    | "SETTLED"
    | "PAID"
    | "CANCELLED";
  createdAt: string;
}

export interface LeadDisputeCase {
  id: string;
  organizationId: string;
  leadRegistrationId: string;
  claimantBrokerId: string;
  respondentBrokerId: string;
  reason: string;
  status: "OPEN" | "UNDER_REVIEW" | "WAITING_EVIDENCE" | "RESOLVED" | "REJECTED" | "CLOSED";
  resolutionNote?: string;
  createdAt: string;
}

// --- A05 & D01–D12: Commission Engine ---
export type CommissionType =
  | "RENTAL_COMMISSION"
  | "SERVICE_COMMISSION"
  | "PRODUCT_COMMISSION";

export type CommissionMethod =
  | "FIXED_AMOUNT"
  | "FIRST_MONTH_PERCENTAGE"
  | "MONTHLY_RENT_MULTIPLIER"
  | "CONTRACT_VALUE_PERCENTAGE"
  | "RENTAL_TERM_TIER"
  | "DEAL_COUNT_TIER"
  | "ROOM_TYPE_RULE"
  | "VACANCY_BONUS"
  | "RENEWAL_COMMISSION"
  | "REFERRAL_FEE"
  | "HYBRID";

export type CommissionStatus =
  | "ESTIMATED"
  | "PENDING_ELIGIBILITY"
  | "ELIGIBLE"
  | "PENDING_APPROVAL"
  | "APPROVED"
  | "PAYABLE"
  | "PARTIALLY_PAID"
  | "PAID"
  | "DISPUTED"
  | "ADJUSTED"
  | "REVERSED"
  | "CANCELLED";

export interface CommissionTierRule {
  min: number;
  max: number | null; // null = infinity
  rateType: "PERCENT" | "FIXED";
  value: number;
}

export interface CommissionPolicy {
  id: string;
  code: string;
  name: string;
  organizationId: string;
  commissionType: CommissionType;
  scope:
    | "DEAL"
    | "ROOM"
    | "BROKER"
    | "AGENCY"
    | "ROOM_TYPE"
    | "BUILDING"
    | "PROPERTY"
    | "ORG_DEFAULT";
  targetId?: string;
  method: CommissionMethod;
  fixedAmount?: number;
  percentage?: number; // e.g., 50 for 50% of first month rent (or 12 for 12% service demo policy)
  multiplier?: number;
  minAmount?: number;
  maxAmount?: number;
  termTiers?: CommissionTierRule[];
  volumeTiers?: CommissionTierRule[];
  vacancyBonus30?: number;
  vacancyBonus60?: number;
  stackVacancyBonus?: boolean;
  eligibilityEvents: Array<
    "CONTRACT_SIGNED" | "DEPOSIT_CONFIRMED" | "FIRST_RENT_COLLECTED" | "MOVED_IN" | "WAITING_COMPLETED"
  >;
  waitingDays: number;
  effectiveFrom: string;
  effectiveTo?: string;
  priority: number;
  status: "ACTIVE" | "INACTIVE";
  version: number;
}

export interface CommissionSplitItem {
  recipientId: string;
  recipientName: string;
  recipientRole: "AGENCY" | "TEAM_LEADER" | "BROKER" | "REFERRER";
  percent: number;
  amount: number;
}

export interface CommissionEntitlement {
  id: string;
  organizationId: string;
  dealId?: string;
  sourceEntityId: string; // contractId, serviceOrderId, or storeOrderId
  commissionType: CommissionType;
  brokerId: string;
  agencyId?: string;
  roomId?: string;
  policySnapshot: {
    policyId: string;
    code: string;
    name: string;
    version: number;
    method: CommissionMethod;
  };
  calculationBase: number;
  baseCommission: number;
  bonusAmount: number;
  adjustmentAmount: number;
  grossAmount: number;
  paidAmount: number;
  remainingAmount: number;
  splits: CommissionSplitItem[];
  explanation: string;
  status: CommissionStatus;
  payableId?: string;
  disputeId?: string;
  createdAt: string;
  approvedBy?: string;
}

export interface CommissionSettlement {
  id: string;
  settlementCode: string;
  organizationId: string;
  brokerId?: string;
  agencyId?: string;
  periodLabel: string;
  entitlementIds: string[];
  totalAmount: number;
  paidAmount: number;
  status: "DRAFT" | "UNDER_REVIEW" | "APPROVED" | "PARTIALLY_PAID" | "PAID" | "CANCELLED";
  createdAt: string;
  approvedBy?: string;
}

export interface CommissionDispute {
  id: string;
  organizationId: string;
  entitlementId: string;
  raisedBy: string;
  reason: string;
  status: "OPEN" | "UNDER_REVIEW" | "WAITING_EVIDENCE" | "RESOLVED" | "REJECTED" | "CLOSED";
  resolutionNote?: string;
  createdAt: string;
}

// --- E01–E04: Accounts Payable & Recurring Bills ---
export type PayableStatus =
  | "DRAFT"
  | "PENDING_APPROVAL"
  | "APPROVED"
  | "UPCOMING"
  | "DUE_SOON"
  | "DUE_TODAY"
  | "PARTIALLY_PAID"
  | "PAID"
  | "OVERDUE"
  | "DISPUTED"
  | "CANCELLED";

export interface SupplierRecord {
  id: string;
  organizationId: string;
  code: string;
  name: string;
  category: string;
  phone: string;
  email?: string;
  status: "ACTIVE" | "INACTIVE";
}

export interface PayableRecord {
  id: string;
  payableCode: string;
  organizationId: string;
  propertyId?: string;
  buildingId?: string;
  counterpartyName: string;
  supplierId?: string;
  sourceType: "MASTER_LEASE" | "COMMISSION" | "RECURRING_BILL" | "MAINTENANCE" | "SUPPLIER" | "ASSET" | "OTHER";
  sourceId?: string;
  category: string;
  invoiceDate: string;
  dueDate: string;
  totalAmount: number;
  paidAmount: number;
  remainingAmount: number;
  status: PayableStatus;
  note?: string;
}

export type RecurringCycle =
  | "DAILY"
  | "WEEKLY"
  | "MONTHLY"
  | "BIMONTHLY"
  | "QUARTERLY"
  | "SEMI_ANNUAL"
  | "ANNUAL";

export interface RecurringBillRule {
  id: string;
  organizationId: string;
  propertyId?: string;
  buildingId?: string;
  supplierId?: string;
  name: string;
  category: string;
  amountType: "FIXED" | "VARIABLE" | "METER_BASED" | "CONTRACT_BASED" | "MANUAL_CONFIRMATION";
  fixedAmount: number;
  estimatedAmount: number;
  billingCycle: RecurringCycle;
  dueDay: number; // 1..31 handled safely across 28/29/30/31-day months
  startDate: string;
  endDate?: string;
  nextDueDate: string;
  status: "ACTIVE" | "PAUSED";
}

// --- E10: Utility Reconciliation ---
export interface UtilityMeterNode {
  id: string;
  organizationId: string;
  buildingId: string;
  period: string; // YYYY-MM
  type: "electricity" | "water";
  level: "MAIN" | "COMMON" | "SUB_INTERMEDIATE" | "ROOM";
  roomId?: string;
  label: string;
  consumption: number;
}

// --- F01–F10: Future Module Foundation Interfaces (Safe Demo / Architecture Ready) ---
export interface IoTDeviceRecord {
  id: string;
  organizationId: string;
  buildingId: string;
  roomId?: string;
  deviceCode: string;
  name: string;
  category: "SMART_LOCK" | "GATEWAY" | "RFID_READER" | "KEYPAD" | "ELEVATOR_ACCESS" | "PARKING_BARRIER" | "CAMERA" | "SMART_METER";
  zone: "MAIN_GATE" | "BUILDING" | "FLOOR" | "ROOM" | "PARKING" | "COMMON_AREA" | "TECHNICAL";
  manufacturer: string;
  model: string;
  status: "ONLINE" | "OFFLINE" | "MAINTENANCE" | "NOT_CONFIGURED" | "DEMO";
  lastSeenAt?: string;
}

export interface AccessGrantRecord {
  id: string;
  organizationId: string;
  deviceId: string;
  subjectType: "TENANT" | "STAFF" | "VISITOR";
  subjectId: string;
  credentialRef: string; // Opaque device reference — NEVER raw biometrics
  validFrom: string;
  validTo?: string;
  status: "PENDING_ENROLLMENT" | "ACTIVE" | "EXPIRED" | "REVOKED" | "LOST_CREDENTIAL";
}

export interface VehicleRegistrationRecord {
  id: string;
  organizationId: string;
  buildingId: string;
  roomId: string;
  tenantId: string;
  vehicleType: "MOTORBIKE" | "CAR" | "BICYCLE" | "EV_BIKE";
  plateMasked: string;
  parkingSlotCode?: string;
  monthlyFee: number;
  status: "ACTIVE" | "EXPIRED" | "CANCELLED";
}

export interface StoreProductRecord {
  id: string;
  organizationId: string;
  warehouseId?: string;
  sku: string;
  barcode?: string;
  name: string;
  category: string;
  unit: string;
  unitConversionNote?: string;
  costPrice: number;
  salePrice: number;
  stockQty: number;
  minStockQty?: number;
  supplierId?: string;
  batchCode?: string;
  expiryDate?: string;
  locationNote?: string;
  imageUrl?: string;
  status?: "ACTIVE" | "INACTIVE";
  isReturnableContainer?: boolean;
  containerType?: import("./v35").ReusableContainerType;
  depositAmount?: number;
}

export interface ContainerLedgerRecord {
  id: string;
  organizationId: string;
  roomId: string;
  tenantId?: string;
  containerType: import("./v35").ReusableContainerType;
  deliveredCount: number;
  returnedCount: number;
  depositHeld: number;
  updatedAt: string;
}

export interface AutomationRuleFoundation {
  id: string;
  organizationId: string;
  trigger:
    | "master_lease.expiring"
    | "master_lease.payment_due"
    | "broker.lead_duplicate"
    | "commission.eligible"
    | "payable.overdue"
    | "utility.reconciliation_alert"
    | "cashflow.shortfall"
    | "inventory.low_stock"
    | "container.outstanding";
  action: "CREATE_NOTIFICATION" | "CREATE_TASK" | "CREATE_DRAFT_PAYABLE" | "SUGGEST_REVIEW";
  enabled: boolean;
  requiresApproval: boolean;
}
