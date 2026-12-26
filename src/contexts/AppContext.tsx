import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from "react";
import {
  AppStateData,
  Booking,
  DemoAccount,
  DepositTransactionType,
  ExpenseRecord,
  Language,
  Listing,
  MaintenanceStatus,
  MaintenanceTicket,
  MasterDataItem,
  MeterType,
  OccupancyStatus,
  Organization,
  PricingRule,
  Room,
  Tenant,
  UserRole,
} from "@/src/types/domain";
import { DEMO_ACCOUNTS, generateInitialDemoState } from "@/src/data/seed/generateSeed";
import { BrandConfig } from "@/src/config/brand";
import { FeatureFlagKey } from "@/src/config/featureFlags";
import { slugifyVi } from "@/src/utils/format";
import { eventBus } from "@/src/domain/events/eventBus";
import {
  AssetRecord,
  AssetStatus,
  CashTransaction,
  DebtPromise,
  FloorRecord,
  HandoverRecord,
  PropertyRecord,
  QRCodeRecord,
  QRCodeType,
  StaffMember,
} from "@/src/types/domain";
import { PropertyService } from "@/src/services/PropertyService";
import { OperationsService } from "@/src/services/OperationsService";
import { QRService } from "@/src/services/QRService";
import { CommissionCoordinator, buildCommissionRequestId } from "@/src/services/CommissionCoordinator";
import { OwnerPayoutCoordinator, buildOwnerPayoutRequestId } from "@/src/services/OwnerPayoutCoordinator";
import { runAppTransaction } from "@/src/services/TransactionRunner";
import { applyBuildingLocationMutation } from "@/src/services/BuildingLocationService";
import { resolveAccountingPeriodVN } from "@/src/services/TransactionPolicyRegistry";
import { buildMasterDemoV2State } from "@/src/data/seed/masterDemoV2";
import { IndexedDBRepository } from "@/src/repositories/indexeddb/IndexedDBRepository";
import { AuditService } from "@/src/services/AuditService";
import { BookingService } from "@/src/services/BookingService";
import { ContractService } from "@/src/services/ContractService";
import { DepositService } from "@/src/services/DepositService";
import { UtilityService } from "@/src/services/UtilityService";
import { BillingService } from "@/src/services/BillingService";
import { PaymentService } from "@/src/services/PaymentService";
import { OccupancyService } from "@/src/services/OccupancyService";
import { OrganizationService } from "@/src/services/OrganizationService";
import { PermissionService } from "@/src/services/PermissionService";
import { FinancialPostingService } from "@/src/services/FinancialPostingService";
import { RentalBusinessService } from "@/src/services/RentalBusinessService";
import { BrokerNetworkService } from "@/src/services/BrokerNetworkService";
import { CommissionService } from "@/src/services/CommissionService";
import { FinanceEngineService } from "@/src/services/FinanceEngineService";
import {
  BrokerLead,
  CommissionPolicy,
  MasterLeaseContract,
  OwnerDepositTransaction,
  PayableRecord,
  PropertyOwner,
  QRResolutionEvent,
} from "@/src/types/domain";

const THEME_KEY = "nestra_theme";
const LEGACY_THEME_KEY = "nesta_theme";
const LANG_KEY = "nestra_lang";
const LEGACY_LANG_KEY = "nesta_lang";
const ACCOUNT_KEY = "nestra_demo_account";
const LEGACY_ACCOUNT_KEY = "nesta_demo_account";
const ACTIVE_ORG_KEY = "nestra_active_org";

interface ToastMessage {
  id: string;
  text: string;
  tone: "success" | "info" | "warning" | "error";
}

interface AppContextValue {
  state: AppStateData;
  currentAccount: DemoAccount;
  switchAccount: (accountId: string) => void;
  activeOrganization: Organization | null;
  accessibleOrganizations: Organization[];
  switchOrganization: (orgId: string) => boolean;
  language: Language;
  setLanguage: (lang: Language) => void;
  darkMode: boolean;
  toggleDarkMode: () => void;
  toasts: ToastMessage[];
  notify: (text: string, tone?: ToastMessage["tone"]) => void;
  dismissToast: (id: string) => void;
  resetDemoData: () => void;
  exportDemoDataJson: () => string;
  importDemoDataJson: (jsonText: string) => { ok: boolean; error?: string };

  // Marketplace Actions
  toggleFavorite: (listingId: string) => void;
  toggleCompare: (listingId: string) => void;
  toggleTourPlan: (listingId: string) => void;
  saveSearch: (label: string, query: string) => void;
  createBooking: (booking: Omit<Booking, "id" | "createdAt" | "status">) => { ok: boolean; error?: string };
  updateBookingStatus: (bookingId: string, status: Booking["status"]) => void;
  createListing: (input: {
    title: string;
    category: string;
    city: string;
    ward: string;
    legacyArea: string;
    baseRent: number;
    depositAmount: number;
    area: number;
    maxOccupants: number;
    amenities: string[];
    description: string;
    image: string;
    organizationId?: string;
    elecPrice?: number;
    waterPrice?: number | null;
  }) => Listing;
  submitAbuseReport: (listingId: string, reason: string, detail: string) => void;
  toggleRoommateLike: (profileId: string) => void;
  createServiceOrder: (serviceId: string, customerName: string, scheduledDate: string) => void;

  // Organization & Membership Actions
  createOrganization: (input: {
    name: string;
    type: Organization["type"];
    city: string;
    phonePublic: string;
    emailPublic: string;
    description?: string;
  }) => Organization;
  inviteOrgMember: (organizationId: string, accountId: string, role: UserRole) => void;
  removeOrgMember: (membershipId: string) => void;

  // Tenant Link Requests
  requestTenantLink: (contractCode: string, phoneLast4: string, tenantName: string) => { ok: boolean; error?: string };
  resolveTenantLinkRequest: (requestId: string, decision: "APPROVED" | "REJECTED") => void;

  // Host PMS Actions
  confirmRoomAvailable: (roomId: string) => void;
  updateRoomStatus: (roomId: string, status: OccupancyStatus) => void;
  updateRoomRent: (roomId: string, newRent: number) => void;
  addRoom: (room: Omit<Room, "id" | "lastConfirmedAt" | "confirmationSource">) => void;
  addTenant: (tenant: Omit<Tenant, "id">) => Tenant;
  createContract: (input: {
    organizationId: string;
    roomId: string;
    tenantId: string;
    monthlyRent: number;
    depositAmount: number;
    startDate: string;
    endDate: string;
    mode?: "draft" | "confirmed";
  }) => { ok: boolean; error?: string };
  updateContractStatus: (contractId: string, status: AppStateData["contracts"][number]["status"]) => void;
  performMoveIn: (input: {
    contractId: string;
    occupantsCount: number;
    vehiclesCount: number;
    startElecReading?: number;
    startWaterReading?: number;
    depositChecked: boolean;
    assetsInventoryNote?: string;
    keysHandedOver: boolean;
  }) => Promise<{ ok: boolean; duplicate?: boolean; error?: string }>;
  performMoveOut: (input: {
    contractId: string;
    endElecReading?: number;
    endWaterReading?: number;
    assetsChecked: boolean;
    damageDeductionAmount?: number;
    damageNote?: string;
  }) => Promise<{ ok: boolean; duplicate?: boolean; error?: string }>;
  recordDepositTransaction: (
    depositId: string,
    input: { type: DepositTransactionType; amount: number; reason: string; referenceCode?: string }
  ) => Promise<{ ok: boolean; duplicate?: boolean; error?: string }>;
  upsertPricingRule: (rule: Omit<PricingRule, "id" | "version"> & { id?: string }) => void;
  togglePricingRuleStatus: (ruleId: string) => void;
  copyPricingRulesToBuilding: (orgId: string, fromBuildingId: string | undefined, toBuildingId: string) => void;
  recordMeterReading: (input: {
    roomId: string;
    type: MeterType;
    previousReading: number;
    currentReading: number;
    unitPrice: number;
    period: string;
    meterReplaced?: boolean;
    replacementReason?: string;
  }) => { ok: boolean; error?: string; warning?: string };
  generateMonthlyInvoices: (organizationId: string, period: string) => number;
  recalculateInvoice: (invoiceId: string) => { ok: boolean; error?: string };
  recalculatePendingBatch: (organizationId: string, period?: string) => number;
  issueInvoice: (invoiceId: string) => Promise<{ ok: boolean; duplicate?: boolean; error?: string }>;
  cancelInvoice: (invoiceId: string, reason: string) => Promise<{ ok: boolean; duplicate?: boolean; error?: string }>;
  recordInvoicePayment: (
    invoiceId: string,
    amount: number,
    method: "cash" | "bank_transfer" | "qr_demo",
    options?: { requestId?: string; effectiveDate?: string }
  ) => Promise<{ ok: boolean; duplicate?: boolean; error?: string }>;
  reversePayment: (paymentId: string, reason: string) => Promise<{ ok: boolean; duplicate?: boolean; error?: string }>;
  addExpense: (input: Omit<ExpenseRecord, "id" | "createdBy">) => Promise<{ ok: boolean; duplicate?: boolean; error?: string }>;
  createMaintenanceTicket: (input: Omit<MaintenanceTicket, "id" | "code" | "createdAt" | "status" | "actualCost">) => void;
  updateMaintenanceStatus: (ticketId: string, status: MaintenanceStatus, actualCost?: number) => void;
  updateLeadStage: (leadId: string, stage: AppStateData["leads"][number]["stage"]) => void;
  addLead: (input: Omit<AppStateData["leads"][number], "id" | "createdAt">) => void;
  addSharedExpense: (title: string, amount: number, paidBy: string, splitCount: number) => void;
  toggleSharedExpenseSettled: (id: string) => void;
  changeSubscriptionPlan: (orgId: string, planId: string) => void;

  // V1.2 Advanced Property & Operational Actions
  storageStatus: { available: boolean; hydrated: boolean; revision: number; lastPersistedAt?: string; error?: string };
  createProperty: (input: Omit<PropertyRecord, "id" | "createdAt">) => void;
  updateBuildingLocation: (
    buildingId: string,
    lat: number,
    lng: number,
    options?: {
      syncListings?: boolean;
      overwriteConfirmedListings?: boolean;
      confirmed?: boolean;
      requestId?: string;
    }
  ) => Promise<{
    ok: boolean;
    updatedListings?: number;
    skippedConfirmedListings?: number;
    error?: string;
  }>;
  createFloor: (input: Omit<FloorRecord, "id">) => void;
  copyFloorStructure: (sourceFloorId: string, targetFloorNumber: number, targetFloorName: string) => { ok: boolean; createdCount?: number; error?: string };
  bulkCreateRooms: (rooms: Room[]) => number;
  createBedsForRoom: (roomId: string, count: number, pricePerBed: number) => void;
  addAsset: (input: Omit<AssetRecord, "id">) => void;
  updateAssetStatus: (assetId: string, status: AssetStatus) => void;
  addStaffMember: (input: Omit<StaffMember, "id">) => void;
  createHandover: (input: Omit<HandoverRecord, "id" | "code" | "createdAt" | "signatureLabel">) => void;
  addCashTransaction: (input: Omit<CashTransaction, "id" | "voucherNumber" | "createdBy">) => Promise<{ ok: boolean; duplicate?: boolean; error?: string }>;
  addDebtPromise: (input: Omit<DebtPromise, "id" | "createdAt" | "createdBy" | "status">) => void;
  transferRoom: (input: { contractId: string; toRoomId: string; transferDate: string; newMonthlyRent: number; reason?: string }) => Promise<{ ok: boolean; duplicate?: boolean; error?: string }>;
  renewContract: (input: { contractId: string; newEndDate: string; newMonthlyRent: number }) => Promise<{ ok: boolean; duplicate?: boolean; error?: string }>;
  addContractAppendix: (contractId: string, input: { title: string; effectiveDate: string; changesSummary: string; monthlyRentOverride?: number }) => void;
  applyBulkRentAdjustment: (roomIds: string[], percentChange: number, reason: string) => number;
  createQRCode: (input: { organizationId: string; type: QRCodeType; targetId: string; targetLabel: string; expiresDays?: number }) => QRCodeRecord;
  revokeQRCode: (qrId: string) => void;

  // Admin & Master Data Actions
  updateBrandConfig: (partial: Partial<BrandConfig>) => void;
  toggleFeatureFlag: (flag: FeatureFlagKey) => void;
  resolveVerification: (requestId: string, decision: "VERIFIED" | "REJECTED") => void;
  resolveAbuseReport: (reportId: string) => void;
  upsertMasterDataItem: (item: Omit<MasterDataItem, "id" | "createdAt" | "updatedAt"> & { id?: string }) => void;
  toggleMasterDataStatus: (id: string) => void;
  markAllNotificationsRead: () => void;

  // V1.3.0 Actions
  createRoomTransferOrder: (input: { contractId: string; toRoomId: string; scheduledTransferDate: string; newMonthlyRent: number; newDepositRequirement: number; reason: string }) => Promise<{ ok: boolean; duplicate?: boolean; error?: string }>;
  approveRoomTransferOrder: (orderId: string) => void;
  cancelRoomTransferOrder: (orderId: string) => { ok: boolean; error?: string };
  executeRoomTransferOrder: (orderId: string) => Promise<{ ok: boolean; duplicate?: boolean; error?: string }>;
  recordQRScanEvent: (event: QRResolutionEvent) => void;
  regenerateQRCode: (qrId: string) => void;
  addPropertyOwner: (owner: Omit<PropertyOwner, "id" | "ownerCode" | "createdAt">) => PropertyOwner;
  addMasterLease: (lease: Omit<MasterLeaseContract, "id" | "contractNumber">) => MasterLeaseContract;
  setSubleaseAuthorization: (permissionId: string, allowed: boolean) => void;
  recordOwnerDepositTx: (ownerDepositId: string, input: { type: OwnerDepositTransaction["type"]; amount: number; reason: string }) => Promise<{ ok: boolean; duplicate?: boolean; error?: string }>;
  payMasterLeaseSchedule: (scheduleId: string, amount: number) => Promise<{ ok: boolean; duplicate?: boolean; error?: string }>;
  registerBrokerLead: (input: { organizationId: string; brokerId: string; agencyId?: string; customerName: string; rawPhoneOrEmail: string; preferredArea: string; budgetMax: number; occupants: number; vehicles: number; roomId?: string; protectionHours: number; consentGranted: boolean }) => { ok: boolean; duplicate?: boolean; conflictRegistrationId?: string; lead?: BrokerLead; error?: string };
  createLeadDispute: (leadRegistrationId: string, claimantBrokerId: string, respondentBrokerId: string, reason: string) => void;
  upsertCommissionPolicy: (policy: CommissionPolicy) => void;
  approveCommissionEntitlement: (entitlementId: string) => { ok: boolean; error?: string };
  payCommissionEntitlement: (entitlementId: string, amount: number, options?: { requestId?: string; method?: "bank_transfer" | "cash" | "offset_demo" | "qr_demo"; note?: string }) => Promise<{ ok: boolean; duplicate?: boolean; error?: string }>;
  payCommissionEntitlementAsync: (entitlementId: string, amount: number, options?: { requestId?: string; method?: "bank_transfer" | "cash" | "offset_demo" | "qr_demo"; note?: string }) => Promise<{ ok: boolean; duplicate?: boolean; error?: string }>;
  executeOwnerPayoutAsync: (input: {
    settlementId: string;
    cashAccountId: string;
    amount: number;
    requestId?: string;
    method?: "bank_transfer" | "cash" | "offset_demo";
    referenceCode?: string;
    adjustmentNote?: string;
  }) => Promise<{ ok: boolean; duplicate?: boolean; error?: string }>;
  reverseCommissionEntitlement: (entitlementId: string, reason: string) => Promise<{ ok: boolean; duplicate?: boolean; error?: string }>;
  recordCommissionClawbackRefund: (clawbackId: string, amount: number, requestId?: string, note?: string) => Promise<{ ok: boolean; duplicate?: boolean; error?: string }>;
  createCommissionDispute: (entitlementId: string, reason: string) => { ok: boolean; error?: string };
  addPayable: (payable: Omit<PayableRecord, "id" | "payableCode" | "paidAmount" | "remainingAmount" | "status">) => void;
  payPayable: (payableId: string, amount: number) => Promise<{ ok: boolean; duplicate?: boolean; error?: string }>;
  generateRecurringBillsForPeriod: (periodYYYYMM: string) => number;
  reverseFinancialPosting: (postingId: string, reason: string) => Promise<{ ok: boolean; duplicate?: boolean; error?: string }>;
  toggleAutomationRule: (ruleId: string) => void;
  mutateState: (updater: (prev: AppStateData) => AppStateData) => void;
  commitStateAsync: (updater: (latest: AppStateData) => { ok: boolean; nextState?: AppStateData; error?: string }) => Promise<{ ok: boolean; error?: string }>;
  applyCommittedTransactionState: (nextState: AppStateData, revision: number, persistedAt?: string) => void;
  loadMasterDemoV2: () => { ok: boolean; alreadyLoaded: boolean };
}

const AppContext = createContext<AppContextValue | null>(null);

