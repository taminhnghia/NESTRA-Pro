import React, { useMemo, useState } from "react";
import { ArrowRightLeft, RefreshCw, ClipboardCheck, TrendingUp, Zap, Printer } from "lucide-react";
import { useApp } from "@/src/contexts/AppContext";
import { OperationsService } from "@/src/services/OperationsService";
import { formatVND } from "@/src/utils/format";

import { DepositService } from "@/src/services/DepositService";

export function RoomTransferPage() {
  const {
    state,
    activeOrganization,
    transferRoom,
    createRoomTransferOrder,
    approveRoomTransferOrder,
    executeRoomTransferOrder,
    cancelRoomTransferOrder,
  } = useApp();
  const orgId = activeOrganization?.id || state.organizations[0]?.id || "";
  const activeContracts = state.contracts.filter(
    (c) => c.organizationId === orgId && ["ACTIVE", "EXPIRING_SOON"].includes(c.status)
  );
  const vacantRooms = state.rooms.filter(
    (r) => r.organizationId === orgId && r.status === "AVAILABLE" && r.operationalStatus !== "MAINTENANCE"
  );
  const orders = (state.roomTransferOrders || []).filter((o) => o.organizationId === orgId);

  const [contractId, setContractId] = useState(activeContracts[0]?.id || "");
  const [toRoomId, setToRoomId] = useState(vacantRooms[0]?.id || "");
  const [transferDate, setTransferDate] = useState(new Date().toISOString().slice(0, 10));
  const [newRent, setNewRent] = useState(vacantRooms[0]?.baseRent || 4000000);
  const [newDepositReq, setNewDepositReq] = useState(vacantRooms[0]?.depositAmount || vacantRooms[0]?.baseRent || 4000000);
  const [reason, setReason] = useState("Khách yêu cầu nâng cấp phòng");

  const today = new Date().toISOString().slice(0, 10);
  const isFutureDate = transferDate > today;
  const sourceDeposit = state.deposits.find((d) => d.contractId === contractId);
  const carryPreview = useMemo(
    () => DepositService.computeCarryForward(sourceDeposit, newDepositReq),
    [sourceDeposit, newDepositReq]
  );

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contractId || !toRoomId) return;
    if (isFutureDate) {
      await createRoomTransferOrder({
        contractId,
        toRoomId,
        scheduledTransferDate: transferDate,
        newMonthlyRent: newRent,
        newDepositRequirement: newDepositReq,
        reason,
      });
    } else {
      await transferRoom({ contractId, toRoomId, transferDate, newMonthlyRent: newRent, reason });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#102A43] dark:text-white flex items-center gap-2">
          <ArrowRightLeft className="w-5 h-5 text-[#00A982]" /> Chuyển phòng & Kết chuyển cọc (A01 / A02)
        </h2>
        <p className="text-sm text-[#64748B]">
          Chuyển tương lai sẽ tạo <strong>Lệnh chuyển phòng</strong> giữ nguyên hợp đồng & phòng cũ đang ở. Chuyển tiền cọc chỉ dựa trên số dư thực nhận (không tạo phiếu thu trùng).
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleTransfer} className="lg:col-span-6 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-4 text-xs">
          <label className="block">
            <span className="text-[#64748B] block mb-1 font-medium">Hợp đồng đang hiệu lực</span>
            <select value={contractId} onChange={(e) => setContractId(e.target.value)} className="w-full px-3 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800">
              {activeContracts.map((c) => {
                const room = state.rooms.find((r) => r.id === c.roomId);
                const tenant = state.tenants.find((t) => t.id === c.tenantId);
                return <option key={c.id} value={c.id}>{c.code} · {room?.code} · {tenant?.fullName} ({formatVND(c.monthlyRent)})</option>;
              })}
            </select>
          </label>
          <label className="block">
            <span className="text-[#64748B] block mb-1 font-medium">Phòng đích (chỉ hiện phòng đang trống)</span>
            <select
              value={toRoomId}
              onChange={(e) => {
                setToRoomId(e.target.value);
                const target = vacantRooms.find((r) => r.id === e.target.value);
                if (target) {
                  setNewRent(target.baseRent);
                  setNewDepositReq(target.depositAmount || target.baseRent);
                }
              }}
              className="w-full px-3 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800"
            >
              <option value="">-- Chọn phòng trống --</option>
              {vacantRooms.map((r) => (
                <option key={r.id} value={r.id}>{r.code} · {r.area} m² · {formatVND(r.baseRent)}</option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-3 gap-3">
            <label className="block">
              <span className="text-[#64748B] block mb-1 font-medium">Ngày chuyển</span>
              <input type="date" value={transferDate} onChange={(e) => setTransferDate(e.target.value)} className="w-full px-3 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800" />
            </label>
            <label className="block">
              <span className="text-[#64748B] block mb-1 font-medium">Giá thuê mới</span>
              <input type="number" step={100000} value={newRent} onChange={(e) => setNewRent(Number(e.target.value) || 0)} className="w-full px-3 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 font-mono" />
            </label>
            <label className="block">
              <span className="text-[#64748B] block mb-1 font-medium">Yêu cầu cọc mới</span>
              <input type="number" step={100000} value={newDepositReq} onChange={(e) => setNewDepositReq(Number(e.target.value) || 0)} className="w-full px-3 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 font-mono" />
            </label>
          </div>
          <label className="block">
            <span className="text-[#64748B] block mb-1 font-medium">Lý do chuyển phòng</span>
            <input value={reason} onChange={(e) => setReason(e.target.value)} className="w-full px-3 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800" />
          </label>
          <div className="p-3.5 rounded-xl bg-[#E5F8F2]/60 dark:bg-emerald-950/30 space-y-1 text-xs">
            <p className="font-semibold text-[#007F64]">Xem trước kết chuyển tiền cọc (A02 — chỉ dựa trên số dư thực nhận)</p>
            <div className="flex justify-between"><span>Cọc thực giữ ở phòng cũ</span><span className="font-mono font-bold">{formatVND(carryPreview.oldDepositBalance)}</span></div>
            <div className="flex justify-between"><span>Số tiền kết chuyển sang phòng mới</span><span className="font-mono font-bold text-[#007F64]">{formatVND(carryPreview.amountCarried)}</span></div>
            <div className="flex justify-between"><span>Cần thu thêm cọc</span><span className="font-mono text-[#FF6846]">{formatVND(carryPreview.requiredAdditionalDeposit)}</span></div>
            <div className="flex justify-between"><span>Cọc dư cần xử lý/hoàn</span><span className="font-mono">{formatVND(carryPreview.excessDepositToResolve)}</span></div>
          </div>
          <button type="submit" disabled={!contractId || !toRoomId} className="px-5 py-2.5 rounded-xl bg-[#00A982] disabled:opacity-50 text-white font-semibold">
            {isFutureDate ? "Tạo lệnh chuyển phòng tương lai (giữ phòng cũ)" : "Thực thi chuyển phòng ngay"}
          </button>
        </form>

        <div className="lg:col-span-6 space-y-3">
          <h3 className="text-sm font-bold text-[#102A43] dark:text-white">Danh sách lệnh chuyển phòng ({orders.length})</h3>
          {orders.length === 0 ? (
            <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 text-xs text-[#64748B]">
              Chọn ngày chuyển trong tương lai ở biểu mẫu bên trái để kiểm thử tạo Lệnh chuyển phòng mà không làm trống sớm phòng hiện tại.
            </div>
          ) : (
            orders.map((o) => (
              <div key={o.id} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-[#007F64]">{o.transferCode}</span>
                  <span className="font-bold px-2 py-0.5 rounded-full bg-[#F5F7FA] dark:bg-slate-800">{o.status}</span>
                </div>
                <p className="text-[#64748B]">Ngày dự kiến: <strong>{o.scheduledTransferDate}</strong> · Giá mới: {formatVND(o.newRent)}</p>
                <p className="text-[#64748B]">Cọc cũ: {formatVND(o.oldDepositBalance)} · Yêu cầu mới: {formatVND(o.newDepositRequirement)} · Bổ sung: {formatVND(o.requiredAdditionalDeposit)}</p>
                {o.status !== "COMPLETED" && o.status !== "CANCELLED" && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {o.status === "SCHEDULED" && (
                      <button type="button" onClick={() => approveRoomTransferOrder(o.id)} className="px-3 py-1 rounded-lg bg-[#102A43] text-white font-semibold">
                        Duyệt lệnh
                      </button>
                    )}
                    <button type="button" onClick={() => executeRoomTransferOrder(o.id)} className="px-3 py-1 rounded-lg bg-[#00A982] text-white font-semibold">
                      Thực thi & Chuyển cọc
                    </button>
                    <button type="button" onClick={() => cancelRoomTransferOrder(o.id)} className="px-3 py-1 rounded-lg bg-[#FFF1EE] text-[#FF6846] font-semibold">
                      Hủy & Mở phòng đích
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export function RenewalsPage() {
  const { state, activeOrganization, renewContract, addContractAppendix } = useApp();
  const orgId = activeOrganization?.id || state.organizations[0]?.id || "";
  const contracts = state.contracts.filter(
    (c) => c.organizationId === orgId && ["ACTIVE", "EXPIRING_SOON"].includes(c.status)
  );

  const [selectedId, setSelectedId] = useState(contracts[0]?.id || "");
  const [newEndDate, setNewEndDate] = useState(() => {
    const d = new Date();
    d.setFullYear(d.getFullYear() + 1);
    return d.toISOString().slice(0, 10);
  });
  const [newRent, setNewRent] = useState(contracts[0]?.monthlyRent || 4500000);
  const [appendixTitle, setAppendixTitle] = useState("Phụ lục bổ sung người ở");
  const [appendixSummary, setAppendixSummary] = useState("");

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#102A43] dark:text-white flex items-center gap-2">
          <RefreshCw className="w-5 h-5 text-[#00A982]" /> Gia hạn Hợp đồng & Phụ lục (C04–C05)
        </h2>
        <p className="text-sm text-[#64748B]">Tạo hợp đồng gia hạn nối tiếp có truy vết previousContractId, không ghi đè lịch sử hợp đồng cũ.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-3 text-xs">
          <p className="font-bold text-sm text-[#102A43] dark:text-white">Gia hạn hợp đồng</p>
          <select
            value={selectedId}
            onChange={(e) => {
              setSelectedId(e.target.value);
              const hit = contracts.find((c) => c.id === e.target.value);
              if (hit) setNewRent(hit.monthlyRent);
            }}
            className="w-full px-3 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800"
          >
            {contracts.map((c) => {
              const room = state.rooms.find((r) => r.id === c.roomId);
              return <option key={c.id} value={c.id}>{c.code} · {room?.code} · hết hạn {c.endDate}</option>;
            })}
          </select>
          <div className="grid grid-cols-2 gap-3">
            <label><span className="text-[#64748B] block mb-1">Ngày hết hạn mới</span><input type="date" value={newEndDate} onChange={(e) => setNewEndDate(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800" /></label>
            <label><span className="text-[#64748B] block mb-1">Giá thuê mới (đ)</span><input type="number" step={100000} value={newRent} onChange={(e) => setNewRent(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 font-mono" /></label>
          </div>
          <button onClick={() => selectedId && renewContract({ contractId: selectedId, newEndDate, newMonthlyRent: newRent })} className="px-4 py-2 rounded-xl bg-[#00A982] text-white font-semibold">
            Tạo hợp đồng gia hạn
          </button>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-3 text-xs">
          <p className="font-bold text-sm text-[#102A43] dark:text-white">Thêm phụ lục hợp đồng</p>
          <input value={appendixTitle} onChange={(e) => setAppendixTitle(e.target.value)} placeholder="Tiêu đề phụ lục" className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800" />
          <textarea value={appendixSummary} onChange={(e) => setAppendixSummary(e.target.value)} placeholder="Nội dung thay đổi chi tiết..." rows={3} className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800" />
          <button
            onClick={() => {
              if (!selectedId || !appendixSummary.trim()) return;
              addContractAppendix(selectedId, { title: appendixTitle, effectiveDate: new Date().toISOString().slice(0, 10), changesSummary: appendixSummary });
              setAppendixSummary("");
            }}
            className="px-4 py-2 rounded-xl bg-[#102A43] text-white font-semibold"
          >
            Lưu phụ lục
          </button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900">
        <table className="w-full min-w-[680px] text-xs">
          <thead className="bg-[#F5F7FA] dark:bg-slate-800/70 text-[#64748B]">
            <tr>
              <th className="p-3 text-left">Mã HĐ</th>
              <th className="p-3 text-left">Phòng</th>
              <th className="p-3 text-left">Thời hạn</th>
              <th className="p-3 text-right">Giá thuê</th>
              <th className="p-3 text-left">Phụ lục</th>
              <th className="p-3 text-left">Trạng thái</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0] dark:divide-slate-800">
            {state.contracts.filter((c) => c.organizationId === orgId).map((c) => {
              const room = state.rooms.find((r) => r.id === c.roomId);
              return (
                <tr key={c.id}>
                  <td className="p-3 font-mono font-bold">{c.code}{c.previousContractId ? " (GH)" : ""}</td>
                  <td className="p-3">{room?.code}</td>
                  <td className="p-3 font-mono">{c.startDate} → {c.endDate}</td>
                  <td className="p-3 text-right font-mono">{formatVND(c.monthlyRent)}</td>
                  <td className="p-3">{c.appendices?.length || 0}</td>
                  <td className="p-3 font-semibold">{c.status}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function HandoversPage() {
  const { state, activeOrganization, createHandover } = useApp();
  const orgId = activeOrganization?.id || state.organizations[0]?.id || "";
  const rooms = state.rooms.filter((r) => r.organizationId === orgId);
  const handovers = (state.handovers || []).filter((h) => h.organizationId === orgId);

  const [roomId, setRoomId] = useState(rooms[0]?.id || "");
  const [type, setType] = useState<"MOVE_IN" | "MOVE_OUT">("MOVE_IN");
  const [elec, setElec] = useState(1250);
  const [water, setWater] = useState(42);
  const [keysCount, setKeysCount] = useState(2);
  const [notes, setNotes] = useState("Phòng sạch sẽ, thiết bị hoạt động bình thường.");

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomId) return;
    const roomAssets = (state.assets || []).filter((a) => a.roomId === roomId);
    const activeContract = state.contracts.find((c) => c.roomId === roomId);
    createHandover({
      organizationId: orgId,
      roomId,
      contractId: activeContract?.id || "",
      tenantId: activeContract?.tenantId || "",
      type,
      date: new Date().toISOString().slice(0, 10),
      staffName: "Quản lý Demo",
      elecReading: elec,
      waterReading: water,
      keysCount,
      accessCardsCount: 1,
      hostConfirmed: true,
      tenantConfirmed: false,
      items: (roomAssets.length > 0 ? roomAssets.map((a) => ({ category: a.category, label: a.name, condition: "GOOD" as const })) : [
        { category: "Thiết bị", label: "Máy lạnh & Remote", condition: "GOOD" as const },
        { category: "An ninh", label: "Cửa khóa & Thẻ từ", condition: "GOOD" as const },
        { category: "Điện", label: "Đèn & Ổ cắm điện", condition: "GOOD" as const },
      ]),
      notes,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#102A43] dark:text-white flex items-center gap-2">
            <ClipboardCheck className="w-5 h-5 text-[#00A982]" /> Bàn giao phòng điện tử (C06)
          </h2>
          <p className="text-sm text-[#64748B]">Lưu biên bản nhận/trả phòng kèm chỉ số điện nước, số chìa khóa và hỗ trợ in A4 (ký xác nhận DEMO).</p>
        </div>
        <button onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 text-xs font-semibold print:hidden">
          <Printer className="w-3.5 h-3.5" /> In biên bản A4
        </button>
      </div>

      <form onSubmit={handleSave} className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs print:hidden">
        <select value={roomId} onChange={(e) => setRoomId(e.target.value)} className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800">
          {rooms.map((r) => <option key={r.id} value={r.id}>{r.code}</option>)}
        </select>
        <select value={type} onChange={(e) => setType(e.target.value as "MOVE_IN" | "MOVE_OUT")} className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800">
          <option value="MOVE_IN">Nhận phòng</option>
          <option value="MOVE_OUT">Trả phòng</option>
        </select>
        <input type="number" value={elec} onChange={(e) => setElec(Number(e.target.value))} placeholder="Số điện" className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 font-mono" />
        <input type="number" value={water} onChange={(e) => setWater(Number(e.target.value))} placeholder="Số nước" className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 font-mono" />
        <input type="number" value={keysCount} onChange={(e) => setKeysCount(Number(e.target.value))} placeholder="Số chìa" className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 font-mono" />
        <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ghi chú biên bản" className="col-span-2 sm:col-span-4 px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800" />
        <button type="submit" className="px-4 py-2 rounded-xl bg-[#00A982] text-white font-semibold">Lập biên bản</button>
      </form>

      <div className="space-y-3">
        {handovers.map((h) => {
          const room = state.rooms.find((r) => r.id === h.roomId);
          return (
            <div key={h.id} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 text-xs space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-mono font-bold text-[#102A43] dark:text-white">{h.code} · {room?.code}</span>
                <span className="font-semibold text-[#007F64]">{h.type === "MOVE_IN" ? "Nhận phòng" : "Trả phòng"} · {h.date}</span>
              </div>
              <p className="text-[#64748B]">Điện: <strong className="font-mono">{h.elecReading ?? "—"}</strong> · Nước: <strong className="font-mono">{h.waterReading ?? "—"}</strong> · Chìa khóa: <strong>{h.keysCount}</strong></p>
              <p>{h.notes}</p>
              <p className="text-[11px] italic text-amber-700">{h.signatureLabel}</p>
            </div>
          );
        })}
        {handovers.length === 0 && <p className="text-sm text-[#64748B]">Chưa có biên bản bàn giao nào.</p>}
      </div>
    </div>
  );
}

export function RentAdjustmentsPage() {
  const { state, activeOrganization, applyBulkRentAdjustment } = useApp();
  const orgId = activeOrganization?.id || state.organizations[0]?.id || "";
  const rooms = state.rooms.filter((r) => r.organizationId === orgId);

  const [percent, setPercent] = useState(5);
  const [selectedIds, setSelectedIds] = useState<string[]>(() => rooms.slice(0, 3).map((r) => r.id));
  const [reason, setReason] = useState("Điều chỉnh theo trượt giá định kỳ năm mới");

  const sim = useMemo(() => {
    const selectedRooms = rooms.filter((r) => selectedIds.includes(r.id));
    return OperationsService.simulateRentAdjustment(selectedRooms, percent);
  }, [rooms, selectedIds, percent]);

  const toggle = (id: string) =>
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#102A43] dark:text-white flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-[#00A982]" /> Điều chỉnh giá thuê (C07)
        </h2>
        <p className="text-sm text-[#64748B]">Mô phỏng tác động doanh thu (số liệu <strong>dự báo mô phỏng</strong>, chưa áp dụng lên hợp đồng đang chạy nếu không gia hạn).</p>
      </div>

      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <label><span className="text-[#64748B] block mb-1">Tỷ lệ điều chỉnh (%)</span><input type="number" step={1} value={percent} onChange={(e) => setPercent(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 font-mono" /></label>
          <label className="sm:col-span-2"><span className="text-[#64748B] block mb-1">Lý do</span><input value={reason} onChange={(e) => setReason(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800" /></label>
        </div>

        <div className="grid grid-cols-3 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-slate-800">
            <p className="text-[#64748B]">Hiện tại / tháng</p>
            <p className="font-mono text-base font-bold">{formatVND(sim.currentMonthly)}</p>
          </div>
          <div className="p-3 rounded-xl bg-[#E5F8F2] dark:bg-emerald-950/30">
            <p className="text-[#007F64]">Dự báo mô phỏng / tháng</p>
            <p className="font-mono text-base font-bold text-[#007F64]">{formatVND(sim.projectedMonthly)}</p>
          </div>
          <div className="p-3 rounded-xl bg-sky-50 dark:bg-sky-950/30">
            <p className="text-sky-700">Chênh lệch / tháng</p>
            <p className="font-mono text-base font-bold text-sky-700">{sim.diffMonthly >= 0 ? "+" : ""}{formatVND(sim.diffMonthly)}</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {rooms.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => toggle(r.id)}
              className={`px-3 py-1.5 rounded-lg border font-mono text-xs font-semibold ${
                selectedIds.includes(r.id) ? "bg-[#102A43] text-white border-[#102A43]" : "border-[#E2E8F0] text-[#64748B]"
              }`}
            >
              {r.code}
            </button>
          ))}
        </div>

        <button
          onClick={() => selectedIds.length > 0 && applyBulkRentAdjustment(selectedIds, percent, reason)}
          disabled={selectedIds.length === 0}
          className="px-5 py-2.5 rounded-xl bg-[#00A982] disabled:opacity-50 text-white text-xs font-semibold"
        >
          Áp dụng giá mới cho {selectedIds.length} phòng
        </button>
      </div>
    </div>
  );
}

export function UtilityQuickEntryPage() {
  const { state, activeOrganization, recordMeterReading } = useApp();
  const orgId = activeOrganization?.id || state.organizations[0]?.id || "";
  const rooms = state.rooms.filter((r) => r.organizationId === orgId);
  const [period, setPeriod] = useState(new Date().toISOString().slice(0, 7));
  const [meterType, setMeterType] = useState<"electricity" | "water">("electricity");
  const [unitPrice, setUnitPrice] = useState(3800);
  const [inputs, setInputs] = useState<Record<string, string>>({});

  const getPrev = (roomId: string) => {
    const history = state.meterReadings
      .filter((m) => m.roomId === roomId && m.type === meterType)
      .sort((a, b) => b.period.localeCompare(a.period));
    return history[0]?.currentReading ?? 0;
  };

  const handleSaveOne = (roomId: string) => {
    const raw = inputs[roomId];
    if (raw === undefined || raw.trim() === "") return;
    const prev = getPrev(roomId);
    const curr = Number(raw);
    const res = recordMeterReading({
      roomId,
      type: meterType,
      previousReading: prev,
      currentReading: curr,
      unitPrice,
      period,
    });
    if (res.ok) setInputs((p) => ({ ...p, [roomId]: "" }));
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#102A43] dark:text-white flex items-center gap-2">
          <Zap className="w-5 h-5 text-[#00A982]" /> Ghi nhanh điện nước (C08)
        </h2>
        <p className="text-sm text-[#64748B]">Tối ưu bàn phím số trên điện thoại; lưu chỉ số sẽ tự động tính lại hóa đơn chờ dữ liệu cùng kỳ.</p>
      </div>

      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 flex flex-wrap items-center gap-3 text-xs">
        <input type="month" value={period} onChange={(e) => setPeriod(e.target.value)} className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 font-mono" />
        <select
          value={meterType}
          onChange={(e) => {
            const t = e.target.value as "electricity" | "water";
            setMeterType(t);
            setUnitPrice(t === "electricity" ? 3800 : 25000);
          }}
          className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 font-semibold"
        >
          <option value="electricity">Điện (kWh)</option>
          <option value="water">Nước (m³)</option>
        </select>
        <label className="inline-flex items-center gap-1.5">
          <span>Đơn giá:</span>
          <input type="number" value={unitPrice} onChange={(e) => setUnitPrice(Number(e.target.value) || 0)} className="w-24 px-2.5 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 font-mono" />
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {rooms.map((r) => {
          const prev = getPrev(r.id);
          const already = state.meterReadings.find((m) => m.roomId === r.id && m.type === meterType && m.period === period);
          return (
            <div key={r.id} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono font-bold text-sm">{r.code}</span>
                {already ? (
                  <span className="text-[#007F64] font-semibold">Đã ghi: {already.currentReading}</span>
                ) : (
                  <span className="text-amber-600 font-semibold">Chưa ghi</span>
                )}
              </div>
              <p className="text-[#64748B]">Chỉ số cũ: <strong className="font-mono">{prev}</strong></p>
              <div className="flex gap-2">
                <input
                  type="number"
                  inputMode="numeric"
                  placeholder={`>= ${prev}`}
                  value={inputs[r.id] ?? ""}
                  onChange={(e) => setInputs((p) => ({ ...p, [r.id]: e.target.value }))}
                  className="flex-1 px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 font-mono text-sm"
                />
                <button
                  type="button"
                  onClick={() => handleSaveOne(r.id)}
                  className="px-4 py-2 rounded-xl bg-[#00A982] text-white font-semibold"
                >
                  Lưu
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
