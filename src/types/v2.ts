// NESTRA PRO V2.0.0 — Extended Domain Types (Phases 0–10)
// Strictly additive: preserves 100% of V1.0–V1.3.0 domain types & data records.

import type { CommissionStatus } from "./v13";

// --- Phase 0: Commission Atomic Payments & Clawback Receivables ---
export interface CommissionPaymentRecord {
  id: string;
  requestId: string; // Stable client-generated idempotency key for retries
  organizationId: string;
  entitlementId: string;
  amount: number;
  method: "bank_transfer" | "cash" | "offset_demo" | "qr_demo";
  postingId?: string;
  paidBy: string;
  paidAt: string;
  note?: string;
  status: "COMPLETED" | "REVERSED";
}

export interface CommissionClawbackReceivable {
  id: string;
  organizationId: string;
  entitlementId: string;
  brokerId: string;
  reason: string;
  originalPaidAmount: number;
  recoveredAmount: number;
  remainingToRecover: number;
  adjustmentPostingId?: string;
  status: "OPEN" | "PARTIALLY_RECOVERED" | "RECOVERED" | "WAIVED";
  createdBy: string;
  createdAt: string;
  refundHistory: Array<{
    id: string;
    requestId: string;
    amount: number;
    refundedAt: string;
    recordedBy: string;
    note?: string;
  }>;
}

export interface CommissionWorkflowEvent {
  id: string;
  entitlementId: string;
  fromStatus: CommissionStatus;
  toStatus: CommissionStatus;
  actor: string;
  reason?: string;
  at: string;
}

// --- Phase 1.4: Owner Settlement Center ---
export type OwnerSettlementFormula =
  | "FIXED"
  | "PERCENT_REVENUE"
  | "PERCENT_PROFIT"
  | "MGMT_FIXED"
  | "MGMT_PERCENT_REVENUE"
  | "MIN_GUARANTEE"
  | "HYBRID";

export type OwnerSettlementStatus =
  | "DRAFT"
  | "CALCULATED"
  | "PENDING_APPROVAL"
  | "APPROVED"
  | "PARTIALLY_PAID"
  | "PAID"
  | "CLOSED"
  | "DISPUTED";

export interface OwnerSettlementRecord {
  id: string;
  settlementCode: string;
  organizationId: string;
  ownerId: string;
  propertyId: string;
  period: string; // YYYY-MM
  formula: OwnerSettlementFormula;
  basisType: "ACCRUED" | "COLLECTED";
  openingBalance: number;
  eligibleRevenue: number;
  eligibleExpenses: number;
  managementFee: number;
  adjustments: number;
  ownerEntitledAmount: number;
  paidAmount: number;
  remainingAmount: number;
  closingBalance: number;
  status: OwnerSettlementStatus;
  lockedSnapshot: boolean; // True once APPROVED or later — immutable!
  snapshotAt?: string;
  ownerConfirmedAt?: string;
  explanationRequest?: string;
  history: Array<{
    id: string;
    action: string;
    actor: string;
    note?: string;
    at: string;
  }>;
  createdAt: string;
}

// --- Phase 1.8: Simulator Pro Saved Scenarios ---
export interface SimulatorScenarioRecord {
  id: string;
  name: string;
  createdAt: string;
  totalRooms: number;
  avgRent: number;
  occupancyPercent: number;
  masterLeaseCost: number;
  operatingCost: number;
  variableCostPerRoom: number;
  initialInvestment: number;
  ownerDeposit: number;
  workingCapital: number;
  scenarioMode: "CONSERVATIVE" | "BASE" | "OPTIMISTIC";
}

// --- Phase 4: SaaS Subscription Engine & Platform Revenue ---
export type SaaSPlanTier = "FREE" | "STARTER" | "PROFESSIONAL" | "BUSINESS" | "ENTERPRISE";

export type SaaSSubscriptionStatus =
  | "TRIAL"
  | "ACTIVE"
  | "PAST_DUE"
  | "GRACE_PERIOD"
  | "SUSPENDED"
  | "CANCELLED"
  | "EXPIRED";

export interface SaaSPlanConfig {
  id: SaaSPlanTier;
  name: string;
  monthlyPriceDemo: number; // Clearly labeled illustrative/demo pricing
  annualPriceDemo: number;
  maxProperties: number;
  maxRooms: number;
  maxStaff: number;
  maxBranches: number;
  storageMB: number;
  monthlyAIQuota: number;
  advancedReports: boolean;
  apiAccess: boolean;
  whiteLabel: boolean;
  advancedAnalytics: boolean;
  description: string;
}

