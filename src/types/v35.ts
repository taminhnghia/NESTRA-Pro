// NESTRA PRO V2.7–V3.5 — Unified Rental Business Platform Additive Types (MEGA RELEASE 03)
// Strictly additive — preserves 100% of V1.0–V2.6 records & schemas.

export type ReusableContainerType = "WATER_19L" | "WATER_20L" | "GAS_CYLINDER" | "CRATE" | "LOANED_ASSET";

// --- V3.0: NESTRA Connect (Demand <-> Supply Integration Contracts) ---
export type ConnectChannelStatus = "MOCK_LOCAL" | "NOT_CONFIGURED" | "ERROR";
export type ConnectListingSyncStatus = "PUBLISHED" | "PAUSED" | "UNPUBLISHED" | "PENDING" | "FAILED";

export interface ConnectListingLink {
  id: string;
  organizationId: string;
  propertyId: string;
  buildingId: string;
  roomId: string;
  externalListingId: string;
  publicTitle: string;
  publicPrice: number;
  availabilityStatus: "AVAILABLE" | "AVAILABLE_SOON" | "RESERVED" | "OCCUPIED" | "MAINTENANCE";
  syncStatus: ConnectListingSyncStatus;
  amenities: string[];
  publicImages: string[];
  promotions: string[];
  version?: number;
  contentFingerprint?: string;
  lastEventOccurredAt?: string;
  lastSyncedAt?: string;
  lastError?: string;
}

export type ConnectEventType =
  | "ListingPublished"
  | "ListingUpdated"
  | "AvailabilityChanged"
  | "LeadCreated"
  | "ViewingBooked"
  | "ReservationConfirmed"
  | "ContractActivated"
  | "RoomVacated"
  | "CommissionEarned";

export interface ConnectEventEnvelope<TPayload = Record<string, unknown>> {
  eventId: string;
  version: string;
  type: ConnectEventType;
  source: "NESTRA" | "NESTRA_PRO";
  organizationId: string;
  occurredAt: string;
  idempotencyKey: string;
  payload: TPayload;
}

export interface ConnectQueueItem {
  id: string;
  direction: "OUTBOX" | "INBOX";
  event: ConnectEventEnvelope;
  status: "PENDING" | "PROCESSED" | "RETRYING" | "DEAD_LETTER";
  attempts: number;
  lastError?: string;
  updatedAt: string;
}

export interface ConnectLeadRecord {
  id: string;
  idempotencyKey: string;
  organizationId: string;
  externalLeadId: string;
  listingId?: string;
  roomId?: string;
  customerName: string;
  phoneMasked: string;
  sourceChannel: "SELF_SEARCH" | "BROKER" | "AGENCY" | "OWNER" | "TENANT_REFERRAL";
  brokerId?: string;
  commissionEligible: boolean;
  status: "NEW" | "VIEWING_BOOKED" | "RESERVED" | "CONTRACTED" | "CLOSED";
  createdAt: string;
}

// --- V3.2: Resident Membership (Loyalty Demo — no real cash redemption) ---
export interface LoyaltyPointRecord {
  id: string;
  organizationId: string;
  tenantId: string;
  pointsDelta: number;
  reason: string;
  category: "MINI_MART" | "SERVICE" | "REFERRAL" | "ON_TIME_RENT" | "VOUCHER_REDEEM";
  expiresAt?: string;
  createdAt: string;
}

export interface ResidentVoucherRecord {
  id: string;
  organizationId: string;
  code: string;
  title: string;
  category: "MINI_MART" | "SERVICE";
  discountAmount: number;
  pointsCost: number;
  status: "AVAILABLE" | "CLAIMED" | "USED" | "EXPIRED";
  expiresAt: string;
}

// --- V3.3: Automation Studio ---
export type AutomationTriggerType =
  | "CONTRACT_EXPIRING"
  | "INVOICE_DUE_SOON"
  | "INVOICE_OVERDUE"
  | "ROOM_VACANT_LONG"
  | "UTILITY_ANOMALY"
  | "STOCK_LOW"
  | "STOCK_EXPIRING"
  | "NEW_RETAIL_ORDER"
  | "NEW_MAINTENANCE"
  | "COMMISSION_DUE"
  | "OWNER_SETTLEMENT_DUE"
  | "DEVICE_OFFLINE";

export type AutomationActionType =
  | "CREATE_INTERNAL_NOTICE"
  | "CREATE_TASK"
  | "REQUEST_APPROVAL"
  | "CREATE_DRAFT_INVOICE"
  | "CREATE_DRAFT_PO"
  | "CREATE_REMINDER"
  | "SUGGEST_PRICE_ADJUSTMENT"
  | "SUGGEST_TENANT_CONTACT";

export interface AutomationWorkflowRecord {
  id: string;
  organizationId: string;
  name: string;
  trigger: AutomationTriggerType;
  conditionSummary: string;
  thresholdValue?: number;
  action: AutomationActionType;
  requiresApproval: boolean;
  cooldownHours?: number;
  enabled: boolean;
  lastRunAt?: string;
  runCount: number;
}

export interface AutomationExecutionLog {
  id: string;
  executionId?: string;
  workflowId: string;
  organizationId: string;
  triggerFingerprint?: string;
  targetEntityId?: string;
  mode: "DRY_RUN" | "LIVE_DEMO";
  status: "SUCCESS" | "PENDING_APPROVAL" | "SKIPPED" | "FAILED";
  summary: string;
  matchedCount: number;
  retryCount?: number;
  executedAt: string;
}

// --- V3.5: SaaS Package Configurable Extension ---
export interface SaaSPackageConfig {
  tier: "FREE" | "STARTER" | "PROFESSIONAL" | "BUSINESS" | "ENTERPRISE";
  displayName: string;
  maxRooms: number;
  maxBuildings: number;
  maxUsers: number;
  maxOrganizations: number;
  storageQuotaMB: number;
  automationLimit: number;
  aiMonthlyQuota: number;
  demoPriceMonthly?: number; // Configurable by Super Admin — NOT official commercial pricing
  enabledModules: string[];
}

// --- V4.0 / V5.0: Persisted Idempotency Registry (MEGA RELEASE 04 & 05) ---
export interface IdempotencyRecord {
  requestId: string;
  namespaceKey?: string; // `${organizationId}::${domain}::${requestId}`
  organizationId: string;
  actorId: string;
  actorRole?: string;
  domain: string;
  accountingPeriod?: string;
  transactionRef?: string;
  payloadFingerprint: string;
  hashAlgorithm?: "SHA-256" | "FNV-1a";
  resultRef?: string;
  commitRevision: number;
  status: "COMMITTED" | "REJECTED";
  createdAt: string;
}

export interface V35AppStateExtensions {
  connectListings?: ConnectListingLink[];
  connectQueue?: ConnectQueueItem[];
  connectLeads?: ConnectLeadRecord[];
  loyaltyPoints?: LoyaltyPointRecord[];
  residentVouchers?: ResidentVoucherRecord[];
  automationWorkflows?: AutomationWorkflowRecord[];
  automationLogs?: AutomationExecutionLog[];
  saasPackageConfigs?: SaaSPackageConfig[];
  idempotencyRegistry?: IdempotencyRecord[];
}
