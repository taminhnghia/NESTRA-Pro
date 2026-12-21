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
  const activeNav = navItems.find((i) => location.pathname === i.to) || navItems[0];

  // Global Search shortcut: Ctrl+K / Cmd+K
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((v) => !v);
      } else if (e.key === "Escape") {
        setSearchOpen(false);
        setQuickSheetOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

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

  const liveEntities = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q || q.length < 2) return [];
    const results: Array<{ id: string; label: string; sub: string; to: string }> = [];
    for (const r of state.rooms.slice(0, 80)) {
      if (r.code.toLowerCase().includes(q)) {
        results.push({ id: `r-${r.id}`, label: `Phòng ${r.code}`, sub: `Tầng ${r.floor} · ${r.status}`, to: "/host/rooms" });
      }
    }
    for (const ten of state.tenants.slice(0, 80)) {
      if (ten.fullName.toLowerCase().includes(q)) {
        results.push({ id: `t-${ten.id}`, label: ten.fullName, sub: "Khách thuê", to: "/host/contracts" });
      }
    }
    for (const c of state.contracts.slice(0, 80)) {
      if (c.code.toLowerCase().includes(q)) {
        results.push({ id: `c-${c.id}`, label: `HĐ ${c.code}`, sub: c.status, to: "/host/contracts" });
      }
    }
    return results.slice(0, 6);
  }, [searchQuery, state.rooms, state.tenants, state.contracts]);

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
                    className="w-full flex items-center justify-between px-2.5 pt-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#64748B] hover:text-[#102A43] dark:hover:text-white"
                  >
                    <span className="truncate">{groupName}</span>
                    <span>{isCollapsed ? "+" : "−"}</span>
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
                          className={`flex items-center gap-2.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap ${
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
        <div className="fixed inset-0 z-50 lg:hidden flex print:hidden">
          <div className="fixed inset-0 bg-black/45" onClick={() => setSidebarOpen(false)} />
          <aside className="relative w-64 max-w-[80vw] h-full shadow-xl">{renderSidebar()}</aside>
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 bg-white/95 dark:bg-[#0B1622]/95 backdrop-blur border-b border-[#E2E8F0] dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-4 print:hidden">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              aria-label={t.portal.openMenuAria}
              className="lg:hidden p-2 rounded-lg hover:bg-[#F5F7FA] dark:hover:bg-slate-800"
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

          <div className="flex items-center gap-2 shrink-0">
            <button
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
              onClick={toggleDarkMode}
              aria-label={t.common.toggleThemeAria}
              className="p-2 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-[#00A982]"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main className={`flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto ${isHostPortal ? "pb-24 lg:pb-6" : ""}`}>
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation for Host Portal */}
      {isHostPortal && (
        <nav className="fixed bottom-0 inset-x-0 z-40 lg:hidden bg-white dark:bg-[#0F1B2A] border-t border-[#E2E8F0] dark:border-slate-800 grid grid-cols-5 h-16 px-1 print:hidden">
          <Link to="/host/dashboard" className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${location.pathname === "/host/dashboard" ? "text-[#007F64]" : "text-[#64748B]"}`}>
            <LayoutDashboard className="w-5 h-5" /> {t.portal.navOverview}
          </Link>
          <Link to="/host/smart-building" className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${location.pathname === "/host/smart-building" ? "text-[#007F64]" : "text-[#64748B]"}`}>
            <Building2 className="w-5 h-5" /> {t.portal.navMap}
          </Link>
          <button
            type="button"
            onClick={() => setQuickSheetOpen(true)}
            aria-label={t.portal.quickActionsAria}
            className="flex flex-col items-center justify-center"
          >
            <span className="w-10 h-10 rounded-full bg-[#00A982] text-white flex items-center justify-center shadow-md">
              <Plus className="w-5 h-5" />
            </span>
          </button>
          <Link to="/host/utilities/quick-entry" className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${location.pathname === "/host/utilities/quick-entry" ? "text-[#007F64]" : "text-[#64748B]"}`}>
            <Zap className="w-5 h-5" /> {t.portal.navUtilities}
          </Link>
          <Link to="/host/invoices" className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${location.pathname === "/host/invoices" ? "text-[#007F64]" : "text-[#64748B]"}`}>
            <Receipt className="w-5 h-5" /> {t.portal.navInvoices}
          </Link>
        </nav>
      )}

      {/* Quick Action Sheet */}
      {quickSheetOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex items-end print:hidden">
          <div className="fixed inset-0 bg-black/45" onClick={() => setQuickSheetOpen(false)} />
          <div className="relative w-full rounded-t-3xl bg-white dark:bg-[#0F1B2A] p-5 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between">
              <p className="font-bold text-sm text-[#102A43] dark:text-white">{t.portal.quickActions}</p>
              <button onClick={() => setQuickSheetOpen(false)}><X className="w-5 h-5" /></button>
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-xs font-semibold">
              <button onClick={() => { setQuickSheetOpen(false); navigate("/host/utilities/quick-entry"); }} className="p-3 rounded-xl bg-[#E5F8F2] text-[#007F64]">{t.portal.qaUtilities}</button>
              <button onClick={() => { setQuickSheetOpen(false); navigate("/host/invoices"); }} className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-slate-800">{t.portal.qaInvoices}</button>
              <button onClick={() => { setQuickSheetOpen(false); navigate("/host/room-transfer"); }} className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-slate-800">{t.portal.qaTransfer}</button>
              <button onClick={() => { setQuickSheetOpen(false); navigate("/host/handovers"); }} className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-slate-800">{t.portal.qaHandover}</button>
              <button onClick={() => { setQuickSheetOpen(false); navigate("/host/cashbook"); }} className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-slate-800">{t.portal.qaCashbook}</button>
              <button onClick={() => { setQuickSheetOpen(false); navigate("/host/qr"); }} className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-slate-800">{t.portal.qaQR}</button>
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
            <div className="max-h-72 overflow-y-auto p-2">
              {searchResults.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.to}
                    onClick={() => {
                      navigate(item.to);
                      setSearchOpen(false);
                      setSearchQuery("");
                    }}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left text-xs font-medium hover:bg-[#E5F8F2] dark:hover:bg-slate-800"
                  >
                    <Icon className="w-4 h-4 text-[#00A982]" />
                    <span>{item.label}</span>
                    <span className="ml-auto font-mono text-[10px] text-[#64748B]">{item.to}</span>
                  </button>
                );
              })}
              {liveEntities.length > 0 && (
                <div className="mt-2 pt-2 border-t border-[#E2E8F0] dark:border-slate-800">
                  <p className="px-3 pb-1 text-[10px] font-bold uppercase text-[#64748B]">Dữ liệu nhanh</p>
                  {liveEntities.map((ent) => (
                    <button
                      key={ent.id}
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
              {searchResults.length === 0 && liveEntities.length === 0 && (
                <p className="p-4 text-center text-xs text-[#64748B]">{t.portal.noMatches}</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
