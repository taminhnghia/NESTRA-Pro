import React, { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Menu,
  X,
  Sun,
  Moon,
  RotateCcw,
  Home,
  Search,
  MapPin,
  Heart,
  ChevronRight,
  Sparkles,
  PlaySquare,
  Users,
  Wrench,
  Scale,
  TrendingUp,
  BookOpen,
  CreditCard,
  Calculator,
  Building2,
  UserCheck,
  Handshake,
  ShieldCheck,
  Briefcase,
  Package,
} from "lucide-react";
import { useApp } from "@/src/contexts/AppContext";
import { NestraLogo } from "@/src/components/common/NestraLogo";
import { LanguageToggle } from "@/src/components/common/LanguageToggle";
import { MobileBottomNav, MobileNavTab } from "@/src/components/layout/MobileBottomNav";
import { DEMO_ACCOUNTS } from "@/src/data/seed/generateSeed";
import { getDemoAccountRoleLabel, TRANSLATIONS } from "@/src/i18n/translations";

interface PublicLayoutProps {
  children: React.ReactNode;
}

export function PublicLayout({ children }: PublicLayoutProps) {
  const {
    state,
    language,
    darkMode,
    toggleDarkMode,
    currentAccount,
    switchAccount,
    resetDemoData,
  } = useApp();
  const t = TRANSLATIONS[language];
  const isEn = language === "en";
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navLinks = [
    { to: "/tim-kiem", label: t.nav.search },
    { to: "/ban-do", label: t.nav.map },
    { to: "/video", label: t.nav.video },
    { to: "/o-ghep", label: t.nav.roommate },
    { to: "/dich-vu", label: t.nav.services },
  ];

  const isActive = (path: string) =>
    path === "/"
      ? location.pathname === "/"
      : location.pathname === path || location.pathname.startsWith(`${path}/`);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [mobileMenuOpen]);

  const mobileTabs: MobileNavTab[] = [
    {
      key: "home",
      to: "/",
      label: isEn ? "Home" : "Trang chủ",
      icon: Home,
      active: !mobileMenuOpen && isActive("/"),
    },
    {
      key: "search",
      to: "/tim-kiem",
      label: t.nav.search,
      icon: Search,
      active: !mobileMenuOpen && isActive("/tim-kiem"),
    },
    {
      key: "map",
      to: "/ban-do",
      label: t.nav.map,
      icon: MapPin,
      active: !mobileMenuOpen && isActive("/ban-do"),
    },
    {
      key: "saved",
      to: "/da-luu",
      label: t.nav.saved,
      icon: Heart,
      count: state.favorites.length,
      active: !mobileMenuOpen && isActive("/da-luu"),
    },
    {
      key: "menu",
      label: isEn ? "Menu" : "Thêm",
      icon: mobileMenuOpen ? X : Menu,
      active: mobileMenuOpen,
      ariaLabel: t.nav.openMenuAria,
      onClick: () => setMobileMenuOpen((v) => !v),
    },
  ];

  const drawerGroups = [
    {
      title: isEn ? "Discover" : "Khám phá",
      items: [
        { to: "/tim-kiem", label: t.nav.search, icon: Search },
        { to: "/ban-do", label: t.nav.map, icon: MapPin },
        { to: "/video", label: t.nav.video, icon: PlaySquare },
        { to: "/tim-bang-ai", label: "NESTRA AI", icon: Sparkles },
        { to: "/o-ghep", label: t.nav.roommate, icon: Users },
        { to: "/dich-vu", label: t.nav.services, icon: Wrench },
      ],
    },
    {
      title: isEn ? "Tools & Guides" : "Tiện ích & Cẩm nang",
      items: [
        { to: "/da-luu", label: `${t.nav.saved} (${state.favorites.length})`, icon: Heart },
        { to: "/so-sanh", label: `${t.nav.compare} (${state.compareIds.length})`, icon: Scale },
        { to: "/bang-gia-thue", label: t.nav.insights, icon: TrendingUp },
        { to: "/tools/rental-business-simulator", label: isEn ? "Rental Simulator" : "Mô phỏng kinh doanh thuê", icon: Calculator },
        { to: "/cam-nang", label: t.nav.rentalGuides, icon: BookOpen },
        { to: "/bang-gia", label: t.nav.saasPricing, icon: CreditCard },
      ],
    },
    {
      title: isEn ? "Workspaces" : "Cổng làm việc",
      items: [
        { to: "/host/dashboard", label: t.nav.hostPortal, icon: Building2 },
        { to: "/tenant/dashboard", label: t.nav.tenantPortal, icon: UserCheck },
        { to: "/owner/dashboard", label: isEn ? "Owner Portal" : "Cổng Chủ sở hữu", icon: Briefcase },
        { to: "/broker/dashboard", label: isEn ? "Broker Portal" : "Cổng Môi giới", icon: Handshake },
        { to: "/partner/dashboard", label: t.nav.partnerPortal, icon: Handshake },
        { to: "/provider/dashboard", label: isEn ? "Service Provider" : "Nhà cung cấp dịch vụ", icon: Package },
        { to: "/admin/dashboard", label: t.nav.adminPortal, icon: ShieldCheck },
      ],
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-[#0B1622] text-[#0F172A] dark:text-slate-100 pb-[calc(60px+env(safe-area-inset-bottom))] md:pb-0">
      {/* Strict 3-zone top bar contract */}
      <header className="sticky top-0 z-40 h-14 md:h-16 bg-white/95 dark:bg-[#0B1622]/95 backdrop-blur-md border-b border-[#E2E8F0] dark:border-slate-800 print:hidden">
        <div className="max-w-[1360px] mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4 md:gap-8">
          {/* Zone 1: Brand wordmark only */}
          <Link
            to="/"
            className="shrink-0 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00A982] rounded-lg"
          >
            <NestraLogo />
          </Link>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav aria-label={t.nav.mainNavAria} className="hidden md:flex items-center gap-7">
            {navLinks.map((item) => {
              const active = isActive(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  data-active={active ? "true" : "false"}
                  className={`nestra-nav-underline text-sm font-medium whitespace-nowrap shrink-0 transition-colors pb-1 ${
                    active
                      ? "text-[#102A43] dark:text-white font-semibold"
                      : "text-[#64748B] dark:text-slate-400 hover:text-[#102A43] dark:hover:text-white"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Zone 3: Compact VI/EN toggle + primary CTA + mobile drawer button */}
          <div className="flex items-center gap-2 shrink-0">
            <LanguageToggle compact className="hidden sm:inline-flex" />
            <Link
              to="/dang-tin"
              className="px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#102A43] hover:bg-[#007F64] dark:bg-[#00A982] dark:text-[#0B1622] dark:hover:bg-emerald-400 rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[38px] md:min-h-[40px] inline-flex items-center"
            >
              {t.nav.postListing}
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={t.nav.openMenuAria}
              aria-expanded={mobileMenuOpen}
              className="md:hidden min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#102A43] dark:text-slate-200 hover:bg-[#F5F7FA] dark:hover:bg-slate-800"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Sheet Menu Drawer */}
      {mobileMenuOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 flex flex-col justify-end print:hidden"
          role="dialog"
          aria-modal="true"
          aria-label={t.nav.mainNavAria}
        >
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[2px] animate-fade-in"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-full max-h-[88dvh] rounded-t-3xl bg-white dark:bg-[#0F1B2A] border-t border-[#E2E8F0] dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden animate-sheet-up">
            {/* Drag Handle + Header */}
            <div className="shrink-0 pt-2.5 pb-3 px-4 border-b border-[#E2E8F0] dark:border-slate-800">
              <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto mb-3" />
              <div className="flex items-center justify-between">
                <NestraLogo size="sm" />
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label={isEn ? "Close menu" : "Đóng menu"}
                  className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-full text-[#64748B] hover:bg-[#F5F7FA] dark:hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
              {/* Preferences Row */}
              <div className="flex items-center justify-between gap-3">
                <LanguageToggle />
                <button
                  type="button"
                  onClick={toggleDarkMode}
                  className="inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-xl border border-[#E2E8F0] dark:border-slate-700 text-xs font-medium text-[#0F172A] dark:text-slate-100 hover:border-[#00A982]"
                >
                  {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                  {darkMode ? t.common.lightMode : t.common.darkMode}
                </button>
              </div>

              {/* Primary CTA */}
              <Link
                to="/dang-tin"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full min-h-[48px] rounded-xl bg-[#102A43] dark:bg-[#00A982] text-white dark:text-[#0B1622] text-sm font-semibold flex items-center justify-center transition-transform active:scale-[0.98]"
              >
                {t.nav.postRentalListing}
              </Link>

              {/* Grouped Navigation */}
              {drawerGroups.map((group) => (
                <div key={group.title}>
                  <p className="px-1 pb-2 text-xs font-semibold text-[#64748B] dark:text-slate-400">
                    {group.title}
                  </p>
                  <div className="divide-y divide-[#F1F5F9] dark:divide-slate-800/80 border-y border-[#E2E8F0] dark:border-slate-800">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const active = isActive(item.to);
                      return (
                        <Link
                          key={item.to}
                          to={item.to}
                          onClick={() => setMobileMenuOpen(false)}
                          className={`flex items-center gap-3 min-h-[48px] px-1 text-sm transition-colors ${
                            active
                              ? "text-[#007F64] dark:text-[#00A982] font-semibold"
                              : "text-[#0F172A] dark:text-slate-100 font-medium"
                          }`}
                        >
                          <Icon
                            className={`w-4.5 h-4.5 shrink-0 ${
                              active ? "text-[#00A982]" : "text-[#64748B] dark:text-slate-400"
                            }`}
                          />
                          <span className="flex-1 truncate">{item.label}</span>
                          <ChevronRight className="w-4 h-4 text-[#CBD5E1] dark:text-slate-600 shrink-0" />
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}

              {/* Quick Demo Role Switcher */}
              {state.featureFlags.ENABLE_DEMO_MODE && (
                <div className="pt-1 space-y-2">
                  <p className="px-1 text-xs font-semibold text-[#64748B] dark:text-slate-400">
                    {t.nav.currentAccount} {currentAccount.name}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {DEMO_ACCOUNTS.map((acc) => (
                      <button
                        key={acc.id}
                        type="button"
                        onClick={() => {
                          switchAccount(acc.id);
                          setMobileMenuOpen(false);
                          navigate(acc.defaultPath);
                        }}
                        className={`px-3 min-h-[40px] text-xs font-medium rounded-xl border transition-colors ${
                          currentAccount.id === acc.id
                            ? "bg-[#102A43] text-white border-[#102A43] dark:bg-[#00A982] dark:text-[#0B1622] dark:border-[#00A982]"
                            : "bg-white dark:bg-slate-900 text-[#0F172A] dark:text-slate-200 border-[#E2E8F0] dark:border-slate-700"
                        }`}
                      >
                        {getDemoAccountRoleLabel(acc.id, acc.roleLabel, language)}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Fixed Thumb-Zone Bottom Navigation (Mobile) */}
      <MobileBottomNav
        items={mobileTabs}
        ariaLabel={t.nav.mainNavAria}
        breakpoint="md"
      />

      {/* Footer with Portal / Role Demo Controls & Full Sitemap */}
      <footer className="bg-[#F5F7FA] dark:bg-[#0F1B2A] border-t border-[#E2E8F0] dark:border-slate-800 mt-16">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-12">
          {/* Interactive Workspace Role Switcher Band */}
          {state.featureFlags.ENABLE_DEMO_MODE && (
            <div className="pb-10 mb-10 border-b border-[#E2E8F0] dark:border-slate-800 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[#007F64] dark:text-emerald-400 mb-1">
                  {t.nav.demoBanner}
                </p>
                <p className="text-sm text-[#64748B] dark:text-slate-400">
                  {t.nav.currentAccount}{" "}
                  <strong className="text-[#0F172A] dark:text-white">{currentAccount.name}</strong> (
                  {getDemoAccountRoleLabel(currentAccount.id, currentAccount.roleLabel, language)})
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.id}
                    onClick={() => {
                      switchAccount(acc.id);
                      navigate(acc.defaultPath);
                    }}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                      currentAccount.id === acc.id
                        ? "bg-[#102A43] text-white border-[#102A43] dark:bg-[#00A982] dark:text-[#0B1622] dark:border-[#00A982]"
                        : "bg-white dark:bg-slate-900 text-[#0F172A] dark:text-slate-200 border-[#E2E8F0] dark:border-slate-700 hover:border-[#00A982]"
                    }`}
                  >
                    {getDemoAccountRoleLabel(acc.id, acc.roleLabel, language)}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 md:grid-cols-5 gap-8 text-sm">
            <div className="col-span-2 md:col-span-1">
              <NestraLogo size="md" />
              <p className="mt-3 text-[#64748B] dark:text-slate-400 leading-relaxed text-xs">
                {language === "en" ? state.brandConfig.brandTaglineEn : state.brandConfig.brandTaglineVi}
              </p>
              <p className="mt-1 text-[11px] text-[#64748B] dark:text-slate-500">
                {language === "en" ? state.brandConfig.brandTaglineVi : state.brandConfig.brandTaglineEn}
              </p>
              <p className="mt-2 text-xs text-[#64748B] dark:text-slate-400">
                {state.brandConfig.businessAddress}
              </p>
              <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
                {state.brandConfig.supportEmail}
              </p>
            </div>

            <div>
              <h3 className="font-semibold text-[#102A43] dark:text-white mb-3">{t.nav.ecosystem}</h3>
              <ul className="space-y-2 text-[#64748B] dark:text-slate-400">
                <li><Link to="/tim-kiem" className="hover:text-[#007F64]">NESTRA Home</Link></li>
                <li><Link to="/ban-do" className="hover:text-[#007F64]">NESTRA Maps</Link></li>
                <li><Link to="/tim-bang-ai" className="hover:text-[#007F64]">NESTRA AI</Link></li>
                <li><Link to="/video" className="hover:text-[#007F64]">NESTRA Reels</Link></li>
                <li><Link to="/bang-gia-thue" className="hover:text-[#007F64]">NESTRA Insights</Link></li>
              </ul>
            </div>

            <div>
              <h3 className="font-semibold text-[#102A43] dark:text-white mb-3">{t.nav.tenants}</h3>
              <ul className="space-y-2 text-[#64748B] dark:text-slate-400">
                <li><Link to="/da-luu" className="hover:text-[#007F64]">{t.nav.savedRooms} ({state.favorites.length})</Link></li>
                <li><Link to="/so-sanh" className="hover:text-[#007F64]">{t.nav.compare} ({state.compareIds.length}/5)</Link></li>
                <li><Link to="/o-ghep" className="hover:text-[#007F64]">NESTRA Match</Link></li>
                <li><Link to="/dich-vu" className="hover:text-[#007F64]">NESTRA Services</Link></li>
                <li><Link to="/tenant/dashboard" className="hover:text-[#007F64]">NESTRA Living</Link></li>
              </ul>
            </div>

            <div>
              <h3 className="font-semibold text-[#102A43] dark:text-white mb-3">{t.nav.hostsPartners}</h3>
              <ul className="space-y-2 text-[#64748B] dark:text-slate-400">
                <li><Link to="/dang-tin" className="hover:text-[#007F64]">{t.nav.postRentalListing}</Link></li>
                <li><Link to="/host/dashboard" className="hover:text-[#007F64]">NESTRA Host</Link></li>
                <li><Link to="/chu-nha/minh-anh-house" className="hover:text-[#007F64]">{t.nav.miniSiteDemo}</Link></li>
                <li><Link to="/partner/dashboard" className="hover:text-[#007F64]">NESTRA Partner</Link></li>
                <li><Link to="/bang-gia" className="hover:text-[#007F64]">NESTRA Business</Link></li>
              </ul>
            </div>

            <div>
              <h3 className="font-semibold text-[#102A43] dark:text-white mb-3">{t.nav.adminPrefs}</h3>
              <ul className="space-y-2 text-[#64748B] dark:text-slate-400">
                <li><Link to="/admin/dashboard" className="hover:text-[#007F64]">Super Admin Console</Link></li>
                <li><Link to="/cam-nang" className="hover:text-[#007F64]">{t.nav.rentalGuides}</Link></li>
                <li className="pt-2 flex flex-wrap items-center gap-2">
                  <button
                    onClick={toggleDarkMode}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-[#0F172A] dark:text-slate-200 hover:border-[#00A982]"
                  >
                    {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                    {darkMode ? t.common.lightMode : t.common.darkMode}
                  </button>
                  <LanguageToggle />
                </li>
                <li>
                  <button
                    onClick={resetDemoData}
                    className="inline-flex items-center gap-1.5 text-xs text-[#64748B] hover:text-[#FF6846] pt-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    {t.common.resetDemo}
                  </button>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 pt-6 border-t border-[#E2E8F0] dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-[#64748B] dark:text-slate-400">
            <p>© 2026 {state.brandConfig.brandName} · {t.nav.footerCopyright}</p>
            <p>{t.nav.footerMeta}</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
