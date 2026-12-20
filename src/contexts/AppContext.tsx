import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import {
  AppStateData,
  Booking,
  Contract,
  DemoAccount,
  Invoice,
  Language,
  Listing,
  MaintenanceStatus,
  MaintenanceTicket,
  MeterReading,
  OccupancyStatus,
  Room,
  Tenant,
} from "@/src/types/domain";
import { DEMO_ACCOUNTS, generateInitialDemoState } from "@/src/data/seed/generateSeed";
import { BrandConfig } from "@/src/config/brand";
import { FeatureFlagKey } from "@/src/config/featureFlags";
import { slugifyVi } from "@/src/utils/format";

import { DEFAULT_BRAND_CONFIG } from "@/src/config/brand";

const STORAGE_KEY = "nestra_demo_state_v1";
const LEGACY_STORAGE_KEY = "nesta_demo_state_v1";
const THEME_KEY = "nestra_theme";
const LEGACY_THEME_KEY = "nesta_theme";
const LANG_KEY = "nestra_lang";
const LEGACY_LANG_KEY = "nesta_lang";
const ACCOUNT_KEY = "nestra_demo_account";
const LEGACY_ACCOUNT_KEY = "nesta_demo_account";

interface ToastMessage {
  id: string;
  text: string;
  tone: "success" | "info" | "warning" | "error";
}

interface AppContextValue {
  state: AppStateData;
  currentAccount: DemoAccount;
  switchAccount: (accountId: string) => void;
  language: Language;
  setLanguage: (lang: Language) => void;
  darkMode: boolean;
  toggleDarkMode: () => void;
  toasts: ToastMessage[];
  notify: (text: string, tone?: ToastMessage["tone"]) => void;
  dismissToast: (id: string) => void;
  resetDemoData: () => void;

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
  }) => { ok: boolean; error?: string };
  recordMeterReading: (input: {
    roomId: string;
    type: "electricity" | "water";
    previousReading: number;
    currentReading: number;
    unitPrice: number;
    period: string;
  }) => { ok: boolean; error?: string };
  generateMonthlyInvoices: (organizationId: string, period: string) => number;
  recordInvoicePayment: (invoiceId: string, amount: number, method: "cash" | "bank_transfer" | "qr_demo") => { ok: boolean; error?: string };
  createMaintenanceTicket: (input: Omit<MaintenanceTicket, "id" | "code" | "createdAt" | "status" | "actualCost">) => void;
  updateMaintenanceStatus: (ticketId: string, status: MaintenanceStatus) => void;
  updateLeadStage: (leadId: string, stage: AppStateData["leads"][number]["stage"]) => void;
  addLead: (input: Omit<AppStateData["leads"][number], "id" | "createdAt">) => void;
  addSharedExpense: (title: string, amount: number, paidBy: string, splitCount: number) => void;
  toggleSharedExpenseSettled: (id: string) => void;
  changeSubscriptionPlan: (orgId: string, planId: string) => void;

  // Admin Actions
  updateBrandConfig: (partial: Partial<BrandConfig>) => void;
  toggleFeatureFlag: (flag: FeatureFlagKey) => void;
  resolveVerification: (requestId: string, decision: "VERIFIED" | "REJECTED") => void;
  resolveAbuseReport: (reportId: string) => void;
  markAllNotificationsRead: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function migrateBrandString(val: string | undefined): string {
  if (!val) return "";
  return val
    .replace(/NESTA/g, "NESTRA")
    .replace(/Nesta/g, "Nestra")
    .replace(/nesta/g, "nestra");
}

