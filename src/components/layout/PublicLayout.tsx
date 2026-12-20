import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Menu, X, Sun, Moon, RotateCcw } from "lucide-react";
import { useApp } from "@/src/contexts/AppContext";
import { NestraLogo } from "@/src/components/common/NestraLogo";
import { LanguageToggle } from "@/src/components/common/LanguageToggle";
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
    location.pathname === path || location.pathname.startsWith(`${path}/`);

  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-[#0B1622] text-[#0F172A] dark:text-slate-100">
      {/* Strict 3-zone top bar contract */}
      <header className="sticky top-0 z-40 h-16 bg-white/95 dark:bg-[#0B1622]/95 backdrop-blur border-b border-[#E2E8F0] dark:border-slate-800">
        <div className="max-w-[1360px] mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-6">
          {/* Zone 1: Brand wordmark only */}
          <Link to="/" className="shrink-0 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00A982] rounded-lg">
            <NestraLogo />
          </Link>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav aria-label={t.nav.mainNavAria} className="hidden md:flex items-center gap-7">
            {navLinks.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={`text-sm font-medium whitespace-nowrap shrink-0 transition-colors pb-0.5 ${
                  isActive(item.to)
                    ? "text-[#102A43] dark:text-white border-b-2 border-[#00A982]"
                    : "text-[#64748B] dark:text-slate-400 hover:text-[#102A43] dark:hover:text-white"
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          {/* Zone 3: Compact VI/EN toggle + primary CTA + mobile drawer button */}
          <div className="flex items-center gap-2 shrink-0">
            <LanguageToggle compact className="hidden sm:inline-flex" />
            <Link
              to="/dang-tin"
              className="px-4 py-2 text-sm font-semibold text-white bg-[#102A43] hover:bg-[#007F64] dark:bg-[#00A982] dark:text-[#0B1622] dark:hover:bg-emerald-400 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {t.nav.postListing}
            </Link>
            <button
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={t.nav.openMenuAria}
              className="md:hidden p-2 rounded-lg text-[#102A43] dark:text-slate-200 hover:bg-[#F5F7FA] dark:hover:bg-slate-800"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Menu Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-x-0 top-16 bottom-0 z-50 bg-white dark:bg-[#0B1622] overflow-y-auto px-4 py-6 border-t border-[#E2E8F0] dark:border-slate-800">
          <div className="flex items-center justify-between pb-4 mb-2 border-b border-[#E2E8F0] dark:border-slate-800">
            <LanguageToggle />
            <button
              type="button"
              onClick={toggleDarkMode}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 text-xs font-medium"
            >
              {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              {darkMode ? t.common.lightMode : t.common.darkMode}
            </button>
          </div>
          <div className="flex flex-col divide-y divide-[#E2E8F0] dark:divide-slate-800">
            {[
              ...navLinks,
              { to: "/tim-bang-ai", label: "NESTRA AI" },
              { to: "/so-sanh", label: `${t.nav.compare} (${state.compareIds.length})` },
              { to: "/da-luu", label: `${t.nav.saved} (${state.favorites.length})` },
              { to: "/bang-gia-thue", label: t.nav.insights },
              { to: "/cam-nang", label: t.nav.rentalGuides },
              { to: "/bang-gia", label: t.nav.saasPricing },
              { to: "/host/dashboard", label: t.nav.hostPortal },
              { to: "/tenant/dashboard", label: t.nav.tenantPortal },
              { to: "/partner/dashboard", label: t.nav.partnerPortal },
              { to: "/admin/dashboard", label: t.nav.adminPortal },
            ].map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileMenuOpen(false)}
                className="py-3.5 text-base font-medium text-[#0F172A] dark:text-slate-100"
              >
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1">{children}</main>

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
