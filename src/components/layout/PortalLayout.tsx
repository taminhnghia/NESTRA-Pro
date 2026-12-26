import React, { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Menu,
  X,
  Sun,
  Moon,
  ArrowLeft,
  Search,
  Plus,
  Building2,
  Receipt,
  Zap,
  LayoutDashboard,
} from "lucide-react";
import { NestraLogo } from "@/src/components/common/NestraLogo";
import { LanguageToggle } from "@/src/components/common/LanguageToggle";
import { MobileBottomNav, MobileNavTab } from "@/src/components/layout/MobileBottomNav";
import { useApp } from "@/src/contexts/AppContext";
import { DEMO_ACCOUNTS } from "@/src/data/seed/generateSeed";
import { getDemoAccountRoleLabel, TRANSLATIONS } from "@/src/i18n/translations";

export interface PortalNavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  group?: string;
}

interface PortalLayoutProps {
  portalName: string;
  sectionLabel: string;
  navItems: PortalNavItem[];
  children: React.ReactNode;
}

export function PortalLayout({
  portalName,
  sectionLabel,
  navItems,
  children,
}: PortalLayoutProps) {
  const { state, language, darkMode, toggleDarkMode, currentAccount, switchAccount, storageStatus } = useApp();
  const t = TRANSLATIONS[language];
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [quickSheetOpen, setQuickSheetOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== "undefined" ? navigator.onLine : true));
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  const isHostPortal = location.pathname.startsWith("/host");
  const isEn = language === "en";
  const activeNav = navItems.find((i) => location.pathname === i.to) || navItems[0];

  // Auto-close mobile overlays on route change
  useEffect(() => {
    setSidebarOpen(false);
    setQuickSheetOpen(false);
    setSearchOpen(false);
  }, [location.pathname]);

  // Lock body scroll when mobile drawer/sheet is open
  useEffect(() => {
    if (!sidebarOpen && !quickSheetOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [sidebarOpen, quickSheetOpen]);

  // Global Search shortcut: Ctrl+K / Cmd+K
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((v) => !v);
      } else if (e.key === "Escape") {
        setSearchOpen(false);
        setQuickSheetOpen(false);
        setSidebarOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const mobileTabs: MobileNavTab[] = useMemo(() => {
    if (isHostPortal) {
      return [
        {
          key: "host-dashboard",
          to: "/host/dashboard",
          label: t.portal.navOverview,
          icon: LayoutDashboard,
          active: !quickSheetOpen && location.pathname === "/host/dashboard",
        },
        {
          key: "host-building",
          to: "/host/smart-building",
          label: t.portal.navMap,
          icon: Building2,
          active: !quickSheetOpen && location.pathname === "/host/smart-building",
        },
        {
          key: "host-quick",
          label: t.portal.quickActions,
          icon: quickSheetOpen ? X : Plus,
          isPrimaryAction: true,
          ariaLabel: t.portal.quickActionsAria,
          onClick: () => setQuickSheetOpen((v) => !v),
        },
        {
          key: "host-utilities",
          to: "/host/utilities/quick-entry",
          label: t.portal.navUtilities,
          icon: Zap,
          active: !quickSheetOpen && location.pathname === "/host/utilities/quick-entry",
        },
        {
          key: "host-invoices",
          to: "/host/invoices",
          label: t.portal.navInvoices,
          icon: Receipt,
          active: !quickSheetOpen && location.pathname === "/host/invoices",
        },
      ];
    }

    const firstFour = navItems.slice(0, 4).map((item) => ({
      key: item.to,
      to: item.to,
      label: item.label,
      icon: item.icon,
      active: !sidebarOpen && location.pathname === item.to,
    }));

    return [
      ...firstFour,
      {
        key: "portal-menu",
        label: isEn ? "Menu" : "Thêm",
        icon: sidebarOpen ? X : Menu,
        active: sidebarOpen,
        ariaLabel: t.portal.openMenuAria,
        onClick: () => setSidebarOpen((v) => !v),
      },
    ];
  }, [isHostPortal, isEn, location.pathname, navItems, quickSheetOpen, sidebarOpen, t.portal]);

  const hasGroups = useMemo(() => navItems.some((i) => Boolean(i.group)), [navItems]);
  const groupedNav = useMemo(() => {
    const map = new Map<string, PortalNavItem[]>();
    for (const item of navItems) {
      const g = item.group || "Chung";
      const arr = map.get(g) || [];
      arr.push(item);
      map.set(g, arr);
    }
    return Array.from(map.entries());
  }, [navItems]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return navItems.slice(0, 8);
    return navItems.filter((item) => item.label.toLowerCase().includes(q) || item.to.toLowerCase().includes(q));
  }, [navItems, searchQuery]);

  const [pinnedRoutes, setPinnedRoutes] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem("nestra_pinned_routes_v1");
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.slice(0, 6) : [];
    } catch {
      return [];
    }
  });

  const togglePinRoute = (route: string) => {
    setPinnedRoutes((prev) => {
      const next = prev.includes(route) ? prev.filter((r) => r !== route) : [route, ...prev].slice(0, 6);
      try {
        localStorage.setItem("nestra_pinned_routes_v1", JSON.stringify(next));
      } catch {
        // Ignore storage quota issues for UI convenience
      }
      return next;
    });
  };

  const quickActions = useMemo(() => {
    const items = [
      { id: "qa-map", label: isEn ? "Open Smart Map" : "Mở Bản đồ thông minh", to: "/ban-do" },
      { id: "qa-util", label: isEn ? "Quick Utility Readings" : "Ghi nhanh điện nước", to: "/host/utilities/quick-entry" },
      { id: "qa-inv", label: isEn ? "Invoices & Payments" : "Hóa đơn & Thanh toán", to: "/host/invoices" },
      { id: "qa-setup", label: isEn ? "Service Setup Center" : "Trung tâm thiết lập dịch vụ", to: "/admin/service-setup" },
    ];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return items;
    return items.filter((a) => a.label.toLowerCase().includes(q) || a.to.toLowerCase().includes(q));
  }, [isEn, searchQuery]);

  const liveEntities = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q || q.length < 2) return [];
    const results: Array<{ id: string; label: string; sub: string; to: string }> = [];
    for (const b of state.buildings.slice(0, 40)) {
      if (b.name.toLowerCase().includes(q)) {
        results.push({ id: `b-${b.id}`, label: b.name, sub: isEn ? "Building" : "Tòa nhà", to: "/host/buildings" });
      }
    }
    for (const r of state.rooms.slice(0, 80)) {
      if (r.code.toLowerCase().includes(q)) {
        results.push({ id: `r-${r.id}`, label: `${isEn ? "Room" : "Phòng"} ${r.code}`, sub: `${isEn ? "Floor" : "Tầng"} ${r.floor} · ${r.status}`, to: "/host/rooms" });
      }
    }
    for (const ten of state.tenants.slice(0, 80)) {
      if (ten.fullName.toLowerCase().includes(q)) {
        results.push({ id: `t-${ten.id}`, label: ten.fullName, sub: isEn ? "Tenant" : "Khách thuê", to: "/host/contracts" });
      }
    }
    for (const c of state.contracts.slice(0, 80)) {
      if (c.code.toLowerCase().includes(q)) {
        results.push({ id: `c-${c.id}`, label: `${isEn ? "Contract" : "HĐ"} ${c.code}`, sub: c.status, to: "/host/contracts" });
      }
    }
    return results.slice(0, 8);
  }, [isEn, searchQuery, state.buildings, state.rooms, state.tenants, state.contracts]);

  const renderSidebar = () => (
    <div className="flex flex-col h-full bg-white dark:bg-[#0F1B2A] border-r border-[#E2E8F0] dark:border-slate-800">
      <div className="h-16 px-5 flex items-center justify-between border-b border-[#E2E8F0] dark:border-slate-800">
        <Link to="/" className="shrink-0">
          <NestraLogo size="sm" />
        </Link>
        <button
          onClick={() => setSidebarOpen(false)}
          aria-label={t.portal.closeSidebarAria}
          className="lg:hidden p-1.5 rounded-lg text-slate-500"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="px-4 py-3 border-b border-[#F1F5F9] dark:border-slate-800">
        <p className="text-[11px] font-semibold text-[#64748B] dark:text-slate-400">
          {portalName}
        </p>
        <p className="text-xs font-medium text-[#0F172A] dark:text-white truncate mt-0.5">
          {currentAccount.name}
        </p>
      </div>

      <nav className="flex-1 overflow-y-auto p-3 space-y-1">
        {hasGroups
          ? groupedNav.map(([groupName, items]) => {
              const isCollapsed = Boolean(collapsedGroups[groupName]);
              return (
                <div key={groupName} className="space-y-0.5">
                  <button
                    type="button"
                    onClick={() => setCollapsedGroups((prev) => ({ ...prev, [groupName]: !prev[groupName] }))}
                    className="w-full flex items-center justify-between px-3 pt-3.5 pb-1.5 text-[11px] font-semibold text-[#94A3B8] dark:text-slate-500 hover:text-[#102A43] dark:hover:text-white transition-colors"
                  >
                    <span className="truncate">{groupName}</span>
                    <span className="font-mono text-xs">{isCollapsed ? "+" : "−"}</span>
                  </button>
                  {!isCollapsed &&
                    items.map((item) => {
                      const Icon = item.icon;
                      const active = location.pathname === item.to;
                      return (
                        <Link
                          key={item.to}
                          to={item.to}
                          onClick={() => setSidebarOpen(false)}
                          className={`flex items-center gap-2.5 px-3 min-h-[38px] lg:min-h-[34px] rounded-xl text-[12.5px] transition-all whitespace-nowrap ${
                            active
                              ? "bg-[#E5F8F2] dark:bg-emerald-950/60 text-[#007F64] dark:text-[#00A982] font-semibold ring-1 ring-inset ring-[#00A982]/20"
                              : "text-[#475569] dark:text-slate-400 font-medium hover:bg-[#F5F7FA] dark:hover:bg-slate-800/80 hover:text-[#102A43] dark:hover:text-white"
                          }`}
                        >
                          <Icon className="w-4 h-4 shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </Link>
                      );
                    })}
                </div>
              );
            })
          : navItems.map((item) => {
              const Icon = item.icon;
              const active = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setSidebarOpen(false)}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? "bg-[#E5F8F2] dark:bg-emerald-950/50 text-[#007F64] dark:text-emerald-400 font-semibold"
                      : "text-[#64748B] dark:text-slate-400 hover:bg-[#F5F7FA] dark:hover:bg-slate-800 hover:text-[#102A43] dark:hover:text-white"
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
      </nav>

      <div className="p-3 border-t border-[#E2E8F0] dark:border-slate-800 space-y-2">
        <select
          aria-label={t.portal.switchDemoAria}
          value={currentAccount.id}
          onChange={(e) => {
            const target = DEMO_ACCOUNTS.find((a) => a.id === e.target.value);
            if (target) {
              switchAccount(target.id);
              navigate(target.defaultPath);
            }
          }}
          className="w-full px-2.5 py-2 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 text-xs font-medium"
        >
          {DEMO_ACCOUNTS.map((a) => (
            <option key={a.id} value={a.id}>
              {t.portal.rolePrefix}: {getDemoAccountRoleLabel(a.id, a.roleLabel, language)}
            </option>
          ))}
        </select>

        <Link
          to="/"
          className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-[#64748B] dark:text-slate-400 hover:text-[#102A43] dark:hover:text-white hover:bg-[#F5F7FA] dark:hover:bg-slate-800"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          {t.portal.backToMarketplace}
        </Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F5F7FA] dark:bg-[#0B1622] text-[#0F172A] dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen print:hidden">
        {renderSidebar()}
      </aside>

      {/* Mobile Sidebar */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex print:hidden"
          role="dialog"
          aria-modal="true"
          aria-label={portalName}
        >
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[2px] animate-fade-in"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative w-72 max-w-[84vw] h-full shadow-2xl animate-drawer-in">
            {renderSidebar()}
          </aside>
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-14 lg:h-16 bg-white/95 dark:bg-[#0B1622]/95 backdrop-blur-md border-b border-[#E2E8F0] dark:border-slate-800 px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4 print:hidden">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label={t.portal.openMenuAria}
              className="lg:hidden min-w-[44px] min-h-[44px] -ml-1 flex items-center justify-center rounded-lg hover:bg-[#F5F7FA] dark:hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-[#64748B] dark:text-slate-400 hidden sm:inline whitespace-nowrap">
                {sectionLabel}
              </span>
              <span className="text-[#CBD5E1] hidden sm:inline">/</span>
              <h1 className="font-semibold text-[#102A43] dark:text-white truncate">
                {activeNav?.label || portalName}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label={t.portal.quickSearch}
              className="sm:hidden min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#64748B] hover:border-[#00A982]"
            >
              <Search className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 text-xs text-[#64748B] hover:border-[#00A982]"
            >
              <Search className="w-3.5 h-3.5" />
              <span>{t.portal.quickSearch}</span>
              <kbd className="font-mono text-[10px] px-1 rounded bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700">Ctrl K</kbd>
            </button>
            <span className={`hidden md:inline-flex items-center gap-1 text-[11px] font-medium whitespace-nowrap ${isOnline ? "text-[#007F64]" : "text-[#FF6846]"}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${isOnline ? "bg-[#00A982]" : "bg-[#FF6846]"}`} />
              {isOnline ? (storageStatus.error ? t.portal.storageError : t.portal.demoBadge) : "Offline (Local Demo)"}
            </span>
            <LanguageToggle compact />
            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label={t.common.toggleThemeAria}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-[#00A982]"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto pb-[calc(5.5rem+env(safe-area-inset-bottom))] lg:pb-6">
          {children}
        </main>
      </div>

      {/* Fixed Thumb-Zone Bottom Navigation for ALL Portals (Mobile) */}
      <MobileBottomNav
        items={mobileTabs}
        ariaLabel={portalName}
        breakpoint="lg"
      />

      {/* Quick Action Sheet (Host Portal) */}
      {quickSheetOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex items-end print:hidden"
          role="dialog"
          aria-modal="true"
          aria-label={t.portal.quickActions}
        >
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[2px] animate-fade-in"
            onClick={() => setQuickSheetOpen(false)}
          />
          <div className="relative w-full rounded-t-3xl bg-white dark:bg-[#0F1B2A] border-t border-[#E2E8F0] dark:border-slate-800 px-5 pt-2.5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] space-y-4 shadow-2xl animate-sheet-up">
            <div>
              <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto mb-3" />
              <div className="flex items-center justify-between">
                <p className="font-bold text-sm text-[#102A43] dark:text-white">{t.portal.quickActions}</p>
                <button
                  type="button"
                  onClick={() => setQuickSheetOpen(false)}
                  aria-label={isEn ? "Close quick actions" : "Đóng thao tác nhanh"}
                  className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-full text-[#64748B] hover:bg-[#F5F7FA] dark:hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-xs font-semibold">
              <button type="button" onClick={() => { setQuickSheetOpen(false); navigate("/host/utilities/quick-entry"); }} className="min-h-[48px] px-3 rounded-xl bg-[#E5F8F2] dark:bg-emerald-950/60 text-[#007F64] dark:text-emerald-400 active:scale-[0.98] transition-transform">{t.portal.qaUtilities}</button>
              <button type="button" onClick={() => { setQuickSheetOpen(false); navigate("/host/invoices"); }} className="min-h-[48px] px-3 rounded-xl bg-[#F5F7FA] dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 active:scale-[0.98] transition-transform">{t.portal.qaInvoices}</button>
              <button type="button" onClick={() => { setQuickSheetOpen(false); navigate("/host/room-transfer"); }} className="min-h-[48px] px-3 rounded-xl bg-[#F5F7FA] dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 active:scale-[0.98] transition-transform">{t.portal.qaTransfer}</button>
              <button type="button" onClick={() => { setQuickSheetOpen(false); navigate("/host/handovers"); }} className="min-h-[48px] px-3 rounded-xl bg-[#F5F7FA] dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 active:scale-[0.98] transition-transform">{t.portal.qaHandover}</button>
              <button type="button" onClick={() => { setQuickSheetOpen(false); navigate("/host/cashbook"); }} className="min-h-[48px] px-3 rounded-xl bg-[#F5F7FA] dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 active:scale-[0.98] transition-transform">{t.portal.qaCashbook}</button>
              <button type="button" onClick={() => { setQuickSheetOpen(false); navigate("/host/qr"); }} className="min-h-[48px] px-3 rounded-xl bg-[#F5F7FA] dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 active:scale-[0.98] transition-transform">{t.portal.qaQR}</button>
            </div>
          </div>
        </div>
      )}

      {/* Global Search (Ctrl+K) Modal */}
      {searchOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4 print:hidden">
          <div className="fixed inset-0 bg-black/45" onClick={() => setSearchOpen(false)} />
          <div className="relative w-full max-w-lg rounded-2xl bg-white dark:bg-[#0F1B2A] border border-[#E2E8F0] dark:border-slate-800 shadow-2xl overflow-hidden">
            <div className="flex items-center gap-2 px-4 py-3 border-b border-[#E2E8F0] dark:border-slate-800">
              <Search className="w-4 h-4 text-[#64748B]" />
              <input
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.portal.quickSearchPlaceholder}
                className="flex-1 bg-transparent text-sm outline-none"
              />
              <button onClick={() => setSearchOpen(false)} className="text-xs text-[#64748B]">ESC</button>
            </div>
            <div className="max-h-80 overflow-y-auto p-2">
              {pinnedRoutes.length > 0 && !searchQuery.trim() && (
                <div className="mb-2 pb-2 border-b border-[#E2E8F0] dark:border-slate-800">
                  <p className="px-3 pb-1 text-[10px] font-bold uppercase text-[#64748B]">
                    {isEn ? "Pinned Shortcuts" : "Lối tắt đã ghim"}
                  </p>
                  <div className="flex flex-wrap gap-1.5 px-2">
                    {pinnedRoutes.map((route) => {
                      const matched = navItems.find((i) => i.to === route);
                      return (
                        <button
                          key={route}
                          type="button"
                          onClick={() => {
                            navigate(route);
                            setSearchOpen(false);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-[#E5F8F2] dark:bg-emerald-950/50 text-[#007F64] dark:text-emerald-300 text-[11px] font-semibold hover:opacity-90"
                        >
                          {matched?.label || route}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {quickActions.length > 0 && (
                <div className="mb-2 pb-2 border-b border-[#E2E8F0] dark:border-slate-800">
                  <p className="px-3 pb-1 text-[10px] font-bold uppercase text-[#64748B]">
                    {isEn ? "Quick Actions" : "Thao tác nhanh"}
                  </p>
                  {quickActions.map((qa) => (
                    <button
                      key={qa.id}
                      type="button"
                      onClick={() => {
                        navigate(qa.to);
                        setSearchOpen(false);
                        setSearchQuery("");
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-left text-xs font-medium hover:bg-[#E5F8F2] dark:hover:bg-slate-800"
                    >
                      <span className="text-[#102A43] dark:text-slate-100">{qa.label}</span>
                      <span className="font-mono text-[10px] text-[#007F64]">{qa.to}</span>
                    </button>
                  ))}
                </div>
              )}

              {searchResults.map((item) => {
                const Icon = item.icon;
                const isPinned = pinnedRoutes.includes(item.to);
                return (
                  <div
                    key={item.to}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-[#E5F8F2] dark:hover:bg-slate-800"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        navigate(item.to);
                        setSearchOpen(false);
                        setSearchQuery("");
                      }}
                      className="flex-1 min-w-0 flex items-center gap-3 text-left text-xs font-medium"
                    >
                      <Icon className="w-4 h-4 text-[#00A982] shrink-0" />
                      <span className="truncate">{item.label}</span>
                      <span className="ml-auto font-mono text-[10px] text-[#64748B] hidden sm:inline">
                        {item.to}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => togglePinRoute(item.to)}
                      title={isPinned ? (isEn ? "Unpin" : "Bỏ ghim") : (isEn ? "Pin shortcut" : "Ghim lối tắt")}
                      className={`text-[10px] px-1.5 py-0.5 rounded font-semibold shrink-0 ${
                        isPinned
                          ? "bg-[#00A982] text-white"
                          : "bg-slate-100 dark:bg-slate-800 text-[#64748B] hover:text-[#102A43]"
                      }`}
                    >
                      {isPinned ? "★" : "☆"}
                    </button>
                  </div>
                );
              })}
              {liveEntities.length > 0 && (
                <div className="mt-2 pt-2 border-t border-[#E2E8F0] dark:border-slate-800">
                  <p className="px-3 pb-1 text-[10px] font-bold uppercase text-[#64748B]">
                    {isEn ? "Live Records" : "Dữ liệu nhanh"}
                  </p>
                  {liveEntities.map((ent) => (
                    <button
                      key={ent.id}
                      type="button"
                      onClick={() => {
                        navigate(ent.to);
                        setSearchOpen(false);
                        setSearchQuery("");
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-left text-xs hover:bg-[#E5F8F2] dark:hover:bg-slate-800"
                    >
                      <span className="font-semibold">{ent.label}</span>
                      <span className="text-[11px] text-[#64748B]">{ent.sub}</span>
                    </button>
                  ))}
                </div>
              )}
              {searchResults.length === 0 && liveEntities.length === 0 && quickActions.length === 0 && (
                <p className="p-4 text-center text-xs text-[#64748B]">{t.portal.noMatches}</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
