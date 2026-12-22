import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeftRight,
  BedDouble,
  Bike,
  ClipboardCheck,
  FileText,
  KeyRound,
  Package,
  Receipt,
  Shield,
  ShoppingBag,
  Users,
  Wrench,
  Zap,
} from "lucide-react";
import { useApp } from "@/src/contexts/AppContext";
import { formatDateVN, formatVND, getStatusLabelVi, getStatusToneClass } from "@/src/utils/format";

type TabKey =
  | "overview"
  | "finance"
  | "meters"
  | "commerce"
  | "access"
  | "assets"
  | "audit";

export function Room360WorkspacePage() {
  const { state, activeOrganization, language } = useApp();
  const orgId = activeOrganization?.id || "";

  const rooms = useMemo(
    () => state.rooms.filter((r) => r.organizationId === orgId),
    [state.rooms, orgId]
  );

  const [selectedRoomId, setSelectedRoomId] = useState<string>("");
  const [searchTerm, setSearchTerm] = useState("");
  const [activeTab, setActiveTab] = useState<TabKey>("overview");

  const filteredRooms = useMemo(() => {
    if (!searchTerm.trim()) return rooms;
    const q = searchTerm.toLowerCase();
    return rooms.filter((r) => r.code.toLowerCase().includes(q));
  }, [rooms, searchTerm]);

  const room = useMemo(
    () => rooms.find((r) => r.id === selectedRoomId) || filteredRooms[0] || rooms[0] || null,
    [rooms, filteredRooms, selectedRoomId]
  );

  const building = useMemo(
    () => (room ? state.buildings.find((b) => b.id === room.buildingId) || null : null),
    [room, state.buildings]
  );

  const contracts = useMemo(
    () => (room ? state.contracts.filter((c) => c.organizationId === orgId && c.roomId === room.id) : []),
    [room, state.contracts, orgId]
  );

  const activeContract = useMemo(
    () => contracts.find((c) => ["ACTIVE", "CHECKED_IN", "EXPIRING_SOON"].includes(c.status)) || contracts[0] || null,
    [contracts]
  );

  const primaryTenant = useMemo(
    () => (activeContract ? state.tenants.find((t) => t.id === activeContract.tenantId) || null : null),
    [activeContract, state.tenants]
  );

  const roommates = useMemo(
    () =>
      room
        ? (state.roomOccupants || []).filter((o) => o.organizationId === orgId && o.roomId === room.id)
        : [],
    [room, state.roomOccupants, orgId]
  );

  const deposits = useMemo(
    () => (room ? state.deposits.filter((d) => d.organizationId === orgId && d.roomId === room.id) : []),
    [room, state.deposits, orgId]
  );

  const meterReadings = useMemo(
    () =>
      room
        ? state.meterReadings
            .filter((m) => m.organizationId === orgId && m.roomId === room.id)
            .sort((a, b) => (b.period || "").localeCompare(a.period || ""))
        : [],
    [room, state.meterReadings, orgId]
  );

  const invoices = useMemo(
    () =>
      room
        ? state.invoices
            .filter((i) => i.organizationId === orgId && i.roomId === room.id)
            .sort((a, b) => (b.period || "").localeCompare(a.period || ""))
        : [],
    [room, state.invoices, orgId]
  );

  const retailOrders = useMemo(
    () => (room ? (state.retailOrders || []).filter((o) => o.organizationId === orgId && o.roomId === room.id) : []),
    [room, state.retailOrders, orgId]
  );

  const containers = useMemo(
    () =>
      room ? (state.containerLedgers || []).filter((c) => c.organizationId === orgId && c.roomId === room.id) : [],
    [room, state.containerLedgers, orgId]
  );

  const serviceBookings = useMemo(
    () =>
      room ? (state.serviceBookings || []).filter((s) => s.organizationId === orgId && s.roomId === room.id) : [],
    [room, state.serviceBookings, orgId]
  );

  const vehicles = useMemo(
    () =>
      room
        ? (state.vehicleRegistrations || []).filter((v) => v.organizationId === orgId && v.roomId === room.id)
        : [],
    [room, state.vehicleRegistrations, orgId]
  );

  const accessGrants = useMemo(() => {
    if (!room) return [];
    const tenantIds = new Set(contracts.map((c) => c.tenantId));
    return (state.accessGrants || []).filter(
      (g) => g.organizationId === orgId && (tenantIds.has(g.subjectId) || g.deviceId.includes(room.code))
    );
  }, [room, contracts, state.accessGrants, orgId]);

  const assets = useMemo(
    () => (room ? (state.assets || []).filter((a) => a.organizationId === orgId && a.roomId === room.id) : []),
    [room, state.assets, orgId]
  );

  const maintenance = useMemo(
    () =>
      room ? state.maintenanceTickets.filter((t) => t.organizationId === orgId && t.roomId === room.id) : [],
    [room, state.maintenanceTickets, orgId]
  );

  const auditLogs = useMemo(() => {
    if (!room) return [];
    return state.auditLogs
      .filter(
        (a) =>
          (!a.organizationId || a.organizationId === orgId) &&
          (a.entityId === room.id ||
            a.target?.includes(room.code) ||
            (activeContract && a.entityId === activeContract.id))
      )
      .slice(0, 40);
  }, [room, activeContract, state.auditLogs, orgId]);

  const summary = useMemo(() => {
    const validInvoices = invoices.filter((i) => i.status !== "CANCELLED");
    const totalBilled = validInvoices.reduce((s, i) => s + i.totalAmount, 0);
    const totalCollected = validInvoices.reduce((s, i) => s + i.paidAmount, 0);
    const debt = validInvoices
      .filter((i) => i.status !== "DRAFT")
      .reduce((s, i) => s + Math.max(0, i.totalAmount - i.paidAmount), 0);
    const depositBalance = deposits.reduce(
      (s, d) =>
        s +
        (d.currentBalance ??
          Math.max(0, d.receivedAmount - d.refundedAmount - d.deductionAmount + (d.adjustmentNetAmount ?? 0))),
      0
    );
    const retailDebt = retailOrders
      .filter(
        (o) =>
          o.paymentMethod === "ROOM_DEBT" &&
          !o.billedOnInvoiceId &&
          o.status !== "CANCELLED" &&
          o.status !== "RETURNED"
      )
      .reduce((s, o) => s + o.netRevenue + o.containerDepositTotal, 0);
    const outstandingContainers = containers.reduce(
      (s, c) => s + Math.max(0, c.deliveredCount - c.returnedCount),
      0
    );
    return { totalBilled, totalCollected, debt, depositBalance, retailDebt, outstandingContainers };
  }, [invoices, deposits, retailOrders, containers]);

  if (!orgId) {
    return (
      <div className="p-8 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 text-sm text-[#64748B]">
        Vui lòng chọn tổ chức quản lý trước khi mở Không gian làm việc Phòng 360.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#102A43] dark:text-white flex items-center gap-2">
            <BedDouble className="w-5 h-5 text-[#00A982]" />
            Room 360 Workspace — Hồ sơ vận hành hợp nhất
          </h1>
          <p className="text-xs text-[#64748B] mt-0.5">
            Tổng hợp 1 màn hình: hợp đồng, người ở, tiền cọc, điện nước, hóa đơn, Mini Mart, dịch vụ, xe, quyền ra vào, tài sản, bảo trì và audit log.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/host/rooms"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-[#102A43] dark:text-white hover:border-[#00A982]"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 text-[#00A982]" /> Danh sách phòng
          </Link>
          <Link
            to="/host/executive"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#102A43] text-white text-xs font-semibold hover:bg-[#007F64]"
          >
            Executive Center
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Room Selector Column */}
        <aside className="lg:col-span-3 space-y-3">
          <input
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Tìm mã phòng..."
            className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
          />
          <div className="max-h-[600px] overflow-y-auto space-y-2 pr-1">
            {filteredRooms.map((r) => {
              const selected = room?.id === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedRoomId(r.id)}
                  className={`w-full text-left p-3 rounded-xl border transition-colors ${
                    selected
                      ? "bg-[#E5F8F2] dark:bg-[#00A982]/15 border-[#00A982] text-[#102A43] dark:text-white"
                      : "bg-white dark:bg-slate-900 border-[#E2E8F0] dark:border-slate-800 hover:border-[#00A982]/50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-sm">{r.code}</span>
                    <span className={`text-[10px] font-semibold ${getStatusToneClass(r.status)}`}>
                      {getStatusLabelVi(r.status)}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#64748B] mt-0.5 font-mono tabular-nums">
                    Tầng {r.floor} · {r.area} m² · {formatVND(r.baseRent, true, language)}
                  </p>
                </button>
              );
            })}
            {filteredRooms.length === 0 && (
              <p className="text-xs text-[#64748B] p-4 text-center">Không có phòng phù hợp.</p>
            )}
          </div>
        </aside>

        {/* Main 360 Workspace */}
        <section className="lg:col-span-9 space-y-5">
          {!room ? (
            <div className="p-8 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 text-sm text-[#64748B]">
              Tổ chức hiện tại chưa có phòng nào để hiển thị.
            </div>
          ) : (
            <>
              {/* Header Strip */}
              <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-[#64748B]">
                      {building?.name || "Tòa nhà"} · Tầng {room.floor} · {room.area} m² · Tối đa {room.maxOccupants} người
                    </p>
                    <h2 className="text-2xl font-mono font-bold text-[#102A43] dark:text-white mt-0.5">
                      Phòng {room.code}
                    </h2>
                  </div>
                  <div className="text-right">
                    <span className={`inline-block text-xs font-semibold ${getStatusToneClass(room.status)}`}>
                      {getStatusLabelVi(room.status)}
                    </span>
                    <p className="font-mono text-lg font-bold text-[#007F64] dark:text-[#00A982] tabular-nums mt-0.5">
                      {formatVND(room.baseRent, false, language)}/tháng
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs pt-2 border-t border-[#F1F5F9] dark:border-slate-800">
                  <div>
                    <p className="text-[#64748B]">Công nợ hóa đơn</p>
                    <p className={`font-mono text-base font-bold tabular-nums mt-0.5 ${summary.debt > 0 ? "text-[#FF6846]" : "text-[#007F64]"}`}>
                      {formatVND(summary.debt, false, language)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#64748B]">Số dư tiền cọc (riêng)</p>
                    <p className="font-mono text-base font-bold text-[#102A43] dark:text-white tabular-nums mt-0.5">
                      {formatVND(summary.depositBalance, false, language)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#64748B]">Nợ Mini Mart chưa gom HĐ</p>
                    <p className="font-mono text-base font-bold text-amber-600 tabular-nums mt-0.5">
                      {formatVND(summary.retailDebt, false, language)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#64748B]">Vỏ bình/gas đang giữ</p>
                    <p className="font-mono text-base font-bold text-sky-700 dark:text-sky-400 tabular-nums mt-0.5">
                      {summary.outstandingContainers} vỏ
                    </p>
                  </div>
                </div>
              </div>

              {/* Sub Navigation */}
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: "overview", label: "Hợp đồng & Cư dân", icon: Users },
                  { id: "finance", label: `Hóa đơn & Cọc (${invoices.length})`, icon: Receipt },
                  { id: "meters", label: `Điện nước (${meterReadings.length})`, icon: Zap },
                  { id: "commerce", label: `Mini Mart & DV (${retailOrders.length + serviceBookings.length})`, icon: ShoppingBag },
                  { id: "access", label: `Xe & Khóa (${vehicles.length + accessGrants.length})`, icon: KeyRound },
                  { id: "assets", label: `Tài sản & Bảo trì (${assets.length + maintenance.length})`, icon: Wrench },
                  { id: "audit", label: `Audit log (${auditLogs.length})`, icon: ClipboardCheck },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id as TabKey)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold ${
                      activeTab === t.id
                        ? "bg-[#102A43] text-white"
                        : "bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 text-[#64748B]"
                    }`}
                  >
                    <t.icon className="w-3.5 h-3.5" />
                    {t.label}
                  </button>
                ))}
              </div>

              {activeTab === "overview" && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-2.5 text-xs">
                    <h3 className="text-sm font-bold text-[#102A43] dark:text-white flex items-center gap-1.5">
                      <FileText className="w-4 h-4 text-[#00A982]" /> Hợp đồng hiện hành ({contracts.length})
                    </h3>
                    {activeContract ? (
                      <div className="space-y-1.5">
                        <p className="font-mono font-bold text-[#007F64]">{activeContract.code} · {activeContract.status}</p>
                        <p>Khách đại diện: <strong>{primaryTenant?.fullName || activeContract.tenantId}</strong></p>
                        <p>Thời hạn: {formatDateVN(activeContract.startDate)} → {formatDateVN(activeContract.endDate)}</p>
                        <p>Giá thuê HĐ: <strong className="font-mono">{formatVND(activeContract.monthlyRent, false, language)}</strong></p>
                        <p>Cọc yêu cầu: <strong className="font-mono">{formatVND(activeContract.depositAmount, false, language)}</strong></p>
                      </div>
                    ) : (
                      <p className="text-[#64748B]">Phòng hiện chưa có hợp đồng thuê nào.</p>
                    )}
                  </div>

                  <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-2.5 text-xs">
                    <h3 className="text-sm font-bold text-[#102A43] dark:text-white flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-[#00A982]" /> Danh sách người ở cùng ({roommates.length})
                    </h3>
                    {roommates.length > 0 ? (
                      <div className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
                        {roommates.map((rm) => (
                          <div key={rm.id} className="py-2 flex items-center justify-between">
                            <div>
                              <p className="font-semibold">{rm.fullName}</p>
                              <p className="text-[11px] text-[#64748B]">{rm.role} · {rm.phoneMasked} · Share {rm.billSharePercent}%</p>
                            </div>
                            <span className="font-mono text-[10px] font-semibold">{rm.status}</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[#64748B]">
                        {primaryTenant ? `Chỉ có khách thuê chính: ${primaryTenant.fullName}.` : "Chưa có dữ liệu cư dân."}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {activeTab === "finance" && (
                <div className="space-y-4">
                  <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-2 text-xs">
                    <h3 className="text-sm font-bold text-[#102A43] dark:text-white flex items-center gap-1.5">
                      <Shield className="w-4 h-4 text-[#00A982]" /> Sổ tiền cọc ({deposits.length}) — Tách khỏi doanh thu
                    </h3>
                    {deposits.length > 0 ? (
                      deposits.map((d) => (
                        <div key={d.id} className="flex flex-wrap justify-between py-2 border-b border-[#F1F5F9] dark:border-slate-800 last:border-0 gap-2">
                          <span>{d.status} · Yêu cầu {formatVND(d.requiredAmount, false, language)} · Đã thu {formatVND(d.receivedAmount, false, language)}</span>
                          <span className="font-mono font-bold text-[#007F64]">
                            Đã hoàn: {formatVND(d.refundedAmount, false, language)} · Khấu trừ: {formatVND(d.deductionAmount, false, language)}
                          </span>
                        </div>
                      ))
                    ) : (
                      <p className="text-[#64748B]">Chưa có sổ tiền cọc cho phòng này.</p>
                    )}
                  </div>

                  <div className="overflow-x-auto rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
                    <table className="w-full text-xs">
                      <thead className="border-b border-[#E2E8F0] dark:border-slate-800 text-[#64748B]">
                        <tr>
                          <th className="text-left p-3">Kỳ</th>
                          <th className="text-left p-3">Mã HĐ</th>
                          <th className="text-right p-3">Tổng tiền</th>
                          <th className="text-right p-3">Đã thu</th>
                          <th className="text-right p-3">Còn nợ</th>
                          <th className="text-left p-3">Trạng thái</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
                        {invoices.map((inv) => (
                          <tr key={inv.id}>
                            <td className="p-3 font-mono">{inv.period}</td>
                            <td className="p-3 font-mono font-semibold text-[#007F64]">{inv.code}</td>
                            <td className="p-3 text-right font-mono">{formatVND(inv.totalAmount, false, language)}</td>
                            <td className="p-3 text-right font-mono text-[#007F64]">{formatVND(inv.paidAmount, false, language)}</td>
                            <td className="p-3 text-right font-mono font-bold text-[#FF6846]">
                              {formatVND(Math.max(0, inv.totalAmount - inv.paidAmount), false, language)}
                            </td>
                            <td className="p-3 font-semibold">{inv.status}</td>
                          </tr>
                        ))}
                        {invoices.length === 0 && (
                          <tr><td colSpan={6} className="p-6 text-center text-[#64748B]">Chưa có hóa đơn nào cho phòng này.</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {activeTab === "meters" && (
                <div className="overflow-x-auto rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
                  <table className="w-full text-xs">
                    <thead className="border-b border-[#E2E8F0] dark:border-slate-800 text-[#64748B]">
                      <tr>
                        <th className="text-left p-3">Kỳ</th>
                        <th className="text-left p-3">Loại</th>
                        <th className="text-right p-3">Chỉ số cũ</th>
                        <th className="text-right p-3">Chỉ số mới</th>
                        <th className="text-right p-3">Tiêu thụ</th>
                        <th className="text-right p-3">Đơn giá</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
                      {meterReadings.map((m) => (
                        <tr key={m.id}>
                          <td className="p-3 font-mono">{m.period}</td>
                          <td className="p-3 font-semibold">{m.type === "electricity" ? "Điện" : "Nước"}</td>
                          <td className="p-3 text-right font-mono">{m.previousReading}</td>
                          <td className="p-3 text-right font-mono font-bold">{m.currentReading}</td>
                          <td className="p-3 text-right font-mono text-[#007F64] font-bold">{m.consumption}</td>
                          <td className="p-3 text-right font-mono">{formatVND(m.unitPrice, false, language)}</td>
                        </tr>
                      ))}
                      {meterReadings.length === 0 && (
                        <tr><td colSpan={6} className="p-6 text-center text-[#64748B]">Chưa có chỉ số điện nước.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {activeTab === "commerce" && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-2">
                    <h3 className="text-sm font-bold text-[#102A43] dark:text-white flex items-center gap-1.5">
                      <ShoppingBag className="w-4 h-4 text-[#00A982]" /> Đơn Mini Mart ({retailOrders.length})
                    </h3>
                    {retailOrders.map((o) => (
                      <div key={o.id} className="py-2 border-b border-[#F1F5F9] dark:border-slate-800 last:border-0 flex justify-between">
                        <div>
                          <p className="font-mono font-semibold text-[#007F64]">{o.orderCode} · {o.status}</p>
                          <p className="text-[#64748B]">{o.paymentMethod}</p>
                        </div>
                        <span className="font-mono font-bold">{formatVND(o.netRevenue, false, language)}</span>
                      </div>
                    ))}
                    {retailOrders.length === 0 && <p className="text-[#64748B]">Chưa có đơn Mini Mart.</p>}
                  </div>

                  <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-2">
                    <h3 className="text-sm font-bold text-[#102A43] dark:text-white flex items-center gap-1.5">
                      <Package className="w-4 h-4 text-[#00A982]" /> Vỏ bình & Đặt dịch vụ ({containers.length} / {serviceBookings.length})
                    </h3>
                    {containers.map((c) => (
                      <div key={c.id} className="py-1.5 border-b border-[#F1F5F9] dark:border-slate-800 flex justify-between">
                        <span>{c.containerType}</span>
                        <span className="font-mono font-bold text-sky-700">
                          Giữ {Math.max(0, c.deliveredCount - c.returnedCount)} vỏ · Cọc {formatVND(c.depositHeld, false, language)}
                        </span>
                      </div>
                    ))}
                    {serviceBookings.map((sb) => (
                      <div key={sb.id} className="py-1.5 border-b border-[#F1F5F9] dark:border-slate-800 last:border-0 flex justify-between">
                        <span>{sb.serviceName} ({sb.scheduledDate})</span>
                        <span className="font-mono font-semibold">{formatVND(sb.basePrice, false, language)}</span>
                      </div>
                    ))}
                    {containers.length === 0 && serviceBookings.length === 0 && (
                      <p className="text-[#64748B]">Chưa có vỏ bình hoặc lịch dịch vụ.</p>
                    )}
                  </div>
                </div>
              )}

              {activeTab === "access" && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-2">
                    <h3 className="text-sm font-bold text-[#102A43] dark:text-white flex items-center gap-1.5">
                      <Bike className="w-4 h-4 text-[#00A982]" /> Phương tiện đăng ký ({vehicles.length})
                    </h3>
                    {vehicles.map((v) => (
                      <div key={v.id} className="py-2 border-b border-[#F1F5F9] dark:border-slate-800 last:border-0 flex justify-between">
                        <span>{v.vehicleType} · {v.plateMasked}</span>
                        <span className="font-mono font-semibold">{v.status} · {formatVND(v.monthlyFee, false, language)}</span>
                      </div>
                    ))}
                    {vehicles.length === 0 && <p className="text-[#64748B]">Chưa có phương tiện đăng ký.</p>}
                  </div>
                  <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-2">
                    <h3 className="text-sm font-bold text-[#102A43] dark:text-white flex items-center gap-1.5">
                      <KeyRound className="w-4 h-4 text-[#00A982]" /> Quyền ra vào ({accessGrants.length})
                    </h3>
                    {accessGrants.map((g) => (
                      <div key={g.id} className="py-2 border-b border-[#F1F5F9] dark:border-slate-800 last:border-0 flex justify-between">
                        <span>{g.subjectType} · {g.credentialRef}</span>
                        <span className="font-mono font-semibold">{g.status}</span>
                      </div>
                    ))}
                    {accessGrants.length === 0 && <p className="text-[#64748B]">Chưa cấp quyền khóa thông minh.</p>}
                  </div>
                </div>
              )}

              {activeTab === "assets" && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-2">
                    <h3 className="text-sm font-bold text-[#102A43] dark:text-white">Tài sản gắn phòng ({assets.length})</h3>
                    {assets.map((a) => (
                      <div key={a.id} className="py-2 border-b border-[#F1F5F9] dark:border-slate-800 last:border-0 flex justify-between">
                        <span><strong className="font-mono">{a.code}</strong> · {a.name}</span>
                        <span className="font-mono">{a.status}</span>
                      </div>
                    ))}
                    {assets.length === 0 && <p className="text-[#64748B]">Chưa gán tài sản nào vào phòng.</p>}
                  </div>
                  <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-2">
                    <h3 className="text-sm font-bold text-[#102A43] dark:text-white">Phiếu bảo trì ({maintenance.length})</h3>
                    {maintenance.map((t) => (
                      <div key={t.id} className="py-2 border-b border-[#F1F5F9] dark:border-slate-800 last:border-0 flex justify-between">
                        <div>
                          <p className="font-semibold">{t.title}</p>
                          <p className="text-[#64748B]">{t.code} · {t.priority}</p>
                        </div>
                        <span className="font-mono">{t.status}</span>
                      </div>
                    ))}
                    {maintenance.length === 0 && <p className="text-[#64748B]">Không có lịch sử bảo trì.</p>}
                  </div>
                </div>
              )}

              {activeTab === "audit" && (
                <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-2 text-xs">
                  <h3 className="text-sm font-bold text-[#102A43] dark:text-white">Nhật ký kiểm toán liên quan ({auditLogs.length})</h3>
                  {auditLogs.map((a) => (
                    <div key={a.id} className="py-2 border-b border-[#F1F5F9] dark:border-slate-800 last:border-0 flex flex-wrap justify-between gap-2">
                      <div>
                        <p className="font-semibold text-[#102A43] dark:text-white">{a.action}</p>
                        <p className="text-[#64748B]">{a.actor} ({a.role}) · {a.target}</p>
                      </div>
                      <span className="font-mono text-[#64748B]">{formatDateVN(a.timestamp)}</span>
                    </div>
                  ))}
                  {auditLogs.length === 0 && <p className="text-[#64748B]">Chưa có nhật ký kiểm toán khớp với phòng này.</p>}
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