export interface OrgSubscriptionRecord {
  id: string;
  organizationId: string;
  planId: SaaSPlanTier;
  status: SaaSSubscriptionStatus;
  billingCycle: "MONTHLY" | "ANNUAL";
  startedAt: string;
  currentPeriodEnd: string;
  promoCode?: string;
  discountPercent?: number;
  aiCallsUsedThisMonth: number;
  paymentProvider: "SIMULATION"; // Explicit demo provider
  monthlyRecurringAmount: number;
  history: Array<{
    id: string;
    action: string;
    fromPlan?: SaaSPlanTier;
    toPlan?: SaaSPlanTier;
    amount: number;
    at: string;
    note?: string;
  }>;
}

export type PlatformRevenueSource =
  | "SUBSCRIPTION"
  | "LISTING_FEE"
  | "FEATURED_LISTING"
  | "SERVICE_FEE"
  | "REFERRAL_FEE"
  | "TRANSACTION_FEE"
  | "API_FEE"
  | "WHITE_LABEL_FEE";

export interface PlatformRevenueEntry {
  id: string;
  organizationId: string;
  source: PlatformRevenueSource;
  amount: number;
  period: string; // YYYY-MM
  referenceCode: string;
  isDemoSimulated: true;
  createdAt: string;
}

// --- Phase 5: Enterprise Management ---
export interface CompanyEntity {
  id: string;
  groupId: string;
  code: string;
  name: string;
  organizationId: string;
  taxCodeMasked?: string;
  currency: "VND";
  status: "ACTIVE" | "INACTIVE";
}

export interface InterCompanyTransaction {
  id: string;
  groupId: string;
  fromCompanyId: string;
  toCompanyId: string;
  period: string;
  amount: number;
  description: string;
  reconciled: boolean;
  eliminatedInConsolidation: boolean;
}

export interface EmployeeRecord {
  id: string;
  organizationId: string;
  branchId?: string;
  department: string;
  team?: string;
  fullName: string;
  title: string;
  assignedPropertyIds: string[];
  shift: string;
  kpiScore: number; // 0..100
  bonusAmount: number;
  status: "ACTIVE" | "ON_LEAVE" | "INACTIVE";
}

export type ApprovalEntityType =
  | "EXPENSE"
  | "DEPOSIT_REFUND"
  | "RENT_DISCOUNT"
  | "INVOICE_ADJUSTMENT"
  | "OWNER_PAYOUT"
  | "COMMISSION_PAYOUT"
  | "CONTRACT"
  | "PROCUREMENT"
  | "MAINTENANCE";

export interface ApprovalWorkflowRequest {
  id: string;
  code: string;
  organizationId: string;
  entityType: ApprovalEntityType;
  entityId: string;
  title: string;
  amount: number;
  requestedBy: string;
  requiredLevel: 1 | 2 | 3;
  currentLevel: number;
  requireSeparationOfDuties: boolean; // Blocks self-approval!
  approvals: Array<{
    level: number;
    actor: string;
    decision: "APPROVED" | "REJECTED";
    note?: string;
    at: string;
  }>;
  status: "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";
  createdAt: string;
}

export interface TaskWorkItem {
  id: string;
  organizationId: string;
  title: string;
  assigneeName: string;
  priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  status: "TODO" | "IN_PROGRESS" | "REVIEW" | "DONE";
  dueDate: string;
  recurring?: "NONE" | "WEEKLY" | "MONTHLY";
  dependsOnTaskId?: string;
  comments: Array<{ actor: string; text: string; at: string }>;
  createdAt: string;
}

export interface ManagedDocumentRecord {
  id: string;
  organizationId: string;
  entityType: "PROPERTY" | "CONTRACT" | "OWNER" | "TENANT" | "EMPLOYEE";
  entityId: string;
  title: string;
  version: number;
  visibility: "PRIVATE" | "INTERNAL" | "OWNER_SHARED";
  expiresAt?: string;
  uploadedBy: string;
  updatedAt: string;
  accessLog: Array<{ actor: string; action: string; at: string }>;
}

// --- Phase 6: Connected Service Ecosystem & Resident Community ---
export type ServiceBookingStatus =
  | "REQUESTED"
  | "QUOTED"
  | "ACCEPTED"
  | "SCHEDULED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CONFIRMED"
  | "CANCELLED"
  | "DISPUTED";

