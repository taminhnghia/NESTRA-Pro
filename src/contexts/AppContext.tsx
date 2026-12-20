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
  IndexedDBRepository,
  STORAGE_KEY,
} from "@/src/repositories/indexeddb/IndexedDBRepository";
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
  }) => { ok: boolean; error?: string };
  performMoveOut: (input: {
    contractId: string;
    endElecReading?: number;
    endWaterReading?: number;
    assetsChecked: boolean;
    damageDeductionAmount?: number;
    damageNote?: string;
  }) => { ok: boolean; error?: string };
  recordDepositTransaction: (
    depositId: string,
    input: { type: DepositTransactionType; amount: number; reason: string; referenceCode?: string }
  ) => { ok: boolean; error?: string };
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
  cancelInvoice: (invoiceId: string, reason: string) => { ok: boolean; error?: string };
  recordInvoicePayment: (
    invoiceId: string,
    amount: number,
    method: "cash" | "bank_transfer" | "qr_demo"
  ) => { ok: boolean; error?: string };
  reversePayment: (paymentId: string, reason: string) => { ok: boolean; error?: string };
  addExpense: (input: Omit<ExpenseRecord, "id" | "createdBy">) => void;
  createMaintenanceTicket: (input: Omit<MaintenanceTicket, "id" | "code" | "createdAt" | "status" | "actualCost">) => void;
  updateMaintenanceStatus: (ticketId: string, status: MaintenanceStatus, actualCost?: number) => void;
  updateLeadStage: (leadId: string, stage: AppStateData["leads"][number]["stage"]) => void;
  addLead: (input: Omit<AppStateData["leads"][number], "id" | "createdAt">) => void;
  addSharedExpense: (title: string, amount: number, paidBy: string, splitCount: number) => void;
  toggleSharedExpenseSettled: (id: string) => void;
  changeSubscriptionPlan: (orgId: string, planId: string) => void;

  // Admin & Master Data Actions
  updateBrandConfig: (partial: Partial<BrandConfig>) => void;
  toggleFeatureFlag: (flag: FeatureFlagKey) => void;
  resolveVerification: (requestId: string, decision: "VERIFIED" | "REJECTED") => void;
  resolveAbuseReport: (reportId: string) => void;
  upsertMasterDataItem: (item: Omit<MasterDataItem, "id" | "createdAt" | "updatedAt"> & { id?: string }) => void;
  toggleMasterDataStatus: (id: string) => void;
  markAllNotificationsRead: () => void;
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

  // Persist to IndexedDB asynchronously & keep localStorage mirror for sync boot
  useEffect(() => {
    IndexedDBRepository.saveState(state).catch(() => null);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // IndexedDB remains primary when localStorage quota is reached
    }
  }, [state]);

  // Hydrate from IndexedDB if newer
  useEffect(() => {
    let mounted = true;
    IndexedDBRepository.loadState().then((idbState) => {
      if (!mounted || !idbState) return;
      if (idbState.lastMigratedAt && idbState.lastMigratedAt > (state.lastMigratedAt || "")) {
        setState(idbState);
      }
    });
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Cross-tab BroadcastChannel sync
  useEffect(() => {
    const unsub = eventBus.subscribe("STATE_SYNCED", () => {
      const refreshed = IndexedDBRepository.loadLegacyOrCurrentSync();
      if (refreshed) setState(refreshed);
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
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    IndexedDBRepository.saveState(fresh).catch(() => null);
    emitSync("STATE_SYNCED");
    notify("Đã khôi phục toàn bộ dữ liệu mẫu V1.1 ban đầu.", "info");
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

  const performMoveIn = (input: {
    contractId: string;
    occupantsCount: number;
    vehiclesCount: number;
    startElecReading?: number;
    startWaterReading?: number;
    depositChecked: boolean;
    assetsInventoryNote?: string;
    keysHandedOver: boolean;
  }) => {
    const ctr = state.contracts.find((c) => c.id === input.contractId);
    const rm = ctr ? state.rooms.find((r) => r.id === ctr.roomId) : undefined;
    if (!ctr || !rm) return { ok: false, error: "Không tìm thấy hợp đồng hoặc phòng." };
    const res = OccupancyService.performMoveIn({
      ...input,
      contract: ctr,
      room: rm,
      confirmedBy: currentAccount.name,
    });
    if (!res.ok || !res.occupancy || !res.updatedRoom || !res.updatedContract) {
      notify(res.error || "Không thể hoàn tất nhận phòng.", "error");
      return { ok: false, error: res.error };
    }
    setState((prev) => ({
      ...prev,
      occupancies: [res.occupancy!, ...(prev.occupancies || [])],
      rooms: prev.rooms.map((r) => (r.id === rm.id ? res.updatedRoom! : r)),
      listings: prev.listings.map((l) => (l.roomId === rm.id ? { ...l, status: "OCCUPIED" } : l)),
      contracts: prev.contracts.map((c) => (c.id === ctr.id ? res.updatedContract! : c)),
      ...withAudit(prev, "Xác nhận nhận phòng (Move-in)", `${rm.code} — ${ctr.code}`, {
        organizationId: ctr.organizationId,
        entityType: "occupancy",
        entityId: res.occupancy!.id,
      }),
    }));
    emitSync("TENANT_MOVED_IN", ctr.organizationId, res.occupancy.id);
    notify(`Đã hoàn tất nhận phòng ${rm.code} và đồng bộ Marketplace.`);
    return { ok: true };
  };

  const performMoveOut = (input: {
    contractId: string;
    endElecReading?: number;
    endWaterReading?: number;
    assetsChecked: boolean;
    damageDeductionAmount?: number;
    damageNote?: string;
  }) => {
    const ctr = state.contracts.find((c) => c.id === input.contractId);
    const rm = ctr ? state.rooms.find((r) => r.id === ctr.roomId) : undefined;
    if (!ctr || !rm) return { ok: false, error: "Không tìm thấy hợp đồng hoặc phòng." };
    const occ = (state.occupancies || []).find((o) => o.contractId === ctr.id && o.status !== "COMPLETED") || {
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
      notify(res.error || "Không thể hoàn tất trả phòng.", "error");
      return { ok: false, error: res.error };
    }
    setState((prev) => ({
      ...prev,
      occupancies: (prev.occupancies || []).some((o) => o.id === occ.id)
        ? (prev.occupancies || []).map((o) => (o.id === occ.id ? res.updatedOccupancy! : o))
        : [res.updatedOccupancy!, ...(prev.occupancies || [])],
      rooms: prev.rooms.map((r) => (r.id === rm.id ? res.updatedRoom! : r)),
      listings: prev.listings.map((l) => (l.roomId === rm.id ? { ...l, status: "UNCONFIRMED" } : l)),
      contracts: prev.contracts.map((c) => (c.id === ctr.id ? res.updatedContract! : c)),
      ...withAudit(prev, "Hoàn tất trả phòng (Move-out)", `${rm.code} — ${ctr.code}`, {
        organizationId: ctr.organizationId,
        entityType: "occupancy",
        entityId: occ.id,
        reason: input.damageNote || "Thanh lý hợp đồng",
      }),
    }));
    emitSync("TENANT_MOVED_OUT", ctr.organizationId, occ.id);
    notify(`Đã trả phòng ${rm.code}. Vui lòng xử lý hoàn/khấu trừ cọc trong Sổ Tiền Cọc và xác nhận trước khi đăng lại.`);
    return { ok: true };
  };

  const recordDepositTransaction = (
    depositId: string,
    input: { type: DepositTransactionType; amount: number; reason: string; referenceCode?: string }
  ) => {
    const dep = state.deposits.find((d) => d.id === depositId);
    if (!dep) return { ok: false, error: "Không tìm thấy hồ sơ tiền cọc." };
    if (!PermissionService.canPerformFinancialAction(currentAccount, dep.organizationId, "MANAGE_DEPOSIT", state.organizationMemberships)) {
      notify("Bạn không có quyền thao tác sổ tiền cọc.", "error");
      return { ok: false, error: "Không đủ quyền." };
    }
    const res = DepositService.applyTransaction(dep, {
      ...input,
      performedBy: currentAccount.name,
    });
    if (!res.ok || !res.record) {
      notify(res.error || "Giao dịch cọc không hợp lệ.", "error");
      return { ok: false, error: res.error };
    }
    setState((prev) => ({
      ...prev,
      deposits: prev.deposits.map((d) => (d.id === depositId ? res.record! : d)),
      ...withAudit(prev, `Giao dịch cọc: ${input.type}`, `${depositId} (${input.amount.toLocaleString("vi-VN")} đ)`, {
        organizationId: dep.organizationId,
        entityType: "deposit",
        entityId: depositId,
        reason: input.reason,
      }),
    }));
    emitSync(input.type === "REFUND" ? "DEPOSIT_REFUNDED" : "DEPOSIT_RECEIVED", dep.organizationId, depositId);
    notify(`Đã ghi nhận giao dịch cọc (${input.type}): ${input.amount.toLocaleString("vi-VN")} đ.`);
    return { ok: true };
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
    setState((prev) => ({
      ...prev,
      meterReadings: [res.reading!, ...prev.meterReadings],
      ...withAudit(prev, `Ghi chỉ số ${input.type}`, `${rm.code} (${res.reading!.consumption} đơn vị)`, {
        organizationId: rm.organizationId,
        entityType: "meter_reading",
        entityId: res.reading!.id,
      }),
    }));
    emitSync("METER_READING_CREATED", rm.organizationId, res.reading.id);
    if (res.warning) {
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
    });
    if (res.created.length === 0) {
      notify(`Tất cả hợp đồng kỳ ${period} đã có hóa đơn (chống trùng kỳ).`, "info");
      return 0;
    }
    setState((prev) => ({
      ...prev,
      invoices: [...res.created, ...prev.invoices],
      ...withAudit(prev, "Lập hóa đơn hàng loạt", `${res.created.length} hóa đơn kỳ ${period}`, {
        organizationId,
        entityType: "invoice_batch",
        entityId: period,
      }),
    }));
    emitSync("INVOICE_ISSUED", organizationId);
    notify(
      `Đã tạo ${res.created.length} hóa đơn kỳ ${period}${
        res.pendingDataCount > 0 ? ` (${res.pendingDataCount} hóa đơn thiếu chỉ số → PENDING_DATA)` : ""
      }.`
    );
    return res.created.length;
  };

  const cancelInvoice = (invoiceId: string, reason: string) => {
    const inv = state.invoices.find((i) => i.id === invoiceId);
    if (!inv) return { ok: false, error: "Không tìm thấy hóa đơn." };
    if (!reason.trim()) return { ok: false, error: "Bắt buộc nhập lý do hủy hóa đơn." };
    if (inv.paidAmount > 0) return { ok: false, error: "Không thể hủy hóa đơn đã thu tiền. Hãy đảo giao dịch trước." };
    setState((prev) => ({
      ...prev,
      invoices: prev.invoices.map((i) => (i.id === invoiceId ? { ...i, status: "CANCELLED", cancelReason: reason.trim() } : i)),
      ...withAudit(prev, "Hủy hóa đơn", inv.code, { organizationId: inv.organizationId, entityType: "invoice", entityId: inv.id, reason }),
    }));
    notify(`Đã hủy hóa đơn ${inv.code}.`);
    return { ok: true };
  };

  const recordInvoicePayment = (
    invoiceId: string,
    amount: number,
    method: "cash" | "bank_transfer" | "qr_demo"
  ) => {
    const inv = state.invoices.find((i) => i.id === invoiceId);
    if (!inv) return { ok: false, error: "Không tìm thấy hóa đơn." };
    const res = PaymentService.recordPayment(inv, state.payments, {
      amount,
      method,
      collectedBy: currentAccount.name,
    });
    if (!res.ok || !res.payment || !res.updatedInvoice) {
      notify(res.error || "Không thể ghi nhận thanh toán.", "warning");
      return { ok: false, error: res.error };
    }
    setState((prev) => ({
      ...prev,
      invoices: prev.invoices.map((i) => (i.id === invoiceId ? res.updatedInvoice! : i)),
      payments: [res.payment!, ...prev.payments],
      ...withAudit(prev, "Ghi nhận thanh toán", `${inv.code}: +${res.payment!.amount.toLocaleString("vi-VN")} đ`, {
        organizationId: inv.organizationId,
        entityType: "payment",
        entityId: res.payment!.id,
      }),
    }));
    emitSync("PAYMENT_CONFIRMED", inv.organizationId, res.payment.id);
    notify(`Đã thu ${res.payment.amount.toLocaleString("vi-VN")} đ (${res.updatedInvoice.status === "PAID" ? "Đã thanh toán đủ" : "Thu một phần"}).`);
    return { ok: true };
  };

  const reversePayment = (paymentId: string, reason: string) => {
    const pay = state.payments.find((p) => p.id === paymentId);
    const inv = pay ? state.invoices.find((i) => i.id === pay.invoiceId) : undefined;
    if (!pay || !inv) return { ok: false, error: "Không tìm thấy giao dịch hoặc hóa đơn." };
    const res = PaymentService.reversePayment(pay, inv, reason);
    if (!res.ok || !res.updatedPayment || !res.updatedInvoice) {
      notify(res.error || "Không thể đảo giao dịch.", "error");
      return { ok: false, error: res.error };
    }
    setState((prev) => ({
      ...prev,
      payments: prev.payments.map((p) => (p.id === paymentId ? res.updatedPayment! : p)),
      invoices: prev.invoices.map((i) => (i.id === inv.id ? res.updatedInvoice! : i)),
      ...withAudit(prev, "Đảo giao dịch thanh toán", pay.reference, {
        organizationId: pay.organizationId,
        entityType: "payment",
        entityId: pay.id,
        reason,
      }),
    }));
    emitSync("PAYMENT_REVERSED", pay.organizationId, pay.id);
    notify(`Đã đảo giao dịch ${pay.reference} và cập nhật lại công nợ.`);
    return { ok: true };
  };

  const addExpense = (input: Omit<ExpenseRecord, "id" | "createdBy">) => {
    const exp: ExpenseRecord = { ...input, id: `exp-${Date.now()}`, createdBy: currentAccount.name };
    setState((prev) => ({
      ...prev,
      expenses: [exp, ...(prev.expenses || [])],
      ...withAudit(prev, "Ghi nhận chi phí vận hành", `${exp.description}: ${exp.amount.toLocaleString("vi-VN")} đ`, {
        organizationId: exp.organizationId,
        entityType: "expense",
        entityId: exp.id,
      }),
    }));
    notify("Đã ghi nhận khoản chi phí.");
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
        updateBrandConfig,
        toggleFeatureFlag,
        resolveVerification,
        resolveAbuseReport,
        upsertMasterDataItem,
        toggleMasterDataStatus,
        markAllNotificationsRead,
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
