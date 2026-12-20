import React, { useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  BedDouble,
  FileText,
  Receipt,
  Calendar,
  Wrench,
  Users,
  Sparkles,
  CheckCircle2,
  Plus,
  Send,
} from "lucide-react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from "recharts";
import { PortalLayout, PortalNavItem } from "@/src/components/layout/PortalLayout";
import { useApp } from "@/src/contexts/AppContext";
import { formatDateVN, formatRelativeTimeVi, formatVND, getStatusLabelVi, getStatusToneClass, hoursSince } from "@/src/utils/format";

const HOST_NAV: PortalNavItem[] = [
  { to: "/host/dashboard", label: "Tổng quan", icon: LayoutDashboard },
  { to: "/host/rooms", label: "Tòa nhà & Phòng", icon: BedDouble },
  { to: "/host/contracts", label: "Hợp đồng & Cọc", icon: FileText },
  { to: "/host/invoices", label: "Điện nước & Hóa đơn", icon: Receipt },
  { to: "/host/bookings", label: "Lịch xem & CRM", icon: Calendar },
  { to: "/host/maintenance", label: "Bảo trì", icon: Wrench },
  { to: "/host/ai", label: "Trợ lý Host AI", icon: Sparkles },
];

export function HostPortal() {
  const { pathname } = useLocation();
  const {
    state,
    currentAccount,
    confirmRoomAvailable,
    updateRoomStatus,
    updateRoomRent,
    addRoom,
    createContract,
    addTenant,
    recordMeterReading,
    generateMonthlyInvoices,
    recordInvoicePayment,
    updateBookingStatus,
    updateMaintenanceStatus,
    createMaintenanceTicket,
    updateLeadStage,
    addLead,
  } = useApp();

  const orgId = currentAccount.organizationId || "org-1";
  const org = state.organizations.find((o) => o.id === orgId) || state.organizations[0];

  // Scope strictly to active organization
  const rooms = state.rooms.filter((r) => r.organizationId === org.id);
  const buildings = state.buildings.filter((b) => b.organizationId === org.id);
  const contracts = state.contracts.filter((c) => c.organizationId === org.id);
  const invoices = state.invoices.filter((i) => i.organizationId === org.id);
  const deposits = state.deposits.filter((d) => d.organizationId === org.id);
  const bookings = state.bookings.filter((b) => b.organizationId === org.id);
  const tickets = state.maintenanceTickets.filter((t) => t.organizationId === org.id);
  const leads = state.leads.filter((l) => l.organizationId === org.id);
  const tenants = state.tenants.filter((t) => t.organizationId === org.id);

  // Live computed KPIs (Deposits are strictly separated from rental revenue!)
  const kpis = useMemo(() => {
    const totalRooms = rooms.length;
    const occupiedRooms = rooms.filter((r) => r.status === "OCCUPIED").length;
    const availableRooms = rooms.filter((r) => r.status === "AVAILABLE").length;
    const unconfirmedRooms = rooms.filter((r) => r.status === "UNCONFIRMED" || hoursSince(r.lastConfirmedAt) > 168).length;
    const occupancyRate = totalRooms > 0 ? Math.round((occupiedRooms / totalRooms) * 100) : 0;
    const billedRevenue = invoices.reduce((sum, i) => sum + i.totalAmount, 0);
    const collectedRevenue = invoices.reduce((sum, i) => sum + i.paidAmount, 0);
    const outstandingDebt = Math.max(0, billedRevenue - collectedRevenue);
    const heldDeposits = deposits.reduce((sum, d) => sum + (d.receivedAmount - d.refundedAmount - d.deductionAmount), 0);
    const expiringContracts = contracts.filter((c) => {
      const diff = (new Date(c.endDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24);
      return c.status === "EXPIRING_SOON" || (c.status === "ACTIVE" && diff <= 30 && diff >= 0);
    }).length;
    return {
      totalRooms,
      occupiedRooms,
      availableRooms,
      unconfirmedRooms,
      occupancyRate,
      billedRevenue,
      collectedRevenue,
      outstandingDebt,
      heldDeposits,
      expiringContracts,
    };
  }, [rooms, invoices, deposits, contracts]);

  // Forms local state
  const [newRoomCode, setNewRoomCode] = useState("");
  const [newRoomRent, setNewRoomRent] = useState(4200000);
  const [editingRentId, setEditingRentId] = useState<string | null>(null);
  const [editingRentVal, setEditingRentVal] = useState(0);

  const [ctrRoomId, setCtrRoomId] = useState("");
  const [ctrTenantName, setCtrTenantName] = useState("");
  const [ctrStart, setCtrStart] = useState(() => new Date().toISOString().slice(0, 10));
  const [ctrEnd, setCtrEnd] = useState(() => {
    const d = new Date();
    d.setFullYear(d.getFullYear() + 1);
    return d.toISOString().slice(0, 10);
  });

  const [mtrRoomId, setMtrRoomId] = useState(rooms[0]?.id || "");
  const [mtrPrev, setMtrPrev] = useState(1250);
  const [mtrCurr, setMtrCurr] = useState(1345);
  const [mtrPeriod, setMtrPeriod] = useState("2026-12");

  const [payInvoiceId, setPayInvoiceId] = useState<string | null>(null);
  const [payAmount, setPayAmount] = useState(0);

  const [leadName, setLeadName] = useState("");
  const [leadArea, setLeadArea] = useState("Quận 3");

  const [ticketTitle, setTicketTitle] = useState("");
  const [ticketRoomId, setTicketRoomId] = useState(rooms[0]?.id || "");

  const [aiPrompt, setAiPrompt] = useState("Tháng này tôi đã thu được bao nhiêu tiền và phòng nào cần xác nhận lại?");
  const [aiReply, setAiReply] = useState("");
  const [aiLoading, setAiLoading] = useState(false);

  const askHostAI = async (task: "qa" | "listing_copy") => {
    setAiLoading(true);
    try {
      const res = await fetch("/api/ai/host-assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: aiPrompt, metrics: kpis, task }),
      });
      const json = await res.json();
      if (json?.success && json.data) setAiReply(json.data.reply);
    } finally {
      setAiLoading(false);
    }
  };

  const monthlyChart = useMemo(() => {
    const periods = Array.from(new Set(invoices.map((i) => i.period))).sort();
    return periods.map((p) => {
      const items = invoices.filter((i) => i.period === p);
      return {
        period: p,
        billed: items.reduce((s, i) => s + i.totalAmount, 0),
        collected: items.reduce((s, i) => s + i.paidAmount, 0),
      };
    });
  }, [invoices]);

  const section = pathname.replace("/host/", "").split("/")[0] || "dashboard";

  return (
    <PortalLayout portalName={org.name} sectionLabel="Cổng Chủ nhà" navItems={HOST_NAV}>
      {/* DASHBOARD */}
      {section === "dashboard" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: "Tỷ lệ lấp đầy", value: `${kpis.occupancyRate}%`, sub: `${kpis.occupiedRooms}/${kpis.totalRooms} phòng đang thuê` },
              { label: "Tiền thực thu", value: formatVND(kpis.collectedRevenue), sub: `Trên tổng lập phiếu ${formatVND(kpis.billedRevenue, true)}` },
              { label: "Công nợ chưa thu", value: formatVND(kpis.outstandingDebt), sub: `${invoices.filter((i) => i.status !== "PAID").length} hóa đơn còn dư`, tone: "text-amber-600 dark:text-amber-400" },
              { label: "Tiền cọc đang giữ (riêng)", value: formatVND(kpis.heldDeposits), sub: "Không tính vào doanh thu thuê" },
            ].map((k) => (
              <div key={k.label} className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
                <p className="text-xs text-[#64748B] dark:text-slate-400">{k.label}</p>
                <p className={`font-mono text-xl sm:text-2xl font-bold mt-2 tabular-nums ${k.tone || "text-[#102A43] dark:text-white"}`}>
                  {k.value}
                </p>
                <p className="text-[11px] text-[#64748B] dark:text-slate-400 mt-1">{k.sub}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
              <h2 className="text-base font-semibold text-[#102A43] dark:text-white mb-4">
                Doanh thu lập phiếu vs. Tiền thực thu theo kỳ
              </h2>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlyChart}>
                    <XAxis dataKey="period" tick={{ fontSize: 12 }} />
                    <YAxis tickFormatter={(v) => `${(v / 1_000_000).toFixed(0)}tr`} tick={{ fontSize: 12 }} width={48} />
                    <Tooltip formatter={(val) => formatVND(Number(val))} />
                    <Bar dataKey="billed" name="Lập hóa đơn" fill="#102A43" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="collected" name="Đã thu" fill="#00A982" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-4 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-3">
              <h2 className="text-base font-semibold text-[#102A43] dark:text-white">Việc cần xử lý hôm nay</h2>
              <div className="divide-y divide-[#F1F5F9] dark:divide-slate-800 text-sm">
                <div className="py-3 flex items-center justify-between">
                  <span className="text-[#64748B]">Phòng trống chờ khách</span>
                  <span className="font-mono font-bold text-[#007F64] tabular-nums">{kpis.availableRooms}</span>
                </div>
                <div className="py-3 flex items-center justify-between">
                  <span className="text-[#64748B]">Tin quá 7 ngày chưa xác nhận</span>
                  <span className="font-mono font-bold text-amber-600 tabular-nums">{kpis.unconfirmedRooms}</span>
                </div>
                <div className="py-3 flex items-center justify-between">
                  <span className="text-[#64748B]">Hợp đồng sắp hết hạn (30 ngày)</span>
                  <span className="font-mono font-bold text-[#102A43] dark:text-white tabular-nums">{kpis.expiringContracts}</span>
                </div>
                <div className="py-3 flex items-center justify-between">
                  <span className="text-[#64748B]">Lịch xem phòng chờ duyệt</span>
                  <span className="font-mono font-bold text-[#102A43] dark:text-white tabular-nums">
                    {bookings.filter((b) => b.status === "PENDING").length}
                  </span>
                </div>
                <div className="py-3 flex items-center justify-between">
                  <span className="text-[#64748B]">Phiếu bảo trì đang mở</span>
                  <span className="font-mono font-bold text-rose-600 tabular-nums">
                    {tickets.filter((t) => !["RESOLVED", "CLOSED"].includes(t.status)).length}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ROOMS & BUILDINGS */}
      {section === "rooms" && (
        <div className="space-y-6">
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 flex flex-wrap items-end gap-3">
            <label className="block">
              <span className="text-xs font-medium text-[#64748B] block mb-1">Mã phòng mới</span>
              <input value={newRoomCode} onChange={(e) => setNewRoomCode(e.target.value)} placeholder="Vd: P401" className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm w-32" />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#64748B] block mb-1">Giá thuê (đ)</span>
              <input type="number" step={100000} value={newRoomRent} onChange={(e) => setNewRoomRent(Number(e.target.value))} className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-mono w-36" />
            </label>
            <button
              onClick={() => {
                if (!newRoomCode.trim() || !buildings[0]) return;
                addRoom({
                  buildingId: buildings[0].id,
                  organizationId: org.id,
                  code: newRoomCode.trim().toUpperCase(),
                  floor: 4,
                  roomType: "studio",
                  area: 28,
                  maxOccupants: 2,
                  baseRent: newRoomRent,
                  depositAmount: newRoomRent,
                  status: "AVAILABLE",
                  availableFrom: new Date().toISOString().slice(0, 10),
                });
                setNewRoomCode("");
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#102A43] text-white text-sm font-semibold hover:bg-[#007F64]"
            >
              <Plus className="w-4 h-4" /> Thêm phòng
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {rooms.map((rm) => {
              const bld = buildings.find((b) => b.id === rm.buildingId);
              const isStale = hoursSince(rm.lastConfirmedAt) > 168;
              return (
                <div key={rm.id} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-mono font-bold text-base text-[#102A43] dark:text-white">{rm.code}</h3>
                      <p className="text-xs text-[#64748B]">{bld?.name} · Tầng {rm.floor} · {rm.area} m²</p>
                    </div>
                    <span className={`text-xs font-semibold ${getStatusToneClass(rm.status)}`}>
                      {getStatusLabelVi(rm.status)}
                    </span>
                  </div>

                  {editingRentId === rm.id ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        step={100000}
                        value={editingRentVal}
                        onChange={(e) => setEditingRentVal(Number(e.target.value))}
                        className="flex-1 px-2.5 py-1.5 rounded-lg border text-sm font-mono bg-white dark:bg-slate-800"
                      />
                      <button
                        onClick={() => {
                          updateRoomRent(rm.id, editingRentVal);
                          setEditingRentId(null);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#00A982] text-white text-xs font-semibold"
                      >
                        Lưu
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-mono font-bold text-[#102A43] dark:text-white tabular-nums">{formatVND(rm.baseRent)}/tháng</span>
                      <button
                        onClick={() => {
                          setEditingRentId(rm.id);
                          setEditingRentVal(rm.baseRent);
                        }}
                        className="text-xs text-[#007F64] hover:underline"
                      >
                        Sửa giá
                      </button>
                    </div>
                  )}

                  <p className={`text-xs ${isStale ? "text-amber-600 font-medium" : "text-[#64748B]"}`}>
                    Xác nhận: {formatRelativeTimeVi(rm.lastConfirmedAt)}
                  </p>

                  <div className="pt-2 border-t border-[#F1F5F9] dark:border-slate-800 flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => confirmRoomAvailable(rm.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#E5F8F2] text-[#007F64] text-xs font-semibold hover:opacity-90"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Xác nhận 1 chạm
                    </button>
                    <select
                      aria-label={`Trạng thái phòng ${rm.code}`}
                      value={rm.status}
                      onChange={(e) => updateRoomStatus(rm.id, e.target.value as typeof rm.status)}
                      className="px-2 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                    >
                      <option value="AVAILABLE">Còn trống</option>
                      <option value="AVAILABLE_SOON">Sắp trống</option>
                      <option value="RESERVED">Giữ chỗ</option>
                      <option value="OCCUPIED">Đang thuê</option>
                      <option value="MAINTENANCE">Bảo trì</option>
                    </select>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* CONTRACTS & DEPOSITS */}
      {section === "contracts" && (
        <div className="space-y-6">
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            <h2 className="text-base font-semibold text-[#102A43] dark:text-white mb-3">
              Tạo hợp đồng thuê mới (tự động chuyển phòng sang Đang thuê)
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
              <label className="block">
                <span className="text-xs text-[#64748B] block mb-1">Phòng</span>
                <select value={ctrRoomId} onChange={(e) => setCtrRoomId(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm">
                  <option value="">Chọn phòng...</option>
                  {rooms.filter((r) => r.status !== "OCCUPIED").map((r) => (
                    <option key={r.id} value={r.id}>{r.code} ({formatVND(r.baseRent, true)})</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-xs text-[#64748B] block mb-1">Tên khách thuê</span>
                <input value={ctrTenantName} onChange={(e) => setCtrTenantName(e.target.value)} placeholder="Nguyễn Văn A" className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
              </label>
              <label className="block">
                <span className="text-xs text-[#64748B] block mb-1">Ngày bắt đầu</span>
                <input type="date" value={ctrStart} onChange={(e) => setCtrStart(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
              </label>
              <label className="block">
                <span className="text-xs text-[#64748B] block mb-1">Ngày kết thúc</span>
                <input type="date" value={ctrEnd} onChange={(e) => setCtrEnd(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
              </label>
              <button
                onClick={() => {
                  const rm = rooms.find((r) => r.id === ctrRoomId);
                  if (!rm || !ctrTenantName.trim()) return;
                  const newTen = addTenant({
                    organizationId: org.id,
                    fullName: ctrTenantName.trim(),
                    phoneMasked: "090• ••• 000",
                    email: "demo@nestra-demo.vn",
                    roomId: rm.id,
                    moveInDate: ctrStart,
                    vehiclesCount: 1,
                    occupantsCount: 1,
                    status: "active",
                  });
                  createContract({
                    organizationId: org.id,
                    roomId: rm.id,
                    tenantId: newTen.id,
                    monthlyRent: rm.baseRent,
                    depositAmount: rm.depositAmount,
                    startDate: ctrStart,
                    endDate: ctrEnd,
                  });
                  setCtrTenantName("");
                  setCtrRoomId("");
                }}
                className="py-2 px-4 rounded-xl bg-[#102A43] text-white text-sm font-semibold hover:bg-[#007F64]"
              >
                Kích hoạt HĐ
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            <table className="w-full text-sm">
              <thead className="border-b border-[#E2E8F0] dark:border-slate-800 text-xs text-[#64748B]">
                <tr>
                  <th className="text-left p-4">Mã HĐ</th>
                  <th className="text-left p-4">Phòng</th>
                  <th className="text-left p-4">Khách thuê</th>
                  <th className="text-right p-4">Tiền thuê</th>
                  <th className="text-right p-4">Tiền cọc (riêng)</th>
                  <th className="text-left p-4">Hiệu lực</th>
                  <th className="text-left p-4">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
                {contracts.map((c) => {
                  const rm = rooms.find((r) => r.id === c.roomId);
                  const ten = tenants.find((t) => t.id === c.tenantId);
                  return (
                    <tr key={c.id} className="hover:bg-[#F8FAFC] dark:hover:bg-slate-800/40">
                      <td className="p-4 font-mono font-semibold">{c.code}</td>
                      <td className="p-4 font-mono">{rm?.code || c.roomId}</td>
                      <td className="p-4">{ten?.fullName || "—"}</td>
                      <td className="p-4 text-right font-mono tabular-nums">{formatVND(c.monthlyRent)}</td>
                      <td className="p-4 text-right font-mono tabular-nums text-[#64748B]">{formatVND(c.depositAmount)}</td>
                      <td className="p-4 text-xs tabular-nums">{formatDateVN(c.startDate)} → {formatDateVN(c.endDate)}</td>
                      <td className={`p-4 text-xs font-semibold ${getStatusToneClass(c.status)}`}>{getStatusLabelVi(c.status)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* UTILITIES & INVOICES */}
      {section === "invoices" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-3">
              <h2 className="text-sm font-semibold text-[#102A43] dark:text-white">Ghi chỉ số điện nhanh</h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 items-end">
                <select value={mtrRoomId} onChange={(e) => setMtrRoomId(e.target.value)} className="px-2.5 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs">
                  {rooms.map((r) => <option key={r.id} value={r.id}>{r.code}</option>)}
                </select>
                <input type="number" value={mtrPrev} onChange={(e) => setMtrPrev(Number(e.target.value))} placeholder="Chỉ số cũ" className="px-2.5 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono" />
                <input type="number" value={mtrCurr} onChange={(e) => setMtrCurr(Number(e.target.value))} placeholder="Chỉ số mới" className="px-2.5 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono" />
                <button
                  onClick={() => recordMeterReading({ roomId: mtrRoomId, type: "electricity", previousReading: mtrPrev, currentReading: mtrCurr, unitPrice: 3800, period: mtrPeriod })}
                  className="py-2 px-3 rounded-xl bg-[#102A43] text-white text-xs font-semibold hover:bg-[#007F64]"
                >
                  Lưu chỉ số
                </button>
              </div>
            </div>

            <div className="lg:col-span-5 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-3">
              <h2 className="text-sm font-semibold text-[#102A43] dark:text-white">Lập hóa đơn hàng loạt (chống trùng kỳ)</h2>
              <div className="flex gap-2">
                <input type="month" value={mtrPeriod} onChange={(e) => setMtrPeriod(e.target.value)} className="flex-1 px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono" />
                <button
                  onClick={() => generateMonthlyInvoices(org.id, mtrPeriod)}
                  className="px-4 py-2 rounded-xl bg-[#00A982] text-white text-xs font-semibold hover:bg-[#007F64] whitespace-nowrap"
                >
                  Phát hành kỳ {mtrPeriod}
                </button>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            <table className="w-full text-sm">
              <thead className="border-b border-[#E2E8F0] dark:border-slate-800 text-xs text-[#64748B]">
                <tr>
                  <th className="text-left p-4">Mã phiếu</th>
                  <th className="text-left p-4">Phòng · Kỳ</th>
                  <th className="text-right p-4">Tổng phải thu</th>
                  <th className="text-right p-4">Đã thu</th>
                  <th className="text-right p-4">Còn nợ</th>
                  <th className="text-left p-4">Trạng thái</th>
                  <th className="text-right p-4">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
                {invoices.map((inv) => {
                  const rm = rooms.find((r) => r.id === inv.roomId);
                  const remain = Math.max(0, inv.totalAmount - inv.paidAmount);
                  return (
                    <tr key={inv.id}>
                      <td className="p-4 font-mono font-semibold">{inv.code}</td>
                      <td className="p-4 font-mono text-xs">{rm?.code} · {inv.period}</td>
                      <td className="p-4 text-right font-mono tabular-nums">{formatVND(inv.totalAmount)}</td>
                      <td className="p-4 text-right font-mono tabular-nums text-[#007F64]">{formatVND(inv.paidAmount)}</td>
                      <td className="p-4 text-right font-mono tabular-nums font-semibold">{formatVND(remain)}</td>
                      <td className={`p-4 text-xs font-semibold ${getStatusToneClass(inv.status)}`}>{getStatusLabelVi(inv.status)}</td>
                      <td className="p-4 text-right">
                        {remain > 0 && (
                          <button
                            onClick={() => {
                              setPayInvoiceId(inv.id);
                              setPayAmount(remain);
                            }}
                            className="text-xs font-semibold text-[#007F64] hover:underline"
                          >
                            Thu tiền
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {payInvoiceId && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
              <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-sm w-full p-6 border border-[#E2E8F0] dark:border-slate-700 space-y-4">
                <h3 className="font-bold text-base">Ghi nhận thanh toán (Demo)</h3>
                <input
                  type="number"
                  value={payAmount}
                  onChange={(e) => setPayAmount(Number(e.target.value))}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-sm"
                />
                <div className="flex justify-end gap-2">
                  <button onClick={() => setPayInvoiceId(null)} className="px-4 py-2 rounded-xl border text-xs">Hủy</button>
                  <button
                    onClick={() => {
                      recordInvoicePayment(payInvoiceId, payAmount, "bank_transfer");
                      setPayInvoiceId(null);
                    }}
                    className="px-4 py-2 rounded-xl bg-[#00A982] text-white text-xs font-semibold"
                  >
                    Xác nhận thu
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* BOOKINGS & CRM */}
      {section === "bookings" && (
        <div className="space-y-6">
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            <h2 className="text-base font-semibold text-[#102A43] dark:text-white mb-4">Lịch xem phòng ({bookings.length})</h2>
            <div className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
              {bookings.map((bk) => (
                <div key={bk.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
                  <div>
                    <p className="font-semibold text-[#0F172A] dark:text-white">{bk.visitorName} · {bk.visitorPhone}</p>
                    <p className="text-xs text-[#64748B]">{formatDateVN(bk.date)} lúc {bk.timeSlot} · {bk.mode === "online" ? "Xem online" : "Trực tiếp"} {bk.note ? `· ${bk.note}` : ""}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`text-xs font-semibold ${getStatusToneClass(bk.status)}`}>{getStatusLabelVi(bk.status)}</span>
                    {bk.status === "PENDING" && (
                      <>
                        <button onClick={() => updateBookingStatus(bk.id, "CONFIRMED")} className="px-3 py-1 rounded-lg bg-[#E5F8F2] text-[#007F64] text-xs font-semibold">Xác nhận</button>
                        <button onClick={() => updateBookingStatus(bk.id, "DECLINED")} className="px-3 py-1 rounded-lg border text-xs">Từ chối</button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-[#102A43] dark:text-white flex items-center gap-2">
                <Users className="w-4 h-4 text-[#00A982]" /> Khách hàng tiềm năng (CRM)
              </h2>
              <div className="flex gap-2">
                <input value={leadName} onChange={(e) => setLeadName(e.target.value)} placeholder="Tên khách..." className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs" />
                <input value={leadArea} onChange={(e) => setLeadArea(e.target.value)} placeholder="Khu vực" className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs w-28" />
                <button
                  onClick={() => {
                    if (!leadName.trim()) return;
                    addLead({ organizationId: org.id, fullName: leadName.trim(), contact: "090• ••• 999", source: "Direct Call", budgetMax: 5000000, preferredArea: leadArea, stage: "NEW", assignedStaff: "Anh Khoa", note: "Tạo nhanh từ CRM" });
                    setLeadName("");
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#102A43] text-white text-xs font-semibold"
                >
                  Thêm Lead
                </button>
              </div>
            </div>
            <div className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
              {leads.map((ld) => (
                <div key={ld.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm">
                  <div>
                    <p className="font-semibold">{ld.fullName} · <span className="font-normal text-[#64748B] text-xs">{ld.source} · {ld.preferredArea}</span></p>
                    <p className="text-xs text-[#64748B]">Ngân sách ≤ {formatVND(ld.budgetMax, true)} · {ld.note}</p>
                  </div>
                  <select
                    value={ld.stage}
                    onChange={(e) => updateLeadStage(ld.id, e.target.value as typeof ld.stage)}
                    className="px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  >
                    <option value="NEW">Mới</option>
                    <option value="CONTACTED">Đã liên hệ</option>
                    <option value="QUALIFIED">Đủ điều kiện</option>
                    <option value="VIEWING_BOOKED">Đã đặt xem</option>
                    <option value="NEGOTIATING">Thương lượng</option>
                    <option value="WON">Thành công</option>
                    <option value="LOST">Hủy</option>
                  </select>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MAINTENANCE */}
      {section === "maintenance" && (
        <div className="space-y-6">
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 flex flex-wrap gap-2.5">
            <select value={ticketRoomId} onChange={(e) => setTicketRoomId(e.target.value)} className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm">
              {rooms.map((r) => <option key={r.id} value={r.id}>{r.code}</option>)}
            </select>
            <input value={ticketTitle} onChange={(e) => setTicketTitle(e.target.value)} placeholder="Nội dung sự cố..." className="flex-1 min-w-[200px] px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
            <button
              onClick={() => {
                if (!ticketTitle.trim()) return;
                createMaintenanceTicket({
                  organizationId: org.id,
                  roomId: ticketRoomId,
                  reporterName: "Quản lý tòa nhà",
                  category: "Khác",
                  priority: "medium",
                  title: ticketTitle.trim(),
                  description: ticketTitle.trim(),
                  assignedTo: "KTV Tuấn Anh",
                  estimatedCost: 200000,
                });
                setTicketTitle("");
              }}
              className="px-4 py-2 rounded-xl bg-[#102A43] text-white text-sm font-semibold"
            >
              Tạo phiếu bảo trì
            </button>
          </div>

          <div className="divide-y divide-[#E2E8F0] dark:divide-slate-800 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            {tickets.map((tk) => (
              <div key={tk.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
                <div>
                  <p className="font-semibold"><span className="font-mono text-xs text-[#64748B] mr-2">{tk.code}</span>{tk.title}</p>
                  <p className="text-xs text-[#64748B] mt-0.5">{tk.category} · {tk.assignedTo} · Dự kiến {formatVND(tk.estimatedCost)}</p>
                </div>
                <select
                  value={tk.status}
                  onChange={(e) => updateMaintenanceStatus(tk.id, e.target.value as typeof tk.status)}
                  className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                >
                  <option value="OPEN">Mới mở</option>
                  <option value="ASSIGNED">Đã phân công</option>
                  <option value="IN_PROGRESS">Đang xử lý</option>
                  <option value="RESOLVED">Đã xử lý</option>
                  <option value="CLOSED">Đã đóng</option>
                </select>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* HOST AI */}
      {section === "ai" && (
        <div className="max-w-3xl space-y-5">
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-4">
            <h2 className="text-lg font-bold text-[#102A43] dark:text-white">Trợ lý NESTRA AI cho Chủ nhà</h2>
            <p className="text-xs text-[#64748B]">Chỉ diễn giải từ số liệu thật đang tính trong danh mục của {org.name}.</p>
            <textarea
              rows={3}
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              className="w-full p-3.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 text-sm"
            />
            <div className="flex flex-wrap gap-2">
              <button onClick={() => askHostAI("qa")} disabled={aiLoading} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#102A43] text-white text-sm font-semibold">
                <Send className="w-4 h-4" /> Phân tích số liệu
              </button>
              <button onClick={() => askHostAI("listing_copy")} disabled={aiLoading} className="px-4 py-2 rounded-xl border border-[#00A982] text-[#007F64] text-sm font-semibold">
                Gợi ý nội dung tin đăng
              </button>
            </div>
            {aiReply && (
              <div className="p-4 rounded-xl bg-[#F5F7FA] dark:bg-slate-800 text-sm whitespace-pre-line leading-relaxed border border-[#E2E8F0] dark:border-slate-700">
                {aiReply}
              </div>
            )}
          </div>
        </div>
      )}
    </PortalLayout>
  );
}
