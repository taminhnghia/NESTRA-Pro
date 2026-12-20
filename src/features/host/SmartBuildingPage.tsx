import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Building2,
  Grid3X3,
  List,
  LayoutGrid,
  Search,
  Wrench,
  Zap,
  AlertCircle,
  CheckCircle2,
  X,
  ArrowRightLeft,
  QrCode,
  FileText,
  Users,
} from "lucide-react";
import { useApp } from "@/src/contexts/AppContext";
import { Room } from "@/src/types/domain";
import { formatVND } from "@/src/utils/format";

type ViewMode = "floor" | "grid" | "compact" | "list";

function getRoomStatusMeta(room: Room) {
  if (room.operationalStatus === "INACTIVE" || room.status === "INACTIVE") {
    return { label: "Ngừng khai thác", bg: "bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700", dot: "bg-slate-400", text: "text-slate-600 dark:text-slate-300" };
  }
  if (room.operationalStatus === "MAINTENANCE" || room.status === "MAINTENANCE") {
    return { label: "Đang bảo trì", bg: "bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800", dot: "bg-amber-500", text: "text-amber-800 dark:text-amber-300" };
  }
  if (room.reservationStatus === "RESERVED" || room.status === "RESERVED") {
    return { label: "Đã giữ chỗ", bg: "bg-violet-50 dark:bg-violet-950/30 border-violet-300 dark:border-violet-800", dot: "bg-violet-500", text: "text-violet-800 dark:text-violet-300" };
  }
  if (room.occupancyState === "OCCUPIED" || room.status === "OCCUPIED") {
    return { label: "Đang thuê", bg: "bg-sky-50 dark:bg-sky-950/30 border-sky-200 dark:border-sky-800", dot: "bg-sky-500", text: "text-sky-800 dark:text-sky-300" };
  }
  if (room.status === "AVAILABLE_SOON") {
    return { label: "Sắp trống", bg: "bg-teal-50 dark:bg-teal-950/30 border-teal-200 dark:border-teal-800", dot: "bg-teal-500", text: "text-teal-800 dark:text-teal-300" };
  }
  return { label: "Đang trống", bg: "bg-[#E5F8F2] dark:bg-emerald-950/35 border-[#00A982]/40 dark:border-emerald-700", dot: "bg-[#00A982]", text: "text-[#007F64] dark:text-emerald-300" };
}

