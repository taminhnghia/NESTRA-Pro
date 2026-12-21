import { useMemo, useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import {
  CalendarClock,
  ClipboardList,
  LayoutDashboard,
  Star,
  Wallet,
  Wrench,
} from "lucide-react";
import { PortalLayout, PortalNavItem } from "@/src/components/layout/PortalLayout";
import { useApp } from "@/src/contexts/AppContext";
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
  const { state, mutateState, language } = useApp();
  const isEn = language === "en";
  const bookings = state.serviceBookings || [];
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [newBooking, setNewBooking] = useState({
    serviceName: "Vệ sinh căn hộ định kỳ",
    requesterName: "Khách thuê mới (DEMO)",
    assignedStaffName: "KTV Tuấn (DEMO)",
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
    return { gross, fee, payout };
  }, [bookings]);

  const handleCreateOrder = (e: React.FormEvent) => {
    e.preventDefault();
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
    const split = ServiceBookingEngine.computeSplit(newBooking.basePrice, 12, 3);
    const created = {
      id: `sbk-${Date.now()}`,
      bookingCode: `DV-${String(Date.now()).slice(-4)}`,
      organizationId: "org-1",
      providerId: "prv-1",
      serviceId: "svc-custom",
      serviceName: newBooking.serviceName,
      category: "Dịch vụ cư dân",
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
    setFeedback({ type: "ok", text: `Đã tạo đơn ${created.bookingCode} (không trùng lịch).` });
  };

  const handleAdvanceStatus = (id: string, nextStatus: ServiceBookingStatus) => {
    mutateState((prev) => ({
      ...prev,
      serviceBookings: (prev.serviceBookings || []).map((b) => (b.id === id ? { ...b, status: nextStatus } : b)),
    }));
  };

  return (
    <PortalLayout
      portalName={isEn ? "Service Provider Portal" : "Cổng Nhà cung cấp dịch vụ"}
      sectionLabel={isEn ? "Service Ecosystem" : "Hệ sinh thái dịch vụ"}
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
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
                  <p className="text-xs text-[#64748B]">Tổng đơn dịch vụ</p>
                  <p className="font-mono text-2xl font-bold mt-1">{bookings.length}</p>
                </div>
                <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
                  <p className="text-xs text-[#64748B]">Tổng giá trị đơn</p>
                  <p className="font-mono text-xl font-bold mt-1">{formatVND(summary.gross, false, language)}</p>
                </div>
                <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
                  <p className="text-xs text-[#64748B]">Phí nền tảng (12%)</p>
                  <p className="font-mono text-xl font-bold text-[#FF6846] mt-1">{formatVND(summary.fee, false, language)}</p>
                </div>
                <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
                  <p className="text-xs text-[#64748B]">Thực nhận đối tác</p>
                  <p className="font-mono text-xl font-bold text-[#007F64] mt-1">{formatVND(summary.payout, false, language)}</p>
                </div>
              </div>
            }
          />
          <Route
            path="services"
            element={
              <form onSubmit={handleCreateOrder} className="max-w-xl p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-3 text-sm">
                <h2 className="font-bold">Tạo nhanh đơn dịch vụ (kiểm tra chống trùng lịch nhân viên)</h2>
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
                {bookings.map((b) => (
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
                ))}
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
              <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 text-sm text-[#64748B]">
                Điểm đánh giá dịch vụ demo sẽ hiển thị tại đây khi cư dân hoàn tất xác nhận đơn hàng.
              </div>
            }
          />
        </Routes>
      </div>
    </PortalLayout>
  );
}
