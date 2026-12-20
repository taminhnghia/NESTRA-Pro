import { useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  ShieldCheck,
  Flag,
  Palette,
  Activity,
  ScrollText,
  CheckCircle2,
  XCircle,
  Database,
  Lock,
  Layers,
  Download,
} from "lucide-react";
import { PortalLayout, PortalNavItem } from "@/src/components/layout/PortalLayout";
import { useApp } from "@/src/contexts/AppContext";
import { FEATURE_FLAG_META, FeatureFlagKey } from "@/src/config/featureFlags";
import { DataQualityService } from "@/src/services/DataQualityService";
import {
  ALL_PERMISSION_ACTIONS,
  ALL_ROLES,
  PERMISSION_MATRIX,
  ROLE_LABELS_VI,
} from "@/src/services/PermissionService";
import { IndexedDBRepository } from "@/src/repositories/indexeddb/IndexedDBRepository";
import { formatRelativeTimeVi, formatVND } from "@/src/utils/format";
import { TRANSLATIONS } from "@/src/i18n/translations";

const ADMIN_NAV: PortalNavItem[] = [
  { to: "/admin/dashboard", label: "Tổng quan hệ thống", icon: LayoutDashboard },
  { to: "/admin/data-quality", label: "Chất lượng dữ liệu", icon: Database },
  { to: "/admin/permissions", label: "Ma trận phân quyền", icon: Lock },
  { to: "/admin/master-data", label: "Master Data", icon: Layers },
  { to: "/admin/verifications", label: "Kiểm duyệt xác thực", icon: ShieldCheck },
  { to: "/admin/reports-abuse", label: "Báo cáo vi phạm", icon: Flag },
  { to: "/admin/brand", label: "Nhận diện thương hiệu", icon: Palette },
  { to: "/admin/system-health", label: "Tình trạng & Sao lưu", icon: Activity },
  { to: "/admin/audit-logs", label: "Nhật ký Audit", icon: ScrollText },
];

