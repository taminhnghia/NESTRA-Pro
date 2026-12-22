import { useMemo, useState } from "react";
import { ArrowRightLeft, Inbox, RefreshCw, Send, Shield } from "lucide-react";
import { useApp } from "@/src/contexts/AppContext";
import { NestraConnectService } from "@/src/services/NestraConnectService";
import { formatVND } from "@/src/utils/format";

export function NestraConnectPage() {
  const { state, activeOrganization, mutateState, notify } = useApp();
  const [selectedRoomId, setSelectedRoomId] = useState("");
  const [leadName, setLeadName] = useState("Nguyễn Minh Khôi (Demo)");
  const [leadKey, setLeadKey] = useState(`lead-demo-${new Date().toISOString().slice(0, 10)}`);

  const rooms = useMemo(
    () => (activeOrganization ? state.rooms.filter((r) => r.organizationId === activeOrganization.id) : []),
    [state.rooms, activeOrganization]
  );
  const links = useMemo(
    () => (activeOrganization ? (state.connectListings || []).filter((l) => l.organizationId === activeOrganization.id) : []),
    [state.connectListings, activeOrganization]
  );
  const queue = useMemo(
    () => (activeOrganization ? (state.connectQueue || []).filter((q) => q.event.organizationId === activeOrganization.id) : []),
    [state.connectQueue, activeOrganization]
  );
  const leads = useMemo(
    () => (activeOrganization ? (state.connectLeads || []).filter((l) => l.organizationId === activeOrganization.id) : []),
    [state.connectLeads, activeOrganization]
  );

  if (!activeOrganization) return null;

  const publishRoom = () => {
    const rm = rooms.find((r) => r.id === selectedRoomId) || rooms[0];
    if (!rm) return;
    const listing = state.listings.find((l) => l.roomId === rm.id);
    const res = NestraConnectService.publishListing({
      room: rm,
      listing,
      existingLinks: state.connectListings || [],
      existingQueue: state.connectQueue || [],
    });
    if (!res.ok) {
      notify(res.error || "Đồng bộ tin đăng thất bại.", "warning");
      return;
    }
    mutateState((prev) => ({
      ...prev,
      connectListings: res.updatedLinks,
      connectQueue: res.updatedQueue,
    }));
    notify(`Đã đẩy tin phòng ${rm.code} qua LocalMockAdapter (đã lọc bỏ dữ liệu nhạy cảm).`, "success");
  };

  const simulateLead = () => {
    const res = NestraConnectService.ingestLeadCreatedEvent({
      event: {
        eventId: `evt-${Date.now()}`,
        version: NestraConnectService.apiVersion,
        type: "LeadCreated",
        source: "NESTRA",
        organizationId: activeOrganization.id,
        occurredAt: new Date().toISOString(),
        idempotencyKey: leadKey.trim() || `lead-demo-${Date.now()}`,
        payload: {
          externalLeadId: leadKey.trim() || `ext-${Date.now()}`,
          roomId: selectedRoomId || rooms[0]?.id,
          customerName: leadName.trim() || "Khách hỏi thuê",
          phoneMasked: "0900 *** 999",
          sourceChannel: "SELF_SEARCH",
        },
      },
      existingLeads: state.connectLeads || [],
      existingQueue: state.connectQueue || [],
    });
    mutateState((prev) => ({
      ...prev,
      connectLeads: res.updatedLeads,
      connectQueue: res.updatedQueue,
    }));
    notify(
      res.duplicate
        ? "Sự kiện trùng idempotencyKey — hệ thống tự động bỏ qua (không tạo lead trùng)."
        : "Đã tiếp nhận LeadCreated mới từ NESTRA Demand (LocalMockAdapter).",
      res.duplicate ? "info" : "success"
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E2E8F0] dark:border-slate-800 pb-4">
        <div>
          <p className="text-xs font-semibold text-[#007F64] dark:text-[#00A982]">V3.0 NESTRA Connect · API v{NestraConnectService.apiVersion}</p>
          <h1 className="text-2xl font-bold text-[#102A43] dark:text-white mt-0.5">Đồng bộ NESTRA ↔ NESTRA Pro (Mock Local)</h1>
          <p className="text-xs text-[#64748B] mt-1">
            Chạy qua LocalMockAdapter — tách biệt hoàn toàn PII khách thuê, giá vốn, hợp đồng nội bộ và không gọi API bên ngoài.
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#E5F8F2] text-[#007F64] text-xs font-semibold">
          <Shield className="w-3.5 h-3.5" /> MOCK_LOCAL (An toàn)
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-5 rounded-2xl bg-white dark:bg-[#0F1B2A] border border-[#E2E8F0] dark:border-slate-800 space-y-3">
          <h2 className="text-sm font-bold flex items-center gap-2"><Send className="w-4 h-4 text-[#00A982]" /> Đẩy tin phòng sang Marketplace</h2>
          <div className="flex gap-2">
            <select
              value={selectedRoomId}
              onChange={(e) => setSelectedRoomId(e.target.value)}
              className="flex-1 px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
            >
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.code} · {formatVND(r.baseRent)} · {r.status}
                </option>
              ))}
            </select>
            <button onClick={publishRoom} className="px-4 py-2 rounded-xl bg-[#102A43] text-white text-xs font-semibold hover:bg-[#007F64]">
              Publish Listing
            </button>
          </div>
          <div className="divide-y divide-[#F1F5F9] dark:divide-slate-800 text-xs">
            {links.length === 0 ? (
              <p className="py-3 text-[#64748B]">Chưa có tin đăng nào được đồng bộ qua NESTRA Connect.</p>
            ) : (
              links.map((l) => (
                <div key={l.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-[#102A43] dark:text-white">{l.publicTitle}</p>
                    <p className="text-[11px] text-[#64748B] font-mono">{l.externalListingId} · {formatVND(l.publicPrice)}</p>
                  </div>
                  <span className="font-semibold text-[#007F64]">{l.availabilityStatus}</span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-[#0F1B2A] border border-[#E2E8F0] dark:border-slate-800 space-y-3">
          <h2 className="text-sm font-bold flex items-center gap-2"><Inbox className="w-4 h-4 text-[#00A982]" /> Giả lập nhận sự kiện LeadCreated (Idempotent)</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input value={leadName} onChange={(e) => setLeadName(e.target.value)} placeholder="Tên khách" className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs" />
            <input value={leadKey} onChange={(e) => setLeadKey(e.target.value)} placeholder="Idempotency Key" className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono" />
          </div>
          <button onClick={simulateLead} className="w-full py-2 rounded-xl bg-[#00A982] text-white text-xs font-semibold hover:bg-[#007F64]">
            Gửi sự kiện LeadCreated (nhấn 3 lần vẫn chỉ tạo 1 lead)
          </button>
          <div className="divide-y divide-[#F1F5F9] dark:divide-slate-800 text-xs">
            {leads.length === 0 ? (
              <p className="py-3 text-[#64748B]">Chưa có lead nào nhận từ Demand platform.</p>
            ) : (
              leads.slice(0, 6).map((ld) => (
                <div key={ld.id} className="py-2 flex items-center justify-between gap-2">
                  <span><strong>{ld.customerName}</strong> · <span className="font-mono text-[#64748B]">{ld.idempotencyKey}</span></span>
                  <span className="font-semibold text-[#007F64]">{ld.sourceChannel}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="p-5 rounded-2xl bg-white dark:bg-[#0F1B2A] border border-[#E2E8F0] dark:border-slate-800 space-y-3">
        <h2 className="text-sm font-bold flex items-center gap-2"><ArrowRightLeft className="w-4 h-4 text-[#00A982]" /> Outbox / Inbox / Retry Queue ({queue.length})</h2>
        <div className="divide-y divide-[#F1F5F9] dark:divide-slate-800 text-xs">
          {queue.length === 0 ? (
            <p className="py-2 text-[#64748B]">Hàng đợi sự kiện đang trống.</p>
          ) : (
            queue.slice(0, 10).map((q) => (
              <div key={q.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono font-bold mr-2">{q.direction}</span>
                  <span className="font-semibold">{q.event.type}</span>
                  <span className="text-[#64748B] ml-2 font-mono">{q.event.idempotencyKey}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`font-semibold ${q.status === "PROCESSED" ? "text-[#007F64]" : "text-amber-600"}`}>
                    {q.status} (lần {q.attempts})
                  </span>
                  {q.status !== "PROCESSED" && (
                    <button
                      onClick={() =>
                        mutateState((prev) => ({
                          ...prev,
                          connectQueue: NestraConnectService.retryQueueItem(prev.connectQueue || [], q.id),
                        }))
                      }
                      className="inline-flex items-center gap-1 px-2 py-1 rounded border text-[11px]"
                    >
                      <RefreshCw className="w-3 h-3" /> Retry
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