export interface ServiceBookingRecord {
  id: string;
  bookingCode: string;
  organizationId: string;
  providerId: string;
  serviceId: string;
  serviceName: string;
  category: string;
  requesterType: "TENANT" | "HOST" | "PUBLIC";
  requesterName: string;
  roomId?: string;
  assignedStaffName?: string;
  scheduledDate: string; // YYYY-MM-DD
  scheduledSlot: string; // e.g., "09:00-11:00"
  basePrice: number;
  surcharge: number;
  totalAmount: number;
  platformFeeAmount: number;
  partnerPayoutAmount: number;
  referralCommissionAmount: number;
  status: ServiceBookingStatus;
  rating?: number;
  reviewText?: string;
  createdAt: string;
}

export interface ResidentCommunityPost {
  id: string;
  organizationId: string;
  buildingId: string;
  type: "NOTICE" | "SURVEY" | "MAINTENANCE_NOTICE" | "AMENITY_BOOKING" | "INCIDENT";
  title: string;
  content: string;
  authorName: string;
  createdAt: string;
  votesYes?: number;
  votesNo?: number;
}

export interface TenantVisitorRecord {
  id: string;
  organizationId: string;
  buildingId: string;
  roomId: string;
  tenantId: string;
  visitorName: string;
  visitDate: string;
  purpose: string;
  status: "REGISTERED" | "CHECKED_IN" | "CHECKED_OUT";
}

export interface ReferralProgramRecord {
  id: string;
  organizationId: string;
  referralCode: string;
  referrerType: "TENANT" | "BROKER" | "PARTNER" | "OWNER";
  referrerName: string;
  referredName: string;
  rewardPointsDemo: number;
  status: "PENDING" | "VERIFIED" | "REWARDED_DEMO" | "DUPLICATE_REJECTED";
  createdAt: string;
}

// --- Phase 7: Webhook Delivery Log & Smart Alerts ---
export interface WebhookDeliveryLog {
  id: string;
  organizationId: string;
  eventType: string;
  targetUrl: string;
  idempotencyKey: string;
  attempt: number;
  status: "LOCAL_DRY_RUN" | "SKIPPED_NOT_CONFIGURED" | "FAILED";
  message: string;
  createdAt: string;
}

export interface SmartAlertItem {
  id: string;
  category:
    | "LONG_VACANCY"
    | "OVERDUE_DEBT"
    | "EXPIRING_CONTRACT"
    | "MASTER_LEASE_DUE"
    | "CASH_SHORTFALL"
    | "LOSS_MAKING_PROPERTY"
    | "UTILITY_ANOMALY"
    | "OVERDUE_MAINTENANCE"
    | "PENDING_COMMISSION"
    | "LOW_OCCUPANCY";
  severity: "INFO" | "WARNING" | "CRITICAL";
  title: string;
  cause: string;
  metricValue: string;
  recommendedAction: string;
  ownerRole: string;
  dueDate: string;
  drilldownPath: string;
}

export interface SupportTicketRecord {
  id: string;
  organizationId: string;
  subject: string;
  priority: "LOW" | "MEDIUM" | "HIGH";
  status: "OPEN" | "IN_PROGRESS" | "RESOLVED";
  createdBy: string;
  createdAt: string;
}

export interface V2AppStateExtensions {
  commissionPayments?: CommissionPaymentRecord[];
  commissionClawbacks?: CommissionClawbackReceivable[];
  commissionWorkflowEvents?: CommissionWorkflowEvent[];
  ownerSettlements?: OwnerSettlementRecord[];
  companies?: CompanyEntity[];
  interCompanyTransactions?: InterCompanyTransaction[];
  employees?: EmployeeRecord[];
  approvalRequests?: ApprovalWorkflowRequest[];
  tasks?: TaskWorkItem[];
  managedDocuments?: ManagedDocumentRecord[];
  subscriptions?: OrgSubscriptionRecord[];
  platformRevenues?: PlatformRevenueEntry[];
  serviceBookings?: ServiceBookingRecord[];
  communityPosts?: ResidentCommunityPost[];
  visitorRegistrations?: TenantVisitorRecord[];
  referrals?: ReferralProgramRecord[];
  webhookLogs?: WebhookDeliveryLog[];
  supportTickets?: SupportTicketRecord[];
  savedSimScenarios?: SimulatorScenarioRecord[];
  masterDemoV2Loaded?: boolean;
}