export function AdminPortal() {
  const { pathname } = useLocation();
  const {
    state,
    language,
    resolveVerification,
    resolveAbuseReport,
    updateBrandConfig,
    toggleFeatureFlag,
    upsertMasterDataItem,
    toggleMasterDataStatus,
    exportDemoDataJson,
    importDemoDataJson,
    resetDemoData,
    notify,
  } = useApp();
  const t = TRANSLATIONS[language];
  const localizedAdminNav = useMemo(
    () => ADMIN_NAV.map((item) => ({ ...item, label: t.adminNav[item.to] || item.label })),
    [t]
  );
  const section = pathname.replace("/admin/", "").split("/")[0] || "dashboard";

  const [brandName, setBrandName] = useState(state.brandConfig.brandName);
  const [taglineVi, setTaglineVi] = useState(state.brandConfig.brandTaglineVi);
  const [email, setEmail] = useState(state.brandConfig.supportEmail);
  const [address, setAddress] = useState(state.brandConfig.businessAddress);

  const [health, setHealth] = useState<{ mode: string; services: Record<string, string> } | null>(null);
  const [dqFilter, setDqFilter] = useState<string>("ALL");

  // Master Data form
  const [mdGroup, setMdGroup] = useState("Loại bất động sản");
  const [mdCode, setMdCode] = useState("");
  const [mdNameVi, setMdNameVi] = useState("");
  const [mdNameEn, setMdNameEn] = useState("");
  const [mdSearch, setMdSearch] = useState("");

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((j) => {
        if (j?.success) setHealth(j.data);
      })
      .catch(() => null);
  }, []);

  const totalRentVolume = state.invoices
    .filter((i) => i.status !== "CANCELLED")
    .reduce((s, i) => s + i.totalAmount, 0);

  const dqIssues = useMemo(() => DataQualityService.scan(state), [state]);
  const filteredIssues = dqFilter === "ALL" ? dqIssues : dqIssues.filter((i) => i.severity === dqFilter);

  const masterItems = (state.masterDataItems || []).filter((m) => {
    if (!mdSearch.trim()) return true;
    const q = mdSearch.toLowerCase();
    return m.code.toLowerCase().includes(q) || m.nameVi.toLowerCase().includes(q) || m.group.toLowerCase().includes(q);
  });

  const handleDownloadBackup = () => {
    const json = exportDemoDataJson();
    const blob = new Blob([json], { type: "application/json;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `nestra-pro-backup-v1.1-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify("Đã tải xuống bản sao lưu JSON.");
  };

  return (
    <PortalLayout portalName={t.portal.adminPortalName} sectionLabel={t.portal.adminSection} navItems={localizedAdminNav}>
      {section === "dashboard" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: language === "en" ? "Organizations / Hosts" : "Tổ chức / Chủ nhà", value: state.organizations.length },
              { label: language === "en" ? "Total rooms" : "Tổng số phòng", value: state.rooms.length },
              { label: language === "en" ? "Verified listings" : "Tin đã xác thực", value: state.listings.filter((l) => l.isVerified).length },
              { label: language === "en" ? "Invoice volume (excl. cancelled)" : "Giá trị phiếu thuê (trừ hủy)", value: formatVND(totalRentVolume, true, language) },
              { label: language === "en" ? "Data quality issues" : "Vấn đề Data Quality", value: dqIssues.length },
              { label: language === "en" ? "Contracts" : "Hợp đồng", value: state.contracts.length },
              { label: language === "en" ? "Tenants" : "Khách thuê", value: state.tenants.length },
              { label: "Phiên bản schema", value: state.schemaVersion || "1.1.0" },
            ].map((k) => (
              <div key={k.label} className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
                <p className="text-xs text-[#64748B]">{k.label}</p>
                <p className="font-mono text-2xl font-bold text-[#102A43] dark:text-white mt-2 tabular-nums">{k.value}</p>
              </div>
            ))}
          </div>

          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            <h2 className="text-base font-semibold text-[#102A43] dark:text-white mb-4">Danh sách tổ chức trên nền tảng</h2>
            <div className="divide-y divide-[#F1F5F9] dark:divide-slate-800 text-sm">
              {state.organizations.map((o) => (
                <div key={o.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-[#102A43] dark:text-white">{o.name}</p>
                    <p className="text-xs text-[#64748B]">{o.city} · {o.emailPublic} · Gói: {state.activePlanByOrg[o.id] || o.planId}</p>
                  </div>
                  <span className="text-xs font-semibold text-[#007F64]">
                    {o.verified ? "Đã xác minh" : "Chờ duyệt"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* DATA QUALITY CENTER */}
      {section === "data-quality" && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[#102A43] dark:text-white">Data Quality Center (12 quy tắc quét toàn vẹn)</h2>
              <p className="text-xs text-[#64748B]">Hệ thống tự phát hiện mâu thuẫn dữ liệu và tuyệt đối không tự ý sửa số liệu tài chính.</p>
            </div>
            <div className="flex gap-2">
              {["ALL", "CRITICAL", "HIGH", "MEDIUM", "LOW"].map((sev) => (
                <button
                  key={sev}
                  onClick={() => setDqFilter(sev)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${dqFilter === sev ? "bg-[#102A43] text-white" : "border border-[#E2E8F0] dark:border-slate-700"}`}
                >
                  {sev}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            {filteredIssues.length === 0 ? (
              <div className="p-8 rounded-2xl bg-[#E5F8F2]/60 dark:bg-emerald-950/20 border border-emerald-200 text-sm text-[#007F64] font-semibold">
                Không phát hiện lỗi toàn vẹn dữ liệu ở mức lọc hiện tại.
              </div>
            ) : (
              filteredIssues.map((iss) => (
                <div key={iss.id} className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${iss.severity === "CRITICAL" ? "bg-rose-100 text-rose-700" : iss.severity === "HIGH" ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-700"}`}>
                        {iss.severity}
                      </span>
                      <p className="font-semibold text-sm">{iss.title}</p>
                    </div>
                    <span className="font-mono text-xs text-[#64748B]">{iss.code}</span>
                  </div>
                  <p className="text-xs text-[#64748B]">{iss.description}</p>
                  <p className="text-xs"><strong>Gợi ý xử lý:</strong> {iss.suggestedAction}</p>
                  <p className="text-[11px] font-mono text-[#64748B]">Đối tượng: {iss.affectedIds.slice(0, 8).join(", ")}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* PERMISSION MATRIX */}
      {section === "permissions" && (
        <div className="space-y-4">
          <p className="text-sm text-[#64748B]">
            Ma trận phân quyền RBAC chuẩn hóa cho <strong>{ALL_ROLES.length} vai trò</strong> × <strong>{ALL_PERMISSION_ACTIONS.length} hành động</strong>.
          </p>
          <div className="overflow-x-auto rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            <table className="w-full text-xs">
              <thead className="border-b border-[#E2E8F0] dark:border-slate-800 bg-[#F5F7FA] dark:bg-slate-800">
                <tr>
                  <th className="text-left p-3 sticky left-0 bg-[#F5F7FA] dark:bg-slate-800">Vai trò</th>
                  {ALL_PERMISSION_ACTIONS.map((a) => (
                    <th key={a} className="p-2 text-center font-mono whitespace-nowrap">{a.replace(/_/g, " ")}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
                {ALL_ROLES.map((role) => (
                  <tr key={role}>
                    <td className="p-3 font-semibold sticky left-0 bg-white dark:bg-slate-900 whitespace-nowrap">{ROLE_LABELS_VI[role]}</td>
                    {ALL_PERMISSION_ACTIONS.map((action) => {
                      const has = PERMISSION_MATRIX[role].includes(action);
                      return (
                        <td key={action} className="p-2 text-center">
                          <span className={has ? "text-[#007F64] font-bold" : "text-slate-300 dark:text-slate-700"}>{has ? "✓" : "—"}</span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MASTER DATA CRUD */}
      {section === "master-data" && (
        <div className="space-y-5">
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 grid grid-cols-1 sm:grid-cols-5 gap-2.5 items-end">
            <input value={mdGroup} onChange={(e) => setMdGroup(e.target.value)} placeholder="Nhóm danh mục" className="px-3 py-2 rounded-xl border text-xs bg-white dark:bg-slate-800" />
            <input value={mdCode} onChange={(e) => setMdCode(e.target.value)} placeholder="Mã (vd: DUPLEX)" className="px-3 py-2 rounded-xl border text-xs font-mono bg-white dark:bg-slate-800" />
            <input value={mdNameVi} onChange={(e) => setMdNameVi(e.target.value)} placeholder="Tên tiếng Việt" className="px-3 py-2 rounded-xl border text-xs bg-white dark:bg-slate-800" />
            <input value={mdNameEn} onChange={(e) => setMdNameEn(e.target.value)} placeholder="Tên tiếng Anh" className="px-3 py-2 rounded-xl border text-xs bg-white dark:bg-slate-800" />
            <button
              onClick={() => {
                if (!mdCode.trim() || !mdNameVi.trim()) return;
                upsertMasterDataItem({
                  group: mdGroup.trim(),
                  code: mdCode.trim().toUpperCase(),
                  nameVi: mdNameVi.trim(),
                  nameEn: mdNameEn.trim() || mdNameVi.trim(),
                  description: "",
                  status: "ACTIVE",
                  sortOrder: 99,
                  effectiveDate: new Date().toISOString().slice(0, 10),
                });
                setMdCode("");
                setMdNameVi("");
                setMdNameEn("");
              }}
              className="py-2 px-4 rounded-xl bg-[#102A43] text-white text-xs font-semibold"
            >
              Thêm danh mục
            </button>
          </div>
          <input value={mdSearch} onChange={(e) => setMdSearch(e.target.value)} placeholder="Tìm kiếm Master Data..." className="w-full sm:w-80 px-3 py-2 rounded-xl border text-xs bg-white dark:bg-slate-800" />
          <div className="overflow-x-auto rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            <table className="w-full text-xs">
              <thead className="border-b text-[#64748B]">
                <tr>
                  <th className="text-left p-3">Nhóm</th>
                  <th className="text-left p-3">Mã</th>
                  <th className="text-left p-3">Tên VI</th>
                  <th className="text-left p-3">Tên EN</th>
                  <th className="text-right p-3">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
                {masterItems.map((m) => (
                  <tr key={m.id}>
                    <td className="p-3">{m.group}</td>
                    <td className="p-3 font-mono font-bold">{m.code}</td>
                    <td className="p-3">{m.nameVi}</td>
                    <td className="p-3 text-[#64748B]">{m.nameEn}</td>
                    <td className="p-3 text-right">
                      <button
                        onClick={() => toggleMasterDataStatus(m.id)}
                        className={`px-2.5 py-1 rounded font-semibold ${m.status === "ACTIVE" ? "bg-[#E5F8F2] text-[#007F64]" : "bg-slate-100 text-slate-600"}`}
                      >
                        {m.status}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {section === "verifications" && (
        <div className="space-y-4">
          <p className="text-sm text-[#64748B]">Phê duyệt xác thực sẽ tự động gắn huy hiệu Xác thực cho tin đăng tương ứng trên Marketplace.</p>
          <div className="divide-y divide-[#E2E8F0] dark:divide-slate-800 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            {state.verificationRequests.map((vr) => (
              <div key={vr.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="font-semibold text-sm text-[#102A43] dark:text-white">{vr.title}</p>
                  <p className="text-xs text-[#64748B] mt-0.5">{vr.type} · Gửi ngày {vr.submittedAt}</p>
                </div>
                <div className="flex items-center gap-2">
                  {vr.status === "PENDING" ? (
                    <>
                      <button onClick={() => resolveVerification(vr.id, "VERIFIED")} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#E5F8F2] text-[#007F64] text-xs font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Duyệt
                      </button>
                      <button onClick={() => resolveVerification(vr.id, "REJECTED")} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 text-xs font-semibold">
                        <XCircle className="w-3.5 h-3.5" /> Từ chối
                      </button>
                    </>
                  ) : (
                    <span className={`text-xs font-semibold ${vr.status === "VERIFIED" ? "text-[#007F64]" : "text-rose-600"}`}>
                      {vr.status === "VERIFIED" ? "Đã phê duyệt" : "Đã từ chối"}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {section === "reports-abuse" && (
        <div className="divide-y divide-[#E2E8F0] dark:divide-slate-800 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
          {state.abuseReports.length === 0 ? (
            <p className="p-6 text-sm text-[#64748B]">Không có báo cáo vi phạm nào.</p>
          ) : (
            state.abuseReports.map((rp) => (
              <div key={rp.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-sm">{rp.reason}</p>
                  <p className="text-xs text-[#64748B] mt-0.5">Mã tin: {rp.listingId} · {rp.detail || "Không có mô tả thêm"}</p>
                </div>
                {rp.status === "OPEN" ? (
                  <button onClick={() => resolveAbuseReport(rp.id)} className="px-3.5 py-1.5 rounded-lg bg-[#102A43] text-white text-xs font-semibold">Đánh dấu đã xử lý</button>
                ) : (
                  <span className="text-xs font-semibold text-[#007F64]">Đã xử lý</span>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {section === "brand" && (
        <div className="max-w-2xl p-6 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-4">
          <h2 className="text-lg font-bold text-[#102A43] dark:text-white">Cấu hình nhận diện thương hiệu tập trung</h2>
          <p className="text-xs text-[#64748B]">Thay đổi ở đây được áp dụng ngay cho Header, Footer và Logo trên toàn ứng dụng.</p>
          <label className="block">
            <span className="text-xs font-semibold block mb-1">Tên thương hiệu</span>
            <input value={brandName} onChange={(e) => setBrandName(e.target.value)} className="w-full px-3 py-2.5 rounded-xl border bg-white dark:bg-slate-800 text-sm" />
          </label>
          <label className="block">
            <span className="text-xs font-semibold block mb-1">Tagline tiếng Việt</span>
            <input value={taglineVi} onChange={(e) => setTaglineVi(e.target.value)} className="w-full px-3 py-2.5 rounded-xl border bg-white dark:bg-slate-800 text-sm" />
          </label>
          <label className="block">
            <span className="text-xs font-semibold block mb-1">Email hỗ trợ</span>
            <input value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-3 py-2.5 rounded-xl border bg-white dark:bg-slate-800 text-sm" />
          </label>
          <label className="block">
            <span className="text-xs font-semibold block mb-1">Địa chỉ hiển thị</span>
            <input value={address} onChange={(e) => setAddress(e.target.value)} className="w-full px-3 py-2.5 rounded-xl border bg-white dark:bg-slate-800 text-sm" />
          </label>
          <button
            onClick={() => updateBrandConfig({ brandName, brandTaglineVi: taglineVi, supportEmail: email, businessAddress: address })}
            className="px-5 py-2.5 rounded-xl bg-[#00A982] text-white text-sm font-semibold hover:bg-[#007F64]"
          >
            Lưu nhận diện thương hiệu
          </button>
        </div>
      )}

      {section === "system-health" && (
        <div className="space-y-6">
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-4">
            <h2 className="text-base font-semibold">Quản lý dữ liệu Demo & Sao lưu (IndexedDB + LocalStorage Migration)</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-slate-800">
                <p className="text-[#64748B]">Schema Version</p>
                <p className="font-mono font-bold mt-1">{state.schemaVersion || "1.1.0"}</p>
              </div>
              <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-slate-800">
                <p className="text-[#64748B]">Seed Version</p>
                <p className="font-mono font-bold mt-1">{state.seedVersion || "1.1.0"}</p>
              </div>
              <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-slate-800">
                <p className="text-[#64748B]">Dung lượng cục bộ</p>
                <p className="font-mono font-bold mt-1">{IndexedDBRepository.estimateStorageUsageKB()} KB</p>
              </div>
              <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-slate-800">
                <p className="text-[#64748B]">Revision / Lưu cuối</p>
                <p className="font-mono font-bold mt-1">r{state.revision ?? 1} · {state.lastPersistedAt ? formatRelativeTimeVi(state.lastPersistedAt) : "—"}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              <button onClick={handleDownloadBackup} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#102A43] text-white text-xs font-semibold">
                <Download className="w-4 h-4" /> Xuất JSON Backup
              </button>
              <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#00A982] text-[#007F64] text-xs font-semibold cursor-pointer">
                Import JSON Backup
                <input
                  type="file"
                  accept="application/json"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    file.text().then((txt) => importDemoDataJson(txt));
                  }}
                />
              </label>
              <button onClick={resetDemoData} className="px-4 py-2 rounded-xl border border-rose-300 text-rose-600 text-xs font-semibold">
                Khôi phục dữ liệu mẫu V1.1
              </button>
            </div>
          </div>

          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            <h2 className="text-base font-semibold mb-4">Integration Center (từ /api/health)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              {health ? (
                Object.entries(health.services).map(([k, v]) => (
                  <div key={k} className="p-3.5 rounded-xl border bg-[#F5F7FA] dark:bg-slate-800">
                    <p className="font-mono font-semibold">{k}</p>
                    <p className={`mt-1 font-medium ${v === "connected" || v === "configured" ? "text-[#007F64]" : "text-amber-600"}`}>{v}</p>
                  </div>
                ))
              ) : (
                <p className="text-[#64748B]">Đang kiểm tra backend...</p>
              )}
            </div>
          </div>

          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            <h2 className="text-base font-semibold mb-4">Feature Flags</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {(Object.keys(FEATURE_FLAG_META) as FeatureFlagKey[]).map((flag) => {
                const enabled = state.featureFlags[flag];
                const meta = FEATURE_FLAG_META[flag];
                return (
                  <div key={flag} className="p-4 rounded-xl border flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold">{meta.label}</p>
                      <p className="text-xs text-[#64748B] mt-0.5">{meta.description}</p>
                    </div>
                    <button
                      onClick={() => toggleFeatureFlag(flag)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 ${enabled ? "bg-[#E5F8F2] text-[#007F64]" : "bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400"}`}
                    >
                      {enabled ? "BẬT" : "TẮT"}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {section === "audit-logs" && (
        <div className="divide-y divide-[#E2E8F0] dark:divide-slate-800 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
          {state.auditLogs.map((log) => (
            <div key={log.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm">
              <div>
                <p className="font-semibold text-[#102A43] dark:text-white">{log.action}</p>
                <p className="text-xs text-[#64748B]">
                  {log.actor} ({log.role}) · Đối tượng: {log.target}
                  {log.organizationId ? ` · Org: ${log.organizationId}` : ""}
                  {log.reason ? ` · Lý do: ${log.reason}` : ""}
                </p>
              </div>
              <span className="text-xs text-[#64748B] whitespace-nowrap">{formatRelativeTimeVi(log.timestamp)}</span>
            </div>
          ))}
        </div>
      )}
    </PortalLayout>
  );
}