function loadInitialState(): AppStateData {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEY) ??
      localStorage.getItem(LEGACY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppStateData;
      if (parsed && Array.isArray(parsed.listings) && Array.isArray(parsed.rooms)) {
        // Seamlessly migrate legacy default brand metadata while preserving all business records
        const bc = parsed.brandConfig || DEFAULT_BRAND_CONFIG;
        const upgradedBrand =
          bc.brandName === "NESTA"
            ? { ...DEFAULT_BRAND_CONFIG }
            : {
                ...DEFAULT_BRAND_CONFIG,
                ...bc,
                supportEmail: migrateBrandString(bc.supportEmail),
                companyName: migrateBrandString(bc.companyName),
                domain: migrateBrandString(bc.domain),
              };
        return {
          ...parsed,
          brandConfig: upgradedBrand,
          organizations: parsed.organizations.map((o) => ({
            ...o,
            emailPublic: migrateBrandString(o.emailPublic),
          })),
          tenants: parsed.tenants.map((t) => ({
            ...t,
            email: migrateBrandString(t.email),
          })),
        };
      }
    }
  } catch {
    // Fallback to fresh seed if corrupted
  }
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
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const currentAccount =
    DEMO_ACCOUNTS.find((a) => a.id === currentAccountId) || DEMO_ACCOUNTS[0];

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state]);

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

  const addAudit = (prev: AppStateData, action: string, target: string) => ({
    auditLogs: [
      {
        id: `aud-${Date.now()}`,
        actor: currentAccount.name,
        role: currentAccount.roleLabel,
        action,
        target,
        timestamp: new Date().toISOString(),
      },
      ...prev.auditLogs.slice(0, 49),
    ],
  });

  const switchAccount = (accountId: string) => {
    const found = DEMO_ACCOUNTS.find((a) => a.id === accountId);
    if (!found) return;
    setCurrentAccountId(found.id);
    notify(`Đã chuyển sang vai trò: ${found.roleLabel}`, "info");
  };

  const setLanguage = (lang: Language) => setLanguageState(lang);
  const toggleDarkMode = () => setDarkMode((d) => !d);

  const resetDemoData = () => {
    const fresh = generateInitialDemoState();
    setState(fresh);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    notify("Đã khôi phục toàn bộ dữ liệu mẫu ban đầu.", "info");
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
    // Prevent duplicate time slot booking for the same room
    const conflict = state.bookings.some(
      (b) =>
        b.roomId === input.roomId &&
        b.date === input.date &&
        b.timeSlot === input.timeSlot &&
        !["CANCELLED", "DECLINED"].includes(b.status)
    );
    if (conflict) {
      notify("Khung giờ này đã có người đặt lịch xem. Vui lòng chọn giờ khác.", "warning");
      return { ok: false, error: "Khung giờ đã trùng lịch xem phòng khác." };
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
          title: "Đặt lịch xem phòng mới",
          body: `${input.visitorName} đặt xem lúc ${input.timeSlot} ngày ${input.date}.`,
          type: "booking",
          read: false,
          createdAt: new Date().toISOString(),
        },
        ...prev.notifications,
      ],
      ...addAudit(prev, "Đặt lịch xem phòng", `${input.roomId} (${input.date} ${input.timeSlot})`),
    }));
    notify("Đã gửi yêu cầu đặt lịch xem phòng thành công.");
    return { ok: true };
  };

  const updateBookingStatus = (bookingId: string, status: Booking["status"]) => {
    setState((prev) => ({
      ...prev,
      bookings: prev.bookings.map((b) => (b.id === bookingId ? { ...b, status } : b)),
      ...addAudit(prev, `Cập nhật lịch xem: ${status}`, bookingId),
    }));
    notify("Đã cập nhật trạng thái lịch xem.");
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
    const orgId = input.organizationId || currentAccount.organizationId || "org-1";
    const roomId = `rm-new-${Date.now()}`;
    const listingId = `lst-new-${Date.now()}`;
    const now = new Date().toISOString();
    const bld = state.buildings.find((b) => b.organizationId === orgId) || state.buildings[0];

    const newRoom: Room = {
      id: roomId,
      buildingId: bld.id,
      organizationId: orgId,
      code: `N${String(state.rooms.length + 1).padStart(2, "0")}`,
      floor: 2,
      roomType: input.category,
      area: input.area,
      maxOccupants: input.maxOccupants,
      baseRent: input.baseRent,
      depositAmount: input.depositAmount,
      status: "AVAILABLE",
      availableFrom: now.slice(0, 10),
      lastConfirmedAt: now,
      confirmationSource: "host_one_tap",
    };

    const newListing: Listing = {
      id: listingId,
      slug: `${slugifyVi(input.title)}-${Date.now().toString().slice(-4)}`,
      roomId,
      buildingId: bld.id,
      organizationId: orgId,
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
        { id: "fe", key: "electricity", label: "Điện sinh hoạt", unit: "vnd_kwh", amount: input.elecPrice ?? 3800, confirmed: true },
        { id: "fw", key: "water", label: "Nước sinh hoạt", unit: input.waterPrice === null ? "unknown" : "vnd_person", amount: input.waterPrice === undefined ? 100000 : input.waterPrice, confirmed: input.waterPrice !== null },
        { id: "fi", key: "internet", label: "Internet / Wifi", unit: "included", amount: 0, confirmed: true },
        { id: "fp", key: "parking", label: "Gửi xe máy", unit: "vnd_vehicle", amount: 100000, confirmed: true },
        { id: "fm", key: "management", label: "Phí quản lý & rác", unit: "vnd_room", amount: 100000, confirmed: true },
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
      ...addAudit(prev, "Đăng tin mới", input.title),
    }));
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
        const matched = liked; // Simulated mutual match in demo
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
        {
          id: `so-${Date.now()}`,
          serviceId,
          title: svc.title,
          customerName,
          scheduledDate,
          status: "REQUESTED",
          amount: svc.priceFrom,
        },
        ...prev.serviceOrders,
      ],
      ...addAudit(prev, "Đặt dịch vụ sinh hoạt", svc.title),
    }));
    notify(`Đã gửi yêu cầu đặt dịch vụ: ${svc.title}`);
  };

  const confirmRoomAvailable = (roomId: string) => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      rooms: prev.rooms.map((r) =>
        r.id === roomId
          ? { ...r, status: r.status === "UNCONFIRMED" ? "AVAILABLE" : r.status, lastConfirmedAt: now, confirmationSource: "host_one_tap" }
          : r
      ),
      listings: prev.listings.map((l) =>
        l.roomId === roomId
          ? { ...l, status: l.status === "UNCONFIRMED" ? "AVAILABLE" : l.status, lastConfirmedAt: now }
          : l
      ),
      ...addAudit(prev, "Xác nhận còn phòng (1 chạm)", roomId),
    }));
    notify("Đã xác nhận tình trạng phòng mới nhất.");
  };

  const updateRoomStatus = (roomId: string, status: OccupancyStatus) => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      rooms: prev.rooms.map((r) => (r.id === roomId ? { ...r, status, lastConfirmedAt: now } : r)),
      listings: prev.listings.map((l) => (l.roomId === roomId ? { ...l, status, lastConfirmedAt: now } : l)),
      ...addAudit(prev, `Đổi trạng thái phòng → ${status}`, roomId),
    }));
    notify("Đã cập nhật trạng thái phòng.");
  };

  const updateRoomRent = (roomId: string, newRent: number) => {
    const today = new Date().toISOString().slice(0, 10);
    setState((prev) => ({
      ...prev,
      rooms: prev.rooms.map((r) => (r.id === roomId ? { ...r, baseRent: newRent } : r)),
      listings: prev.listings.map((l) =>
        l.roomId === roomId
          ? { ...l, baseRent: newRent, priceHistory: [...l.priceHistory, { date: today, price: newRent }] }
          : l
      ),
      ...addAudit(prev, "Cập nhật giá thuê", `${roomId} → ${newRent.toLocaleString("vi-VN")} đ`),
    }));
    notify("Đã cập nhật giá thuê và đồng bộ Marketplace + lịch sử giá.");
  };

  const addRoom = (room: Omit<Room, "id" | "lastConfirmedAt" | "confirmationSource">) => {
    const newRoom: Room = {
      ...room,
      id: `rm-${Date.now()}`,
      lastConfirmedAt: new Date().toISOString(),
      confirmationSource: "host_one_tap",
    };
    setState((prev) => ({
      ...prev,
      rooms: [newRoom, ...prev.rooms],
      ...addAudit(prev, "Thêm phòng mới", room.code),
    }));
    notify(`Đã thêm phòng ${room.code}`);
  };

  const addTenant = (tenant: Omit<Tenant, "id">): Tenant => {
    const newTenant: Tenant = { ...tenant, id: `ten-${Date.now()}` };
    setState((prev) => ({
      ...prev,
      tenants: [newTenant, ...prev.tenants],
      ...addAudit(prev, "Thêm khách thuê", tenant.fullName),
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
  }) => {
    // Prevent overlapping active contracts on the same room
    const overlap = state.contracts.some(
      (c) =>
        c.roomId === input.roomId &&
        ["ACTIVE", "EXPIRING_SOON"].includes(c.status) &&
        !(input.endDate < c.startDate || input.startDate > c.endDate)
    );
    if (overlap) {
      notify("Phòng này đã có hợp đồng hiệu lực trùng khoảng thời gian.", "error");
      return { ok: false, error: "Trùng thời hạn hợp đồng trên cùng một phòng." };
    }
    const newContract: Contract = {
      id: `ctr-${Date.now()}`,
      code: `HD-2026-${String(state.contracts.length + 1).padStart(3, "0")}`,
      organizationId: input.organizationId,
      roomId: input.roomId,
      tenantId: input.tenantId,
      monthlyRent: input.monthlyRent,
      depositAmount: input.depositAmount,
      startDate: input.startDate,
      endDate: input.endDate,
      paymentDay: 5,
      status: "ACTIVE",
      version: 1,
      signatureType: "demo_simulated",
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setState((prev) => ({
      ...prev,
      contracts: [newContract, ...prev.contracts],
      rooms: prev.rooms.map((r) =>
        r.id === input.roomId ? { ...r, status: "OCCUPIED", currentTenantId: input.tenantId, lastConfirmedAt: new Date().toISOString() } : r
      ),
      listings: prev.listings.map((l) =>
        l.roomId === input.roomId ? { ...l, status: "OCCUPIED" } : l
      ),
      deposits: [
        {
          id: `dep-${Date.now()}`,
          organizationId: input.organizationId,
          roomId: input.roomId,
          tenantId: input.tenantId,
          requiredAmount: input.depositAmount,
          receivedAmount: input.depositAmount,
          refundedAmount: 0,
          deductionAmount: 0,
          status: "held",
          receivedAt: input.startDate,
        },
        ...prev.deposits,
      ],
      ...addAudit(prev, "Tạo hợp đồng hiệu lực (tự chuyển OCCUPIED)", newContract.code),
    }));
    notify(`Đã tạo hợp đồng ${newContract.code} và chuyển phòng sang Đang thuê.`);
    return { ok: true };
  };

  const recordMeterReading = (input: {
    roomId: string;
    type: "electricity" | "water";
    previousReading: number;
    currentReading: number;
    unitPrice: number;
    period: string;
  }) => {
    if (input.currentReading < input.previousReading) {
      notify("Cảnh báo: Chỉ số mới nhỏ hơn chỉ số cũ!", "error");
      return { ok: false, error: "Chỉ số mới không được nhỏ hơn chỉ số cũ." };
    }
    const rm = state.rooms.find((r) => r.id === input.roomId);
    if (!rm) return { ok: false, error: "Không tìm thấy phòng." };
    const consumption = input.currentReading - input.previousReading;
    const amount = Math.round(consumption * input.unitPrice);
    const reading: MeterReading = {
      id: `mtr-${Date.now()}`,
      organizationId: rm.organizationId,
      roomId: input.roomId,
      period: input.period,
      type: input.type,
      previousReading: input.previousReading,
      currentReading: input.currentReading,
      consumption,
      unitPrice: input.unitPrice,
      amount,
      recordedAt: new Date().toISOString().slice(0, 10),
      status: "approved",
    };
    setState((prev) => ({
      ...prev,
      meterReadings: [reading, ...prev.meterReadings],
      ...addAudit(prev, `Ghi chỉ số ${input.type === "electricity" ? "điện" : "nước"}`, `${rm.code} (${consumption} đơn vị)`),
    }));
    notify(`Đã ghi nhận ${consumption} ${input.type === "electricity" ? "kWh" : "m³"} (${amount.toLocaleString("vi-VN")} đ).`);
    return { ok: true };
  };

  const generateMonthlyInvoices = (organizationId: string, period: string) => {
    let createdCount = 0;
    const newInvoices: Invoice[] = [];
    const activeContracts = state.contracts.filter(
      (c) => c.organizationId === organizationId && ["ACTIVE", "EXPIRING_SOON"].includes(c.status)
    );
    for (const ctr of activeContracts) {
      const exists = state.invoices.some((inv) => inv.contractId === ctr.id && inv.period === period);
      if (exists) continue;
      const elec = state.meterReadings.find((m) => m.roomId === ctr.roomId && m.type === "electricity" && m.period === period);
      const water = state.meterReadings.find((m) => m.roomId === ctr.roomId && m.type === "water" && m.period === period);
      const items: Invoice["items"] = [
        { label: "Tiền thuê phòng", amount: ctr.monthlyRent, category: "rent" },
        { label: "Điện sinh hoạt", amount: elec?.amount ?? 0, category: "electricity" },
        { label: "Nước sinh hoạt", amount: water?.amount ?? 100000, category: "water" },
        { label: "Phí quản lý & rác", amount: 150000, category: "service" },
      ];
      const total = items.reduce((sum, i) => sum + i.amount, 0);
      newInvoices.push({
        id: `inv-${Date.now()}-${createdCount}`,
        code: `PT-${period.replace("-", "")}-${String(state.invoices.length + createdCount + 1).padStart(3, "0")}`,
        organizationId,
        roomId: ctr.roomId,
        tenantId: ctr.tenantId,
        contractId: ctr.id,
        period,
        dueDate: `${period}-25`,
        items,
        totalAmount: total,
        paidAmount: 0,
        status: "ISSUED",
        issuedAt: new Date().toISOString().slice(0, 10),
      });
      createdCount++;
    }
    if (createdCount === 0) {
      notify(`Tất cả hợp đồng kỳ ${period} đã có hóa đơn (chống trùng kỳ).`, "info");
      return 0;
    }
    setState((prev) => ({
      ...prev,
      invoices: [...newInvoices, ...prev.invoices],
      ...addAudit(prev, "Lập hóa đơn hàng loạt", `${createdCount} hóa đơn kỳ ${period}`),
    }));
    notify(`Đã phát hành ${createdCount} hóa đơn mới cho kỳ ${period}.`);
    return createdCount;
  };

  const recordInvoicePayment = (
    invoiceId: string,
    amount: number,
    method: "cash" | "bank_transfer" | "qr_demo"
  ) => {
    const inv = state.invoices.find((i) => i.id === invoiceId);
    if (!inv) return { ok: false, error: "Không tìm thấy hóa đơn." };
    const remaining = inv.totalAmount - inv.paidAmount;
    if (remaining <= 0) {
      notify("Hóa đơn này đã thanh toán đủ (chống ghi trùng).", "warning");
      return { ok: false, error: "Đã thanh toán đủ." };
    }
    const applied = Math.min(Math.max(1, Math.round(amount)), remaining);
    const newPaid = inv.paidAmount + applied;
    const newStatus: Invoice["status"] = newPaid >= inv.totalAmount ? "PAID" : "PARTIALLY_PAID";
    setState((prev) => ({
      ...prev,
      invoices: prev.invoices.map((i) =>
        i.id === invoiceId ? { ...i, paidAmount: newPaid, status: newStatus } : i
      ),
      payments: [
        {
          id: `pay-${Date.now()}`,
          invoiceId,
          organizationId: inv.organizationId,
          amount: applied,
          method,
          paidAt: new Date().toISOString().slice(0, 10),
          reference: `DEMO-${Date.now().toString().slice(-6)}`,
          idempotencyKey: `idem-${invoiceId}-${newPaid}`,
        },
        ...prev.payments,
      ],
      ...addAudit(prev, "Ghi nhận thanh toán", `${inv.code}: +${applied.toLocaleString("vi-VN")} đ`),
    }));
    notify(`Đã thu ${applied.toLocaleString("vi-VN")} đ (${newStatus === "PAID" ? "Đã thanh toán đủ" : "Thu một phần"}).`);
    return { ok: true };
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
      ...addAudit(prev, "Tạo yêu cầu bảo trì", `${ticket.code} - ${ticket.title}`),
    }));
    notify(`Đã tạo phiếu bảo trì ${ticket.code}`);
  };

  const updateMaintenanceStatus = (ticketId: string, status: MaintenanceStatus) => {
    setState((prev) => ({
      ...prev,
      maintenanceTickets: prev.maintenanceTickets.map((t) =>
        t.id === ticketId ? { ...t, status } : t
      ),
      ...addAudit(prev, `Cập nhật bảo trì → ${status}`, ticketId),
    }));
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
      ...addAudit(prev, "Đổi gói SaaS", `${orgId} → ${planId}`),
    }));
    notify("Đã cập nhật gói dịch vụ (dữ liệu hiện có được giữ nguyên).");
  };

  const updateBrandConfig = (partial: Partial<BrandConfig>) => {
    setState((prev) => ({
      ...prev,
      brandConfig: { ...prev.brandConfig, ...partial },
      ...addAudit(prev, "Cập nhật nhận diện thương hiệu", partial.brandName || "BrandConfig"),
    }));
    notify("Đã lưu cấu hình thương hiệu NESTRA.");
  };

  const toggleFeatureFlag = (flag: FeatureFlagKey) => {
    setState((prev) => ({
      ...prev,
      featureFlags: { ...prev.featureFlags, [flag]: !prev.featureFlags[flag] },
      ...addAudit(prev, "Bật/tắt Feature Flag", flag),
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
        ...addAudit(prev, `Kiểm duyệt xác thực: ${decision}`, requestId),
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
        language,
        setLanguage,
        darkMode,
        toggleDarkMode,
        toasts,
        notify,
        dismissToast,
        resetDemoData,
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
        confirmRoomAvailable,
        updateRoomStatus,
        updateRoomRent,
        addRoom,
        addTenant,
        createContract,
        recordMeterReading,
        generateMonthlyInvoices,
        recordInvoicePayment,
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