function loadInitialState(): AppStateData {
  const loaded = IndexedDBRepository.loadLegacyOrCurrentSync();
  if (loaded) return loaded;
  return generateInitialDemoState();
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppStateData>(loadInitialState);
  const [language, setLanguageState] = useState<Language>(() => {
    const saved = localStorage.getItem(LANG_KEY) ?? localStorage.getItem(LEGACY_LANG_KEY);
    return saved === "en" ? "en" : "vi";
  });
  const [darkMode, setDarkMode] = useState<boolean>(
    () => (localStorage.getItem(THEME_KEY) ?? localStorage.getItem(LEGACY_THEME_KEY)) === "dark"
  );
  const [currentAccountId, setCurrentAccountId] = useState<string>(
    () => localStorage.getItem(ACCOUNT_KEY) ?? localStorage.getItem(LEGACY_ACCOUNT_KEY) ?? "acc-seeker"
  );
  const [requestedOrgId, setRequestedOrgId] = useState<string | null>(
    () => localStorage.getItem(ACTIVE_ORG_KEY) || null
  );
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const currentAccount = useMemo(
    () => DEMO_ACCOUNTS.find((a) => a.id === currentAccountId) || DEMO_ACCOUNTS[0],
    [currentAccountId]
  );

  const accessibleOrganizations = useMemo(
    () => OrganizationService.getAccessibleOrganizations(state, currentAccount),
    [state.organizations, state.organizationMemberships, currentAccount]
  );

  const activeOrganization = useMemo(() => {
    if (requestedOrgId && accessibleOrganizations.some((o) => o.id === requestedOrgId)) {
      return accessibleOrganizations.find((o) => o.id === requestedOrgId) || null;
    }
    return OrganizationService.resolveActiveOrganization(state, currentAccount, null);
  }, [state.organizations, state.organizationMemberships, currentAccount, requestedOrgId, accessibleOrganizations]);

  const [storageStatus, setStorageStatus] = useState<{
    available: boolean;
    hydrated: boolean;
    revision: number;
    lastPersistedAt?: string;
    error?: string;
  }>({ available: IndexedDBRepository.isAvailable(), hydrated: false, revision: state.revision ?? 1 });

  const hydratedRef = React.useRef(false);
  const revisionRef = React.useRef(state.revision ?? 1);
  const skipNextPersistRef = React.useRef(false);

  // V1.2 A04 — Step 1: Hydrate from authoritative IndexedDB BEFORE enabling any writes
  useEffect(() => {
    let mounted = true;
    IndexedDBRepository.loadState()
      .then((idbState) => {
        if (!mounted) return;
        if (idbState) {
          skipNextPersistRef.current = true;
          revisionRef.current = idbState.revision ?? 1;
          setState(idbState);
          setStorageStatus({
            available: true,
            hydrated: true,
            revision: idbState.revision ?? 1,
            lastPersistedAt: idbState.lastPersistedAt,
          });
        } else {
          // One-time migration from legacy localStorage (if any) into IndexedDB
          const legacy = IndexedDBRepository.loadLegacyFromLocalStorage();
          const initial = legacy ?? state;
          IndexedDBRepository.saveStateWithRevision(initial).then((res) => {
            if (!mounted) return;
            revisionRef.current = res.revision;
            setStorageStatus({
              available: IndexedDBRepository.isAvailable(),
              hydrated: true,
              revision: res.revision,
              lastPersistedAt: res.persistedAt,
              error: res.ok ? undefined : res.error,
            });
          });
        }
        hydratedRef.current = true;
      })
      .catch(() => {
        if (!mounted) return;
        hydratedRef.current = true;
        setStorageStatus((prev) => ({
          ...prev,
          available: false,
          hydrated: true,
          error: "Không thể kết nối IndexedDB — đang chạy chế độ tạm thời.",
        }));
      });
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // V1.2 A04 — Step 2: Persist business state to IndexedDB ONLY (never dump full state to localStorage!)
  useEffect(() => {
    if (!hydratedRef.current) return;
    if (skipNextPersistRef.current) {
      skipNextPersistRef.current = false;
      return;
    }
    let active = true;
    IndexedDBRepository.saveStateWithRevision(
      { ...state, updatedAt: new Date().toISOString() },
      revisionRef.current
    ).then((res) => {
      if (!active) return;
      if (res.ok) {
        revisionRef.current = res.revision;
        setStorageStatus({
          available: true,
          hydrated: true,
          revision: res.revision,
          lastPersistedAt: res.persistedAt,
        });
      } else if (res.conflict) {
        // Reload authoritative newer state from IndexedDB
        IndexedDBRepository.loadState().then((remote) => {
          if (remote && (remote.revision ?? 0) > revisionRef.current) {
            skipNextPersistRef.current = true;
            revisionRef.current = remote.revision ?? 1;
            setState(remote);
          }
        });
        setStorageStatus((prev) => ({ ...prev, error: res.error, revision: res.revision }));
      } else {
        setStorageStatus((prev) => ({ ...prev, available: false, error: res.error }));
      }
    });
    return () => {
      active = false;
    };
  }, [state]);

  // V1.2 A04 — Cross-tab sync reads authoritative IndexedDB by revision (never overwrites from localStorage)
  useEffect(() => {
    const unsub = eventBus.subscribe("STATE_SYNCED", () => {
      IndexedDBRepository.loadState().then((remote) => {
        if (remote && (remote.revision ?? 0) > revisionRef.current) {
          skipNextPersistRef.current = true;
          revisionRef.current = remote.revision ?? 1;
          setState(remote);
          setStorageStatus({
            available: true,
            hydrated: true,
            revision: remote.revision ?? 1,
            lastPersistedAt: remote.lastPersistedAt,
          });
        }
      });
    });
    return unsub;
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add("dark");
    else root.classList.remove("dark");
    localStorage.setItem(THEME_KEY, darkMode ? "dark" : "light");
  }, [darkMode]);

  useEffect(() => {
    document.documentElement.lang = language;
    localStorage.setItem(LANG_KEY, language);
  }, [language]);

  useEffect(() => {
    localStorage.setItem(ACCOUNT_KEY, currentAccountId);
  }, [currentAccountId]);

  useEffect(() => {
    if (activeOrganization) {
      localStorage.setItem(ACTIVE_ORG_KEY, activeOrganization.id);
    }
  }, [activeOrganization]);

  const notify = useCallback((text: string, tone: ToastMessage["tone"] = "success") => {
    const id = `tst-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const withAudit = (
    prev: AppStateData,
    action: string,
    target: string,
    extra?: { organizationId?: string; entityType?: string; entityId?: string; previousValue?: unknown; newValue?: unknown; reason?: string }
  ) => ({
    auditLogs: AuditService.append(prev.auditLogs, {
      actor: currentAccount,
      action,
      target,
      organizationId: extra?.organizationId ?? activeOrganization?.id,
      entityType: extra?.entityType,
      entityId: extra?.entityId,
      previousValue: extra?.previousValue,
      newValue: extra?.newValue,
      reason: extra?.reason,
      source: "UI",
    }),
  });

  const emitSync = (type: Parameters<typeof eventBus.emit>[0], orgId?: string, entityId?: string) => {
    eventBus.emit(type, { organizationId: orgId, entityId });
    eventBus.emit("STATE_SYNCED", { organizationId: orgId, entityId });
  };

  const switchAccount = (accountId: string) => {
    if (!PermissionService.isRoleSwitchAllowed(state.featureFlags.ENABLE_DEMO_MODE)) {
      notify("Chế độ Production không cho phép chuyển đổi vai trò tự do.", "error");
      return;
    }
    const found = DEMO_ACCOUNTS.find((a) => a.id === accountId);
    if (!found) return;
    setCurrentAccountId(found.id);
    setRequestedOrgId(found.organizationId || null);
    notify(`Đã chuyển sang: ${found.name} (${found.roleLabel})`, "info");
  };

  const switchOrganization = (orgId: string): boolean => {
    if (!PermissionService.canAccessOrganization(currentAccount, orgId, state.organizationMemberships)) {
      notify("Bạn không có quyền truy cập tổ chức này.", "error");
      return false;
    }
    setRequestedOrgId(orgId);
    const targetOrg = state.organizations.find((o) => o.id === orgId);
    notify(`Đã chuyển sang tổ chức: ${targetOrg?.name || orgId}`, "info");
    return true;
  };

  const setLanguage = (lang: Language) => setLanguageState(lang);
  const toggleDarkMode = () => setDarkMode((d) => !d);

  const resetDemoData = () => {
    const fresh = generateInitialDemoState();
    setState(fresh);
    IndexedDBRepository.saveStateWithRevision(fresh).then((res) => {
      if (res.ok) {
        revisionRef.current = res.revision;
        emitSync("STATE_SYNCED");
      }
    });
    notify("Đã khôi phục toàn bộ dữ liệu mẫu V1.2 ban đầu.", "info");
  };

  const exportDemoDataJson = () => JSON.stringify(state, null, 2);

  const importDemoDataJson = (jsonText: string) => {
    const check = IndexedDBRepository.validateBackupJson(jsonText);
    if (!check.ok || !check.data) {
      notify(check.error || "Import dữ liệu thất bại.", "error");
      return { ok: false, error: check.error };
    }
    setState(check.data);
    emitSync("STATE_SYNCED");
    notify("Đã khôi phục bản sao lưu dữ liệu thành công.");
    return { ok: true };
  };

  const toggleFavorite = (listingId: string) => {
    setState((prev) => {
      const exists = prev.favorites.includes(listingId);
      const favorites = exists
        ? prev.favorites.filter((id) => id !== listingId)
        : [...prev.favorites, listingId];
      notify(exists ? "Đã bỏ lưu phòng" : "Đã lưu vào danh sách yêu thích", "info");
      return { ...prev, favorites };
    });
  };

  const toggleCompare = (listingId: string) => {
    setState((prev) => {
      const exists = prev.compareIds.includes(listingId);
      if (!exists && prev.compareIds.length >= 5) {
        notify("Chỉ được so sánh tối đa 5 bất động sản cùng lúc.", "warning");
        return prev;
      }
      const compareIds = exists
        ? prev.compareIds.filter((id) => id !== listingId)
        : [...prev.compareIds, listingId];
      notify(exists ? "Đã bỏ khỏi bảng so sánh" : "Đã thêm vào bảng so sánh", "info");
      return { ...prev, compareIds };
    });
  };

  const toggleTourPlan = (listingId: string) => {
    setState((prev) => {
      const exists = prev.tourPlanIds.includes(listingId);
      const tourPlanIds = exists
        ? prev.tourPlanIds.filter((id) => id !== listingId)
        : [...prev.tourPlanIds, listingId];
      notify(exists ? "Đã xóa khỏi lịch đi xem" : "Đã thêm vào kế hoạch đi xem phòng", "info");
      return { ...prev, tourPlanIds };
    });
  };

  const saveSearch = (label: string, query: string) => {
    setState((prev) => ({
      ...prev,
      savedSearches: [
        { id: `ss-${Date.now()}`, label, query, createdAt: new Date().toISOString().slice(0, 10) },
        ...prev.savedSearches,
      ],
    }));
    notify("Đã lưu bộ lọc tìm kiếm.");
  };

  const createBooking = (input: Omit<Booking, "id" | "createdAt" | "status">) => {
    const room = state.rooms.find((r) => r.id === input.roomId);
    const listing = state.listings.find((l) => l.id === input.listingId);
    const building = room ? state.buildings.find((b) => b.id === room.buildingId) : undefined;
    const validation = BookingService.validateBooking(
      { room, listing, building, date: input.date, timeSlot: input.timeSlot, assignedStaff: input.assignedStaff },
      state.bookings,
      state.contracts,
      state.reservations
    );
    if (!validation.ok) {
      notify(validation.error || "Không thể đặt lịch xem phòng.", "warning");
      return { ok: false, error: validation.error };
    }
    const newBooking: Booking = {
      ...input,
      id: `bk-${Date.now()}`,
      status: "PENDING",
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      bookings: [newBooking, ...prev.bookings],
      notifications: [
        {
          id: `ntf-${Date.now()}`,
          organizationId: input.organizationId,
          title: "Đặt lịch xem phòng mới",
          body: `${input.visitorName} đặt xem lúc ${input.timeSlot} ngày ${input.date}.`,
          type: "booking",
          read: false,
          createdAt: new Date().toISOString(),
        },
        ...prev.notifications,
      ],
      ...withAudit(prev, "Đặt lịch xem phòng", `${room?.code || input.roomId} (${input.date} ${input.timeSlot})`, {
        organizationId: input.organizationId,
        entityType: "booking",
        entityId: newBooking.id,
      }),
    }));
    emitSync("BOOKING_CREATED", input.organizationId, newBooking.id);
    notify("Đã gửi yêu cầu đặt lịch xem phòng thành công.");
    return { ok: true };
  };

  const updateBookingStatus = (bookingId: string, status: Booking["status"]) => {
    const existing = state.bookings.find((b) => b.id === bookingId);
    if (!existing) return;
    if (!BookingService.canTransition(existing.status, status)) {
      notify(`Không thể chuyển lịch xem từ ${existing.status} sang ${status}.`, "warning");
      return;
    }
    setState((prev) => ({
      ...prev,
      bookings: prev.bookings.map((b) => (b.id === bookingId ? { ...b, status } : b)),
      ...withAudit(prev, `Cập nhật lịch xem: ${status}`, bookingId, {
        organizationId: existing.organizationId,
        entityType: "booking",
        entityId: bookingId,
        previousValue: existing.status,
        newValue: status,
      }),
    }));
    emitSync(status === "CONFIRMED" ? "BOOKING_CONFIRMED" : "BOOKING_CANCELLED", existing.organizationId, bookingId);
    notify("Đã cập nhật trạng thái lịch xem.");
  };

  const createOrganization = (input: {
    name: string;
    type: Organization["type"];
    city: string;
    phonePublic: string;
    emailPublic: string;
    description?: string;
  }): Organization => {
    const { organization, membership } = OrganizationService.createOrganization(state, currentAccount, input);
    setState((prev) => ({
      ...prev,
      organizations: [organization, ...prev.organizations],
      organizationMemberships: [membership, ...(prev.organizationMemberships || [])],
      activePlanByOrg: { ...prev.activePlanByOrg, [organization.id]: organization.planId },
      ...withAudit(prev, "Tạo tổ chức mới", organization.name, {
        organizationId: organization.id,
        entityType: "organization",
        entityId: organization.id,
      }),
    }));
    setRequestedOrgId(organization.id);
    notify(`Đã tạo tổ chức ${organization.name}`);
    return organization;
  };

  const inviteOrgMember = (organizationId: string, accountId: string, role: UserRole) => {
    if (!PermissionService.hasPermission(currentAccount, "MANAGE_STAFF", { organizationId, memberships: state.organizationMemberships })) {
      notify("Bạn không có quyền mời thành viên vào tổ chức này.", "error");
      return;
    }
    const mem = OrganizationService.inviteMember({
      organizationId,
      accountId,
      role,
      invitedBy: currentAccount.name,
    });
    setState((prev) => ({
      ...prev,
      organizationMemberships: [mem, ...(prev.organizationMemberships || [])],
      ...withAudit(prev, "Thêm thành viên tổ chức", `${accountId} (${role})`, {
        organizationId,
        entityType: "membership",
        entityId: mem.id,
      }),
    }));
    notify("Đã thêm thành viên vào tổ chức.");
  };

  const removeOrgMember = (membershipId: string) => {
    setState((prev) => ({
      ...prev,
      organizationMemberships: (prev.organizationMemberships || []).filter((m) => m.id !== membershipId),
      ...withAudit(prev, "Xóa thành viên tổ chức", membershipId, { entityType: "membership", entityId: membershipId }),
    }));
    notify("Đã gỡ thành viên khỏi tổ chức.", "info");
  };

  const requestTenantLink = (contractCode: string, phoneLast4: string, tenantName: string) => {
    const code = contractCode.trim().toUpperCase();
    const matchedCtr = state.contracts.find((c) => c.code.toUpperCase() === code);
    if (!code) {
      return { ok: false, error: "Vui lòng nhập mã hợp đồng." };
    }
    const req = {
      id: `tlr-${Date.now()}`,
      accountId: currentAccount.id,
      organizationId: matchedCtr?.organizationId,
      contractCode: code,
      phoneLast4: phoneLast4.trim(),
      tenantName: tenantName.trim() || currentAccount.name,
      status: "PENDING" as const,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setState((prev) => ({
      ...prev,
      tenantLinkRequests: [req, ...(prev.tenantLinkRequests || [])],
      notifications: [
        {
          id: `ntf-${Date.now()}`,
          organizationId: matchedCtr?.organizationId,
          title: "Yêu cầu liên kết tài khoản người thuê",
          body: `${req.tenantName} yêu cầu liên kết hợp đồng ${req.contractCode}.`,
          type: "contract",
          read: false,
          createdAt: new Date().toISOString(),
        },
        ...prev.notifications,
      ],
    }));
    notify("Đã gửi yêu cầu liên kết — chờ chủ nhà xác nhận.");
    return { ok: true };
  };

  const resolveTenantLinkRequest = (requestId: string, decision: "APPROVED" | "REJECTED") => {
    setState((prev) => {
      const req = (prev.tenantLinkRequests || []).find((r) => r.id === requestId);
      if (!req) return prev;
      const matchedCtr = prev.contracts.find((c) => c.code.toUpperCase() === req.contractCode.toUpperCase());
      return {
        ...prev,
        tenantLinkRequests: (prev.tenantLinkRequests || []).map((r) =>
          r.id === requestId
            ? { ...r, status: decision, resolvedAt: new Date().toISOString(), resolvedBy: currentAccount.name }
            : r
        ),
        tenants:
          decision === "APPROVED" && matchedCtr
            ? prev.tenants.map((t) =>
                t.id === matchedCtr.tenantId
                  ? { ...t, accountId: req.accountId, userId: req.accountId, linkStatus: "LINKED" }
                  : t
              )
            : prev.tenants,
        ...withAudit(prev, `Duyệt liên kết người thuê: ${decision}`, req.contractCode, {
          organizationId: matchedCtr?.organizationId,
          entityType: "tenant_link",
          entityId: requestId,
        }),
      };
    });
    notify(decision === "APPROVED" ? "Đã xác nhận liên kết tài khoản người thuê." : "Đã từ chối yêu cầu liên kết.");
  };

  const createListing = (input: {
    title: string;
    category: string;
    city: string;
    ward: string;
    legacyArea: string;
    baseRent: number;
    depositAmount: number;
    area: number;
    maxOccupants: number;
    amenities: string[];
    description: string;
    image: string;
    organizationId?: string;
    elecPrice?: number;
    waterPrice?: number | null;
  }): Listing => {
    const orgId = input.organizationId || activeOrganization?.id || "";
    const roomId = `rm-new-${Date.now()}`;
    const listingId = `lst-new-${Date.now()}`;
    const now = new Date().toISOString();
    const bld =
      state.buildings.find((b) => orgId && b.organizationId === orgId) || state.buildings[0];
    const resolvedOrgId = orgId || bld.organizationId;

    const newRoom: Room = {
      id: roomId,
      buildingId: bld.id,
      organizationId: resolvedOrgId,
      code: `N${String(state.rooms.length + 1).padStart(2, "0")}`,
      floor: 2,
      roomType: input.category,
      area: input.area,
      maxOccupants: input.maxOccupants,
      rentalMode: input.category === "ky-tuc-xa" ? "per_bed" : "whole_room",
      baseRent: input.baseRent,
      depositAmount: input.depositAmount,
      status: "AVAILABLE",
      operationalStatus: "ACTIVE",
      occupancyState: "VACANT",
      reservationStatus: "NONE",
      availableFrom: now.slice(0, 10),
      lastConfirmedAt: now,
      confirmationSource: "host_one_tap",
    };

    const newListing: Listing = {
      id: listingId,
      slug: `${slugifyVi(input.title)}-${Date.now().toString().slice(-4)}`,
      roomId,
      buildingId: bld.id,
      organizationId: resolvedOrgId,
      category: input.category,
      title: input.title,
      city: input.city,
      ward: input.ward,
      legacyArea: input.legacyArea,
      publicAddress: `${input.ward}, ${input.legacyArea}, ${input.city}`,
      lat: bld.lat + (Math.random() - 0.5) * 0.01,
      lng: bld.lng + (Math.random() - 0.5) * 0.01,
      baseRent: input.baseRent,
      depositAmount: input.depositAmount,
      area: input.area,
      bedrooms: input.category === "can-ho" ? 1 : 0,
      bathrooms: 1,
      maxOccupants: input.maxOccupants,
      availableFrom: now.slice(0, 10),
      minLeaseMonths: 6,
      status: "AVAILABLE",
      listingStatus: "PUBLISHED",
      lastConfirmedAt: now,
      publisherType: "owner",
      isVerified: false,
      verificationBadges: ["Xác thực SĐT"],
      isSponsored: false,
      hasVideo: false,
      hasTour360: false,
      images: [input.image],
      amenities: input.amenities,
      feeRules: [
        { id: "fe", key: "electricity", label: "Điện sinh hoạt", unit: "vnd_kwh", amount: input.elecPrice ?? null, confirmed: input.elecPrice !== undefined },
        { id: "fw", key: "water", label: "Nước sinh hoạt", unit: input.waterPrice === null || input.waterPrice === undefined ? "unknown" : "vnd_person", amount: input.waterPrice ?? null, confirmed: input.waterPrice !== null && input.waterPrice !== undefined },
        { id: "fi", key: "internet", label: "Internet / Wifi", unit: "included", amount: 0, confirmed: true },
        { id: "fp", key: "parking", label: "Gửi xe máy", unit: "unknown", amount: null, confirmed: false },
      ],
      description: input.description,
      houseRules: ["Thanh toán tiền thuê đúng hạn", "Giữ vệ sinh khu vực chung"],
      rating: null,
      reviewCount: 0,
      priceHistory: [{ date: now.slice(0, 10), price: input.baseRent }],
      nearbyLandmarks: bld.nearbyLandmarks,
      publishedAt: now.slice(0, 10),
      isDemoData: true,
    };

    setState((prev) => ({
      ...prev,
      rooms: [newRoom, ...prev.rooms],
      listings: [newListing, ...prev.listings],
      verificationRequests: [
        { id: `vr-${Date.now()}`, listingId, title: input.title, type: "Xác thực địa chỉ & ảnh thực tế", status: "PENDING", submittedAt: now.slice(0, 10) },
        ...prev.verificationRequests,
      ],
      ...withAudit(prev, "Đăng tin mới", input.title, { organizationId: resolvedOrgId, entityType: "listing", entityId: listingId }),
    }));
    emitSync("LISTING_CREATED", resolvedOrgId, listingId);
    notify("Đã đăng tin thành công và đưa vào danh sách chờ xác thực!");
    return newListing;
  };

  const submitAbuseReport = (listingId: string, reason: string, detail: string) => {
    setState((prev) => ({
      ...prev,
      abuseReports: [
        { id: `rp-${Date.now()}`, listingId, reason, detail, status: "OPEN", createdAt: new Date().toISOString().slice(0, 10) },
        ...prev.abuseReports,
      ],
    }));
    notify("Đã gửi báo cáo tin đăng tới bộ phận kiểm duyệt.");
  };

  const toggleRoommateLike = (profileId: string) => {
    setState((prev) => ({
      ...prev,
      roommates: prev.roommates.map((r) => {
        if (r.id !== profileId) return r;
        const liked = !r.liked;
        const matched = liked;
        notify(matched ? `Đã tương hợp (Demo) với ${r.nickname}!` : `Đã bỏ thích ${r.nickname}`, "info");
        return { ...r, liked, matched };
      }),
    }));
  };

  const createServiceOrder = (serviceId: string, customerName: string, scheduledDate: string) => {
    const svc = state.services.find((s) => s.id === serviceId);
    if (!svc) return;
    setState((prev) => ({
      ...prev,
      serviceOrders: [
        { id: `so-${Date.now()}`, serviceId, title: svc.title, customerName, scheduledDate, status: "REQUESTED", amount: svc.priceFrom },
        ...prev.serviceOrders,
      ],
      ...withAudit(prev, "Đặt dịch vụ sinh hoạt", svc.title),
    }));
    notify(`Đã gửi yêu cầu đặt dịch vụ: ${svc.title}`);
  };

  const confirmRoomAvailable = (roomId: string) => {
    const now = new Date().toISOString();
    const rm = state.rooms.find((r) => r.id === roomId);
    setState((prev) => ({
      ...prev,
      rooms: prev.rooms.map((r) =>
        r.id === roomId
          ? {
              ...r,
              status: r.status === "UNCONFIRMED" ? "AVAILABLE" : r.status,
              operationalStatus: r.operationalStatus === "INACTIVE" ? "INACTIVE" : r.operationalStatus || "ACTIVE",
              lastConfirmedAt: now,
              confirmationSource: "host_one_tap",
            }
          : r
      ),
      listings: prev.listings.map((l) =>
        l.roomId === roomId
          ? { ...l, status: l.status === "UNCONFIRMED" ? "AVAILABLE" : l.status, lastConfirmedAt: now }
          : l
      ),
      ...withAudit(prev, "Xác nhận còn phòng (1 chạm)", rm?.code || roomId, { organizationId: rm?.organizationId, entityType: "room", entityId: roomId }),
    }));
    emitSync("ROOM_AVAILABLE", rm?.organizationId, roomId);
    notify("Đã xác nhận tình trạng phòng mới nhất.");
  };

  const updateRoomStatus = (roomId: string, status: OccupancyStatus) => {
    const now = new Date().toISOString();
    const rm = state.rooms.find((r) => r.id === roomId);
    const operationalStatus = status === "MAINTENANCE" ? "MAINTENANCE" : status === "INACTIVE" ? "INACTIVE" : "ACTIVE";
    const occupancyState = status === "OCCUPIED" ? "OCCUPIED" : status === "AVAILABLE_SOON" ? "MOVE_OUT_PENDING" : "VACANT";
    setState((prev) => ({
      ...prev,
      rooms: prev.rooms.map((r) =>
        r.id === roomId
          ? {
              ...r,
              status,
              operationalStatus,
              occupancyState,
              lastConfirmedAt: now,
              statusHistory: [
                {
                  id: `rsh-${Date.now()}`,
                  timestamp: now,
                  actor: currentAccount.name,
                  field: "displayStatus",
                  previousValue: r.status,
                  newValue: status,
                },
                ...(r.statusHistory || []),
              ],
            }
          : r
      ),
      listings: prev.listings.map((l) =>
        l.roomId === roomId ? { ...l, status, lastConfirmedAt: now } : l
      ),
      ...withAudit(prev, `Đổi trạng thái phòng → ${status}`, rm?.code || roomId, {
        organizationId: rm?.organizationId,
        entityType: "room",
        entityId: roomId,
        previousValue: rm?.status,
        newValue: status,
      }),
    }));
    emitSync("ROOM_UPDATED", rm?.organizationId, roomId);
    notify("Đã cập nhật trạng thái phòng.");
  };

  const updateRoomRent = (roomId: string, newRent: number) => {
    if (!Number.isFinite(newRent) || newRent <= 0) {
      notify("Giá thuê phải lớn hơn 0.", "error");
      return;
    }
    const today = new Date().toISOString().slice(0, 10);
    const rm = state.rooms.find((r) => r.id === roomId);
    setState((prev) => ({
      ...prev,
      rooms: prev.rooms.map((r) => (r.id === roomId ? { ...r, baseRent: Math.round(newRent) } : r)),
      listings: prev.listings.map((l) =>
        l.roomId === roomId
          ? { ...l, baseRent: Math.round(newRent), priceHistory: [...l.priceHistory, { date: today, price: Math.round(newRent) }] }
          : l
      ),
      ...withAudit(prev, "Cập nhật giá thuê", `${rm?.code || roomId} → ${newRent.toLocaleString("vi-VN")} đ`, {
        organizationId: rm?.organizationId,
        entityType: "room",
        entityId: roomId,
        previousValue: rm?.baseRent,
        newValue: Math.round(newRent),
      }),
    }));
    emitSync("PRICE_CHANGED", rm?.organizationId, roomId);
    notify("Đã cập nhật giá thuê và đồng bộ Marketplace + lịch sử giá.");
  };

  const addRoom = (room: Omit<Room, "id" | "lastConfirmedAt" | "confirmationSource">) => {
    const now = new Date().toISOString();
    const newRoom: Room = {
      ...room,
      id: `rm-${Date.now()}`,
      operationalStatus: room.operationalStatus || "ACTIVE",
      occupancyState: room.occupancyState || "VACANT",
      reservationStatus: room.reservationStatus || "NONE",
      lastConfirmedAt: now,
      confirmationSource: "host_one_tap",
    };
    setState((prev) => ({
      ...prev,
      rooms: [newRoom, ...prev.rooms],
      ...withAudit(prev, "Thêm phòng mới", room.code, { organizationId: room.organizationId, entityType: "room", entityId: newRoom.id }),
    }));
    emitSync("ROOM_CREATED", room.organizationId, newRoom.id);
    notify(`Đã thêm phòng ${room.code}`);
  };

  const addTenant = (tenant: Omit<Tenant, "id">): Tenant => {
    const newTenant: Tenant = { ...tenant, id: `ten-${Date.now()}`, linkStatus: tenant.accountId ? "LINKED" : "UNLINKED" };
    setState((prev) => ({
      ...prev,
      tenants: [newTenant, ...prev.tenants],
      ...withAudit(prev, "Thêm khách thuê", tenant.fullName, { organizationId: tenant.organizationId, entityType: "tenant", entityId: newTenant.id }),
    }));
    notify(`Đã thêm hồ sơ khách thuê ${tenant.fullName}`);
    return newTenant;
  };

  const createContract = (input: {
    organizationId: string;
    roomId: string;
    tenantId: string;
    monthlyRent: number;
    depositAmount: number;
    startDate: string;
    endDate: string;
    mode?: "draft" | "confirmed";
  }) => {
    const room = state.rooms.find((r) => r.id === input.roomId);
    const tenant = state.tenants.find((t) => t.id === input.tenantId);
    const res = ContractService.createContract(
      {
        organizationId: input.organizationId,
        room: room!,
        tenant: tenant!,
        monthlyRent: input.monthlyRent,
        depositAmount: input.depositAmount,
        startDate: input.startDate,
        endDate: input.endDate,
        mode: input.mode ?? "draft",
      },
      state.contracts,
      state.reservations
    );
    if (!res.ok || !res.contract) {
      notify(res.error || "Không thể tạo hợp đồng.", "error");
      return { ok: false, error: res.error };
    }

    const newContract = res.contract;
    // CRITICAL V1.1 FIX: Deposit starts at receivedAmount = 0 until an actual RECEIPT transaction!
    const pendingDeposit = DepositService.createPendingDeposit({
      organizationId: input.organizationId,
      contractId: newContract.id,
      roomId: input.roomId,
      tenantId: input.tenantId,
      requiredAmount: input.depositAmount,
    });

    const isActiveNow = newContract.status === "ACTIVE";
    setState((prev) => ({
      ...prev,
      contracts: [newContract, ...prev.contracts],
      deposits: [pendingDeposit, ...prev.deposits],
      // Only mark room OCCUPIED if contract is ACTIVE right now (NOT for DRAFT or SCHEDULED future contracts!)
      rooms: isActiveNow
        ? prev.rooms.map((r) =>
            r.id === input.roomId
              ? { ...r, status: "OCCUPIED", occupancyState: "OCCUPIED", currentTenantId: input.tenantId, lastConfirmedAt: new Date().toISOString() }
              : r
          )
        : prev.rooms,
      listings: isActiveNow
        ? prev.listings.map((l) => (l.roomId === input.roomId ? { ...l, status: "OCCUPIED" } : l))
        : prev.listings,
      ...withAudit(prev, `Tạo hợp đồng (${newContract.status})`, newContract.code, {
        organizationId: input.organizationId,
        entityType: "contract",
        entityId: newContract.id,
        newValue: { status: newContract.status, rent: newContract.monthlyRent, depositRequired: newContract.depositAmount, depositReceived: 0 },
      }),
    }));
    emitSync("CONTRACT_CREATED", input.organizationId, newContract.id);
    notify(`Đã tạo HĐ ${newContract.code} (${newContract.status === "DRAFT" ? "Bản nháp" : newContract.status === "SCHEDULED" ? "Đã lên lịch tương lai" : "Đang hiệu lực"}) — Cọc chờ thu.`);
    return { ok: true };
  };

  const updateContractStatus = (contractId: string, status: AppStateData["contracts"][number]["status"]) => {
    const ctr = state.contracts.find((c) => c.id === contractId);
    if (!ctr) return;
    setState((prev) => ({
      ...prev,
      contracts: prev.contracts.map((c) => (c.id === contractId ? { ...c, status } : c)),
      rooms:
        status === "ACTIVE"
          ? prev.rooms.map((r) =>
              r.id === ctr.roomId ? { ...r, status: "OCCUPIED", occupancyState: "OCCUPIED", currentTenantId: ctr.tenantId } : r
            )
          : prev.rooms,
      listings:
        status === "ACTIVE"
          ? prev.listings.map((l) => (l.roomId === ctr.roomId ? { ...l, status: "OCCUPIED" } : l))
          : prev.listings,
      ...withAudit(prev, `Cập nhật trạng thái HĐ → ${status}`, ctr.code, {
        organizationId: ctr.organizationId,
        entityType: "contract",
        entityId: ctr.id,
        previousValue: ctr.status,
        newValue: status,
      }),
    }));
    emitSync(status === "ACTIVE" ? "CONTRACT_ACTIVATED" : "CONTRACT_SIGNED", ctr.organizationId, contractId);
    notify(`Đã chuyển hợp đồng ${ctr.code} sang ${status}.`);
  };

  const performMoveIn: AppContextValue["performMoveIn"] = async (input) => {
    const orgId = state.contracts.find((c) => c.id === input.contractId)?.organizationId || activeOrganization?.id || "";
    let movedRoomCode = "";
    let movedOccId = "";
    const txRes = await runAppTransaction({
      requestId: `movein-${input.contractId}-${Date.now()}`,
      domain: "MOVE_IN",
      account: currentAccount,
      organizationId: orgId,
      effectiveDate: new Date(),
      resolveResourceOrgId: (auth) => auth.contracts.find((c) => c.id === input.contractId)?.organizationId,
      payload: input,
      fallbackState: state,
      execute: (auth) => {
        const ctr = auth.contracts.find((c) => c.id === input.contractId);
        const rm = ctr ? auth.rooms.find((r) => r.id === ctr.roomId) : undefined;
        if (!ctr || !rm) return { ok: false, error: "Không tìm thấy hợp đồng hoặc phòng." };
        const res = OccupancyService.performMoveIn({
          ...input,
          contract: ctr,
          room: rm,
          confirmedBy: currentAccount.name,
        });
        if (!res.ok || !res.occupancy || !res.updatedRoom || !res.updatedContract) {
          return { ok: false, error: res.error || "Không thể hoàn tất nhận phòng." };
        }
        movedRoomCode = rm.code;
        movedOccId = res.occupancy.id;
        return {
          ok: true,
          resultRef: res.occupancy.id,
          summary: `Nhận phòng ${rm.code} — ${ctr.code}`,
          nextState: {
            ...auth,
            occupancies: [res.occupancy, ...(auth.occupancies || [])],
            rooms: auth.rooms.map((r) => (r.id === rm.id ? res.updatedRoom! : r)),
            listings: auth.listings.map((l) => (l.roomId === rm.id ? { ...l, status: "OCCUPIED" } : l)),
            contracts: auth.contracts.map((c) => (c.id === ctr.id ? res.updatedContract! : c)),
          },
        };
      },
      onCommitted: ({ nextState, revision, persistedAt }) => {
        applyCommittedTransactionState(nextState, revision, persistedAt);
        eventBus.emit("TENANT_MOVED_IN", { organizationId: orgId, entityId: movedOccId });
      },
    });
    if (!txRes.ok) {
      notify(txRes.error || "Không thể hoàn tất nhận phòng.", "error");
      return { ok: false, error: txRes.error };
    }
    notify(`Đã hoàn tất nhận phòng ${movedRoomCode} qua Transaction Engine V3.`);
    return { ok: true, duplicate: txRes.duplicate };
  };

  const performMoveOut: AppContextValue["performMoveOut"] = async (input) => {
    const orgId = state.contracts.find((c) => c.id === input.contractId)?.organizationId || activeOrganization?.id || "";
    let movedRoomCode = "";
    let movedOccId = "";
    const txRes = await runAppTransaction({
      requestId: `moveout-${input.contractId}-${Date.now()}`,
      domain: "MOVE_OUT",
      account: currentAccount,
      organizationId: orgId,
      effectiveDate: new Date(),
      resolveResourceOrgId: (auth) => auth.contracts.find((c) => c.id === input.contractId)?.organizationId,
      payload: input,
      fallbackState: state,
      execute: (auth) => {
        const ctr = auth.contracts.find((c) => c.id === input.contractId);
        const rm = ctr ? auth.rooms.find((r) => r.id === ctr.roomId) : undefined;
        if (!ctr || !rm) return { ok: false, error: "Không tìm thấy hợp đồng hoặc phòng." };
        const occ = (auth.occupancies || []).find((o) => o.contractId === ctr.id && o.status !== "COMPLETED") || {
          id: `occ-temp-${ctr.id}`,
          organizationId: ctr.organizationId,
          buildingId: rm.buildingId,
          roomId: rm.id,
          contractId: ctr.id,
          tenantId: ctr.tenantId,
          moveInDate: ctr.startDate,
          occupantsCount: 1,
          vehiclesCount: 0,
          status: "ACTIVE" as const,
        };
        const res = OccupancyService.performMoveOut(
          { ...input, occupancy: occ, completedBy: currentAccount.name },
          rm,
          ctr
        );
        if (!res.ok || !res.updatedOccupancy || !res.updatedRoom || !res.updatedContract) {
          return { ok: false, error: res.error || "Không thể hoàn tất trả phòng." };
        }
        movedRoomCode = rm.code;
        movedOccId = occ.id;
        return {
          ok: true,
          resultRef: occ.id,
          summary: `Trả phòng ${rm.code} — ${ctr.code}`,
          nextState: {
            ...auth,
            occupancies: (auth.occupancies || []).some((o) => o.id === occ.id)
              ? (auth.occupancies || []).map((o) => (o.id === occ.id ? res.updatedOccupancy! : o))
              : [res.updatedOccupancy, ...(auth.occupancies || [])],
            rooms: auth.rooms.map((r) => (r.id === rm.id ? res.updatedRoom! : r)),
            listings: auth.listings.map((l) => (l.roomId === rm.id ? { ...l, status: "UNCONFIRMED" } : l)),
            contracts: auth.contracts.map((c) => (c.id === ctr.id ? res.updatedContract! : c)),
          },
        };
      },
      onCommitted: ({ nextState, revision, persistedAt }) => {
        applyCommittedTransactionState(nextState, revision, persistedAt);
        eventBus.emit("TENANT_MOVED_OUT", { organizationId: orgId, entityId: movedOccId });
      },
    });
    if (!txRes.ok) {
      notify(txRes.error || "Không thể hoàn tất trả phòng.", "error");
      return { ok: false, error: txRes.error };
    }
    notify(`Đã trả phòng ${movedRoomCode} qua Transaction Engine V3. Vui lòng quyết toán cọc trong Sổ Tiền Cọc.`);
    return { ok: true, duplicate: txRes.duplicate };
  };

  const recordDepositTransaction: AppContextValue["recordDepositTransaction"] = async (depositId, input) => {
    const depRef = state.deposits.find((d) => d.id === depositId);
    const orgId = depRef?.organizationId || activeOrganization?.id || "";
    const domain =
      input.type === "REFUND"
        ? "DEPOSIT_REFUND"
        : input.type === "DEDUCTION" || input.type === "ADJUSTMENT"
          ? "DEPOSIT_ADJUSTMENT"
          : "DEPOSIT_RECEIPT";
    const txRes = await runAppTransaction({
      requestId: input.referenceCode || `dep-${depositId}-${input.type}-${input.amount}-${Date.now()}`,
      domain,
      account: currentAccount,
      organizationId: orgId,
      effectiveDate: new Date(),
      resolveResourceOrgId: (auth) => auth.deposits.find((d) => d.id === depositId)?.organizationId,
      payload: { depositId, ...input },
      fallbackState: state,
      execute: (auth) => {
        const dep = auth.deposits.find((d) => d.id === depositId);
        if (!dep) return { ok: false, error: "Không tìm thấy hồ sơ tiền cọc." };
        const res = DepositService.applyTransaction(dep, { ...input, performedBy: currentAccount.name });
        if (!res.ok || !res.record) return { ok: false, error: res.error || "Giao dịch cọc không hợp lệ." };
        return {
          ok: true,
          resultRef: depositId,
          summary: `Giao dịch cọc ${input.type}: ${input.amount.toLocaleString("vi-VN")} đ (${input.reason})`,
          nextState: {
            ...auth,
            deposits: auth.deposits.map((d) => (d.id === depositId ? res.record! : d)),
          },
        };
      },
      onCommitted: ({ nextState, revision, persistedAt }) => {
        applyCommittedTransactionState(nextState, revision, persistedAt);
        eventBus.emit(input.type === "REFUND" ? "DEPOSIT_REFUNDED" : "DEPOSIT_RECEIVED", {
          organizationId: orgId,
          entityId: depositId,
        });
      },
    });
    if (!txRes.ok) {
      notify(txRes.error || "Giao dịch cọc không hợp lệ.", "error");
      return { ok: false, error: txRes.error };
    }
    notify(`Đã ghi nhận giao dịch cọc (${input.type}): ${input.amount.toLocaleString("vi-VN")} đ qua Transaction Engine V3.`);
    return { ok: true, duplicate: txRes.duplicate };
  };

  const upsertPricingRule = (rule: Omit<PricingRule, "id" | "version"> & { id?: string }) => {
    setState((prev) => {
      const existing = rule.id ? (prev.pricingRules || []).find((r) => r.id === rule.id) : undefined;
      const saved: PricingRule = existing
        ? { ...existing, ...rule, id: existing.id, version: existing.version + 1 }
        : { ...rule, id: `pr-${Date.now()}`, version: 1 };
      const next = existing
        ? (prev.pricingRules || []).map((r) => (r.id === existing.id ? saved : r))
        : [saved, ...(prev.pricingRules || [])];
      return {
        ...prev,
        pricingRules: next,
        ...withAudit(prev, existing ? "Cập nhật biểu phí" : "Thêm biểu phí", saved.label, {
          organizationId: saved.organizationId,
          entityType: "pricing_rule",
          entityId: saved.id,
        }),
      };
    });
    notify("Đã lưu quy tắc biểu phí.");
  };

  const togglePricingRuleStatus = (ruleId: string) => {
    setState((prev) => ({
      ...prev,
      pricingRules: (prev.pricingRules || []).map((r) =>
        r.id === ruleId ? { ...r, status: r.status === "ACTIVE" ? "INACTIVE" : "ACTIVE" } : r
      ),
    }));
    notify("Đã cập nhật trạng thái quy tắc phí.");
  };

  const copyPricingRulesToBuilding = (orgId: string, fromBuildingId: string | undefined, toBuildingId: string) => {
    const source = (state.pricingRules || []).filter(
      (r) => r.organizationId === orgId && (fromBuildingId ? r.buildingId === fromBuildingId : !r.buildingId) && r.status === "ACTIVE"
    );
    if (source.length === 0) {
      notify("Không có quy tắc phí nguồn để sao chép.", "warning");
      return;
    }
    const clones: PricingRule[] = source.map((s, idx) => ({
      ...s,
      id: `pr-copy-${Date.now()}-${idx}`,
      buildingId: toBuildingId,
      roomId: undefined,
      contractId: undefined,
      version: 1,
    }));
    setState((prev) => ({
      ...prev,
      pricingRules: [...clones, ...(prev.pricingRules || [])],
      ...withAudit(prev, "Sao chép bảng phí sang tòa nhà", `${clones.length} quy tắc → ${toBuildingId}`, { organizationId: orgId }),
    }));
    notify(`Đã sao chép ${clones.length} quy tắc phí sang tòa nhà mới.`);
  };

  const recordMeterReading = (input: {
    roomId: string;
    type: MeterType;
    previousReading: number;
    currentReading: number;
    unitPrice: number;
    period: string;
    meterReplaced?: boolean;
    replacementReason?: string;
  }) => {
    const rm = state.rooms.find((r) => r.id === input.roomId);
    if (!rm) return { ok: false, error: "Không tìm thấy phòng." };
    const res = UtilityService.createReading(
      rm,
      { ...input, recordedBy: currentAccount.name },
      state.meterReadings
    );
    if (!res.ok || !res.reading) {
      notify(res.error || "Chỉ số công tơ không hợp lệ.", "error");
      return { ok: false, error: res.error };
    }
    // V1.2 A01: Automatically recalculate any PENDING_DATA / DRAFT invoices for this room & period!
    const nextReadings = [res.reading!, ...state.meterReadings];
    const autoRefresh = BillingService.refreshPendingInvoicesAfterMeterReading(
      rm.id,
      input.period,
      {
        contracts: state.contracts,
        rooms: state.rooms,
        tenants: state.tenants,
        pricingRules: state.pricingRules || [],
        meterReadings: nextReadings,
        existingInvoices: state.invoices,
      },
      currentAccount.name
    );

    setState((prev) => {
      const refreshedMap = new Map(autoRefresh.refreshed.map((inv) => [inv.id, inv]));
      return {
        ...prev,
        meterReadings: [res.reading!, ...prev.meterReadings],
        invoices:
          refreshedMap.size > 0
            ? prev.invoices.map((i) => refreshedMap.get(i.id) || i)
            : prev.invoices,
        ...withAudit(prev, `Ghi chỉ số ${input.type}`, `${rm.code} (${res.reading!.consumption} đơn vị)`, {
          organizationId: rm.organizationId,
          entityType: "meter_reading",
          entityId: res.reading!.id,
        }),
      };
    });
    emitSync("METER_READING_CREATED", rm.organizationId, res.reading.id);
    if (autoRefresh.refreshed.length > 0) {
      notify(
        `Đã ghi ${res.reading.consumption} & tự động cập nhật ${autoRefresh.refreshed.length} hóa đơn chờ dữ liệu.`
      );
    } else if (res.warning) {
      notify(res.warning, "warning");
    } else {
      notify(`Đã ghi nhận ${res.reading.consumption} (${res.reading.amount.toLocaleString("vi-VN")} đ).`);
    }
    return { ok: true, warning: res.warning };
  };

  const generateMonthlyInvoices = (organizationId: string, period: string) => {
    const res = BillingService.generateBatchInvoices({
      organizationId,
      period,
      contracts: state.contracts,
      rooms: state.rooms,
      tenants: state.tenants,
      pricingRules: state.pricingRules || [],
      meterReadings: state.meterReadings,
      existingInvoices: state.invoices,
      actor: currentAccount.name,
    });
    if (res.created.length === 0 && res.updatedPending.length === 0) {
      notify(`Tất cả hợp đồng kỳ ${period} đã có hóa đơn hợp lệ (chống trùng kỳ).`, "info");
      return 0;
    }
    setState((prev) => {
      const updatedMap = new Map(res.updatedPending.map((i) => [i.id, i]));
      const merged = prev.invoices.map((i) => updatedMap.get(i.id) || i);
      return {
        ...prev,
        invoices: [...res.created, ...merged],
        ...withAudit(
          prev,
          "Lập / Tính lại hóa đơn hàng loạt",
          `Tạo mới ${res.created.length}, cập nhật chờ ${res.updatedPending.length} kỳ ${period}`,
          { organizationId, entityType: "invoice_batch", entityId: period }
        ),
      };
    });
    emitSync("INVOICE_ISSUED", organizationId);
    notify(
      `Tạo mới ${res.created.length}, tính lại ${res.updatedPending.length} hóa đơn kỳ ${period}${
        res.pendingDataCount > 0 ? ` (${res.pendingDataCount} hóa đơn vẫn thiếu dữ liệu → PENDING_DATA)` : ""
      }.`
    );
    return res.created.length + res.updatedPending.length;
  };

  const recalculateInvoice = (invoiceId: string) => {
    const inv = state.invoices.find((i) => i.id === invoiceId);
    if (!inv) return { ok: false, error: "Không tìm thấy hóa đơn." };
    const allowed: UserRole[] = ["landlord", "org_owner", "property_manager", "accountant", "admin", "super_admin"];
    if (!allowed.includes(currentAccount.role)) {
      notify("Bạn không có quyền tính lại hóa đơn.", "error");
      return { ok: false, error: "Không có quyền tính lại hóa đơn." };
    }
    if (activeOrganization && inv.organizationId !== activeOrganization.id) {
      notify("Từ chối tính lại hóa đơn của tổ chức khác.", "error");
      return { ok: false, error: "Hóa đơn không thuộc tổ chức hiện tại." };
    }
    const res = BillingService.recalculateInvoice(
      inv,
      {
        contracts: state.contracts,
        rooms: state.rooms,
        tenants: state.tenants,
        pricingRules: state.pricingRules || [],
        meterReadings: state.meterReadings,
        existingInvoices: state.invoices,
      },
      currentAccount.name
    );
    if (!res.ok || !res.invoice) {
      notify(res.error || "Không thể tính lại hóa đơn.", "error");
      return { ok: false, error: res.error };
    }
    setState((prev) => ({
      ...prev,
      invoices: prev.invoices.map((i) => (i.id === invoiceId ? res.invoice! : i)),
      ...withAudit(prev, "Tính lại hóa đơn chờ dữ liệu", `${inv.code} → ${res.invoice!.status}`, {
        organizationId: inv.organizationId,
        entityType: "invoice",
        entityId: invoiceId,
      }),
    }));
    emitSync("INVOICE_CREATED", inv.organizationId, invoiceId);
    notify(
      res.invoice.status === "PENDING_DATA"
        ? `Hóa đơn ${inv.code} vẫn còn thiếu dữ liệu: ${(res.invoice.missingFields || []).join(", ")}.`
        : `Đã tính lại ${inv.code} (${res.invoice.totalAmount.toLocaleString("vi-VN")} đ) — sẵn sàng phát hành.`,
      res.invoice.status === "PENDING_DATA" ? "warning" : "success"
    );
    return { ok: true };
  };

  const recalculatePendingBatch = (organizationId: string, period?: string) => {
    const res = BillingService.recalculatePendingBatch(
      organizationId,
      period,
      {
        contracts: state.contracts,
        rooms: state.rooms,
        tenants: state.tenants,
        pricingRules: state.pricingRules || [],
        meterReadings: state.meterReadings,
        existingInvoices: state.invoices,
      },
      currentAccount.name
    );
    if (res.updated.length === 0) {
      notify("Không có hóa đơn PENDING_DATA nào cần tính lại.", "info");
      return 0;
    }
    const map = new Map(res.updated.map((i) => [i.id, i]));
    setState((prev) => ({
      ...prev,
      invoices: prev.invoices.map((i) => map.get(i.id) || i),
      ...withAudit(prev, "Tính lại hàng loạt hóa đơn PENDING_DATA", `${res.readyForReview} sẵn sàng, ${res.stillPending} còn thiếu`, {
        organizationId,
      }),
    }));
    notify(`Đã tính lại ${res.updated.length} hóa đơn (${res.readyForReview} sẵn sàng phát hành, ${res.stillPending} còn thiếu dữ liệu).`);
    return res.updated.length;
  };

  const issueInvoice: AppContextValue["issueInvoice"] = async (invoiceId) => {
    const invRef = state.invoices.find((i) => i.id === invoiceId);
    const orgId = invRef?.organizationId || activeOrganization?.id || "";
    const txRes = await runAppTransaction({
      requestId: `inv-issue-${invoiceId}`,
      domain: "INVOICE_ISSUE",
      account: currentAccount,
      organizationId: orgId,
      accountingPeriod: invRef?.period,
      effectiveDate: new Date(),
      resolveResourceOrgId: (auth) => auth.invoices.find((i) => i.id === invoiceId)?.organizationId,
      payload: { invoiceId },
      fallbackState: state,
      execute: (auth) => {
        const inv = auth.invoices.find((i) => i.id === invoiceId);
        if (!inv) return { ok: false, error: "Không tìm thấy hóa đơn." };
        const res = BillingService.issueInvoice(inv, currentAccount.name);
        if (!res.ok || !res.invoice) return { ok: false, error: res.error || "Chưa đủ điều kiện phát hành." };
        return {
          ok: true,
          resultRef: invoiceId,
          summary: `Phát hành hóa đơn ${inv.code}`,
          nextState: {
            ...auth,
            invoices: auth.invoices.map((i) => (i.id === invoiceId ? res.invoice! : i)),
          },
        };
      },
      onCommitted: ({ nextState, revision, persistedAt }) => {
        applyCommittedTransactionState(nextState, revision, persistedAt);
        eventBus.emit("INVOICE_ISSUED", { organizationId: orgId, entityId: invoiceId });
      },
    });
    if (!txRes.ok) {
      notify(txRes.error || "Chưa đủ điều kiện phát hành.", "error");
      return { ok: false, error: txRes.error };
    }
    notify(`Đã phát hành hóa đơn ${invRef?.code || invoiceId} qua Transaction Engine V3.`);
    return { ok: true, duplicate: txRes.duplicate };
  };

  const cancelInvoice: AppContextValue["cancelInvoice"] = async (invoiceId, reason) => {
    const invRef = state.invoices.find((i) => i.id === invoiceId);
    const orgId = invRef?.organizationId || activeOrganization?.id || "";
    const txRes = await runAppTransaction({
      requestId: `inv-cancel-${invoiceId}-${Date.now()}`,
      domain: "INVOICE_CANCEL",
      account: currentAccount,
      organizationId: orgId,
      accountingPeriod: invRef?.period,
      effectiveDate: new Date(),
      resolveResourceOrgId: (auth) => auth.invoices.find((i) => i.id === invoiceId)?.organizationId,
      payload: { invoiceId, reason },
      fallbackState: state,
      validate: () => (reason.trim() ? { ok: true } : { ok: false, error: "Bắt buộc nhập lý do hủy hóa đơn." }),
      execute: (auth) => {
        const inv = auth.invoices.find((i) => i.id === invoiceId);
        if (!inv) return { ok: false, error: "Không tìm thấy hóa đơn." };
        if (inv.paidAmount > 0) return { ok: false, error: "Không thể hủy hóa đơn đã thu tiền. Hãy đảo giao dịch trước." };
        return {
          ok: true,
          resultRef: invoiceId,
          summary: `Hủy hóa đơn ${inv.code}: ${reason.trim()}`,
          nextState: {
            ...auth,
            invoices: auth.invoices.map((i) =>
              i.id === invoiceId ? { ...i, status: "CANCELLED", cancelReason: reason.trim() } : i
            ),
          },
        };
      },
      onCommitted: ({ nextState, revision, persistedAt }) => {
        applyCommittedTransactionState(nextState, revision, persistedAt);
      },
    });
    if (!txRes.ok) {
      notify(txRes.error || "Không thể hủy hóa đơn.", "error");
      return { ok: false, error: txRes.error };
    }
    notify(`Đã hủy hóa đơn ${invRef?.code || invoiceId} qua Transaction Engine V3.`);
    return { ok: true, duplicate: txRes.duplicate };
  };

  const recordInvoicePayment: AppContextValue["recordInvoicePayment"] = async (invoiceId, amount, method, options) => {
    const invRef = state.invoices.find((i) => i.id === invoiceId);
    const orgId = invRef?.organizationId || activeOrganization?.id || "";
    const reqId = options?.requestId || `pay-${invoiceId}-${amount}-${method}-${Date.now()}`;
    let paymentId = "";
    let paidStatus = "";
    const txRes = await runAppTransaction({
      requestId: reqId,
      domain: "PAYMENT_RECEIPT",
      account: currentAccount,
      organizationId: orgId,
      effectiveDate: options?.effectiveDate || new Date(),
      accountingPeriod: options?.effectiveDate ? undefined : invRef?.period,
      resolveResourceOrgId: (auth) => auth.invoices.find((i) => i.id === invoiceId)?.organizationId,
      payload: { invoiceId, amount, method },
      fallbackState: state,
      execute: (auth) => {
        const inv = auth.invoices.find((i) => i.id === invoiceId);
        if (!inv) return { ok: false, error: "Không tìm thấy hóa đơn." };
        const res = PaymentService.recordPayment(inv, auth.payments, {
          amount,
          method,
          collectedBy: currentAccount.name,
        });
        if (!res.ok || !res.payment || !res.updatedInvoice) {
          return { ok: false, error: res.error || "Không thể ghi nhận thanh toán." };
        }
        paymentId = res.payment.id;
        paidStatus = res.updatedInvoice.status;
        return {
          ok: true,
          resultRef: res.payment.id,
          summary: `Thu ${res.payment.amount.toLocaleString("vi-VN")} đ cho ${inv.code} (${paidStatus})`,
          nextState: {
            ...auth,
            invoices: auth.invoices.map((i) => (i.id === invoiceId ? res.updatedInvoice! : i)),
            payments: [res.payment, ...auth.payments],
          },
        };
      },
      onCommitted: ({ nextState, revision, persistedAt }) => {
        applyCommittedTransactionState(nextState, revision, persistedAt);
        eventBus.emit("PAYMENT_CONFIRMED", { organizationId: orgId, entityId: paymentId });
      },
    });
    if (!txRes.ok) {
      notify(txRes.error || "Không thể ghi nhận thanh toán.", "warning");
      return { ok: false, error: txRes.error };
    }
    if (txRes.duplicate) {
      notify("Yêu cầu thu tiền trùng đã được xử lý trước đó — không thu trùng.", "info");
      return { ok: true, duplicate: true };
    }
    notify(`Đã thu ${amount.toLocaleString("vi-VN")} đ (${paidStatus === "PAID" ? "Đã thanh toán đủ" : "Thu một phần"}) qua Transaction Engine V3.`);
    return { ok: true };
  };

  const reversePayment: AppContextValue["reversePayment"] = async (paymentId, reason) => {
    const payRef = state.payments.find((p) => p.id === paymentId);
    const orgId = payRef?.organizationId || activeOrganization?.id || "";
    const txRes = await runAppTransaction({
      requestId: `revpay-${paymentId}`,
      domain: "PAYMENT_REVERSAL",
      account: currentAccount,
      organizationId: orgId,
      effectiveDate: new Date(),
      resolveResourceOrgId: (auth) => auth.payments.find((p) => p.id === paymentId)?.organizationId,
      payload: { paymentId, reason },
      fallbackState: state,
      execute: (auth) => {
        const pay = auth.payments.find((p) => p.id === paymentId);
        const inv = pay ? auth.invoices.find((i) => i.id === pay.invoiceId) : undefined;
        if (!pay || !inv) return { ok: false, error: "Không tìm thấy giao dịch hoặc hóa đơn." };
        const res = PaymentService.reversePayment(pay, inv, reason);
        if (!res.ok || !res.updatedPayment || !res.updatedInvoice) {
          return { ok: false, error: res.error || "Không thể đảo giao dịch." };
        }
        return {
          ok: true,
          resultRef: pay.id,
          summary: `Đảo giao dịch ${pay.reference}: ${reason}`,
          nextState: {
            ...auth,
            payments: auth.payments.map((p) => (p.id === paymentId ? res.updatedPayment! : p)),
            invoices: auth.invoices.map((i) => (i.id === inv.id ? res.updatedInvoice! : i)),
          },
        };
      },
      onCommitted: ({ nextState, revision, persistedAt }) => {
        applyCommittedTransactionState(nextState, revision, persistedAt);
        eventBus.emit("PAYMENT_REVERSED", { organizationId: orgId, entityId: paymentId });
      },
    });
    if (!txRes.ok) {
      notify(txRes.error || "Không thể đảo giao dịch.", "error");
      return { ok: false, error: txRes.error };
    }
    notify(`Đã đảo giao dịch ${payRef?.reference || paymentId} qua Transaction Engine V3.`);
    return { ok: true, duplicate: txRes.duplicate };
  };

  const addExpense: AppContextValue["addExpense"] = async (input) => {
    const orgId = input.organizationId || activeOrganization?.id || "";
    const txRes = await runAppTransaction({
      requestId: `exp-${orgId}-${input.date}-${input.amount}-${Date.now()}`,
      domain: "EXPENSE_PAYMENT",
      account: currentAccount,
      organizationId: orgId,
      effectiveDate: input.date || new Date(),
      isCreation: true,
      resolveResourceOrgIds: input.buildingId
        ? (auth) => [
            auth.organizations.find((o) => o.id === orgId)?.id,
            auth.buildings.find((b) => b.id === input.buildingId)?.organizationId,
          ]
        : undefined,
      payload: input,
      fallbackState: state,
      validate: () =>
        Number.isFinite(input.amount) && input.amount > 0
          ? { ok: true }
          : { ok: false, error: "Số tiền chi phí phải lớn hơn 0." },
      execute: (auth) => {
        const exp: ExpenseRecord = { ...input, id: `exp-${Date.now()}`, createdBy: currentAccount.name };
        return {
          ok: true,
          resultRef: exp.id,
          summary: `Chi phí ${exp.description}: ${exp.amount.toLocaleString("vi-VN")} đ`,
          nextState: {
            ...auth,
            expenses: [exp, ...(auth.expenses || [])],
          },
        };
      },
      onCommitted: ({ nextState, revision, persistedAt }) => {
        applyCommittedTransactionState(nextState, revision, persistedAt);
      },
    });
    if (!txRes.ok) {
      notify(txRes.error || "Không ghi nhận được chi phí.", "error");
      return { ok: false, error: txRes.error };
    }
    notify("Đã ghi nhận khoản chi phí qua Transaction Engine V3.");
    return { ok: true, duplicate: txRes.duplicate };
  };

  const createMaintenanceTicket = (
    input: Omit<MaintenanceTicket, "id" | "code" | "createdAt" | "status" | "actualCost">
  ) => {
    const ticket: MaintenanceTicket = {
      ...input,
      id: `mt-${Date.now()}`,
      code: `BT-${String(state.maintenanceTickets.length + 1).padStart(3, "0")}`,
      status: "OPEN",
      actualCost: 0,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setState((prev) => ({
      ...prev,
      maintenanceTickets: [ticket, ...prev.maintenanceTickets],
      ...withAudit(prev, "Tạo yêu cầu bảo trì", `${ticket.code} - ${ticket.title}`, {
        organizationId: ticket.organizationId,
        entityType: "maintenance",
        entityId: ticket.id,
      }),
    }));
    emitSync("MAINTENANCE_CREATED", ticket.organizationId, ticket.id);
    notify(`Đã tạo phiếu bảo trì ${ticket.code}`);
  };

  const updateMaintenanceStatus = (ticketId: string, status: MaintenanceStatus, actualCost?: number) => {
    const tk = state.maintenanceTickets.find((t) => t.id === ticketId);
    setState((prev) => ({
      ...prev,
      maintenanceTickets: prev.maintenanceTickets.map((t) =>
        t.id === ticketId
          ? {
              ...t,
              status,
              actualCost: actualCost !== undefined ? Math.max(0, Math.round(actualCost)) : t.actualCost,
              resolvedAt: status === "RESOLVED" || status === "CLOSED" ? new Date().toISOString().slice(0, 10) : t.resolvedAt,
            }
          : t
      ),
      ...withAudit(prev, `Cập nhật bảo trì → ${status}`, tk?.code || ticketId, {
        organizationId: tk?.organizationId,
        entityType: "maintenance",
        entityId: ticketId,
      }),
    }));
    if (status === "RESOLVED") emitSync("MAINTENANCE_RESOLVED", tk?.organizationId, ticketId);
    notify("Đã cập nhật tiến độ xử lý bảo trì.");
  };

  const updateLeadStage = (leadId: string, stage: AppStateData["leads"][number]["stage"]) => {
    setState((prev) => ({
      ...prev,
      leads: prev.leads.map((l) => (l.id === leadId ? { ...l, stage } : l)),
    }));
    notify("Đã chuyển giai đoạn khách hàng.");
  };

  const addLead = (input: Omit<AppStateData["leads"][number], "id" | "createdAt">) => {
    setState((prev) => ({
      ...prev,
      leads: [
        { ...input, id: `ld-${Date.now()}`, createdAt: new Date().toISOString().slice(0, 10) },
        ...prev.leads,
      ],
    }));
    notify("Đã thêm khách hàng tiềm năng vào CRM.");
  };

  const addSharedExpense = (title: string, amount: number, paidBy: string, splitCount: number) => {
    setState((prev) => ({
      ...prev,
      sharedExpenses: [
        { id: `se-${Date.now()}`, title, amount, paidBy, splitCount, date: new Date().toISOString().slice(0, 10), settled: false },
        ...prev.sharedExpenses,
      ],
    }));
    notify("Đã thêm khoản chi phí chung.");
  };

  const toggleSharedExpenseSettled = (id: string) => {
    setState((prev) => ({
      ...prev,
      sharedExpenses: prev.sharedExpenses.map((e) => (e.id === id ? { ...e, settled: !e.settled } : e)),
    }));
  };

  const changeSubscriptionPlan = (orgId: string, planId: string) => {
    setState((prev) => ({
      ...prev,
      activePlanByOrg: { ...prev.activePlanByOrg, [orgId]: planId },
      ...withAudit(prev, "Đổi gói SaaS", `${orgId} → ${planId}`, { organizationId: orgId }),
    }));
    notify("Đã cập nhật gói dịch vụ (dữ liệu hiện có được giữ nguyên).");
  };

  const updateBrandConfig = (partial: Partial<BrandConfig>) => {
    setState((prev) => ({
      ...prev,
      brandConfig: { ...prev.brandConfig, ...partial },
      ...withAudit(prev, "Cập nhật nhận diện thương hiệu", partial.brandName || "BrandConfig"),
    }));
    notify("Đã lưu cấu hình thương hiệu NESTRA.");
  };

  const toggleFeatureFlag = (flag: FeatureFlagKey) => {
    setState((prev) => ({
      ...prev,
      featureFlags: { ...prev.featureFlags, [flag]: !prev.featureFlags[flag] },
      ...withAudit(prev, "Bật/tắt Feature Flag", flag),
    }));
    notify(`Đã cập nhật cờ tính năng ${flag}`, "info");
  };

  const resolveVerification = (requestId: string, decision: "VERIFIED" | "REJECTED") => {
    setState((prev) => {
      const req = prev.verificationRequests.find((r) => r.id === requestId);
      return {
        ...prev,
        verificationRequests: prev.verificationRequests.map((r) =>
          r.id === requestId ? { ...r, status: decision } : r
        ),
        listings: req
          ? prev.listings.map((l) =>
              l.id === req.listingId
                ? {
                    ...l,
                    isVerified: decision === "VERIFIED",
                    verificationBadges:
                      decision === "VERIFIED"
                        ? ["Xác thực SĐT", "Xác thực địa chỉ", "Hình ảnh thực tế", "Quyền cho thuê"]
                        : l.verificationBadges,
                  }
                : l
            )
          : prev.listings,
        ...withAudit(prev, `Kiểm duyệt xác thực: ${decision}`, requestId),
      };
    });
    notify(decision === "VERIFIED" ? "Đã phê duyệt xác thực tin đăng." : "Đã từ chối hồ sơ xác thực.");
  };

  const resolveAbuseReport = (reportId: string) => {
    setState((prev) => ({
      ...prev,
      abuseReports: prev.abuseReports.map((r) => (r.id === reportId ? { ...r, status: "RESOLVED" } : r)),
    }));
    notify("Đã đánh dấu xử lý xong báo cáo.");
  };

  const upsertMasterDataItem = (item: Omit<MasterDataItem, "id" | "createdAt" | "updatedAt"> & { id?: string }) => {
    const today = new Date().toISOString().slice(0, 10);
    setState((prev) => {
      const list = prev.masterDataItems || [];
      const existing = item.id ? list.find((m) => m.id === item.id) : undefined;
      if (!existing && list.some((m) => m.group === item.group && m.code.toUpperCase() === item.code.toUpperCase())) {
        notify(`Mã ${item.code} đã tồn tại trong nhóm ${item.group}.`, "warning");
        return prev;
      }
      const next: MasterDataItem[] = existing
        ? list.map((m) => (m.id === existing.id ? { ...existing, ...item, updatedAt: today } : m))
        : [{ ...item, id: `md-${Date.now()}`, createdAt: today, updatedAt: today }, ...list];
      return {
        ...prev,
        masterDataItems: next,
        ...withAudit(prev, existing ? "Cập nhật Master Data" : "Thêm Master Data", `${item.group}: ${item.code}`),
      };
    });
    notify("Đã lưu danh mục Master Data.");
  };

  const toggleMasterDataStatus = (id: string) => {
    setState((prev) => ({
      ...prev,
      masterDataItems: (prev.masterDataItems || []).map((m) =>
        m.id === id ? { ...m, status: m.status === "ACTIVE" ? "INACTIVE" : "ACTIVE" } : m
      ),
    }));
    notify("Đã cập nhật trạng thái danh mục.");
  };

  const markAllNotificationsRead = () => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  };

  // ================= V1.2 PROPERTY & OPERATIONAL ACTIONS =================
  const createProperty = (input: Omit<PropertyRecord, "id" | "createdAt">) => {
    const prop: PropertyRecord = { ...input, id: `prop-${Date.now()}`, createdAt: new Date().toISOString().slice(0, 10) };
    setState((prev) => ({
      ...prev,
      properties: [prop, ...(prev.properties || [])],
      ...withAudit(prev, "Tạo bất động sản", prop.name, { organizationId: prop.organizationId, entityType: "property", entityId: prop.id }),
    }));
    notify(`Đã thêm bất động sản ${prop.name}.`);
  };

  const updateBuildingLocation = async (
    buildingId: string,
    lat: number,
    lng: number,
    options?: {
      syncListings?: boolean;
      overwriteConfirmedListings?: boolean;
      confirmed?: boolean;
      requestId?: string;
    }
  ): Promise<{
    ok: boolean;
    updatedListings?: number;
    skippedConfirmedListings?: number;
    error?: string;
  }> => {
    const activeOrgId = activeOrganization?.id || state.organizations[0]?.id || "";
    const requestId =
      options?.requestId ||
      `bld-loc-${buildingId}-${Math.round(lat * 1e6)}-${Math.round(lng * 1e6)}-${options?.syncListings ? "s" : "n"}`;

    let mutationCounts: { updatedListings?: number; skippedConfirmedListings?: number } = {};
    let buildingLabel = buildingId;

    const txRes = await runAppTransaction({
      requestId,
      domain: "BUILDING_LOCATION_UPDATE",
      account: currentAccount,
      organizationId: activeOrgId,
      requireResourceOwnership: true,
      resolveResourceOrgId: (auth) =>
        (auth.buildings || []).find((b) => b.id === buildingId)?.organizationId,
      payload: {
        buildingId,
        lat,
        lng,
        confirmed: options?.confirmed ?? true,
        syncListings: Boolean(options?.syncListings),
        overwriteConfirmedListings: Boolean(options?.overwriteConfirmedListings),
      },
      fallbackState: state,
      execute: (auth) => {
        const res = applyBuildingLocationMutation(auth, {
          buildingId,
          organizationId: activeOrgId,
          lat,
          lng,
          confirmed: options?.confirmed ?? true,
          syncListings: Boolean(options?.syncListings),
          overwriteConfirmedListings: Boolean(options?.overwriteConfirmedListings),
        });
        if (!res.ok || !res.nextState || !res.building) {
          return { ok: false, error: res.error || "Không thể cập nhật vị trí tòa nhà." };
        }
        mutationCounts = {
          updatedListings: res.updatedListings,
          skippedConfirmedListings: res.skippedConfirmedListings,
        };
        buildingLabel = res.building.name;
        return {
          ok: true,
          nextState: res.nextState,
          resultRef: res.building.id,
          summary: res.summary,
        };
      },
      onCommitted: ({ nextState }) => {
        setState(nextState);
      },
      onSyncRecovery: (reloaded) => {
        setState(reloaded);
      },
    });

    if (!txRes.ok) {
      return { ok: false, error: txRes.error || "Không thể lưu vị trí tòa nhà xuống dữ liệu bền vững." };
    }
    if (txRes.duplicate) {
      return { ok: true, ...mutationCounts };
    }
    notify(
      `Đã lưu tọa độ tòa nhà ${buildingLabel}` +
        (options?.syncListings
          ? ` và đồng bộ ${mutationCounts.updatedListings ?? 0} tin đăng.`
          : ".")
    );
    return { ok: true, ...mutationCounts };
  };

  const createFloor = (input: Omit<FloorRecord, "id">) => {
    const floor: FloorRecord = { ...input, id: `flr-${input.buildingId}-${input.sortOrder}-${Date.now().toString().slice(-3)}` };
    setState((prev) => ({
      ...prev,
      floors: [...(prev.floors || []), floor],
      ...withAudit(prev, "Tạo tầng mới", floor.name, { organizationId: floor.organizationId, entityType: "floor", entityId: floor.id }),
    }));
    notify(`Đã tạo ${floor.name}.`);
  };

  const copyFloorStructure = (sourceFloorId: string, targetFloorNumber: number, targetFloorName: string) => {
    const srcFloor = (state.floors || []).find((f) => f.id === sourceFloorId);
    if (!srcFloor) return { ok: false, error: "Không tìm thấy tầng nguồn." };
    const srcRooms = state.rooms.filter((r) => r.buildingId === srcFloor.buildingId && r.floor === srcFloor.sortOrder);
    const res = PropertyService.copyFloorStructure({
      sourceFloor: srcFloor,
      targetFloorNumber,
      targetFloorName,
      sourceRooms: srcRooms,
      existingRooms: state.rooms,
    });
    setState((prev) => ({
      ...prev,
      floors: [...(prev.floors || []), res.floor],
      rooms: [...res.rooms, ...prev.rooms],
      ...withAudit(prev, "Sao chép cấu trúc tầng", `${srcFloor.name} → ${targetFloorName} (${res.rooms.length} phòng)`, {
        organizationId: srcFloor.organizationId,
      }),
    }));
    notify(`Đã sao chép cấu trúc sang ${targetFloorName} (${res.rooms.length} phòng mới, không sao chép khách thuê).`);
    return { ok: true, createdCount: res.rooms.length };
  };

  const bulkCreateRooms = (roomsToAdd: Room[]) => {
    if (roomsToAdd.length === 0) return 0;
    setState((prev) => ({
      ...prev,
      rooms: [...roomsToAdd, ...prev.rooms],
      ...withAudit(prev, "Tạo phòng hàng loạt", `${roomsToAdd.length} phòng`, {
        organizationId: roomsToAdd[0].organizationId,
        entityType: "room_bulk",
      }),
    }));
    notify(`Đã tạo thành công ${roomsToAdd.length} phòng.`);
    return roomsToAdd.length;
  };

  const createBedsForRoom = (roomId: string, count: number, pricePerBed: number) => {
    const room = state.rooms.find((r) => r.id === roomId);
    if (!room) return;
    const beds = PropertyService.createBedsForRoom(room, count, pricePerBed);
    setState((prev) => ({
      ...prev,
      beds: [...(prev.beds || []), ...beds],
      rooms: prev.rooms.map((r) =>
        r.id === roomId ? { ...r, rentalMode: "per_bed", maxOccupants: Math.max(r.maxOccupants, count), bedIds: beds.map((b) => b.id) } : r
      ),
      ...withAudit(prev, "Khởi tạo giường KTX", `${room.code}: ${beds.length} giường`, { organizationId: room.organizationId }),
    }));
    notify(`Đã tạo ${beds.length} giường cho phòng ${room.code}.`);
  };

  const addAsset = (input: Omit<AssetRecord, "id">) => {
    const asset: AssetRecord = { ...input, id: `ast-${Date.now()}` };
    setState((prev) => ({
      ...prev,
      assets: [asset, ...(prev.assets || [])],
      ...withAudit(prev, "Thêm tài sản", `${asset.code} — ${asset.name}`, { organizationId: asset.organizationId }),
    }));
    notify(`Đã nhập tài sản ${asset.name}.`);
  };

  const updateAssetStatus = (assetId: string, status: AssetStatus) => {
    setState((prev) => ({
      ...prev,
      assets: (prev.assets || []).map((a) => (a.id === assetId ? { ...a, status } : a)),
    }));
    notify("Đã cập nhật trạng thái tài sản.");
  };

  const addStaffMember = (input: Omit<StaffMember, "id">) => {
    const member: StaffMember = { ...input, id: `stf-${Date.now()}` };
    setState((prev) => ({
      ...prev,
      staffMembers: [member, ...(prev.staffMembers || [])],
      ...withAudit(prev, "Thêm nhân viên", `${member.name} (${member.role})`, { organizationId: member.organizationId }),
    }));
    notify(`Đã thêm nhân viên ${member.name}.`);
  };

  const createHandover = (input: Omit<HandoverRecord, "id" | "code" | "createdAt" | "signatureLabel">) => {
    const now = new Date().toISOString();
    const record: HandoverRecord = {
      ...input,
      id: `hnd-${Date.now()}`,
      code: `BB-${now.slice(0, 7).replace("-", "")}-${String((state.handovers?.length ?? 0) + 1).padStart(4, "0")}`,
      signatureLabel: "demo_simulated",
      createdAt: now,
    };
    setState((prev) => ({
      ...prev,
      handovers: [record, ...(prev.handovers || [])],
      ...withAudit(prev, `Lập biên bản bàn giao (${record.type})`, record.code, { organizationId: record.organizationId }),
    }));
    notify(`Đã lập biên bản ${record.code} (Xác nhận mô phỏng Demo).`);
  };

  const addCashTransaction: AppContextValue["addCashTransaction"] = async (input) => {
    const orgId = input.organizationId || activeOrganization?.id || "";
    let voucher = "";
    const txRes = await runAppTransaction({
      requestId: `cash-${orgId}-${input.date}-${input.type}-${input.amount}-${Date.now()}`,
      domain: "CASH_TRANSACTION",
      account: currentAccount,
      organizationId: orgId,
      effectiveDate: input.date || new Date(),
      resolveResourceOrgId: (auth) =>
        (auth.cashAccounts || []).find((a) => a.id === input.accountId)?.organizationId,
      payload: input,
      fallbackState: state,
      validate: () =>
        Number.isFinite(input.amount) && input.amount > 0
          ? { ok: true }
          : { ok: false, error: "Số tiền phiếu thu/chi phải lớn hơn 0." },
      execute: (auth) => {
        const prefix = input.type === "RECEIPT" ? "PTQ" : input.type === "PAYMENT" ? "PCQ" : "CKQ";
        voucher = `${prefix}-${String((auth.cashTransactions?.length ?? 0) + 1).padStart(5, "0")}`;
        const tx: CashTransaction = {
          ...input,
          id: `ctx-${Date.now()}`,
          voucherNumber: voucher,
          createdBy: currentAccount.name,
        };
        return {
          ok: true,
          resultRef: tx.id,
          summary: `Sổ quỹ ${tx.type} ${voucher}: ${tx.amount.toLocaleString("vi-VN")} đ`,
          nextState: {
            ...auth,
            cashTransactions: [tx, ...(auth.cashTransactions || [])],
          },
        };
      },
      onCommitted: ({ nextState, revision, persistedAt }) => {
        applyCommittedTransactionState(nextState, revision, persistedAt);
      },
    });
    if (!txRes.ok) {
      notify(txRes.error || "Số tiền không hợp lệ.", "error");
      return { ok: false, error: txRes.error };
    }
    notify(`Đã ghi nhận ${voucher} qua Transaction Engine V3.`);
    return { ok: true, duplicate: txRes.duplicate };
  };

  const addDebtPromise = (input: Omit<DebtPromise, "id" | "createdAt" | "createdBy" | "status">) => {
    const allowed: UserRole[] = ["landlord", "org_owner", "property_manager", "accountant", "admin", "super_admin"];
    if (!allowed.includes(currentAccount.role)) {
      notify("Bạn không có quyền ghi cam kết thanh toán.", "error");
      return;
    }
    if (!Number.isFinite(input.promisedAmount) || input.promisedAmount <= 0) {
      notify("Số tiền cam kết phải lớn hơn 0.", "error");
      return;
    }
    if (activeOrganization && input.organizationId !== activeOrganization.id) {
      notify("Từ chối ghi cam kết cho tổ chức khác.", "error");
      return;
    }
    const dp: DebtPromise = {
      ...input,
      id: `dpr-${Date.now()}`,
      createdAt: new Date().toISOString(),
      createdBy: currentAccount.name,
      status: "OPEN",
    };
    setState((prev) => ({
      ...prev,
      debtPromises: [dp, ...(prev.debtPromises || [])],
      ...withAudit(prev, "Ghi cam kết thanh toán", `${dp.promisedDate} — ${dp.promisedAmount.toLocaleString("vi-VN")} đ`, { organizationId: dp.organizationId }),
    }));
    notify("Đã lưu cam kết thanh toán.");
  };

  const transferRoom: AppContextValue["transferRoom"] = async (input) => {
    const ctrRef = state.contracts.find((c) => c.id === input.contractId);
    const orgId = ctrRef?.organizationId || activeOrganization?.id || currentAccount.organizationId || "";
    let summaryText = "";
    let toRoomId = input.toRoomId;
    const txRes = await runAppTransaction({
      requestId: `transfer-${input.contractId}-${input.toRoomId}-${input.transferDate}`,
      domain: "ROOM_TRANSFER",
      account: currentAccount,
      organizationId: orgId,
      effectiveDate: input.transferDate,
      resolveResourceOrgIds: (auth) => {
        const ctr = auth.contracts.find((c) => c.id === input.contractId);
        const fromRoom = ctr ? auth.rooms.find((r) => r.id === ctr.roomId) : undefined;
        const toRoom = auth.rooms.find((r) => r.id === input.toRoomId);
        return [ctr?.organizationId, fromRoom?.organizationId, toRoom?.organizationId];
      },
      payload: input,
      fallbackState: state,
      execute: (auth) => {
        const ctr = auth.contracts.find((c) => c.id === input.contractId);
        const fromRoom = ctr ? auth.rooms.find((r) => r.id === ctr.roomId) : undefined;
        const toRoom = auth.rooms.find((r) => r.id === input.toRoomId);
        if (!ctr || !fromRoom || !toRoom) return { ok: false, error: "Không tìm thấy hợp đồng hoặc phòng." };
        const res = OperationsService.executeRoomTransfer({
          contract: ctr,
          fromRoom,
          toRoom,
          transferDate: input.transferDate,
          newMonthlyRent: input.newMonthlyRent,
          existingContracts: auth.contracts,
          actor: currentAccount.name,
          reason: input.reason,
        });
        if (!res.ok || !res.closedContract || !res.newContract || !res.updatedFromRoom || !res.updatedToRoom) {
          return { ok: false, error: res.error || "Không thể chuyển phòng." };
        }
        toRoomId = toRoom.id;
        summaryText = `${fromRoom.code} → ${toRoom.code}`;
        return {
          ok: true,
          resultRef: res.newContract.id,
          summary: `Chuyển phòng ${fromRoom.code} → ${toRoom.code} (${res.newContract.code})`,
          nextState: {
            ...auth,
            contracts: [res.newContract, ...auth.contracts.map((c) => (c.id === ctr.id ? res.closedContract! : c))],
            rooms: auth.rooms.map((r) =>
              r.id === fromRoom.id ? res.updatedFromRoom! : r.id === toRoom.id ? res.updatedToRoom! : r
            ),
            tenants: auth.tenants.map((t) => (t.id === ctr.tenantId ? { ...t, roomId: toRoom.id } : t)),
            ...withAudit(auth, "Chuyển phòng", `${fromRoom.code} → ${toRoom.code} (${res.newContract.code})`, { organizationId: ctr.organizationId }),
          },
        };
      },
      onCommitted: ({ nextState, revision, persistedAt }) => {
        applyCommittedTransactionState(nextState, revision, persistedAt);
        emitSync("ROOM_UPDATED", orgId, toRoomId);
      },
    });
    if (!txRes.ok) {
      notify(txRes.error || "Không thể chuyển phòng.", "error");
      return { ok: false, error: txRes.error };
    }
    if (txRes.duplicate) {
      notify("Yêu cầu chuyển phòng đã được xử lý trước đó.", "info");
      return { ok: true, duplicate: true };
    }
    notify(`Đã chuyển phòng ${summaryText} (bảo toàn lịch sử & tiền cọc).`);
    return { ok: true };
  };

  const renewContract: AppContextValue["renewContract"] = async (input) => {
    const orgId = state.contracts.find((c) => c.id === input.contractId)?.organizationId || activeOrganization?.id || "";
    let renewedCode = "";
    let renewedId = "";
    const txRes = await runAppTransaction({
      requestId: `renew-${input.contractId}-${input.newEndDate}`,
      domain: "CONTRACT_RENEWAL",
      account: currentAccount,
      organizationId: orgId,
      effectiveDate: new Date(),
      resolveResourceOrgId: (auth) => auth.contracts.find((c) => c.id === input.contractId)?.organizationId,
      payload: input,
      fallbackState: state,
      execute: (auth) => {
        const ctr = auth.contracts.find((c) => c.id === input.contractId);
        if (!ctr) return { ok: false, error: "Không tìm thấy hợp đồng." };
        const res = OperationsService.renewContract({
          contract: ctr,
          newEndDate: input.newEndDate,
          newMonthlyRent: input.newMonthlyRent,
          existingContracts: auth.contracts,
          actor: currentAccount.name,
        });
        if (!res.ok || !res.previousContract || !res.renewedContract) {
          return { ok: false, error: res.error || "Không thể gia hạn hợp đồng." };
        }
        renewedCode = res.renewedContract.code;
        renewedId = res.renewedContract.id;
        return {
          ok: true,
          resultRef: renewedId,
          summary: `Gia hạn hợp đồng ${ctr.code} → ${renewedCode}`,
          nextState: {
            ...auth,
            contracts: [
              res.renewedContract,
              ...auth.contracts.map((c) => (c.id === ctr.id ? res.previousContract! : c)),
            ],
          },
        };
      },
      onCommitted: ({ nextState, revision, persistedAt }) => {
        applyCommittedTransactionState(nextState, revision, persistedAt);
        eventBus.emit("CONTRACT_CREATED", { organizationId: orgId, entityId: renewedId });
      },
    });
    if (!txRes.ok) {
      notify(txRes.error || "Không thể gia hạn hợp đồng.", "error");
      return { ok: false, error: txRes.error };
    }
    notify(`Đã tạo hợp đồng gia hạn ${renewedCode} qua Transaction Engine V3.`);
    return { ok: true, duplicate: txRes.duplicate };
  };

  const addContractAppendix = (
    contractId: string,
    input: { title: string; effectiveDate: string; changesSummary: string; monthlyRentOverride?: number }
  ) => {
    const allowed: UserRole[] = ["landlord", "org_owner", "property_manager", "building_manager", "accountant", "admin", "super_admin"];
    if (!allowed.includes(currentAccount.role)) {
      notify("Bạn không có quyền thêm phụ lục hợp đồng.", "error");
      return;
    }
    const ctr = state.contracts.find((c) => c.id === contractId);
    if (!ctr) return;
    if (activeOrganization && ctr.organizationId !== activeOrganization.id) {
      notify("Từ chối thêm phụ lục cho hợp đồng tổ chức khác.", "error");
      return;
    }
    if (!input.title.trim() || !input.changesSummary.trim()) {
      notify("Vui lòng nhập đầy đủ tiêu đề và nội dung phụ lục.", "error");
      return;
    }
    const res = OperationsService.addAppendix(ctr, { ...input, createdBy: currentAccount.name });
    setState((prev) => ({
      ...prev,
      contracts: prev.contracts.map((c) => (c.id === contractId ? res.contract : c)),
      ...withAudit(prev, "Thêm phụ lục hợp đồng", `${ctr.code} — v${res.appendix.version}: ${input.title}`, { organizationId: ctr.organizationId }),
    }));
    notify(`Đã thêm phụ lục "${input.title}" vào ${ctr.code}.`);
  };

  const applyBulkRentAdjustment = (roomIds: string[], percentChange: number, reason: string) => {
    const setIds = new Set(roomIds);
    const now = new Date().toISOString();
    let count = 0;
    const histories: NonNullable<AppStateData["priceHistory"]> = [];
    setState((prev) => {
      const nextRooms = prev.rooms.map((r) => {
        if (!setIds.has(r.id) || r.status === "OCCUPIED") return r;
        const newPrice = Math.round(r.baseRent * (1 + percentChange / 100));
        count++;
        histories.push({
          id: `ph-${Date.now()}-${r.id}`,
          organizationId: r.organizationId,
          roomId: r.id,
          roomCode: r.code,
          oldPrice: r.baseRent,
          newPrice,
          effectiveDate: now.slice(0, 10),
          reason,
          source: "bulk",
          approvedBy: currentAccount.name,
          createdAt: now,
        });
        return { ...r, baseRent: newPrice };
      });
      return {
        ...prev,
        rooms: nextRooms,
        priceHistory: [...histories, ...(prev.priceHistory || [])],
        ...withAudit(prev, "Điều chỉnh giá phòng trống", `${count} phòng (${percentChange > 0 ? "+" : ""}${percentChange}%)`),
      };
    });
    notify(`Đã cập nhật giá cho ${count} phòng trống (không sửa hợp đồng đang hiệu lực).`);
    return count;
  };

  const createQRCode = (input: { organizationId: string; type: QRCodeType; targetId: string; targetLabel: string; expiresDays?: number }) => {
    const rec = QRService.createRecord(input);
    setState((prev) => ({
      ...prev,
      qrCodes: [rec, ...(prev.qrCodes || [])],
      ...withAudit(prev, "Tạo mã QR", `${rec.type}: ${rec.targetLabel}`, { organizationId: rec.organizationId }),
    }));
    notify(`Đã tạo mã QR cho ${rec.targetLabel}.`);
    return rec;
  };

  const revokeQRCode = (qrId: string) => {
    setState((prev) => ({
      ...prev,
      qrCodes: (prev.qrCodes || []).map((q) => (q.id === qrId ? { ...q, revoked: true } : q)),
    }));
    notify("Đã thu hồi mã QR.", "info");
  };

  // ==================== V1.3.0 ACTIONS ====================
  const createRoomTransferOrder: AppContextValue["createRoomTransferOrder"] = async (input) => {
    const orgId = state.contracts.find((c) => c.id === input.contractId)?.organizationId || activeOrganization?.id || "";
    let transferCode = "";
    const txRes = await runAppTransaction({
      requestId: `rto-create-${input.contractId}-${input.toRoomId}-${input.scheduledTransferDate}`,
      domain: "ROOM_TRANSFER",
      account: currentAccount,
      organizationId: orgId,
      effectiveDate: input.scheduledTransferDate,
      resolveResourceOrgId: (auth) => auth.contracts.find((c) => c.id === input.contractId)?.organizationId,
      payload: input,
      fallbackState: state,
      execute: (auth) => {
        const contract = auth.contracts.find((c) => c.id === input.contractId);
        const fromRoom = contract ? auth.rooms.find((r) => r.id === contract.roomId) : undefined;
        const toRoom = auth.rooms.find((r) => r.id === input.toRoomId);
        if (!contract || !fromRoom || !toRoom) return { ok: false, error: "Không tìm thấy hợp đồng hoặc phòng." };
        const srcDep = auth.deposits.find((d) => d.contractId === contract.id);
        const carry = DepositService.computeCarryForward(srcDep, input.newDepositRequirement);
        const res = OperationsService.createTransferOrder({
          contract,
          fromRoom,
          toRoom,
          scheduledTransferDate: input.scheduledTransferDate,
          newMonthlyRent: input.newMonthlyRent,
          oldDepositBalance: carry.oldDepositBalance,
          newDepositRequirement: input.newDepositRequirement,
          existingContracts: auth.contracts,
          existingOrders: auth.roomTransferOrders || [],
          actor: currentAccount.name,
          reason: input.reason,
        });
        if (!res.ok || !res.order || !res.reservedToRoom) return { ok: false, error: res.error || "Không tạo được lệnh chuyển phòng." };
        transferCode = res.order.transferCode;
        return {
          ok: true,
          resultRef: res.order.id,
          summary: `Lập lệnh chuyển phòng ${transferCode}`,
          nextState: {
            ...auth,
            roomTransferOrders: [res.order, ...(auth.roomTransferOrders || [])],
            rooms: auth.rooms.map((r) => (r.id === res.reservedToRoom!.id ? res.reservedToRoom! : r)),
          },
        };
      },
      onCommitted: ({ nextState, revision, persistedAt }) => {
        applyCommittedTransactionState(nextState, revision, persistedAt);
      },
    });
    if (!txRes.ok) {
      notify(txRes.error || "Không tạo được lệnh chuyển phòng.", "error");
      return { ok: false, error: txRes.error };
    }
    notify(`Đã lập lệnh chuyển phòng ${transferCode} qua Transaction Engine V3.`, "success");
    return { ok: true, duplicate: txRes.duplicate };
  };

  const approveRoomTransferOrder = (orderId: string) => {
    const allowed: UserRole[] = ["landlord", "org_owner", "property_manager", "building_manager", "admin", "super_admin"];
    if (!allowed.includes(currentAccount.role)) {
      notify("Bạn không có quyền phê duyệt lệnh chuyển phòng.", "error");
      return;
    }
    const order = (state.roomTransferOrders || []).find((o) => o.id === orderId);
    if (!order) {
      notify("Không tìm thấy lệnh chuyển phòng.", "error");
      return;
    }
    if (activeOrganization && order.organizationId !== activeOrganization.id) {
      notify("Từ chối phê duyệt lệnh chuyển phòng của tổ chức khác.", "error");
      return;
    }
    setState((prev) => ({
      ...prev,
      roomTransferOrders: (prev.roomTransferOrders || []).map((o) =>
        o.id === orderId ? OperationsService.approveTransferOrder(o, currentAccount.name) : o
      ),
      ...withAudit(prev, "Duyệt lệnh chuyển phòng", order.transferCode, { organizationId: order.organizationId, entityId: order.id }),
    }));
    notify("Đã phê duyệt lệnh chuyển phòng.", "success");
  };

  const cancelRoomTransferOrder: AppContextValue["cancelRoomTransferOrder"] = (orderId) => {
    const allowed: UserRole[] = ["landlord", "org_owner", "property_manager", "building_manager", "admin", "super_admin"];
    if (!allowed.includes(currentAccount.role)) {
      notify("Bạn không có quyền hủy lệnh chuyển phòng.", "error");
      return { ok: false, error: "Không có quyền hủy lệnh chuyển phòng." };
    }
    const order = (state.roomTransferOrders || []).find((o) => o.id === orderId);
    if (!order) return { ok: false, error: "Không tìm thấy lệnh." };
    if (activeOrganization && order.organizationId !== activeOrganization.id) {
      return { ok: false, error: "Lệnh chuyển phòng không thuộc tổ chức hiện tại." };
    }
    const toRoom = state.rooms.find((r) => r.id === order.destinationRoomId);
    if (!toRoom) return { ok: false, error: "Không tìm thấy phòng đích." };
    const res = OperationsService.cancelTransferOrder(order, toRoom, currentAccount.name);
    if (!res.ok || !res.order || !res.releasedToRoom) return { ok: false, error: res.error };
    setState((prev) => ({
      ...prev,
      roomTransferOrders: (prev.roomTransferOrders || []).map((o) => (o.id === orderId ? res.order! : o)),
      rooms: prev.rooms.map((r) => (r.id === res.releasedToRoom!.id ? res.releasedToRoom! : r)),
      ...withAudit(prev, "Hủy lệnh chuyển phòng", order.transferCode, { organizationId: order.organizationId, entityId: order.id }),
    }));
    notify("Đã hủy lệnh chuyển phòng và mở lại phòng đích.", "info");
    return { ok: true };
  };

  const executeRoomTransferOrder: AppContextValue["executeRoomTransferOrder"] = async (orderId) => {
    const ordRef = (state.roomTransferOrders || []).find((o) => o.id === orderId);
    const orgId = ordRef?.organizationId || activeOrganization?.id || "";
    const txRes = await runAppTransaction({
      requestId: `rto-exec-${orderId}`,
      domain: "ROOM_TRANSFER",
      account: currentAccount,
      organizationId: orgId,
      effectiveDate: ordRef?.scheduledTransferDate || new Date(),
      resolveResourceOrgId: (auth) => (auth.roomTransferOrders || []).find((o) => o.id === orderId)?.organizationId,
      payload: { orderId },
      fallbackState: state,
      execute: (auth) => {
        const order = (auth.roomTransferOrders || []).find((o) => o.id === orderId);
        if (!order) return { ok: false, error: "Không tìm thấy lệnh chuyển phòng." };
        const contract = auth.contracts.find((c) => c.id === order.sourceContractId);
        const fromRoom = auth.rooms.find((r) => r.id === order.sourceRoomId);
        const toRoom = auth.rooms.find((r) => r.id === order.destinationRoomId);
        if (!contract || !fromRoom || !toRoom) return { ok: false, error: "Dữ liệu hợp đồng/phòng không hợp lệ." };
        const exec = OperationsService.executeTransferOrder({
          order,
          contract,
          fromRoom,
          toRoom,
          existingContracts: auth.contracts,
          actor: currentAccount.name,
        });
        if (!exec.ok) return { ok: false, error: exec.error || "Không thực thi được chuyển phòng." };
        const srcDep = auth.deposits.find((d) => d.contractId === contract.id);
        const depRes = srcDep
          ? DepositService.executeDepositTransfer({
              sourceDeposit: srcDep,
              destinationContractId: exec.newContract.id,
              destinationRoomId: toRoom.id,
              newDepositRequirement: order.newDepositRequirement,
              transferReferenceId: order.id,
              performedBy: currentAccount.name,
              reason: order.transferCode,
            })
          : undefined;
        return {
          ok: true,
          resultRef: orderId,
          summary: `Thực thi chuyển phòng ${order.transferCode} & kết chuyển cọc`,
          nextState: {
            ...auth,
            roomTransferOrders: (auth.roomTransferOrders || []).map((o) => (o.id === orderId ? exec.order : o)),
            contracts: [
              exec.newContract,
              ...auth.contracts.map((c) => (c.id === exec.closedContract.id ? exec.closedContract : c)),
            ],
            rooms: auth.rooms.map((r) =>
              r.id === exec.updatedFromRoom.id
                ? exec.updatedFromRoom
                : r.id === exec.updatedToRoom.id
                  ? exec.updatedToRoom
                  : r
            ),
            deposits:
              depRes?.ok && depRes.updatedSourceDeposit && depRes.destinationDeposit
                ? [
                    depRes.destinationDeposit,
                    ...auth.deposits.map((d) => (d.id === depRes.updatedSourceDeposit!.id ? depRes.updatedSourceDeposit! : d)),
                  ]
                : auth.deposits,
            depositTransfers:
              depRes?.ok && depRes.transferRecords
                ? [...depRes.transferRecords, ...(auth.depositTransfers || [])]
                : auth.depositTransfers,
          },
        };
      },
      onCommitted: ({ nextState, revision, persistedAt }) => {
        applyCommittedTransactionState(nextState, revision, persistedAt);
      },
    });
    if (!txRes.ok) {
      notify(txRes.error || "Không thực thi được chuyển phòng.", "error");
      return { ok: false, error: txRes.error };
    }
    notify(`Đã thực thi chuyển phòng ${ordRef?.transferCode || orderId} qua Transaction Engine V3.`, "success");
    return { ok: true, duplicate: txRes.duplicate };
  };

  const recordQRScanEvent = (event: QRResolutionEvent) => {
    setState((prev) => ({
      ...prev,
      qrResolutionEvents: [event, ...(prev.qrResolutionEvents || []).slice(0, 199)],
    }));
  };

  const regenerateQRCode = (qrId: string) => {
    setState((prev) => ({
      ...prev,
      qrCodes: (prev.qrCodes || []).map((q) => (q.id === qrId ? QRService.regenerateToken(q) : q)),
    }));
    notify("Đã xoay token CSPRNG mới cho mã QR.", "success");
  };

  const addPropertyOwner: AppContextValue["addPropertyOwner"] = (input) => {
    const seq = String((state.propertyOwners?.length || 0) + 1).padStart(3, "0");
    const owner: PropertyOwner = {
      ...input,
      id: `own-${Date.now()}`,
      ownerCode: `CSH-${seq}`,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setState((prev) => ({ ...prev, propertyOwners: [owner, ...(prev.propertyOwners || [])] }));
    notify(`Đã thêm chủ sở hữu ${owner.name}.`, "success");
    return owner;
  };

  const addMasterLease: AppContextValue["addMasterLease"] = (input) => {
    const seq = String((state.masterLeases?.length || 0) + 1).padStart(3, "0");
    const lease: MasterLeaseContract = {
      ...input,
      id: `ml-${Date.now()}`,
      contractNumber: `ML-${new Date().getFullYear()}-${seq}`,
    };
    const schedules = RentalBusinessService.generateMasterLeaseSchedule(lease);
    setState((prev) => ({
      ...prev,
      masterLeases: [lease, ...(prev.masterLeases || [])],
      masterLeaseSchedules: [...schedules, ...(prev.masterLeaseSchedules || [])],
    }));
    notify(`Đã tạo HĐ thuê tổng ${lease.contractNumber} và sinh ${schedules.length} kỳ thanh toán.`, "success");
    return lease;
  };

  const setSubleaseAuthorization = (permissionId: string, allowed: boolean) => {
    setState((prev) => {
      const target = (prev.subleasePermissions || []).find((p) => p.id === permissionId);
      return {
        ...prev,
        subleasePermissions: (prev.subleasePermissions || []).map((p) =>
          p.id === permissionId
            ? { ...p, subleaseAllowed: allowed, status: allowed ? "AUTHORIZED" : "RESTRICTED", approvalDate: new Date().toISOString().slice(0, 10) }
            : p
        ),
        masterLeases: target
          ? (prev.masterLeases || []).map((ml) =>
              ml.id === target.masterLeaseId ? { ...ml, subleaseAllowed: allowed } : ml
            )
          : prev.masterLeases,
      };
    });
    notify(allowed ? "Đã cấp quyền cho thuê lại (sublease)." : "Đã hạn chế quyền cho thuê lại.", "info");
  };

  const recordOwnerDepositTx: AppContextValue["recordOwnerDepositTx"] = async (ownerDepositId, input) => {
    const recRef = (state.ownerDeposits || []).find((d) => d.id === ownerDepositId);
    const orgId = recRef?.organizationId || activeOrganization?.id || "";
    const txRes = await runAppTransaction({
      requestId: `odtx-${ownerDepositId}-${input.type}-${input.amount}-${Date.now()}`,
      domain: "OWNER_DEPOSIT",
      account: currentAccount,
      organizationId: orgId,
      effectiveDate: new Date(),
      resolveResourceOrgId: (auth) => (auth.ownerDeposits || []).find((d) => d.id === ownerDepositId)?.organizationId,
      payload: { ownerDepositId, ...input },
      fallbackState: state,
      execute: (auth) => {
        const rec = (auth.ownerDeposits || []).find((d) => d.id === ownerDepositId);
        if (!rec) return { ok: false, error: "Không tìm thấy hồ sơ cọc chủ nhà." };
        const res = RentalBusinessService.applyOwnerDepositTx(rec, { ...input, performedBy: currentAccount.name });
        if (!res.ok || !res.record) return { ok: false, error: res.error || "Giao dịch cọc chủ nhà không hợp lệ." };
        const txDate = new Date().toISOString().slice(0, 10);
        const posting = FinancialPostingService.postTransaction(auth.financialPostings || [], {
          organizationId: rec.organizationId,
          propertyId: rec.propertyId,
          type: input.type === "RECOVERY" ? "OWNER_DEPOSIT_RECOVERY" : "OWNER_DEPOSIT_PAYMENT",
          sourceModule: "MasterLease",
          sourceEntity: "OwnerDeposit",
          sourceId: `${rec.id}-${Date.now()}`,
          referenceCode: res.record.transactions[0]?.referenceCode || rec.id,
          amount: input.amount,
          transactionDate: txDate,
          idempotencyKey: `odtx:${rec.id}:${input.type}:${input.amount}:${rec.transactions.length}`,
          createdBy: currentAccount.name,
          note: input.reason,
        });
        return {
          ok: true,
          resultRef: ownerDepositId,
          summary: `Cọc chủ nhà ${input.type}: ${input.amount.toLocaleString("vi-VN")} đ`,
          nextState: {
            ...auth,
            ownerDeposits: (auth.ownerDeposits || []).map((d) => (d.id === ownerDepositId ? res.record! : d)),
            financialPostings:
              posting.ok && posting.posting ? [posting.posting, ...(auth.financialPostings || [])] : auth.financialPostings,
          },
        };
      },
      onCommitted: ({ nextState, revision, persistedAt }) => {
        applyCommittedTransactionState(nextState, revision, persistedAt);
      },
    });
    if (!txRes.ok) {
      notify(txRes.error || "Không ghi nhận được cọc chủ nhà.", "error");
      return { ok: false, error: txRes.error };
    }
    notify("Đã ghi nhận giao dịch cọc chủ nhà qua Transaction Engine V3.", "success");
    return { ok: true, duplicate: txRes.duplicate };
  };

  const payMasterLeaseSchedule: AppContextValue["payMasterLeaseSchedule"] = async (scheduleId, amount) => {
    const schRef = (state.masterLeaseSchedules || []).find((s) => s.id === scheduleId);
    const orgId = schRef?.organizationId || activeOrganization?.id || "";
    const txRes = await runAppTransaction({
      requestId: `mlpay-${scheduleId}-${amount}`,
      domain: "MASTER_LEASE_PAYMENT",
      account: currentAccount,
      organizationId: orgId,
      accountingPeriod: resolveAccountingPeriodVN(schRef?.periodStart) ?? undefined,
      effectiveDate: new Date(),
      resolveResourceOrgId: (auth) => (auth.masterLeaseSchedules || []).find((s) => s.id === scheduleId)?.organizationId,
      payload: { scheduleId, amount },
      fallbackState: state,
      execute: (auth) => {
        const sch = (auth.masterLeaseSchedules || []).find((s) => s.id === scheduleId);
        if (!sch) return { ok: false, error: "Không tìm thấy kỳ thanh toán thuê tổng." };
        if (amount <= 0 || amount > sch.remainingAmount) {
          return { ok: false, error: "Số tiền vượt quá số còn phải trả của kỳ thuê tổng." };
        }
        const posting = FinancialPostingService.postTransaction(auth.financialPostings || [], {
          organizationId: sch.organizationId,
          propertyId: sch.propertyId,
          type: "MASTER_LEASE_PAYMENT",
          sourceModule: "MasterLease",
          sourceEntity: "MasterLeasePaymentSchedule",
          sourceId: `${sch.id}-${Date.now()}`,
          referenceCode: `ML-${sch.periodStart}`,
          amount,
          transactionDate: new Date().toISOString().slice(0, 10),
          idempotencyKey: `mlpay:${sch.id}:${sch.paidAmount + amount}`,
          createdBy: currentAccount.name,
        });
        return {
          ok: true,
          resultRef: scheduleId,
          summary: `Thanh toán thuê tổng ML-${sch.periodStart}: ${amount.toLocaleString("vi-VN")} đ`,
          nextState: {
            ...auth,
            masterLeaseSchedules: (auth.masterLeaseSchedules || []).map((s) => {
              if (s.id !== scheduleId) return s;
              const paidAmount = s.paidAmount + amount;
              const remainingAmount = Math.max(0, s.totalPayable - paidAmount);
              return {
                ...s,
                paidAmount,
                remainingAmount,
                status: remainingAmount === 0 ? "PAID" : "PARTIALLY_PAID",
              };
            }),
            financialPostings:
              posting.ok && posting.posting ? [posting.posting, ...(auth.financialPostings || [])] : auth.financialPostings,
          },
        };
      },
      onCommitted: ({ nextState, revision, persistedAt }) => {
        applyCommittedTransactionState(nextState, revision, persistedAt);
      },
    });
    if (!txRes.ok) {
      notify(txRes.error || "Không thanh toán được kỳ thuê tổng.", "error");
      return { ok: false, error: txRes.error };
    }
    notify("Đã thanh toán kỳ thuê tổng & ghi bút toán qua Transaction Engine V3.", "success");
    return { ok: true, duplicate: txRes.duplicate };
  };

  const registerBrokerLead: AppContextValue["registerBrokerLead"] = (input) => {
    const res = BrokerNetworkService.registerLeadWithProtection({
      ...input,
      existingRegistrations: state.leadRegistrations || [],
    });
    if (!res.ok || !res.lead || !res.registration) {
      notify(res.error || "Không thể đăng ký lead.", res.duplicate ? "warning" : "error");
      return { ok: false, duplicate: res.duplicate, conflictRegistrationId: res.conflictRegistrationId, error: res.error };
    }
    setState((prev) => ({
      ...prev,
      brokerLeads: [res.lead!, ...(prev.brokerLeads || [])],
      leadRegistrations: [res.registration!, ...(prev.leadRegistrations || [])],
    }));
    notify(`Đã đăng ký & bảo hộ lead ${res.lead.leadCode} (${res.registration.protectionHours} giờ).`, "success");
    return { ok: true, lead: res.lead };
  };

  const createLeadDispute: AppContextValue["createLeadDispute"] = (leadRegistrationId, claimantBrokerId, respondentBrokerId, reason) => {
    const reg = (state.leadRegistrations || []).find((r) => r.id === leadRegistrationId);
    const resolvedOrgId = reg?.organizationId || activeOrganization?.id;
    if (!resolvedOrgId) {
      notify("Không xác định được tổ chức hợp lệ cho tranh chấp này.", "error");
      return;
    }
    const dispute = BrokerNetworkService.createLeadDispute({
      organizationId: resolvedOrgId,
      leadRegistrationId,
      claimantBrokerId,
      respondentBrokerId,
      reason,
    });
    setState((prev) => ({
      ...prev,
      leadDisputes: [dispute, ...(prev.leadDisputes || [])],
    }));
    notify("Đã mở hồ sơ tranh chấp bảo hộ lead.", "warning");
  };

  const upsertCommissionPolicy: AppContextValue["upsertCommissionPolicy"] = (policy) => {
    setState((prev) => {
      const list = prev.commissionPolicies || [];
      const exists = list.some((p) => p.id === policy.id);
      return {
        ...prev,
        commissionPolicies: exists ? list.map((p) => (p.id === policy.id ? policy : p)) : [policy, ...list],
      };
    });
    notify(`Đã lưu chính sách hoa hồng ${policy.code}.`, "success");
  };

  const approveCommissionEntitlement: AppContextValue["approveCommissionEntitlement"] = (entitlementId) => {
    const ent = (state.commissionEntitlements || []).find((e) => e.id === entitlementId);
    if (!ent) {
      notify("Không tìm thấy khoản hoa hồng.", "error");
      return { ok: false, error: "Không tìm thấy khoản hoa hồng." };
    }
    const res = CommissionCoordinator.approveEntitlement({ entitlement: ent, actor: currentAccount.name });
    if (!res.ok || !res.updated) {
      notify(res.error || "Không thể duyệt hoa hồng.", "error");
      return { ok: false, error: res.error };
    }
    setState((prev) => ({
      ...prev,
      commissionEntitlements: (prev.commissionEntitlements || []).map((e) =>
        e.id === entitlementId ? res.updated! : e
      ),
      commissionWorkflowEvents: res.event
        ? [res.event, ...(prev.commissionWorkflowEvents || [])]
        : prev.commissionWorkflowEvents,
      auditLogs: res.auditLog ? [res.auditLog, ...prev.auditLogs] : prev.auditLogs,
    }));
    notify("Đã duyệt hoa hồng.", "success");
    return { ok: true };
  };

  const commitInFlightRef = React.useRef(false);

  const commitStateAsync: AppContextValue["commitStateAsync"] = useCallback(
    async (updater) => {
      if (commitInFlightRef.current) {
        return { ok: false, error: "Đang xử lý giao dịch khác — vui lòng chờ hoàn tất (chống double-click)." };
      }
      commitInFlightRef.current = true;
      try {
        // 1. Read authoritative latest state from IndexedDB when available
        const authoritative = (await IndexedDBRepository.loadState()) ?? state;
        const baseRevision = authoritative.revision ?? revisionRef.current;

        // 2. Run pure validation & transition logic
        const out = updater(authoritative);
        if (!out.ok || !out.nextState) {
          return { ok: false, error: out.error || "Giao dịch không hợp lệ." };
        }

        // 3. Persist FIRST and wait for IndexedDB tx.oncomplete (NEVER fake success!)
        const saveRes = await IndexedDBRepository.saveStateWithRevision(
          { ...out.nextState, updatedAt: new Date().toISOString() },
          baseRevision
        );
        if (!saveRes.ok) {
          if (saveRes.conflict) {
            const reloaded = await IndexedDBRepository.loadState();
            if (reloaded) {
              skipNextPersistRef.current = true;
              revisionRef.current = reloaded.revision ?? baseRevision;
              setState(reloaded);
            }
          }
          setStorageStatus((prev) => ({ ...prev, available: !saveRes.quotaExceeded, error: saveRes.error, revision: saveRes.revision }));
          return { ok: false, error: saveRes.error || "Ghi dữ liệu vào IndexedDB thất bại — đã hủy để bảo toàn số dư." };
        }

        // 4. Only update UI AFTER IndexedDB transaction commits cleanly
        const committedState: AppStateData = {
          ...out.nextState,
          revision: saveRes.revision,
          lastPersistedAt: saveRes.persistedAt,
        };
        skipNextPersistRef.current = true;
        revisionRef.current = saveRes.revision;
        setState(committedState);
        setStorageStatus({
          available: true,
          hydrated: true,
          revision: saveRes.revision,
          lastPersistedAt: saveRes.persistedAt,
        });
        eventBus.emit("STATE_SYNCED", { organizationId: activeOrganization?.id });
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : "Lỗi bất ngờ khi ghi IndexedDB.",
        };
      } finally {
        commitInFlightRef.current = false;
      }
    },
    [state, activeOrganization]
  );

  const payCommissionEntitlementAsync: AppContextValue["payCommissionEntitlementAsync"] = async (entitlementId, amount, options) => {
    const reqId = options?.requestId || buildCommissionRequestId(entitlementId);
    let finalStatus = "";
    const txRes = await runAppTransaction({
      requestId: reqId,
      domain: "BROKER_COMMISSION",
      account: currentAccount,
      organizationId: activeOrganization?.id || currentAccount.organizationId || "",
      allowedRoles: ["landlord", "org_owner", "property_manager", "accountant", "admin", "super_admin"],
      accountingPeriod: resolveAccountingPeriodVN() ?? undefined,
      requireResourceOwnership: true,
      resolveResourceOrgId: (auth) =>
        (auth.commissionEntitlements || []).find((e) => e.id === entitlementId)?.organizationId,
      payload: { entitlementId, amount, method: options?.method, note: options?.note },
      fallbackState: state,
      validate: () =>
        amount > 0 ? { ok: true } : { ok: false, error: "Số tiền thanh toán hoa hồng phải lớn hơn 0." },
      execute: (auth) => {
        const ent = (auth.commissionEntitlements || []).find((e) => e.id === entitlementId);
        if (!ent) return { ok: false, error: "Không tìm thấy khoản hoa hồng." };
        const res = CommissionCoordinator.executeCommissionPayment({
          entitlement: ent,
          amount,
          requestId: reqId,
          method: options?.method,
          note: options?.note,
          actor: currentAccount.name,
          existingPayments: auth.commissionPayments || [],
          existingPostings: auth.financialPostings || [],
          expectedRevision: auth.revision ?? revisionRef.current,
          currentRevision: auth.revision ?? revisionRef.current,
        });
        if (!res.ok) return { ok: false, error: res.error || "Thanh toán hoa hồng thất bại." };
        finalStatus = res.updatedEntitlement?.status || "";
        return {
          ok: true,
          resultRef: res.paymentRecord?.id || entitlementId,
          summary: `Chi hoa hồng ${amount.toLocaleString("vi-VN")} đ (${finalStatus})`,
          nextState: {
            ...auth,
            commissionEntitlements: (auth.commissionEntitlements || []).map((e) =>
              e.id === entitlementId ? res.updatedEntitlement! : e
            ),
            commissionPayments: res.paymentRecord
              ? [res.paymentRecord, ...(auth.commissionPayments || [])]
              : auth.commissionPayments,
            financialPostings: res.posting
              ? [res.posting, ...(auth.financialPostings || [])]
              : auth.financialPostings,
            commissionWorkflowEvents: res.workflowEvent
              ? [res.workflowEvent, ...(auth.commissionWorkflowEvents || [])]
              : auth.commissionWorkflowEvents,
            auditLogs: res.auditLog ? [res.auditLog, ...auth.auditLogs] : auth.auditLogs,
          },
        };
      },
      onCommitted: ({ nextState, revision, persistedAt }) => {
        applyCommittedTransactionState(nextState, revision, persistedAt);
      },
    });
    if (!txRes.ok) {
      notify(txRes.error || "Lưu giao dịch hoa hồng thất bại.", "error");
      return { ok: false, error: txRes.error };
    }
    if (txRes.duplicate) {
      notify("Yêu cầu trùng requestId đã được xử lý trước đó — không ghi nhận trùng.", "info");
      return { ok: true, duplicate: true };
    }
    notify(
      finalStatus === "PAID"
        ? "Đã thanh toán đủ hoa hồng & lưu bền vững qua Transaction Engine V3."
        : "Đã thanh toán từng phần hoa hồng & lưu bền vững qua Transaction Engine V3.",
      "success"
    );
    return { ok: true };
  };

  const executeOwnerPayoutAsync: AppContextValue["executeOwnerPayoutAsync"] = async (input) => {
    const reqId = input.requestId || buildOwnerPayoutRequestId(input.settlementId);
    let remainingAfter = 0;
    const txRes = await runAppTransaction({
      requestId: reqId,
      domain: "OWNER_PAYOUT",
      account: currentAccount,
      organizationId: activeOrganization?.id || currentAccount.organizationId || "",
      allowedRoles: ["landlord", "org_owner", "property_manager", "accountant", "admin", "super_admin"],
      accountingPeriod:
        (state.ownerSettlements || []).find((s) => s.id === input.settlementId)?.period ||
        resolveAccountingPeriodVN() ||
        undefined,
      requireResourceOwnership: true,
      resolveResourceOrgId: (auth) =>
        (auth.ownerSettlements || []).find((s) => s.id === input.settlementId)?.organizationId,
      payload: {
        settlementId: input.settlementId,
        cashAccountId: input.cashAccountId,
        amount: input.amount,
        method: input.method,
      },
      fallbackState: state,
      validate: () =>
        input.amount > 0 ? { ok: true } : { ok: false, error: "Số tiền chi trả chủ nhà phải lớn hơn 0." },
      execute: (auth) => {
        const settlement = (auth.ownerSettlements || []).find((s) => s.id === input.settlementId);
        if (!settlement) return { ok: false, error: "Không tìm thấy kỳ đối soát chủ nhà." };
        const cashAccount = (auth.cashAccounts || []).find((a) => a.id === input.cashAccountId);
        const res = OwnerPayoutCoordinator.executePayout({
          settlement,
          cashAccount,
          amount: input.amount,
          requestId: reqId,
          method: input.method,
          referenceCode: input.referenceCode,
          adjustmentNote: input.adjustmentNote,
          actor: currentAccount.name,
          existingOwnerPayments: auth.ownerPayments || [],
          existingCashTransactions: auth.cashTransactions || [],
          existingPostings: auth.financialPostings || [],
          depositsHeld: auth.deposits || [],
        });
        if (!res.ok) return { ok: false, error: res.error || "Chi trả chủ nhà thất bại." };
        remainingAfter = res.updatedSettlement?.remainingAmount ?? 0;
        return {
          ok: true,
          resultRef: res.ownerPayment?.id || settlement.id,
          summary: `Chi trả chủ nhà ${input.amount.toLocaleString("vi-VN")} đ (còn ${remainingAfter.toLocaleString("vi-VN")} đ)`,
          nextState: {
            ...auth,
            ownerSettlements: (auth.ownerSettlements || []).map((s) =>
              s.id === settlement.id ? res.updatedSettlement! : s
            ),
            ownerPayments: res.ownerPayment
              ? [res.ownerPayment, ...(auth.ownerPayments || [])]
              : auth.ownerPayments,
            cashTransactions: res.cashTransaction
              ? [res.cashTransaction, ...(auth.cashTransactions || [])]
              : auth.cashTransactions,
            financialPostings: res.posting
              ? [res.posting, ...(auth.financialPostings || [])]
              : auth.financialPostings,
            auditLogs: res.auditLog ? [res.auditLog, ...auth.auditLogs] : auth.auditLogs,
          },
        };
      },
      onCommitted: ({ nextState, revision, persistedAt }) => {
        applyCommittedTransactionState(nextState, revision, persistedAt);
      },
    });
    if (!txRes.ok) {
      notify(txRes.error || "Chi trả chủ nhà thất bại.", "error");
      return { ok: false, error: txRes.error };
    }
    if (txRes.duplicate) {
      notify("Yêu cầu trùng requestId đã được xử lý trước đó — không chi trùng.", "info");
      return { ok: true, duplicate: true };
    }
    notify(
      `Đã chi trả chủ nhà & lưu bền vững qua Transaction Engine V3 (còn lại: ${remainingAfter.toLocaleString("vi-VN")} đ).`,
      "success"
    );
    return { ok: true };
  };

  const payCommissionEntitlement: AppContextValue["payCommissionEntitlement"] = (entitlementId, amount, options) => {
    return payCommissionEntitlementAsync(entitlementId, amount, options);
  };

  const reverseCommissionEntitlement: AppContextValue["reverseCommissionEntitlement"] = async (entitlementId, reason) => {
    const entRef = (state.commissionEntitlements || []).find((e) => e.id === entitlementId);
    const orgId = entRef?.organizationId || activeOrganization?.id || "";
    let hasClawback = false;
    const txRes = await runAppTransaction({
      requestId: `comm-rev-${entitlementId}`,
      domain: "COMMISSION_REVERSAL",
      account: currentAccount,
      organizationId: orgId,
      effectiveDate: new Date(),
      resolveResourceOrgId: (auth) => (auth.commissionEntitlements || []).find((e) => e.id === entitlementId)?.organizationId,
      payload: { entitlementId, reason },
      fallbackState: state,
      execute: (auth) => {
        const ent = (auth.commissionEntitlements || []).find((e) => e.id === entitlementId);
        if (!ent) return { ok: false, error: "Không tìm thấy khoản hoa hồng." };
        const res = CommissionCoordinator.reverseWithClawback({
          entitlement: ent,
          reason,
          actor: currentAccount.name,
          existingPostings: auth.financialPostings || [],
        });
        if (!res.ok || !res.updatedEntitlement) {
          return { ok: false, error: res.error || "Không thể đảo/thu hồi hoa hồng." };
        }
        hasClawback = Boolean(res.clawbackReceivable);
        return {
          ok: true,
          resultRef: entitlementId,
          summary: `Đảo hoa hồng ${entitlementId}: ${reason}`,
          nextState: {
            ...auth,
            commissionEntitlements: (auth.commissionEntitlements || []).map((e) =>
              e.id === entitlementId ? res.updatedEntitlement! : e
            ),
            commissionClawbacks: res.clawbackReceivable
              ? [res.clawbackReceivable, ...(auth.commissionClawbacks || [])]
              : auth.commissionClawbacks,
            financialPostings: res.adjustmentPosting
              ? [res.adjustmentPosting, ...(auth.financialPostings || [])]
              : auth.financialPostings,
            commissionWorkflowEvents: res.workflowEvent
              ? [res.workflowEvent, ...(auth.commissionWorkflowEvents || [])]
              : auth.commissionWorkflowEvents,
            auditLogs: res.auditLog ? [res.auditLog, ...auth.auditLogs] : auth.auditLogs,
          },
        };
      },
      onCommitted: ({ nextState, revision, persistedAt }) => {
        applyCommittedTransactionState(nextState, revision, persistedAt);
      },
    });
    if (!txRes.ok) {
      notify(txRes.error || "Không thể đảo/thu hồi hoa hồng.", "error");
      return { ok: false, error: txRes.error };
    }
    notify(
      hasClawback
        ? "Đã đảo hoa hồng và tạo khoản PHẢI THU HỒI qua Transaction Engine V3."
        : "Đã đảo/hủy hoa hồng qua Transaction Engine V3.",
      "warning"
    );
    return { ok: true, duplicate: txRes.duplicate };
  };

  const recordCommissionClawbackRefund: AppContextValue["recordCommissionClawbackRefund"] = async (
    clawbackId,
    amount,
    requestId,
    note
  ) => {
    const cbRef = (state.commissionClawbacks || []).find((x) => x.id === clawbackId);
    const orgId = cbRef?.organizationId || activeOrganization?.id || "";
    const reqId = requestId || `cbr-${clawbackId}-${amount}-${Date.now()}`;
    const txRes = await runAppTransaction({
      requestId: reqId,
      domain: "COMMISSION_CLAWBACK_REFUND",
      account: currentAccount,
      organizationId: orgId,
      effectiveDate: new Date(),
      resolveResourceOrgId: (auth) => (auth.commissionClawbacks || []).find((x) => x.id === clawbackId)?.organizationId,
      payload: { clawbackId, amount, note },
      fallbackState: state,
      execute: (auth) => {
        const cb = (auth.commissionClawbacks || []).find((x) => x.id === clawbackId);
        if (!cb) return { ok: false, error: "Không tìm thấy khoản phải thu hồi." };
        const res = CommissionCoordinator.recordClawbackRefund({
          clawback: cb,
          amount,
          requestId: reqId,
          actor: currentAccount.name,
          note,
        });
        if (!res.ok || !res.updated) {
          return { ok: false, error: res.error || "Không ghi nhận được hoàn trả." };
        }
        return {
          ok: true,
          resultRef: clawbackId,
          summary: `Hoàn trả thu hồi hoa hồng ${amount.toLocaleString("vi-VN")} đ`,
          nextState: {
            ...auth,
            commissionClawbacks: (auth.commissionClawbacks || []).map((x) =>
              x.id === clawbackId ? res.updated! : x
            ),
          },
        };
      },
      onCommitted: ({ nextState, revision, persistedAt }) => {
        applyCommittedTransactionState(nextState, revision, persistedAt);
      },
    });
    if (!txRes.ok) {
      notify(txRes.error || "Không ghi nhận được hoàn trả.", "error");
      return { ok: false, error: txRes.error };
    }
    notify("Đã ghi nhận giao dịch hoàn trả thu hồi hoa hồng qua Transaction Engine V3.", "success");
    return { ok: true, duplicate: txRes.duplicate };
  };

  const createCommissionDispute: AppContextValue["createCommissionDispute"] = (entitlementId, reason) => {
    const ent = (state.commissionEntitlements || []).find((e) => e.id === entitlementId);
    if (!ent) return { ok: false, error: "Không tìm thấy khoản hoa hồng." };
    const res = CommissionCoordinator.openDispute({
      entitlement: ent,
      reason,
      actor: currentAccount.name,
    });
    if (!res.ok || !res.dispute || !res.updated) {
      notify(res.error || "Không thể mở tranh chấp.", "error");
      return { ok: false, error: res.error };
    }
    setState((prev) => ({
      ...prev,
      commissionDisputes: [res.dispute!, ...(prev.commissionDisputes || [])],
      commissionEntitlements: (prev.commissionEntitlements || []).map((e) =>
        e.id === entitlementId ? res.updated! : e
      ),
    }));
    notify("Đã mở tranh chấp hoa hồng.", "warning");
    return { ok: true };
  };

  const mutateState = useCallback((updater: (prev: AppStateData) => AppStateData) => {
    setState((prev) => updater(prev));
  }, []);

  const applyCommittedTransactionState = useCallback(
    (nextState: AppStateData, revision: number, persistedAt?: string) => {
      skipNextPersistRef.current = true;
      revisionRef.current = revision;
      setState(nextState);
      setStorageStatus({ available: true, hydrated: true, revision, lastPersistedAt: persistedAt });
      eventBus.emit("STATE_SYNCED", { organizationId: activeOrganization?.id });
    },
    [activeOrganization?.id]
  );

  const loadMasterDemoV2 = useCallback(() => {
    if (state.masterDemoV2Loaded) {
      notify("Bộ dữ liệu Master Demo V2.0 đã được nạp trước đó (chống trùng).", "info");
      return { ok: true, alreadyLoaded: true };
    }
    setState((prev) => buildMasterDemoV2State(prev));
    notify("Đã nạp bộ dữ liệu Master Demo V2.0 (150 phòng, 100 HĐ, 12 tháng tài chính).", "success");
    return { ok: true, alreadyLoaded: false };
  }, [state.masterDemoV2Loaded, notify]);

  const addPayable: AppContextValue["addPayable"] = (input) => {
    const seq = String((state.payables?.length || 0) + 1).padStart(3, "0");
    const rec: PayableRecord = {
      ...input,
      id: `ap-${Date.now()}`,
      payableCode: `PC-${new Date().getFullYear()}-${seq}`,
      paidAmount: 0,
      remainingAmount: input.totalAmount,
      status: "APPROVED",
    };
    setState((prev) => ({ ...prev, payables: [rec, ...(prev.payables || [])] }));
    notify(`Đã tạo khoản phải trả ${rec.payableCode}.`, "success");
  };

  const payPayable: AppContextValue["payPayable"] = async (payableId, amount) => {
    const apRef = (state.payables || []).find((p) => p.id === payableId);
    const orgId = apRef?.organizationId || activeOrganization?.id || "";
    const domain =
      apRef?.sourceType === "MASTER_LEASE"
        ? "MASTER_LEASE_PAYMENT"
        : apRef?.sourceType === "COMMISSION"
          ? "BROKER_COMMISSION"
          : "SUPPLIER_PAYMENT";
    const txRes = await runAppTransaction({
      requestId: `appay-${payableId}-${amount}`,
      domain,
      account: currentAccount,
      organizationId: orgId,
      effectiveDate: new Date(),
      resolveResourceOrgId: (auth) => (auth.payables || []).find((p) => p.id === payableId)?.organizationId,
      payload: { payableId, amount },
      fallbackState: state,
      execute: (auth) => {
        const ap = (auth.payables || []).find((p) => p.id === payableId);
        if (!ap) return { ok: false, error: "Không tìm thấy công nợ phải trả." };
        if (amount <= 0 || amount > ap.remainingAmount) return { ok: false, error: "Số tiền vượt số còn phải trả." };
        const postingType =
          ap.sourceType === "MASTER_LEASE"
            ? "MASTER_LEASE_PAYMENT"
            : ap.sourceType === "COMMISSION"
              ? "COMMISSION_PAYMENT"
              : "SUPPLIER_PAYMENT";
        const posting = FinancialPostingService.postTransaction(auth.financialPostings || [], {
          organizationId: ap.organizationId,
          propertyId: ap.propertyId,
          buildingId: ap.buildingId,
          type: postingType,
          sourceModule: "AccountsPayable",
          sourceEntity: "PayableRecord",
          sourceId: `${ap.id}-${Date.now()}`,
          referenceCode: ap.payableCode,
          amount,
          transactionDate: new Date().toISOString().slice(0, 10),
          idempotencyKey: `appay:${ap.id}:${ap.paidAmount + amount}`,
          createdBy: currentAccount.name,
        });
        return {
          ok: true,
          resultRef: payableId,
          summary: `Thanh toán phải trả ${ap.payableCode}: ${amount.toLocaleString("vi-VN")} đ`,
          nextState: {
            ...auth,
            payables: (auth.payables || []).map((p) => {
              if (p.id !== payableId) return p;
              const paid = p.paidAmount + amount;
              const rem = Math.max(0, p.totalAmount - paid);
              return { ...p, paidAmount: paid, remainingAmount: rem, status: rem === 0 ? "PAID" : "PARTIALLY_PAID" };
            }),
            financialPostings:
              posting.ok && posting.posting ? [posting.posting, ...(auth.financialPostings || [])] : auth.financialPostings,
          },
        };
      },
      onCommitted: ({ nextState, revision, persistedAt }) => {
        applyCommittedTransactionState(nextState, revision, persistedAt);
      },
    });
    if (!txRes.ok) {
      notify(txRes.error || "Không thanh toán được khoản phải trả.", "error");
      return { ok: false, error: txRes.error };
    }
    notify("Đã thanh toán khoản phải trả & ghi bút toán qua Transaction Engine V3.", "success");
    return { ok: true, duplicate: txRes.duplicate };
  };

  const generateRecurringBillsForPeriod = (periodYYYYMM: string) => {
    let created = 0;
    setState((prev) => {
      const existing = prev.payables || [];
      const additions: PayableRecord[] = [];
      for (const rule of prev.recurringBills || []) {
        const res = FinanceEngineService.generateRecurringPayableForPeriod(rule, periodYYYYMM, [...existing, ...additions]);
        if (res.ok && res.payable && !res.duplicate) {
          additions.push(res.payable);
          created++;
        }
      }
      return { ...prev, payables: [...additions, ...existing] };
    });
    notify(created > 0 ? `Đã sinh ${created} khoản chi định kỳ cho kỳ ${periodYYYYMM}.` : `Không có khoản chi mới cần sinh cho kỳ ${periodYYYYMM} (chống trùng).`, "info");
    return created;
  };

  const reverseFinancialPosting: AppContextValue["reverseFinancialPosting"] = async (postingId, reason) => {
    const origRef = (state.financialPostings || []).find((p) => p.id === postingId);
    const orgId = origRef?.organizationId || activeOrganization?.id || "";
    const txRes = await runAppTransaction({
      requestId: `fp-rev-${postingId}`,
      domain: "POSTING_REVERSAL",
      account: currentAccount,
      organizationId: orgId,
      effectiveDate: new Date(),
      resolveResourceOrgId: (auth) => (auth.financialPostings || []).find((p) => p.id === postingId)?.organizationId,
      payload: { postingId, reason },
      fallbackState: state,
      execute: (auth) => {
        const orig = (auth.financialPostings || []).find((p) => p.id === postingId);
        if (!orig) return { ok: false, error: "Không tìm thấy bút toán." };
        const res = FinancialPostingService.reversePosting(orig, currentAccount.name, reason);
        if (!res.ok || !res.updatedOriginal || !res.reversalPosting) {
          return { ok: false, error: res.error || "Không thể đảo bút toán." };
        }
        return {
          ok: true,
          resultRef: postingId,
          summary: `Đảo bút toán ${orig.transactionId}: ${reason}`,
          nextState: {
            ...auth,
            financialPostings: [
              res.reversalPosting,
              ...(auth.financialPostings || []).map((p) => (p.id === orig.id ? res.updatedOriginal! : p)),
            ],
          },
        };
      },
      onCommitted: ({ nextState, revision, persistedAt }) => {
        applyCommittedTransactionState(nextState, revision, persistedAt);
      },
    });
    if (!txRes.ok) {
      notify(txRes.error || "Không thể đảo bút toán.", "error");
      return { ok: false, error: txRes.error };
    }
    notify(`Đã đảo bút toán ${origRef?.transactionId || postingId} qua Transaction Engine V3.`, "warning");
    return { ok: true, duplicate: txRes.duplicate };
  };

  const toggleAutomationRule = (ruleId: string) => {
    setState((prev) => ({
      ...prev,
      automationRules: (prev.automationRules || []).map((r) =>
        r.id === ruleId ? { ...r, enabled: !r.enabled } : r
      ),
    }));
  };

  return (
    <AppContext.Provider
      value={{
        state,
        currentAccount,
        switchAccount,
        activeOrganization,
        accessibleOrganizations,
        switchOrganization,
        language,
        setLanguage,
        darkMode,
        toggleDarkMode,
        toasts,
        notify,
        dismissToast,
        resetDemoData,
        exportDemoDataJson,
        importDemoDataJson,
        toggleFavorite,
        toggleCompare,
        toggleTourPlan,
        saveSearch,
        createBooking,
        updateBookingStatus,
        createListing,
        submitAbuseReport,
        toggleRoommateLike,
        createServiceOrder,
        createOrganization,
        inviteOrgMember,
        removeOrgMember,
        requestTenantLink,
        resolveTenantLinkRequest,
        confirmRoomAvailable,
        updateRoomStatus,
        updateRoomRent,
        addRoom,
        addTenant,
        createContract,
        updateContractStatus,
        performMoveIn,
        performMoveOut,
        recordDepositTransaction,
        upsertPricingRule,
        togglePricingRuleStatus,
        copyPricingRulesToBuilding,
        recordMeterReading,
        generateMonthlyInvoices,
        recalculateInvoice,
        recalculatePendingBatch,
        issueInvoice,
        cancelInvoice,
        recordInvoicePayment,
        reversePayment,
        addExpense,
        createMaintenanceTicket,
        updateMaintenanceStatus,
        updateLeadStage,
        addLead,
        addSharedExpense,
        toggleSharedExpenseSettled,
        changeSubscriptionPlan,
        storageStatus,
        createProperty,
        updateBuildingLocation,
        createFloor,
        copyFloorStructure,
        bulkCreateRooms,
        createBedsForRoom,
        addAsset,
        updateAssetStatus,
        addStaffMember,
        createHandover,
        addCashTransaction,
        addDebtPromise,
        transferRoom,
        renewContract,
        addContractAppendix,
        applyBulkRentAdjustment,
        createQRCode,
        revokeQRCode,
        updateBrandConfig,
        toggleFeatureFlag,
        resolveVerification,
        resolveAbuseReport,
        upsertMasterDataItem,
        toggleMasterDataStatus,
        markAllNotificationsRead,
        createRoomTransferOrder,
        approveRoomTransferOrder,
        cancelRoomTransferOrder,
        executeRoomTransferOrder,
        recordQRScanEvent,
        regenerateQRCode,
        addPropertyOwner,
        addMasterLease,
        setSubleaseAuthorization,
        recordOwnerDepositTx,
        payMasterLeaseSchedule,
        registerBrokerLead,
        createLeadDispute,
        upsertCommissionPolicy,
        approveCommissionEntitlement,
        payCommissionEntitlement,
        payCommissionEntitlementAsync,
        executeOwnerPayoutAsync,
        reverseCommissionEntitlement,
        recordCommissionClawbackRefund,
        createCommissionDispute,
        addPayable,
        payPayable,
        generateRecurringBillsForPeriod,
        reverseFinancialPosting,
        toggleAutomationRule,
        mutateState,
        commitStateAsync,
        applyCommittedTransactionState,
        loadMasterDemoV2,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
