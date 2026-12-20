import { useEffect, useState } from "react";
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
} from "lucide-react";
import { PortalLayout, PortalNavItem } from "@/src/components/layout/PortalLayout";
import { useApp } from "@/src/contexts/AppContext";
import { FEATURE_FLAG_META, FeatureFlagKey } from "@/src/config/featureFlags";
import { formatRelativeTimeVi, formatVND } from "@/src/utils/format";

const ADMIN_NAV: PortalNavItem[] = [
  { to: "/admin/dashboard", label: "Tổng quan hệ thống", icon: LayoutDashboard },
  { to: "/admin/verifications", label: "Kiểm duyệt xác thực", icon: ShieldCheck },
  { to: "/admin/reports-abuse", label: "Báo cáo vi phạm", icon: Flag },
  { to: "/admin/brand", label: "Nhận diện thương hiệu", icon: Palette },
  { to: "/admin/system-health", label: "Tình trạng & Flags", icon: Activity },
  { to: "/admin/audit-logs", label: "Nhật ký Audit", icon: ScrollText },
];

export function AdminPortal() {
  const { pathname } = useLocation();
  const { state, resolveVerification, resolveAbuseReport, updateBrandConfig, toggleFeatureFlag } = useApp();
  const section = pathname.replace("/admin/", "").split("/")[0] || "dashboard";

  const [brandName, setBrandName] = useState(state.brandConfig.brandName);
  const [taglineVi, setTaglineVi] = useState(state.brandConfig.brandTaglineVi);
  const [email, setEmail] = useState(state.brandConfig.supportEmail);
  const [address, setAddress] = useState(state.brandConfig.businessAddress);

  const [health, setHealth] = useState<{ mode: string; services: Record<string, string> } | null>(null);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((j) => {
        if (j?.success) setHealth(j.data);
      })
      .catch(() => null);
  }, []);

  const totalRentVolume = state.invoices.reduce((s, i) => s + i.totalAmount, 0);

  return (
    <PortalLayout portalName="Super Admin Console" sectionLabel="Quản trị" navItems={ADMIN_NAV}>
      {section === "dashboard" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: "Tổ chức / Chủ nhà", value: state.organizations.length },
              { label: "Tổng số phòng", value: state.rooms.length },
              { label: "Tin đã xác thực", value: state.listings.filter((l) => l.isVerified).length },
              { label: "Giá trị phiếu thuê (Demo)", value: formatVND(totalRentVolume, true) },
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
                      <button
                        onClick={() => resolveVerification(vr.id, "VERIFIED")}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#E5F8F2] text-[#007F64] text-xs font-semibold"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Duyệt
                      </button>
                      <button
                        onClick={() => resolveVerification(vr.id, "REJECTED")}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 text-xs font-semibold"
                      >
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
                  <button
                    onClick={() => resolveAbuseReport(rp.id)}
                    className="px-3.5 py-1.5 rounded-lg bg-[#102A43] text-white text-xs font-semibold"
                  >
                    Đánh dấu đã xử lý
                  </button>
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
            <input value={brandName} onChange={(e) => setBrandName(e.target.value)} className="w-full px-3 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
          </label>
          <label className="block">
            <span className="text-xs font-semibold block mb-1">Tagline tiếng Việt</span>
            <input value={taglineVi} onChange={(e) => setTaglineVi(e.target.value)} className="w-full px-3 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
          </label>
          <label className="block">
            <span className="text-xs font-semibold block mb-1">Email hỗ trợ</span>
            <input value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-3 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
          </label>
          <label className="block">
            <span className="text-xs font-semibold block mb-1">Địa chỉ hiển thị</span>
            <input value={address} onChange={(e) => setAddress(e.target.value)} className="w-full px-3 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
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
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            <h2 className="text-base font-semibold text-[#102A43] dark:text-white mb-4">
              Tình trạng tích hợp dịch vụ (từ /api/health)
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              {health ? (
                Object.entries(health.services).map(([k, v]) => (
                  <div key={k} className="p-3.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800">
                    <p className="font-mono font-semibold text-[#102A43] dark:text-white">{k}</p>
                    <p className={`mt-1 font-medium ${v === "connected" || v === "configured" ? "text-[#007F64]" : "text-amber-600"}`}>
                      {v}
                    </p>
                  </div>
                ))
              ) : (
                <p className="text-[#64748B]">Đang kiểm tra backend...</p>
              )}
            </div>
          </div>

          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            <h2 className="text-base font-semibold text-[#102A43] dark:text-white mb-4">Feature Flags</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {(Object.keys(FEATURE_FLAG_META) as FeatureFlagKey[]).map((flag) => {
                const enabled = state.featureFlags[flag];
                const meta = FEATURE_FLAG_META[flag];
                return (
                  <div key={flag} className="p-4 rounded-xl border border-[#E2E8F0] dark:border-slate-800 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-[#102A43] dark:text-white">{meta.label}</p>
                      <p className="text-xs text-[#64748B] mt-0.5">{meta.description}</p>
                    </div>
                    <button
                      onClick={() => toggleFeatureFlag(flag)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 ${
                        enabled ? "bg-[#E5F8F2] text-[#007F64]" : "bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                      }`}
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
                <p className="text-xs text-[#64748B]">{log.actor} ({log.role}) · Đối tượng: {log.target}</p>
              </div>
              <span className="text-xs text-[#64748B] whitespace-nowrap">{formatRelativeTimeVi(log.timestamp)}</span>
            </div>
          ))}
        </div>
      )}
    </PortalLayout>
  );
}
