import { useMemo, useState } from "react";
import {
  Camera,
  Car,
  KeyRound,
  QrCode,
  ShieldAlert,
  ShieldCheck,
  Siren,
} from "lucide-react";
import { useApp } from "@/src/contexts/AppContext";
import { SmartAccessService } from "@/src/services/SmartAccessService";
import { formatDateVN, formatVND } from "@/src/utils/format";

export function SmartAccessHubPage() {
  const { state, activeOrganization, currentAccount, mutateState, language } = useApp();
  const orgId = activeOrganization?.id || "";

  const [tab, setTab] = useState<"locks" | "cameras" | "parking" | "visitor" | "emergency">("locks");
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [camCode, setCamCode] = useState("");
  const [camLabel, setCamLabel] = useState("");
  const [visName, setVisName] = useState("");
  const [visDate, setVisDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [generatedQR, setGeneratedQR] = useState<string | null>(null);

  const devices = useMemo(
    () => (state.iotDevices || []).filter((d) => d.organizationId === orgId),
    [state.iotDevices, orgId]
  );
  const cameras = useMemo(
    () => (state.cameras || []).filter((c) => c.organizationId === orgId),
    [state.cameras, orgId]
  );
  const vehicles = useMemo(
    () => (state.vehicleRegistrations || []).filter((v) => v.organizationId === orgId),
    [state.vehicleRegistrations, orgId]
  );
  const parkingLogs = useMemo(
    () => (state.parkingLogs || []).filter((l) => l.organizationId === orgId),
    [state.parkingLogs, orgId]
  );
  const incidents = useMemo(
    () => (state.emergencyIncidents || []).filter((i) => i.organizationId === orgId),
    [state.emergencyIncidents, orgId]
  );
  const grants = useMemo(
    () => (state.accessGrants || []).filter((g) => g.organizationId === orgId),
    [state.accessGrants, orgId]
  );

  const summary = useMemo(
    () => SmartAccessService.summarizeFleet(devices, cameras, vehicles, parkingLogs),
    [devices, cameras, vehicles, parkingLogs]
  );

  const handleAddCamera = (e: React.FormEvent) => {
    e.preventDefault();
    const check = SmartAccessService.validateCameraRegistration({ cameraCode: camCode, locationLabel: camLabel });
    if (!check.ok) {
      setFeedback({ type: "err", text: check.error || "Không thể thêm camera." });
      return;
    }
    mutateState((prev) => ({
      ...prev,
      cameras: [
        {
          id: `cam-${Date.now()}`,
          organizationId: orgId,
          buildingId: state.buildings.find((b) => b.organizationId === orgId)?.id || "",
          cameraCode: camCode.trim().toUpperCase(),
          locationLabel: camLabel.trim(),
          vendor: "SIM-CAM",
          status: "DEMO",
          retentionDays: 7,
          allowedRoles: ["landlord", "org_owner", "property_manager"],
        },
        ...(prev.cameras || []),
      ],
    }));
    setCamCode("");
    setCamLabel("");
    setFeedback({ type: "ok", text: "Đã thêm camera khu vực chung (SIMULATOR)." });
  };

  const handleGenerateVisitorQR = (e: React.FormEvent) => {
    e.preventDefault();
    if (!visName.trim()) return;
    const code = SmartAccessService.generateDemoVisitorQRCode(visName.trim(), visDate);
    setGeneratedQR(code);
    setFeedback({ type: "ok", text: `Đã cấp mã QR khách thăm (DEMO): ${code}` });
  };

  return (
    <div className="space-y-6">
      <div className="p-3.5 rounded-2xl bg-[#E5F8F2] dark:bg-emerald-950/40 border border-[#00A982]/30 text-xs text-[#007F64] dark:text-emerald-300 flex items-start gap-2">
        <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
        <span>
          <strong>CHẾ ĐỘ MÔ PHỎNG (SIMULATOR ONLY):</strong> Không điều khiển khóa/camera thật · Không lưu dữ liệu sinh trắc học thô · Nghiêm cấm tự động khóa cửa vì công nợ · Camera chỉ được phép đặt tại khu vực chung.
        </span>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#102A43] dark:text-white flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-[#00A982]" />
            Smart Access, Camera Chung & Bãi Xe
          </h1>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "locks", label: `Khóa & Quyền (${summary.totalLocks})` },
            { id: "cameras", label: `Camera chung (${cameras.length})` },
            { id: "parking", label: `Bãi xe (${summary.activeVehicles})` },
            { id: "visitor", label: "QR Khách thăm" },
            { id: "emergency", label: `Sự cố (${incidents.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${
                tab === t.id
                  ? "bg-[#102A43] text-white"
                  : "bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 text-[#64748B]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <div className={`p-3 rounded-xl text-xs font-semibold ${feedback.type === "ok" ? "bg-[#E5F8F2] text-[#007F64]" : "bg-[#FFF1EE] text-[#FF6846]"}`}>
          {feedback.text}
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Thiết bị khóa (SIM)", val: summary.totalLocks },
          { label: "Camera khu vực chung", val: summary.camerasOnline },
          { label: "Xe đang gửi", val: summary.activeVehicles },
          { label: "Doanh thu phí xe/tháng", val: formatVND(summary.monthlyParkingRevenue, false, language) },
        ].map((k) => (
          <div key={k.label} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            <p className="text-xs text-[#64748B]">{k.label}</p>
            <p className="font-mono text-lg font-bold text-[#102A43] dark:text-white mt-1 tabular-nums">{k.val}</p>
          </div>
        ))}
      </div>

      {tab === "locks" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {devices.map((d) => (
              <div key={d.id} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="font-mono font-bold text-[#007F64]">{d.deviceCode}</span>
                  <span className="px-2 py-0.5 rounded bg-[#F5F7FA] dark:bg-slate-800 font-semibold">{d.status}</span>
                </div>
                <p className="font-semibold text-sm text-[#102A43] dark:text-white">{d.name}</p>
                <p className="text-[#64748B]">{d.manufacturer} · Khu vực: {d.zone}</p>
              </div>
            ))}
          </div>
          {grants.length > 0 && (
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 text-xs space-y-2">
              <p className="font-bold text-[#102A43] dark:text-white">Cấp quyền ra vào hiện tại ({grants.length})</p>
              {grants.map((g) => (
                <div key={g.id} className="flex flex-wrap items-center justify-between gap-2 py-1.5 border-b border-[#F1F5F9] dark:border-slate-800 last:border-0">
                  <span>{g.subjectType} · {g.subjectId} · {g.credentialRef} · {g.status}</span>
                  <button
                    type="button"
                    onClick={() => {
                      const activeContract = state.contracts.find((c) => c.tenantId === g.subjectId && ["ACTIVE", "CHECKED_IN"].includes(c.status));
                      const res = SmartAccessService.revokeAccessGrant({
                        grant: g,
                        reason: "CONTRACT_ENDED",
                        activeContract,
                        authorizedBy: currentAccount.name,
                      });
                      if (!res.ok) {
                        setFeedback({ type: "err", text: res.error || "Bị chặn bởi chính sách an toàn." });
                        return;
                      }
                      mutateState((prev) => ({
                        ...prev,
                        accessGrants: (prev.accessGrants || []).map((x) => (x.id === g.id ? res.updated! : x)),
                      }));
                      setFeedback({ type: "ok", text: "Đã thu hồi quyền ra vào hợp lệ." });
                    }}
                    className="px-2.5 py-1 rounded bg-[#FFF1EE] text-[#FF6846] font-semibold"
                  >
                    Thử thu hồi (kiểm tra HĐ)
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === "cameras" && (
        <div className="space-y-4">
          <form onSubmit={handleAddCamera} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 flex flex-wrap gap-2 text-xs">
            <input value={camCode} onChange={(e) => setCamCode(e.target.value)} placeholder="Mã camera (vd: CAM-LOBBY-2)" className="px-3 py-2 rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-transparent font-mono" />
            <input value={camLabel} onChange={(e) => setCamLabel(e.target.value)} placeholder="Vị trí khu vực chung (thử nhập 'phòng ngủ' để kiểm tra chặn)" className="flex-1 min-w-52 px-3 py-2 rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-transparent" />
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#00A982] text-white font-semibold">Đăng ký camera</button>
          </form>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {cameras.map((c) => (
              <div key={c.id} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 text-xs space-y-1">
                <p className="font-mono font-bold text-[#007F64] flex items-center gap-1.5"><Camera className="w-4 h-4" /> {c.cameraCode}</p>
                <p className="font-semibold text-sm text-[#102A43] dark:text-white">{c.locationLabel}</p>
                <p className="text-[#64748B]">Chỉ khu vực chung · {c.status}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "parking" && (
        <div className="space-y-4">
          <div className="overflow-x-auto rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            <table className="w-full text-xs">
              <thead className="border-b border-[#E2E8F0] dark:border-slate-800 text-[#64748B]">
                <tr>
                  <th className="text-left p-3">Biển số (che)</th>
                  <th className="text-left p-3">Loại xe</th>
                  <th className="text-left p-3">Phòng</th>
                  <th className="text-left p-3">Ô đỗ</th>
                  <th className="text-right p-3">Phí/tháng</th>
                  <th className="text-left p-3">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
                {vehicles.map((v) => (
                  <tr key={v.id}>
                    <td className="p-3 font-mono font-bold"><Car className="inline w-3.5 h-3.5 mr-1 text-[#00A982]" />{v.plateMasked}</td>
                    <td className="p-3">{v.vehicleType}</td>
                    <td className="p-3 font-mono">{v.roomId}</td>
                    <td className="p-3 font-mono">{v.parkingSlotCode}</td>
                    <td className="p-3 text-right font-mono font-bold tabular-nums">{formatVND(v.monthlyFee, false, language)}</td>
                    <td className="p-3 font-semibold text-[#007F64]">{v.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="p-4 rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/50 text-xs space-y-1.5">
            <p className="font-bold text-[#102A43] dark:text-white">Nhật ký ra/vào bãi xe gần nhất ({parkingLogs.length})</p>
            {parkingLogs.slice(0, 10).map((l) => (
              <div key={l.id} className="flex justify-between py-1 border-b border-[#E2E8F0] dark:border-slate-700 last:border-0">
                <span className="font-mono">{l.plateMasked} · {l.direction} · {l.note || l.buildingId}</span>
                <span className="text-[#64748B]">{formatDateVN(l.timestamp)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "visitor" && (
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 max-w-md space-y-4">
          <h2 className="text-sm font-bold text-[#102A43] dark:text-white flex items-center gap-2"><QrCode className="w-4 h-4 text-[#00A982]" /> Cấp mã QR khách thăm có hạn (DEMO)</h2>
          <form onSubmit={handleGenerateVisitorQR} className="space-y-2.5 text-xs">
            <input value={visName} onChange={(e) => setVisName(e.target.value)} placeholder="Họ tên khách đến thăm*" className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent" />
            <input type="date" value={visDate} onChange={(e) => setVisDate(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent" />
            <button type="submit" className="w-full py-2.5 rounded-xl bg-[#00A982] text-white font-semibold">Tạo mã QR demo</button>
          </form>
          {generatedQR && (
            <div className="p-4 rounded-xl bg-[#E5F8F2] text-center space-y-1">
              <p className="text-[11px] text-[#007F64]">Mã QR tạm thời (mô phỏng)</p>
              <p className="font-mono text-sm font-bold text-[#102A43] break-all">{generatedQR}</p>
            </div>
          )}
        </div>
      )}

      {tab === "emergency" && (
        <div className="space-y-3">
          {incidents.map((inc) => (
            <div key={inc.id} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#FF6846]/40 text-xs flex items-start gap-3">
              {inc.severity === "CRITICAL" ? <Siren className="w-5 h-5 text-[#FF6846] shrink-0" /> : <ShieldAlert className="w-5 h-5 text-amber-500 shrink-0" />}
              <div className="space-y-1">
                <p className="font-bold text-sm text-[#102A43] dark:text-white">{inc.title}</p>
                <p className="text-[#64748B]">Loại: {inc.category} · Mức độ: <strong>{inc.severity}</strong> · Trạng thái: <strong>{inc.status}</strong></p>
                <p className="text-[#64748B]">Ghi nhận: {formatDateVN(inc.createdAt)}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
