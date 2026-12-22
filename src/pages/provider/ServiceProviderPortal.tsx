import { useMemo, useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import {
  CalendarClock,
  ClipboardList,
  Download,
  LayoutDashboard,
  ShieldAlert,
  Star,
  Wallet,
  Wrench,
} from "lucide-react";
import { PortalLayout, PortalNavItem } from "@/src/components/layout/PortalLayout";
import { useApp } from "@/src/contexts/AppContext";
import { AccessScopeService } from "@/src/services/AccessScopeService";
import { GLOBAL_ADMIN_ROLES } from "@/src/services/PermissionService";
import { ServiceBookingEngine } from "@/src/services/V2PlatformServices";
import type { ServiceBookingStatus } from "@/src/types/domain";
import { formatDateVN, formatVND } from "@/src/utils/format";

const ORDER_STAGES: ServiceBookingStatus[] = [
  "REQUESTED",
  "QUOTED",
  "ACCEPTED",
  "SCHEDULED",
  "IN_PROGRESS",
  "COMPLETED",
  "CONFIRMED",
  "CANCELLED",
  "DISPUTED",
];

export function ServiceProviderPortal() {
  const { state, currentAccount, mutateState, language } = useApp();
  const isEn = language === "en";
  const isAdmin = GLOBAL_ADMIN_ROLES.includes(currentAccount.role);
  const [adminSelectedProviderId, setAdminSelectedProviderId] = useState<string>("");
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const auth = useMemo(
    () =>
      AccessScopeService.resolveAuthorizedProvider(
        currentAccount,
        state.serviceProviders || [],
        isAdmin ? adminSelectedProviderId || undefined : undefined
      ),
    [currentAccount, state.serviceProviders, isAdmin, adminSelectedProviderId]
  );

  const provider = auth.provider;

  // STRICT PROVIDER ISOLATION — ONLY bookings belonging to THIS organizationId + providerId
  const bookings = useMemo(() => {
    if (!provider) return [];
    return (state.serviceBookings || []).filter(
      (b) => b.organizationId === provider.organizationId && b.providerId === provider.id
    );
  }, [state.serviceBookings, provider]);

  const availableServices = useMemo(() => {
    if (!provider) return [];
    return (state.services || []).filter((s) => provider.categories.length === 0 || provider.categories.some((c) => s.category.toLowerCase().includes(c.toLowerCase()) || c.toLowerCase().includes(s.category.toLowerCase())));
  }, [state.services, provider]);

  const [newBooking, setNewBooking] = useState({
    serviceId: "",
    serviceName: "",
    requesterName: "Khách thuê (DEMO)",
    assignedStaffName: "KTV Tuấn (Demo)",
    scheduledDate: new Date().toISOString().slice(0, 10),
    scheduledSlot: "09:00-11:00",
    basePrice: 350000,
  });

  const navItems: PortalNavItem[] = [
    { to: "/provider/dashboard", label: isEn ? "Overview" : "Tổng quan NCC", icon: LayoutDashboard },
    { to: "/provider/services", label: isEn ? "Services" : "Danh mục dịch vụ", icon: Wrench },
    { to: "/provider/orders", label: isEn ? "Service Orders" : "Đơn đặt dịch vụ", icon: ClipboardList },
    { to: "/provider/calendar", label: isEn ? "Schedule" : "Lịch thi công", icon: CalendarClock },
    { to: "/provider/settlements", label: isEn ? "Settlements" : "Đối soát & Hoa hồng", icon: Wallet },
    { to: "/provider/reviews", label: isEn ? "Reviews" : "Đánh giá", icon: Star },
  ];

  const summary = useMemo(() => {
    const gross = bookings.reduce((s, b) => s + b.totalAmount, 0);
    const fee = bookings.reduce((s, b) => s + b.platformFeeAmount, 0);
    const payout = bookings.reduce((s, b) => s + b.partnerPayoutAmount, 0);
    const reviewed = bookings.filter((b) => typeof b.rating === "number");
    const avgRating = reviewed.length > 0 ? Math.round((reviewed.reduce((s, b) => s + (b.rating || 0), 0) / reviewed.length) * 10) / 10 : provider?.rating ?? null;
    return { gross, fee, payout, avgRating, reviewCount: reviewed.length };
  }, [bookings, provider]);

  // Strict unlinked/unauthorized block — ZERO fallback to prv-1 or providers[0]!
  if (!provider) {
    return (
      <PortalLayout
        portalName={isEn ? "Service Provider Portal" : "Cổng Nhà cung cấp dịch vụ"}
        sectionLabel={isEn ? "Strict Provider Isolation" : "Cách ly nhà cung cấp"}
        navItems={navItems}
      >
        <div className="max-w-xl mx-auto p-6 rounded-2xl bg-white dark:bg-slate-900 border border-[#FF6846]/30 space-y-4">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-6 h-6 text-[#FF6846] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h2 className="font-bold text-[#102A43] dark:text-white">
                {isEn ? "No Linked Service Provider Profile" : "Chưa liên kết hồ sơ Nhà cung cấp"}
              </h2>
              <p className="text-sm text-[#64748B]">{auth.check.reason}</p>
            </div>
          </div>
          {isAdmin && (state.serviceProviders || []).length > 0 && (
            <div className="pt-3 border-t border-[#E2E8F0] dark:border-slate-800 space-y-2">
              <label className="text-xs font-semibold block">
                {isEn ? "Admin explicit provider selection" : "Quản trị viên chọn rõ một nhà cung cấp"}
              </label>
              <select
                value={adminSelectedProviderId}
                onChange={(e) => setAdminSelectedProviderId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent text-sm"
              >
                <option value="">{isEn ? "-- Select Provider --" : "-- Chọn nhà cung cấp --"}</option>
                {(state.serviceProviders || []).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} · {p.name} ({p.organizationId})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </PortalLayout>
    );
  }

  const handleCreateOrder = (e: React.FormEvent) => {
    e.preventDefault();
    const selectedSvc = availableServices.find((s) => s.id === newBooking.serviceId) || state.services.find((s) => s.id === newBooking.serviceId);
    const serviceName = (newBooking.serviceName || selectedSvc?.title || "").trim();
    if (!serviceName) {
      setFeedback({ type: "err", text: "Vui lòng chọn dịch vụ hoặc nhập tên dịch vụ." });
      return;
    }
    const conflict = ServiceBookingEngine.checkStaffConflict(
      bookings,
      newBooking.assignedStaffName,
      newBooking.scheduledDate,
      newBooking.scheduledSlot
    );
    if (conflict) {
      setFeedback({
        type: "err",
        text: `Phát hiện trùng lịch! Nhân viên "${newBooking.assignedStaffName}" đã có lịch vào ${newBooking.scheduledDate} (${newBooking.scheduledSlot}).`,
      });
      return;
    }
    const split = ServiceBookingEngine.computeSplit(
      newBooking.basePrice,
      provider.platformFeePercent,
      provider.referralPercent
    );
    const created = {
      id: `sbk-${Date.now()}`,
      bookingCode: `DV-${String(Date.now()).slice(-4)}`,
      // STRICT: derived ONLY from authorized provider session — never hardcoded or form-tampered!
      organizationId: provider.organizationId,
      providerId: provider.id,
      serviceId: selectedSvc?.id || `svc-${provider.code.toLowerCase()}`,
      serviceName,
      category: selectedSvc?.category || provider.categories[0] || "Dịch vụ cư dân",
      requesterType: "TENANT" as const,
      requesterName: newBooking.requesterName,
      assignedStaffName: newBooking.assignedStaffName,
      scheduledDate: newBooking.scheduledDate,
      scheduledSlot: newBooking.scheduledSlot,
      basePrice: newBooking.basePrice,
      surcharge: 0,
      totalAmount: newBooking.basePrice,
      platformFeeAmount: split.platformFeeAmount,
      partnerPayoutAmount: split.partnerPayoutAmount,
      referralCommissionAmount: split.referralCommissionAmount,
      status: "SCHEDULED" as const,
      createdAt: new Date().toISOString(),
    };
    mutateState((prev) => ({
      ...prev,
      serviceBookings: [created, ...(prev.serviceBookings || [])],
    }));
    setFeedback({ type: "ok", text: `Đã tạo đơn ${created.bookingCode} thuộc ${provider.name}.` });
  };

  const handleAdvanceStatus = (id: string, nextStatus: ServiceBookingStatus) => {
    // STRICT: verify target booking belongs to THIS provider before mutation!
    const target = bookings.find((b) => b.id === id);
    if (!target || target.providerId !== provider.id || target.organizationId !== provider.organizationId) {
      setFeedback({ type: "err", text: "Từ chối cập nhật: đơn hàng không thuộc phạm vi nhà cung cấp này." });
      return;
    }
    mutateState((prev) => ({
      ...prev,
      serviceBookings: (prev.serviceBookings || []).map((b) =>
        b.id === id && b.providerId === provider.id && b.organizationId === provider.organizationId
          ? { ...b, status: nextStatus }
          : b
      ),
    }));
  };

  const handleExportScopedCsv = () => {
    const header = "MaDon,NhaCungCap,DichVu,KhachHang,Ngay,KhungGio,TongTien,PhiNenTang,ThucNhan,TrangThai";
    const rows = bookings.map((b) =>
      [b.bookingCode, provider.name, `"${b.serviceName}"`, `"${b.requesterName}"`, b.scheduledDate, b.scheduledSlot, b.totalAmount, b.platformFeeAmount, b.partnerPayoutAmount, b.status].join(",")
    );
    const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `doi-soat-${provider.code.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <PortalLayout
      portalName={`${isEn ? "Provider" : "NCC"}: ${provider.name}`}
      sectionLabel={`${provider.code} · ${provider.organizationId}`}
      navItems={navItems}
    >
      <div className="space-y-6">
        {feedback && (
          <div className={`p-3 rounded-xl text-xs font-semibold ${feedback.type === "ok" ? "bg-[#E5F8F2] text-[#007F64]" : "bg-[#FFF1EE] text-[#FF6846]"}`}>
            {feedback.text}
          </div>
        )}
        <Routes>
          <Route index element={<Navigate to="/provider/dashboard" replace />} />
          <Route
            path="dashboard"
            element={
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-[#E5F8F2]/60 dark:bg-emerald-950/30 border border-[#00A982]/25 text-xs flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-[#007F64] dark:text-[#00A982]">
                    Phạm vi cách ly: {provider.name} ({provider.id} · {provider.organizationId}) — Phí nền tảng {provider.platformFeePercent}%
                  </span>
                  <button type="button" onClick={handleExportScopedCsv} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-[#CBD5E1] dark:border-slate-700 font-semibold">
                    <Download className="w-3.5 h-3.5" /> Xuất CSV đối soát riêng
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                  <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
                    <p className="text-xs text-[#64748B]">Đơn thuộc {provider.code}</p>
                    <p className="font-mono text-2xl font-bold mt-1">{bookings.length}</p>
                  </div>
                  <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
                    <p className="text-xs text-[#64748B]">Tổng giá trị đơn</p>
                    <p className="font-mono text-xl font-bold mt-1">{formatVND(summary.gross, false, language)}</p>
                  </div>
                  <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
                    <p className="text-xs text-[#64748B]">Phí nền tảng ({provider.platformFeePercent}%)</p>
                    <p className="font-mono text-xl font-bold text-[#FF6846] mt-1">{formatVND(summary.fee, false, language)}</p>
                  </div>
                  <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
                    <p className="text-xs text-[#64748B]">Thực nhận đối tác</p>
                    <p className="font-mono text-xl font-bold text-[#007F64] mt-1">{formatVND(summary.payout, false, language)}</p>
                  </div>
                </div>
              </div>
            }
          />
          <Route
            path="services"
            element={
              <form onSubmit={handleCreateOrder} className="max-w-xl p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-3 text-sm">
                <h2 className="font-bold">Tạo đơn dịch vụ cho {provider.name} (chống trùng lịch KTV)</h2>
                <select
                  value={newBooking.serviceId}
                  onChange={(e) => {
                    const svc = state.services.find((s) => s.id === e.target.value);
                    setNewBooking((p) => ({
                      ...p,
                      serviceId: e.target.value,
                      serviceName: svc?.title || p.serviceName,
                      basePrice: svc?.priceFrom || p.basePrice,
                    }));
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent text-xs"
                >
                  <option value="">-- Chọn từ danh mục dịch vụ --</option>
                  {state.services.map((s) => (
                    <option key={s.id} value={s.id}>{s.title} ({formatVND(s.priceFrom, false, language)})</option>
                  ))}
                </select>
                <input value={newBooking.serviceName} onChange={(e) => setNewBooking({ ...newBooking, serviceName: e.target.value })} placeholder="Tên dịch vụ" className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent text-xs" />
                <div className="grid grid-cols-2 gap-2">
                  <input value={newBooking.assignedStaffName} onChange={(e) => setNewBooking({ ...newBooking, assignedStaffName: e.target.value })} placeholder="Kỹ thuật viên" className="px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent text-xs" />
                  <input type="number" value={newBooking.basePrice} onChange={(e) => setNewBooking({ ...newBooking, basePrice: Number(e.target.value) || 0 })} className="px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent font-mono text-xs" />
                  <input type="date" value={newBooking.scheduledDate} onChange={(e) => setNewBooking({ ...newBooking, scheduledDate: e.target.value })} className="px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent text-xs" />
                  <select value={newBooking.scheduledSlot} onChange={(e) => setNewBooking({ ...newBooking, scheduledSlot: e.target.value })} className="px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent text-xs">
                    <option value="09:00-11:00">09:00-11:00</option>
                    <option value="13:00-15:00">13:00-15:00</option>
                    <option value="15:00-17:00">15:00-17:00</option>
                  </select>
                </div>
                <button type="submit" className="px-4 py-2 rounded-xl bg-[#00A982] text-white text-xs font-semibold">
                  Đặt lịch (Chống trùng ca)
                </button>
              </form>
            }
          />
          <Route
            path="orders"
            element={
              <div className="space-y-3">
                {bookings.length === 0 ? (
                  <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 text-sm text-[#64748B]">
                    Chưa có đơn hàng nào thuộc phạm vi {provider.name}.
                  </div>
                ) : (
                  bookings.map((b) => (
                    <div key={b.id} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div>
                        <p className="font-bold text-sm">{b.bookingCode} · {b.serviceName}</p>
                        <p className="text-[#64748B]">{b.requesterName} · KTV: {b.assignedStaffName || "—"} · {formatDateVN(b.scheduledDate)} ({b.scheduledSlot})</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-[#007F64]">{formatVND(b.totalAmount, false, language)}</span>
                        <select value={b.status} onChange={(e) => handleAdvanceStatus(b.id, e.target.value as ServiceBookingStatus)} className="px-2 py-1 rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-transparent font-semibold">
                          {ORDER_STAGES.map((st) => <option key={st} value={st}>{st}</option>)}
                        </select>
                      </div>
                    </div>
                  ))
                )}
              </div>
            }
          />
          <Route
            path="calendar"
            element={
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {bookings.map((b) => (
                  <div key={b.id} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 text-xs space-y-1">
                    <p className="font-mono font-bold text-[#007F64]">{formatDateVN(b.scheduledDate)} · {b.scheduledSlot}</p>
                    <p className="font-bold text-sm">{b.serviceName}</p>
                    <p className="text-[#64748B]">{b.assignedStaffName} · {b.status}</p>
                  </div>
                ))}
              </div>
            }
          />
          <Route
            path="settlements"
            element={
              <div className="overflow-x-auto rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
                <table className="w-full text-xs">
                  <thead className="text-[#64748B] border-b border-[#E2E8F0] dark:border-slate-800">
                    <tr><th className="text-left p-3">Mã đơn</th><th className="text-right p-3">Tổng đơn</th><th className="text-right p-3">Phí nền tảng</th><th className="text-right p-3">HH giới thiệu</th><th className="text-right p-3">Thực nhận đối tác</th></tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
                    {bookings.map((b) => (
                      <tr key={b.id}>
                        <td className="p-3 font-mono font-semibold">{b.bookingCode}</td>
                        <td className="p-3 text-right font-mono">{formatVND(b.totalAmount, false, language)}</td>
                        <td className="p-3 text-right font-mono text-[#FF6846]">{formatVND(b.platformFeeAmount, false, language)}</td>
                        <td className="p-3 text-right font-mono">{formatVND(b.referralCommissionAmount, false, language)}</td>
                        <td className="p-3 text-right font-mono font-bold text-[#007F64]">{formatVND(b.partnerPayoutAmount, false, language)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            }
          />
          <Route
            path="reviews"
            element={
              <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 text-sm space-y-3">
                <p className="font-bold text-[#102A43] dark:text-white">
                  Điểm đánh giá {provider.name}: <span className="font-mono text-[#007F64]">{summary.avgRating ?? "—"} / 5</span> ({summary.reviewCount} lượt đánh giá)
                </p>
                {bookings.filter((b) => b.reviewText).length === 0 ? (
                  <p className="text-xs text-[#64748B]">Chưa có nhận xét chi tiết nào từ cư dân cho nhà cung cấp này.</p>
                ) : (
                  bookings.filter((b) => b.reviewText).map((b) => (
                    <div key={b.id} className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-slate-800 text-xs">
                      <span className="font-bold">{b.requesterName}</span> · {b.rating}/5 ★ — {b.reviewText}
                    </div>
                  ))
                )}
              </div>
            }
          />
        </Routes>
      </div>
    </PortalLayout>
  );
}