export function SmartBuildingPage() {
  const { state, activeOrganization, confirmRoomAvailable, updateRoomStatus, notify } = useApp();
  const navigate = useNavigate();
  const orgId = activeOrganization?.id || state.organizations[0]?.id || "";

  const orgBuildings = useMemo(
    () => state.buildings.filter((b) => b.organizationId === orgId),
    [state.buildings, orgId]
  );

  const [buildingId, setBuildingId] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [onlyDebt, setOnlyDebt] = useState(false);
  const [onlyMissingMeter, setOnlyMissingMeter] = useState(false);
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<ViewMode>("floor");
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);

  const currentPeriod = new Date().toISOString().slice(0, 7);

  const roomMetaMap = useMemo(() => {
    const map = new Map<
      string,
      {
        tenantName?: string;
        contractId?: string;
        debtAmount: number;
        hasElectricityReading: boolean;
        hasWaterReading: boolean;
        openTickets: number;
      }
    >();

    for (const r of state.rooms) {
      if (r.organizationId !== orgId) continue;
      const activeContract = state.contracts.find(
        (c) => c.roomId === r.id && ["ACTIVE", "EXPIRING_SOON"].includes(c.status)
      );
      const tenant = activeContract
        ? state.tenants.find((t) => t.id === activeContract.tenantId)
        : r.currentTenantId
        ? state.tenants.find((t) => t.id === r.currentTenantId)
        : undefined;
      const debtAmount = state.invoices
        .filter((i) => i.roomId === r.id && ["ISSUED", "PARTIALLY_PAID", "OVERDUE"].includes(i.status))
        .reduce((s, i) => s + Math.max(0, i.totalAmount - i.paidAmount), 0);
      const hasElectricityReading = state.meterReadings.some(
        (m) => m.roomId === r.id && m.type === "electricity" && m.period === currentPeriod
      );
      const hasWaterReading = state.meterReadings.some(
        (m) => m.roomId === r.id && m.type === "water" && m.period === currentPeriod
      );
      const openTickets = state.maintenanceTickets.filter(
        (t) => t.roomId === r.id && !["COMPLETED", "CLOSED", "CANCELLED"].includes(t.status)
      ).length;

      map.set(r.id, {
        tenantName: tenant?.fullName,
        contractId: activeContract?.id,
        debtAmount,
        hasElectricityReading,
        hasWaterReading,
        openTickets,
      });
    }
    return map;
  }, [state.rooms, state.contracts, state.tenants, state.invoices, state.meterReadings, state.maintenanceTickets, orgId, currentPeriod]);

  const filteredRooms = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.rooms.filter((r) => {
      if (r.organizationId !== orgId) return false;
      if (buildingId !== "ALL" && r.buildingId !== buildingId) return false;
      if (statusFilter !== "ALL" && r.status !== statusFilter) return false;
      const info = roomMetaMap.get(r.id);
      if (onlyDebt && (!info || info.debtAmount <= 0)) return false;
      if (onlyMissingMeter && (!info || (info.hasElectricityReading && info.hasWaterReading))) return false;
      if (q) {
        const hay = `${r.code} ${info?.tenantName || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [state.rooms, orgId, buildingId, statusFilter, onlyDebt, onlyMissingMeter, search, roomMetaMap]);

  const groupedByBuildingAndFloor = useMemo(() => {
    const result: Array<{ buildingId: string; buildingName: string; floors: Array<{ floor: number; rooms: Room[] }> }> = [];
    const targetBuildings = orgBuildings.filter((b) => buildingId === "ALL" || b.id === buildingId);

    for (const b of targetBuildings) {
      const bRooms = filteredRooms.filter((r) => r.buildingId === b.id);
      if (bRooms.length === 0) continue;
      const floorSet = new Map<number, Room[]>();
      for (const r of bRooms) {
        const list = floorSet.get(r.floor) || [];
        list.push(r);
        floorSet.set(r.floor, list);
      }
      const floors = Array.from(floorSet.entries())
        .sort((a, b) => b[0] - a[0])
        .map(([floor, rooms]) => ({
          floor,
          rooms: rooms.sort((a, b) => a.code.localeCompare(b.code)),
        }));
      result.push({ buildingId: b.id, buildingName: b.name, floors });
    }
    return result;
  }, [orgBuildings, buildingId, filteredRooms]);

  const stats = useMemo(() => {
    const all = state.rooms.filter((r) => r.organizationId === orgId);
    const vacant = all.filter((r) => r.status === "AVAILABLE").length;
    const occupied = all.filter((r) => r.status === "OCCUPIED" || r.occupancyState === "OCCUPIED").length;
    const maintenance = all.filter((r) => r.status === "MAINTENANCE" || r.operationalStatus === "MAINTENANCE").length;
    const debtCount = all.filter((r) => (roomMetaMap.get(r.id)?.debtAmount || 0) > 0).length;
    return { total: all.length, vacant, occupied, maintenance, debtCount };
  }, [state.rooms, orgId, roomMetaMap]);

  const selectedRoom = selectedRoomId ? state.rooms.find((r) => r.id === selectedRoomId) || null : null;
  const selectedMeta = selectedRoom ? roomMetaMap.get(selectedRoom.id) : null;

  const renderRoomCard = (room: Room) => {
    const meta = getRoomStatusMeta(room);
    const info = roomMetaMap.get(room.id);
    const missingUtil = Boolean(info && (!info.hasElectricityReading || !info.hasWaterReading) && room.occupancyState === "OCCUPIED");

    if (viewMode === "compact") {
      return (
        <button
          key={room.id}
          onClick={() => setSelectedRoomId(room.id)}
          className={`p-2.5 rounded-xl border text-left transition-all hover:shadow-sm ${meta.bg}`}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="font-mono font-bold text-xs text-[#102A43] dark:text-white">{room.code}</span>
            <span className={`w-2 h-2 rounded-full ${meta.dot}`} />
          </div>
          <div className="flex items-center gap-1 mt-1.5 text-[10px]">
            {info && info.debtAmount > 0 && <span className="px-1 rounded bg-rose-100 text-rose-700 font-semibold">Nợ</span>}
            {missingUtil && <span className="px-1 rounded bg-amber-100 text-amber-700 font-semibold">Đ/N</span>}
            {info && info.openTickets > 0 && <span className="px-1 rounded bg-orange-100 text-orange-700 font-semibold">BT</span>}
          </div>
        </button>
      );
    }

    return (
      <button
        key={room.id}
        onClick={() => setSelectedRoomId(room.id)}
        className={`p-3.5 rounded-2xl border text-left transition-all hover:shadow-md hover:-translate-y-0.5 flex flex-col gap-2 ${meta.bg}`}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="font-mono font-bold text-sm text-[#102A43] dark:text-white">{room.code}</p>
            <p className={`text-[11px] font-semibold ${meta.text}`}>{meta.label}</p>
          </div>
          <span className="font-mono text-xs font-semibold text-[#102A43] dark:text-slate-200 tabular-nums">
            {formatVND(room.baseRent, true)}
          </span>
        </div>

        <p className="text-xs text-[#475569] dark:text-slate-300 truncate">
          {info?.tenantName ? (
            <span className="inline-flex items-center gap-1">
              <Users className="w-3 h-3 shrink-0" /> {info.tenantName}
            </span>
          ) : (
            `${room.area} m² · Tối đa ${room.maxOccupants} người`
          )}
        </p>

        {/* Separated operational alert badges */}
        <div className="flex flex-wrap gap-1 mt-auto pt-1">
          {info && info.debtAmount > 0 && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-[10px] font-semibold">
              <AlertCircle className="w-2.5 h-2.5" /> Nợ {formatVND(info.debtAmount, true)}
            </span>
          )}
          {missingUtil && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[10px] font-semibold">
              <Zap className="w-2.5 h-2.5" /> Chưa ghi Đ/N
            </span>
          )}
          {info && info.openTickets > 0 && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-orange-100 dark:bg-orange-950/60 text-orange-800 dark:text-orange-300 text-[10px] font-semibold">
              <Wrench className="w-2.5 h-2.5" /> {info.openTickets} sự cố
            </span>
          )}
        </div>
      </button>
    );
  };

  return (
    <div className="space-y-5">
      {/* Header & KPI strip */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#102A43] dark:text-white flex items-center gap-2">
            <Building2 className="w-5 h-5 text-[#00A982]" /> NESTRA Smart Building
          </h2>
          <p className="text-sm text-[#64748B] dark:text-slate-400 mt-0.5">
            Sơ đồ trực quan theo tầng — tách biệt màu trạng thái phòng với cảnh báo nợ, điện nước và bảo trì.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <span className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 text-xs font-semibold tabular-nums">
            Tổng: {stats.total}
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-[#E5F8F2] dark:bg-emerald-950/40 text-[#007F64] dark:text-emerald-300 text-xs font-semibold tabular-nums">
            Trống: {stats.vacant}
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 text-xs font-semibold tabular-nums">
            Đang thuê: {stats.occupied}
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 text-xs font-semibold tabular-nums">
            Bảo trì: {stats.maintenance}
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs font-semibold tabular-nums">
            Có nợ: {stats.debtCount}
          </span>
        </div>
      </div>

      {/* Filter & View Bar */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm mã phòng, tên khách..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#F5F7FA] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-xs"
          />
        </div>
        <select
          value={buildingId}
          onChange={(e) => setBuildingId(e.target.value)}
          className="px-3 py-2 rounded-xl bg-[#F5F7FA] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-xs font-medium"
        >
          <option value="ALL">Tất cả tòa nhà</option>
          {orgBuildings.map((b) => (
            <option key={b.id} value={b.id}>{b.name}</option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-xl bg-[#F5F7FA] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-xs font-medium"
        >
          <option value="ALL">Mọi trạng thái</option>
          <option value="AVAILABLE">Đang trống</option>
          <option value="OCCUPIED">Đang thuê</option>
          <option value="RESERVED">Đã giữ chỗ</option>
          <option value="MAINTENANCE">Đang bảo trì</option>
        </select>
        <label className="inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer">
          <input type="checkbox" checked={onlyDebt} onChange={(e) => setOnlyDebt(e.target.checked)} className="accent-rose-600" />
          Có nợ
        </label>
        <label className="inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer">
          <input type="checkbox" checked={onlyMissingMeter} onChange={(e) => setOnlyMissingMeter(e.target.checked)} className="accent-amber-500" />
          Thiếu điện/nước
        </label>
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F5F7FA] dark:bg-slate-800 ml-auto">
          {([
            ["floor", Building2, "Theo tầng"],
            ["grid", LayoutGrid, "Lưới"],
            ["compact", Grid3X3, "Gọn"],
            ["list", List, "Bảng"],
          ] as Array<[ViewMode, typeof Building2, string]>).map(([mode, Icon, label]) => (
            <button
              key={mode}
              type="button"
              title={label}
              onClick={() => setViewMode(mode)}
              className={`p-1.5 rounded-lg transition-colors ${viewMode === mode ? "bg-white dark:bg-slate-700 text-[#007F64] shadow-sm" : "text-[#64748B]"}`}
            >
              <Icon className="w-4 h-4" />
            </button>
          ))}
        </div>
      </div>

      {/* Main Views */}
      {filteredRooms.length === 0 ? (
        <div className="py-16 text-center rounded-2xl border border-dashed border-[#CBD5E1] dark:border-slate-700 text-sm text-[#64748B]">
          Không có phòng phù hợp bộ lọc hiện tại.
        </div>
      ) : viewMode === "list" ? (
        <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900">
          <table className="w-full min-w-[720px] text-xs">
            <thead className="bg-[#F5F7FA] dark:bg-slate-800/70 text-[#64748B]">
              <tr>
                <th className="p-3 text-left font-semibold">Mã phòng</th>
                <th className="p-3 text-left font-semibold">Tầng</th>
                <th className="p-3 text-left font-semibold">Trạng thái</th>
                <th className="p-3 text-left font-semibold">Khách thuê</th>
                <th className="p-3 text-right font-semibold">Giá thuê</th>
                <th className="p-3 text-right font-semibold">Công nợ</th>
                <th className="p-3 text-center font-semibold">Điện / Nước ({currentPeriod})</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-slate-800">
              {filteredRooms.map((r) => {
                const meta = getRoomStatusMeta(r);
                const info = roomMetaMap.get(r.id);
                return (
                  <tr
                    key={r.id}
                    onClick={() => setSelectedRoomId(r.id)}
                    className="hover:bg-[#F5F7FA] dark:hover:bg-slate-800/50 cursor-pointer"
                  >
                    <td className="p-3 font-mono font-bold text-[#102A43] dark:text-white">{r.code}</td>
                    <td className="p-3">Tầng {r.floor}</td>
                    <td className="p-3"><span className={`font-semibold ${meta.text}`}>{meta.label}</span></td>
                    <td className="p-3">{info?.tenantName || "—"}</td>
                    <td className="p-3 text-right font-mono tabular-nums">{formatVND(r.baseRent)}</td>
                    <td className="p-3 text-right font-mono tabular-nums text-rose-600">{info?.debtAmount ? formatVND(info.debtAmount) : "0 đ"}</td>
                    <td className="p-3 text-center">
                      {info?.hasElectricityReading && info?.hasWaterReading ? (
                        <span className="text-[#007F64] font-semibold">Đủ</span>
                      ) : (
                        <span className="text-amber-600 font-semibold">Thiếu</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : viewMode === "floor" ? (
        <div className="space-y-6">
          {groupedByBuildingAndFloor.map((b) => (
            <div key={b.buildingId} className="rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
              <h3 className="text-base font-bold text-[#102A43] dark:text-white">{b.buildingName}</h3>
              {b.floors.map((fl) => (
                <div key={fl.floor} className="flex flex-col sm:flex-row gap-3 border-t border-[#F1F5F9] dark:border-slate-800 pt-4 first:border-t-0 first:pt-0">
                  <div className="sm:w-24 shrink-0">
                    <span className="inline-flex px-2.5 py-1 rounded-lg bg-[#102A43] text-white dark:bg-slate-800 text-xs font-mono font-bold">
                      {fl.floor === 0 ? "Trệt" : `Tầng ${fl.floor}`}
                    </span>
                    <p className="text-[11px] text-[#64748B] mt-1">{fl.rooms.length} phòng</p>
                  </div>
                  <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
                    {fl.rooms.map(renderRoomCard)}
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      ) : (
        <div className={viewMode === "compact" ? "grid grid-cols-3 sm:grid-cols-5 md:grid-cols-8 gap-2" : "grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3"}>
          {filteredRooms.map(renderRoomCard)}
        </div>
      )}

      {/* Room Detail Drawer */}
      {selectedRoom && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="fixed inset-0 bg-black/40" onClick={() => setSelectedRoomId(null)} />
          <div className="relative w-full max-w-md bg-white dark:bg-[#0F1B2A] h-full overflow-y-auto p-6 shadow-2xl space-y-5">
            <div className="flex items-start justify-between border-b border-[#E2E8F0] dark:border-slate-800 pb-4">
              <div>
                <p className="font-mono text-xl font-bold text-[#102A43] dark:text-white">Phòng {selectedRoom.code}</p>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Tầng {selectedRoom.floor} · {selectedRoom.area} m² · Tối đa {selectedRoom.maxOccupants} người
                </p>
              </div>
              <button onClick={() => setSelectedRoomId(null)} aria-label="Đóng" className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-slate-800">
                <p className="text-[#64748B]">Giá thuê cơ bản</p>
                <p className="font-mono font-bold text-sm text-[#102A43] dark:text-white mt-0.5">{formatVND(selectedRoom.baseRent)}</p>
              </div>
              <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-slate-800">
                <p className="text-[#64748B]">Công nợ hiện tại</p>
                <p className="font-mono font-bold text-sm text-rose-600 mt-0.5">{formatVND(selectedMeta?.debtAmount || 0)}</p>
              </div>
            </div>

            <div className="text-xs space-y-1.5 p-3.5 rounded-xl border border-[#E2E8F0] dark:border-slate-800">
              <p className="font-semibold text-[#102A43] dark:text-white">Tình trạng vận hành</p>
              <p>Trạng thái: <strong>{getRoomStatusMeta(selectedRoom).label}</strong></p>
              <p>Khách thuê: <strong>{selectedMeta?.tenantName || "Chưa có khách"}</strong></p>
              <p>Điện ({currentPeriod}): <strong>{selectedMeta?.hasElectricityReading ? "Đã ghi" : "Chưa ghi"}</strong></p>
              <p>Nước ({currentPeriod}): <strong>{selectedMeta?.hasWaterReading ? "Đã ghi" : "Chưa ghi"}</strong></p>
              <p>Sự cố đang mở: <strong>{selectedMeta?.openTickets || 0}</strong></p>
            </div>

            {/* Quick Actions */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#64748B]">Thao tác nhanh</p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => {
                    confirmRoomAvailable(selectedRoom.id);
                    notify(`Đã xác nhận phòng ${selectedRoom.code}`, "success");
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#00A982] text-white text-xs font-semibold"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Xác nhận phòng
                </button>
                <button
                  onClick={() => {
                    const isMaint = selectedRoom.operationalStatus === "MAINTENANCE" || selectedRoom.status === "MAINTENANCE";
                    updateRoomStatus(selectedRoom.id, isMaint ? "AVAILABLE" : "MAINTENANCE");
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-amber-400 text-amber-700 dark:text-amber-300 text-xs font-semibold"
                >
                  <Wrench className="w-3.5 h-3.5" />
                  {selectedRoom.operationalStatus === "MAINTENANCE" ? "Kết thúc bảo trì" : "Đặt bảo trì"}
                </button>
                <button
                  onClick={() => { setSelectedRoomId(null); navigate("/host/utilities/quick-entry"); }}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 text-xs font-semibold"
                >
                  <Zap className="w-3.5 h-3.5" /> Ghi điện nước
                </button>
                <button
                  onClick={() => { setSelectedRoomId(null); navigate("/host/room-transfer"); }}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 text-xs font-semibold"
                >
                  <ArrowRightLeft className="w-3.5 h-3.5" /> Chuyển phòng
                </button>
                <button
                  onClick={() => { setSelectedRoomId(null); navigate("/host/invoices"); }}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 text-xs font-semibold"
                >
                  <FileText className="w-3.5 h-3.5" /> Hóa đơn
                </button>
                <button
                  onClick={() => { setSelectedRoomId(null); navigate("/host/qr"); }}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 text-xs font-semibold"
                >
                  <QrCode className="w-3.5 h-3.5" /> Tạo QR
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
