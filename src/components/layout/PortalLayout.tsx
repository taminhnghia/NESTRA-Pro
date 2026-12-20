import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Menu, X, Sun, Moon, ArrowLeft } from "lucide-react";
import { NestraLogo } from "@/src/components/common/NestraLogo";
import { useApp } from "@/src/contexts/AppContext";
import { DEMO_ACCOUNTS } from "@/src/data/seed/generateSeed";

export interface PortalNavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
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
  const { darkMode, toggleDarkMode, currentAccount, switchAccount } = useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const activeNav = navItems.find((i) => location.pathname === i.to) || navItems[0];

  const renderSidebar = () => (
    <div className="flex flex-col h-full bg-white dark:bg-[#0F1B2A] border-r border-[#E2E8F0] dark:border-slate-800">
      <div className="h-16 px-5 flex items-center justify-between border-b border-[#E2E8F0] dark:border-slate-800">
        <Link to="/" className="shrink-0">
          <NestraLogo size="sm" />
        </Link>
        <button
          onClick={() => setSidebarOpen(false)}
          aria-label="Đóng thanh bên"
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
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = location.pathname === item.to;
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setSidebarOpen(false)}
              className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                active
                  ? "bg-[#E5F8F2] dark:bg-emerald-950/50 text-[#007F64] dark:text-emerald-400"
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
          aria-label="Chuyển đổi tài khoản Demo"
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
              Vai trò: {a.roleLabel}
            </option>
          ))}
        </select>

        <Link
          to="/"
          className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-[#64748B] dark:text-slate-400 hover:text-[#102A43] dark:hover:text-white hover:bg-[#F5F7FA] dark:hover:bg-slate-800"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Về trang tìm thuê
        </Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F5F7FA] dark:bg-[#0B1622] text-[#0F172A] dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {renderSidebar()}
      </aside>

      {/* Mobile Sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/45" onClick={() => setSidebarOpen(false)} />
          <aside className="relative w-64 max-w-[80vw] h-full shadow-xl">{renderSidebar()}</aside>
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 bg-white/95 dark:bg-[#0B1622]/95 backdrop-blur border-b border-[#E2E8F0] dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              aria-label="Mở menu quản trị"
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
            <span className="hidden sm:inline text-xs font-medium text-[#64748B] dark:text-slate-400 whitespace-nowrap">
              Dữ liệu Demo
            </span>
            <button
              onClick={toggleDarkMode}
              aria-label="Đổi giao diện sáng tối"
              className="p-2 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-[#00A982]"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
