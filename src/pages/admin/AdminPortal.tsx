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
  Languages,
  Sparkles,
  RotateCcw,
  Settings2,
  ExternalLink,
} from "lucide-react";
import { PortalLayout, PortalNavItem } from "@/src/components/layout/PortalLayout";
import { useApp } from "@/src/contexts/AppContext";
import { FEATURE_FLAG_META, FeatureFlagKey } from "@/src/config/featureFlags";
import { APP_SCHEMA_VERSION, APP_SEED_VERSION, APP_VERSION } from "@/shared/appMeta";
import {
  SERVICE_SETUP_CATALOG,
  resolveServiceSetupStatus,
  type ServiceSetupStatus,
} from "@/src/services/ServiceSetupRegistry";
import { DataQualityService } from "@/src/services/DataQualityService";
import { FeatureEntitlementService } from "@/src/services/V2PlatformServices";
import {
  ALL_PERMISSION_ACTIONS,
  ALL_ROLES,
  PERMISSION_MATRIX,
} from "@/src/services/PermissionService";
import { IndexedDBRepository } from "@/src/repositories/indexeddb/IndexedDBRepository";
import { formatDateVN, formatRelativeTimeVi, formatVND } from "@/src/utils/format";
import { TRANSLATIONS } from "@/src/i18n/translations";
import {
  ADMIN_UI,
  autoNormalizePair,
  buildAdminGlossaryEntries,
  DATA_QUALITY_I18N,
  DQ_SEVERITY_LABELS,
  FEATURE_FLAG_I18N,
  getAuditActionLabel,
  getPermissionActionLabel,
  getRoleLabel,
  hasMixedLanguage,
  HEALTH_KEY_LABELS,
  HEALTH_SERVICE_LABELS,
  loadTranslationOverrides,
  localizeAuditRole,
  MASTER_DATA_GROUP_EN,
  saveTranslationOverrides,
  TranslationOverrides,
  VERIFICATION_TYPE_LABELS,
} from "@/src/i18n/adminTranslations";

const ADMIN_NAV: PortalNavItem[] = [
  { to: "/admin/dashboard", label: "Tổng quan hệ thống", icon: LayoutDashboard },
  { to: "/admin/data-quality", label: "Chất lượng dữ liệu", icon: Database },
  { to: "/admin/permissions", label: "Ma trận phân quyền", icon: Lock },
  { to: "/admin/master-data", label: "Dữ liệu danh mục", icon: Layers },
  { to: "/admin/verifications", label: "Kiểm duyệt xác thực", icon: ShieldCheck },
  { to: "/admin/reports-abuse", label: "Báo cáo vi phạm", icon: Flag },
  { to: "/admin/brand", label: "Nhận diện thương hiệu", icon: Palette },
  { to: "/admin/translations", label: "Quản lý ngôn ngữ", icon: Languages },
  { to: "/admin/service-setup", label: "Thiết lập dịch vụ", icon: Settings2 },
  { to: "/admin/system-health", label: "Tình trạng & Sao lưu", icon: Activity },
  { to: "/admin/audit-logs", label: "Nhật ký kiểm toán", icon: ScrollText },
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
  const ui = ADMIN_UI[language];

  const localizedAdminNav = useMemo(
    () => ADMIN_NAV.map((item) => ({ ...item, label: t.adminNav[item.to] || item.label })),
    [t]
  );
  const section = pathname.replace("/admin/", "").split("/")[0] || "dashboard";

  const [brandName, setBrandName] = useState(state.brandConfig.brandName);
  const [taglineVi, setTaglineVi] = useState(state.brandConfig.brandTaglineVi);
  const [taglineEn, setTaglineEn] = useState(state.brandConfig.brandTaglineEn);
  const [email, setEmail] = useState(state.brandConfig.supportEmail);
  const [address, setAddress] = useState(state.brandConfig.businessAddress);

  const [health, setHealth] = useState<{ mode: string; services: Record<string, string> } | null>(null);
  const [healthCheckedAt, setHealthCheckedAt] = useState<string>("");
  const [dqFilter, setDqFilter] = useState<string>("ALL");

  // Master Data form
  const [mdGroup, setMdGroup] = useState(language === "en" ? "Property Type" : "Loại bất động sản");
  const [mdCode, setMdCode] = useState("");
  const [mdNameVi, setMdNameVi] = useState("");
  const [mdNameEn, setMdNameEn] = useState("");
  const [mdSearch, setMdSearch] = useState("");

  // Translation Center state
  const [overrides, setOverrides] = useState<TranslationOverrides>(() => loadTranslationOverrides());
  const [transSearch, setTransSearch] = useState("");
  const [transFilter, setTransFilter] = useState<"ALL" | "MIXED" | "CUSTOM">("ALL");
  const [setupFilter, setSetupFilter] = useState<"ALL" | "REQUIRED_FOR_PROD" | "OPTIONAL">("ALL");

  useEffect(() => {
    setMdGroup((prev) => {
      if (language === "en" && prev === "Loại bất động sản") return "Property Type";
      if (language === "vi" && prev === "Property Type") return "Loại bất động sản";
      return prev;
    });
  }, [language]);

  const refreshHealthCheck = () => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((j) => {
        if (j?.success) {
          setHealth(j.data);
          setHealthCheckedAt(j.data?.timestamp || new Date().toISOString());
        }
      })
      .catch(() => null);
  };

  useEffect(() => {
    refreshHealthCheck();
  }, []);

  const resolveOverride = (key: string, fallback: string): string => {
    const custom = overrides[key]?.[language];
    return custom && custom.trim() ? custom : fallback;
  };

  const baseGlossary = useMemo(() => buildAdminGlossaryEntries(), []);
  const effectiveGlossary = useMemo(
    () =>
      baseGlossary.map((entry) => {
        const ov = overrides[entry.key];
        const vi = ov?.vi?.trim() ? ov.vi : entry.vi;
        const en = ov?.en?.trim() ? ov.en : entry.en;
        const isMixed = hasMixedLanguage(vi, en);
        const isCustom = Boolean(ov?.vi?.trim() || ov?.en?.trim());
        return { ...entry, vi, en, isMixed, isCustom };
      }),
    [baseGlossary, overrides]
  );

  const mixedCount = useMemo(
    () => effectiveGlossary.filter((e) => e.isMixed).length,
    [effectiveGlossary]
  );
  const customCount = useMemo(
    () => effectiveGlossary.filter((e) => e.isCustom).length,
    [effectiveGlossary]
  );

  const filteredGlossary = useMemo(() => {
    const q = transSearch.trim().toLowerCase();
    return effectiveGlossary.filter((e) => {
      if (transFilter === "MIXED" && !e.isMixed) return false;
      if (transFilter === "CUSTOM" && !e.isCustom) return false;
      if (!q) return true;
      return (
        e.key.toLowerCase().includes(q) ||
        e.vi.toLowerCase().includes(q) ||
        e.en.toLowerCase().includes(q)
      );
    });
  }, [effectiveGlossary, transSearch, transFilter]);

  const handleUpdateOverride = (key: string, langField: "vi" | "en", value: string) => {
    setOverrides((prev) => {
      const next: TranslationOverrides = {
        ...prev,
        [key]: { ...prev[key], [langField]: value },
      };
      saveTranslationOverrides(next);
      return next;
    });
  };

  const handleAutoNormalize = () => {
    let fixedCount = 0;
    const next: TranslationOverrides = { ...overrides };
    for (const entry of effectiveGlossary) {
      const normalized = autoNormalizePair(entry);
      if (normalized.changed) {
        next[entry.key] = { vi: normalized.vi, en: normalized.en };
        fixedCount += 1;
      }
    }
    setOverrides(next);
    saveTranslationOverrides(next);
    notify(ui.transAutoSyncToast(fixedCount));
  };

  const handleResetGlossary = () => {
    setOverrides({});
    saveTranslationOverrides({});
    notify(ui.transResetToast);
  };

  const totalRentVolume = state.invoices
    .filter((i) => i.status !== "CANCELLED")
    .reduce((s, i) => s + i.totalAmount, 0);

  const dqIssues = useMemo(() => DataQualityService.scan(state), [state]);
  const filteredIssues = dqFilter === "ALL" ? dqIssues : dqIssues.filter((i) => i.severity === dqFilter);
  const dqRuleCount = Object.keys(DATA_QUALITY_I18N).length;

  const masterItems = (state.masterDataItems || []).filter((m) => {
    if (!mdSearch.trim()) return true;
    const q = mdSearch.toLowerCase();
    return (
      m.code.toLowerCase().includes(q) ||
      m.nameVi.toLowerCase().includes(q) ||
      m.nameEn.toLowerCase().includes(q) ||
      m.group.toLowerCase().includes(q)
    );
  });

  const handleDownloadBackup = () => {
    const json = exportDemoDataJson();
    const blob = new Blob([json], { type: "application/json;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `nestra-pro-backup-v${APP_VERSION}-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify(ui.healthExportToast);
  };

  const localizeMasterGroup = (group: string) => {
    if (language === "en") return MASTER_DATA_GROUP_EN[group] || group;
    const reverseMatch = Object.entries(MASTER_DATA_GROUP_EN).find(([, en]) => en === group);
    return reverseMatch ? reverseMatch[0] : group;
  };

  const localizeVerificationType = (type: string) =>
    VERIFICATION_TYPE_LABELS[type]?.[language] ?? type;

  const localizeHealthKey = (key: string) =>
    HEALTH_KEY_LABELS[key]?.[language] ?? key;

  const localizeHealthStatus = (status: string) =>
    HEALTH_SERVICE_LABELS[status]?.[language] ?? status;

  return (
    <PortalLayout
      portalName={t.portal.adminPortalName}
      sectionLabel={t.portal.adminSection}
      navItems={localizedAdminNav}
    >
      {section === "dashboard" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: ui.kpiOrgs, value: state.organizations.length },
              { label: ui.kpiRooms, value: state.rooms.length },
              { label: ui.kpiVerified, value: state.listings.filter((l) => l.isVerified).length },
              { label: ui.kpiVolume, value: formatVND(totalRentVolume, true, language) },
              { label: ui.kpiDQ, value: dqIssues.length },
              { label: ui.kpiContracts, value: state.contracts.length },
              { label: ui.kpiTenants, value: state.tenants.length },
              { label: ui.kpiSchema, value: state.schemaVersion || APP_SCHEMA_VERSION },
            ].map((k) => (
              <div
                key={k.label}
                className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800"
              >
                <p className="text-xs text-[#64748B]">{k.label}</p>
                <p className="font-mono text-2xl font-bold text-[#102A43] dark:text-white mt-2 tabular-nums">
                  {k.value}
                </p>
              </div>
            ))}
          </div>

          {/* V2.0 Phase 8 — Live SaaS KPIs (strictly derived from real subscription & platform revenue state) */}
          {(() => {
            const saasKpi = FeatureEntitlementService.computeSaaSKPIs(
              state.subscriptions || [],
              state.organizations.length
            );
            const platformRevenueTotal = (state.platformRevenues || []).reduce((s, r) => s + r.amount, 0);
            return (
              <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-[#102A43] dark:text-white">
                    {language === "en"
                      ? "Live SaaS Metrics (Separate from Tenant Rent)"
                      : "Chỉ số SaaS thực tế (Tách biệt doanh thu thuê phòng)"}
                  </h2>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[#E5F8F2] text-[#007F64]">
                    {language === "en" ? "Computed Live" : "Tính từ state thực"}
                  </span>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-slate-800"><span className="text-[#64748B] block">MRR</span><span className="font-mono font-bold text-sm text-[#007F64]">{formatVND(saasKpi.mrr, true, language)}</span></div>
                  <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-slate-800"><span className="text-[#64748B] block">ARR</span><span className="font-mono font-bold text-sm">{formatVND(saasKpi.arr, true, language)}</span></div>
                  <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-slate-800"><span className="text-[#64748B] block">ARPU</span><span className="font-mono font-bold text-sm">{formatVND(saasKpi.arpu, true, language)}</span></div>
                  <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-slate-800"><span className="text-[#64748B] block">Churn</span><span className="font-mono font-bold text-sm">{saasKpi.churnRatePercent}%</span></div>
                  <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-slate-800"><span className="text-[#64748B] block">{language === "en" ? "Conversion" : "Chuyển đổi"}</span><span className="font-mono font-bold text-sm text-[#007F64]">{saasKpi.conversionRatePercent}%</span></div>
                  <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-slate-800"><span className="text-[#64748B] block">{language === "en" ? "Platform Rev" : "DT Nền tảng"}</span><span className="font-mono font-bold text-sm text-[#007F64]">{formatVND(platformRevenueTotal, true, language)}</span></div>
                </div>
              </div>
            );
          })()}

          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            <h2 className="text-base font-semibold text-[#102A43] dark:text-white mb-4">
              {ui.orgListTitle}
            </h2>
            <div className="divide-y divide-[#F1F5F9] dark:divide-slate-800 text-sm">
              {state.organizations.map((o) => (
                <div key={o.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-[#102A43] dark:text-white">{o.name}</p>
                    <p className="text-xs text-[#64748B]">
                      {o.city} · {o.emailPublic} · {ui.orgPlanPrefix}: {state.activePlanByOrg[o.id] || o.planId}
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-[#007F64]">
                    {o.verified ? ui.orgVerified : ui.orgPending}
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
              <h2 className="text-lg font-bold text-[#102A43] dark:text-white">
                {ui.dqTitle(dqRuleCount)}
              </h2>
              <p className="text-xs text-[#64748B]">{ui.dqSubtitle}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {["ALL", "CRITICAL", "HIGH", "MEDIUM", "LOW"].map((sev) => (
                <button
                  key={sev}
                  onClick={() => setDqFilter(sev)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                    dqFilter === sev
                      ? "bg-[#102A43] text-white"
                      : "border border-[#E2E8F0] dark:border-slate-700"
                  }`}
                >
                  {DQ_SEVERITY_LABELS[sev]?.[language] ?? sev}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            {filteredIssues.length === 0 ? (
              <div className="p-8 rounded-2xl bg-[#E5F8F2]/60 dark:bg-emerald-950/20 border border-emerald-200 text-sm text-[#007F64] font-semibold">
                {ui.dqEmpty}
              </div>
            ) : (
              filteredIssues.map((iss) => {
                const dict = DATA_QUALITY_I18N[iss.code];
                const title = resolveOverride(
                  `dq.${iss.code}`,
                  dict ? dict.title[language] : iss.title
                );
                const desc = dict
                  ? dict.description(iss.affectedIds.length)[language]
                  : iss.description;
                const suggestion = dict
                  ? dict.suggestedAction[language]
                  : iss.suggestedAction;
                return (
                  <div
                    key={iss.id}
                    className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            iss.severity === "CRITICAL"
                              ? "bg-rose-100 text-rose-700"
                              : iss.severity === "HIGH"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {DQ_SEVERITY_LABELS[iss.severity]?.[language] ?? iss.severity}
                        </span>
                        <p className="font-semibold text-sm">{title}</p>
                      </div>
                      <span className="font-mono text-xs text-[#64748B]">{iss.code}</span>
                    </div>
                    <p className="text-xs text-[#64748B]">{desc}</p>
                    <p className="text-xs">
                      <strong>{ui.dqSuggestion}:</strong> {suggestion}
                    </p>
                    <p className="text-[11px] font-mono text-[#64748B]">
                      {ui.dqAffected}: {iss.affectedIds.slice(0, 8).join(", ")}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* PERMISSION MATRIX */}
      {section === "permissions" && (
        <div className="space-y-4">
          <p className="text-sm text-[#64748B]">
            {ui.permSummary(ALL_ROLES.length, ALL_PERMISSION_ACTIONS.length)}
          </p>
          <div className="overflow-x-auto rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            <table className="w-full text-xs">
              <thead className="border-b border-[#E2E8F0] dark:border-slate-800 bg-[#F5F7FA] dark:bg-slate-800">
                <tr>
                  <th className="text-left p-3 sticky left-0 bg-[#F5F7FA] dark:bg-slate-800">
                    {ui.permRoleCol}
                  </th>
                  {ALL_PERMISSION_ACTIONS.map((a) => (
                    <th key={a} className="p-2 text-center whitespace-nowrap font-semibold">
                      {resolveOverride(`permission.${a}`, getPermissionActionLabel(a, language))}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
                {ALL_ROLES.map((role) => (
                  <tr key={role}>
                    <td className="p-3 font-semibold sticky left-0 bg-white dark:bg-slate-900 whitespace-nowrap">
                      {resolveOverride(`role.${role}`, getRoleLabel(role, language))}
                    </td>
                    {ALL_PERMISSION_ACTIONS.map((action) => {
                      const has = PERMISSION_MATRIX[role].includes(action);
                      return (
                        <td key={action} className="p-2 text-center">
                          <span
                            className={
                              has
                                ? "text-[#007F64] font-bold"
                                : "text-slate-300 dark:text-slate-700"
                            }
                          >
                            {has ? "✓" : "—"}
                          </span>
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
            <input
              value={mdGroup}
              onChange={(e) => setMdGroup(e.target.value)}
              placeholder={ui.mdGroupPlaceholder}
              className="px-3 py-2 rounded-xl border text-xs bg-white dark:bg-slate-800"
            />
            <input
              value={mdCode}
              onChange={(e) => setMdCode(e.target.value)}
              placeholder={ui.mdCodePlaceholder}
              className="px-3 py-2 rounded-xl border text-xs font-mono bg-white dark:bg-slate-800"
            />
            <input
              value={mdNameVi}
              onChange={(e) => setMdNameVi(e.target.value)}
              placeholder={ui.mdNameViPlaceholder}
              className="px-3 py-2 rounded-xl border text-xs bg-white dark:bg-slate-800"
            />
            <input
              value={mdNameEn}
              onChange={(e) => setMdNameEn(e.target.value)}
              placeholder={ui.mdNameEnPlaceholder}
              className="px-3 py-2 rounded-xl border text-xs bg-white dark:bg-slate-800"
            />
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
              {ui.mdAddBtn}
            </button>
          </div>
          <input
            value={mdSearch}
            onChange={(e) => setMdSearch(e.target.value)}
            placeholder={ui.mdSearchPlaceholder}
            className="w-full sm:w-80 px-3 py-2 rounded-xl border text-xs bg-white dark:bg-slate-800"
          />
          <div className="overflow-x-auto rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            <table className="w-full text-xs">
              <thead className="border-b text-[#64748B]">
                <tr>
                  <th className="text-left p-3">{ui.mdColGroup}</th>
                  <th className="text-left p-3">{ui.mdColCode}</th>
                  <th className="text-left p-3">{ui.mdColVi}</th>
                  <th className="text-left p-3">{ui.mdColEn}</th>
                  <th className="text-right p-3">{ui.mdColStatus}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
                {masterItems.map((m) => (
                  <tr key={m.id}>
                    <td className="p-3">{localizeMasterGroup(m.group)}</td>
                    <td className="p-3 font-mono font-bold">{m.code}</td>
                    <td className="p-3">{m.nameVi}</td>
                    <td className="p-3 text-[#64748B]">{m.nameEn}</td>
                    <td className="p-3 text-right">
                      <button
                        onClick={() => toggleMasterDataStatus(m.id)}
                        className={`px-2.5 py-1 rounded font-semibold ${
                          m.status === "ACTIVE"
                            ? "bg-[#E5F8F2] text-[#007F64]"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {m.status === "ACTIVE" ? ui.mdActive : ui.mdInactive}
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
          <p className="text-sm text-[#64748B]">{ui.verifyDesc}</p>
          <div className="divide-y divide-[#E2E8F0] dark:divide-slate-800 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            {state.verificationRequests.map((vr) => (
              <div
                key={vr.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div>
                  <p className="font-semibold text-sm text-[#102A43] dark:text-white">{vr.title}</p>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    {localizeVerificationType(vr.type)} · {ui.verifySubmitted}{" "}
                    {formatDateVN(vr.submittedAt)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {vr.status === "PENDING" ? (
                    <>
                      <button
                        onClick={() => resolveVerification(vr.id, "VERIFIED")}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#E5F8F2] text-[#007F64] text-xs font-semibold"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> {ui.verifyApprove}
                      </button>
                      <button
                        onClick={() => resolveVerification(vr.id, "REJECTED")}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 text-xs font-semibold"
                      >
                        <XCircle className="w-3.5 h-3.5" /> {ui.verifyReject}
                      </button>
                    </>
                  ) : (
                    <span
                      className={`text-xs font-semibold ${
                        vr.status === "VERIFIED" ? "text-[#007F64]" : "text-rose-600"
                      }`}
                    >
                      {vr.status === "VERIFIED" ? ui.verifyApproved : ui.verifyRejected}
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
            <p className="p-6 text-sm text-[#64748B]">{ui.abuseEmpty}</p>
          ) : (
            state.abuseReports.map((rp) => (
              <div
                key={rp.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <p className="font-semibold text-sm">{rp.reason}</p>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    {ui.abuseListingCode}: {rp.listingId} · {rp.detail || ui.abuseNoDetail}
                  </p>
                </div>
                {rp.status === "OPEN" ? (
                  <button
                    onClick={() => resolveAbuseReport(rp.id)}
                    className="px-3.5 py-1.5 rounded-lg bg-[#102A43] text-white text-xs font-semibold"
                  >
                    {ui.abuseResolveBtn}
                  </button>
                ) : (
                  <span className="text-xs font-semibold text-[#007F64]">{ui.abuseResolved}</span>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {section === "brand" && (
        <div className="max-w-2xl p-6 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-4">
          <h2 className="text-lg font-bold text-[#102A43] dark:text-white">{ui.brandTitle}</h2>
          <p className="text-xs text-[#64748B]">{ui.brandSubtitle}</p>
          <label className="block">
            <span className="text-xs font-semibold block mb-1">{ui.brandNameLabel}</span>
            <input
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border bg-white dark:bg-slate-800 text-sm"
            />
          </label>
          <label className="block">
            <span className="text-xs font-semibold block mb-1">{ui.brandTaglineViLabel}</span>
            <input
              value={taglineVi}
              onChange={(e) => setTaglineVi(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border bg-white dark:bg-slate-800 text-sm"
            />
          </label>
          <label className="block">
            <span className="text-xs font-semibold block mb-1">{ui.brandTaglineEnLabel}</span>
            <input
              value={taglineEn}
              onChange={(e) => setTaglineEn(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border bg-white dark:bg-slate-800 text-sm"
            />
          </label>
          <label className="block">
            <span className="text-xs font-semibold block mb-1">{ui.brandEmailLabel}</span>
            <input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border bg-white dark:bg-slate-800 text-sm"
            />
          </label>
          <label className="block">
            <span className="text-xs font-semibold block mb-1">{ui.brandAddressLabel}</span>
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border bg-white dark:bg-slate-800 text-sm"
            />
          </label>
          <button
            onClick={() =>
              updateBrandConfig({
                brandName,
                brandTaglineVi: taglineVi,
                brandTaglineEn: taglineEn,
                supportEmail: email,
                businessAddress: address,
              })
            }
            className="px-5 py-2.5 rounded-xl bg-[#00A982] text-white text-sm font-semibold hover:bg-[#007F64]"
          >
            {ui.brandSaveBtn}
          </button>
        </div>
      )}

      {/* LANGUAGE & AUTOMATIC TRANSLATION CENTER */}
      {section === "translations" && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-[#102A43] dark:text-white">{ui.transTitle}</h2>
              <p className="text-xs text-[#64748B] mt-0.5">{ui.transSubtitle}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={handleAutoNormalize}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#00A982] text-white text-xs font-semibold hover:bg-[#007F64]"
              >
                <Sparkles className="w-4 h-4" />
                {ui.transAutoSyncBtn}
              </button>
              <button
                onClick={handleResetGlossary}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 text-xs font-semibold"
              >
                <RotateCcw className="w-4 h-4" />
                {ui.transResetBtn}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
              <p className="text-xs text-[#64748B]">{ui.transCoverage}</p>
              <p className="font-mono text-2xl font-bold text-[#007F64] mt-1 tabular-nums">
                {effectiveGlossary.length}/{effectiveGlossary.length} (100%)
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
              <p className="text-xs text-[#64748B]">{ui.transMixed}</p>
              <p
                className={`font-mono text-2xl font-bold mt-1 tabular-nums ${
                  mixedCount > 0 ? "text-amber-600" : "text-[#007F64]"
                }`}
              >
                {mixedCount}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
              <p className="text-xs text-[#64748B]">{ui.transOverrides}</p>
              <p className="font-mono text-2xl font-bold text-[#102A43] dark:text-white mt-1 tabular-nums">
                {customCount}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              value={transSearch}
              onChange={(e) => setTransSearch(e.target.value)}
              placeholder={ui.transSearchPlaceholder}
              className="w-full sm:w-80 px-3 py-2 rounded-xl border text-xs bg-white dark:bg-slate-800"
            />
            <div className="flex gap-2">
              {(
                [
                  { id: "ALL", label: ui.transFilterAll },
                  { id: "MIXED", label: ui.transFilterMixed },
                  { id: "CUSTOM", label: ui.transFilterCustom },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setTransFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                    transFilter === tab.id
                      ? "bg-[#102A43] text-white"
                      : "border border-[#E2E8F0] dark:border-slate-700"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <p className="text-xs text-[#007F64] bg-[#E5F8F2]/60 dark:bg-emerald-950/20 px-4 py-2.5 rounded-xl border border-[#00A982]/20">
            {ui.transRuleNote}
          </p>

          <div className="overflow-x-auto rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            <table className="w-full text-xs">
              <thead className="border-b border-[#E2E8F0] dark:border-slate-800 bg-[#F5F7FA] dark:bg-slate-800 text-[#64748B]">
                <tr>
                  <th className="text-left p-3 w-48">{ui.transColKey}</th>
                  <th className="text-left p-3">{ui.transColVi}</th>
                  <th className="text-left p-3">{ui.transColEn}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
                {filteredGlossary.map((entry) => (
                  <tr key={entry.key}>
                    <td className="p-3 font-mono text-[11px] text-[#64748B] whitespace-nowrap">
                      {entry.key}
                    </td>
                    <td className="p-2.5">
                      <input
                        value={entry.vi}
                        onChange={(e) => handleUpdateOverride(entry.key, "vi", e.target.value)}
                        onBlur={() => notify(ui.transSaveToast)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                      />
                    </td>
                    <td className="p-2.5">
                      <input
                        value={entry.en}
                        onChange={(e) => handleUpdateOverride(entry.key, "en", e.target.value)}
                        onBlur={() => notify(ui.transSaveToast)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ONE-TIME SERVICE SETUP CENTER V2 (SMP 12 — Phase 23) */}
      {section === "service-setup" && (() => {
        const filteredServices = SERVICE_SETUP_CATALOG.filter((svc) =>
          setupFilter === "ALL" ? true : svc.classification === setupFilter
        );
        const requiredCount = SERVICE_SETUP_CATALOG.filter((s) => s.classification === "REQUIRED_FOR_PROD").length;
        const optionalCount = SERVICE_SETUP_CATALOG.length - requiredCount;
        return (
          <div className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-[#102A43] dark:text-white">
                  {language === "en" ? "One-Time Service Setup Center V3.0" : "Trung tâm thiết lập dịch vụ một lần V3.0"}
                </h2>
                <p className="text-xs text-[#64748B] mt-0.5">
                  {language === "en"
                    ? "Environment variable names only — zero secrets stored in browser. Apply migrations 001–007 in order. Uses 12/12 Vercel Hobby functions; env presence reports CONFIGURED only until live handshake passes."
                    : "Chỉ hiển thị tên biến môi trường — không lộ khóa bí mật trên trình duyệt. Chạy migrations 001–007 theo thứ tự. Giữ đúng giới hạn 12/12 Vercel Hobby functions; có biến môi trường chỉ đạt CONFIGURED khi chưa kiểm chứng trực tiếp."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  refreshHealthCheck();
                  notify(language === "en" ? "Service status refreshed." : "Đã kiểm tra lại trạng thái dịch vụ.");
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#102A43] text-white text-xs font-semibold hover:bg-[#007F64]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {language === "en" ? "Re-check Status" : "Kiểm tra lại"}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: "ALL", label: `${language === "en" ? "All" : "Tất cả"} (${SERVICE_SETUP_CATALOG.length})` },
                  { id: "REQUIRED_FOR_PROD", label: `${language === "en" ? "Required for Prod" : "Bắt buộc Prod"} (${requiredCount})` },
                  { id: "OPTIONAL", label: `${language === "en" ? "Optional" : "Tùy chọn"} (${optionalCount})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSetupFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    setupFilter === tab.id
                      ? "bg-[#102A43] text-white"
                      : "bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 text-[#475569] dark:text-slate-300 hover:border-[#00A982]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredServices.map((svc) => {
                const status: ServiceSetupStatus = resolveServiceSetupStatus(svc, health?.services);
                const badgeClass =
                  status === "VERIFIED" || status === "CONNECTED"
                    ? "bg-[#E5F8F2] text-[#007F64] dark:bg-emerald-950/50 dark:text-emerald-300"
                    : status === "CONFIGURED"
                      ? "bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300"
                      : status === "ERROR" || status === "CONNECTION_FAILED"
                        ? "bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300"
                        : status === "DEMO_ONLY"
                          ? "bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
                          : status === "DISABLED"
                            ? "bg-slate-200 text-slate-500 dark:bg-slate-800 dark:text-slate-500"
                            : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300";
                return (
                  <div
                    key={svc.id}
                    className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-sm font-bold text-[#102A43] dark:text-white truncate">
                            {language === "en" ? svc.nameEn : svc.nameVi}
                          </p>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wide ${
                              svc.classification === "REQUIRED_FOR_PROD"
                                ? "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300"
                                : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                            }`}
                          >
                            {svc.classification === "REQUIRED_FOR_PROD"
                              ? language === "en" ? "Required" : "Bắt buộc"
                              : language === "en" ? "Optional" : "Tùy chọn"}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#64748B] mt-0.5">
                          {svc.category} · {svc.environmentScope.toUpperCase()}
                        </p>
                      </div>
                      <span className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold shrink-0 ${badgeClass}`}>
                        {status}
                      </span>
                    </div>
                    <p className="text-xs text-[#475569] dark:text-slate-300">
                      {language === "en" ? svc.purposeEn : svc.purposeVi}
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {svc.requiredEnvVars.map((envKey) => (
                        <code
                          key={envKey}
                          className="px-1.5 py-0.5 rounded bg-[#F1F5F9] dark:bg-slate-800 font-mono text-[10px] text-[#102A43] dark:text-slate-200"
                        >
                          {envKey}
                        </code>
                      ))}
                    </div>
                    {svc.dependencies.length > 0 && (
                      <p className="text-[10px] text-[#64748B]">
                        {language === "en" ? "Depends on:" : "Phụ thuộc:"}{" "}
                        <span className="font-mono font-semibold text-[#102A43] dark:text-slate-200">
                          {svc.dependencies.join(", ")}
                        </span>
                      </p>
                    )}
                    <p className="text-[11px] text-[#64748B] border-t border-[#F1F5F9] dark:border-slate-800 pt-2">
                      {language === "en" ? svc.setupGuideEn : svc.setupGuideVi}
                    </p>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                      {healthCheckedAt ? (
                        <p className="text-[10px] font-mono text-[#94A3B8]">
                          {language === "en" ? "Last checked:" : "Kiểm tra gần nhất:"}{" "}
                          {formatRelativeTimeVi(healthCheckedAt, language)}
                        </p>
                      ) : (
                        <span />
                      )}
                      <a
                        href={svc.registrationUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#007F64] hover:underline"
                      >
                        {language === "en" ? "Official Docs / Console" : "Trang đăng ký / Tài liệu"}
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      {section === "system-health" && (
        <div className="space-y-6">
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-4">
            <h2 className="text-base font-semibold">{ui.healthBackupTitle}</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-slate-800">
                <p className="text-[#64748B]">{ui.healthSchemaLabel}</p>
                <p className="font-mono font-bold mt-1">{state.schemaVersion || APP_SCHEMA_VERSION}</p>
              </div>
              <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-slate-800">
                <p className="text-[#64748B]">{ui.healthSeedLabel}</p>
                <p className="font-mono font-bold mt-1">{state.seedVersion || APP_SEED_VERSION}</p>
              </div>
              <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-slate-800">
                <p className="text-[#64748B]">{ui.healthStorageLabel}</p>
                <p className="font-mono font-bold mt-1">
                  {IndexedDBRepository.estimateStorageUsageKB()} KB
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-slate-800">
                <p className="text-[#64748B]">{ui.healthRevisionLabel}</p>
                <p className="font-mono font-bold mt-1">
                  r{state.revision ?? 1} ·{" "}
                  {state.lastPersistedAt
                    ? formatRelativeTimeVi(state.lastPersistedAt, language)
                    : "—"}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                onClick={handleDownloadBackup}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#102A43] text-white text-xs font-semibold"
              >
                <Download className="w-4 h-4" /> {ui.healthExportBtn}
              </button>
              <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#00A982] text-[#007F64] text-xs font-semibold cursor-pointer">
                {ui.healthImportBtn}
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
              <button
                onClick={resetDemoData}
                className="px-4 py-2 rounded-xl border border-rose-300 text-rose-600 text-xs font-semibold"
              >
                {ui.healthResetBtn}
              </button>
            </div>
          </div>

          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            <h2 className="text-base font-semibold mb-4">{ui.healthIntegrationTitle}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              {health?.services ? (
                Object.entries(health.services).map(([k, v]) => (
                  <div key={k} className="p-3.5 rounded-xl border bg-[#F5F7FA] dark:bg-slate-800">
                    <p className="font-semibold">{localizeHealthKey(k)}</p>
                    <p
                      className={`mt-1 font-medium ${
                        v === "connected" || v === "configured" || v === "available"
                          ? "text-[#007F64]"
                          : "text-amber-600"
                      }`}
                    >
                      {localizeHealthStatus(v)}
                    </p>
                  </div>
                ))
              ) : (
                <p className="text-[#64748B]">{ui.healthChecking}</p>
              )}
            </div>
          </div>

          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            <h2 className="text-base font-semibold mb-4">{ui.healthFlagsTitle}</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {(Object.keys(FEATURE_FLAG_META) as FeatureFlagKey[]).map((flag) => {
                const enabled = state.featureFlags[flag];
                const meta = FEATURE_FLAG_I18N[flag];
                return (
                  <div
                    key={flag}
                    className="p-4 rounded-xl border flex items-center justify-between gap-4"
                  >
                    <div>
                      <p className="text-sm font-semibold">
                        {resolveOverride(`flag.${flag}`, meta.label[language])}
                      </p>
                      <p className="text-xs text-[#64748B] mt-0.5">{meta.description[language]}</p>
                    </div>
                    <button
                      onClick={() => toggleFeatureFlag(flag)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 ${
                        enabled
                          ? "bg-[#E5F8F2] text-[#007F64]"
                          : "bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                      }`}
                    >
                      {enabled ? ui.flagOn : ui.flagOff}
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
          {state.auditLogs.length === 0 ? (
            <p className="p-6 text-sm text-[#64748B]">{ui.auditEmpty}</p>
          ) : (
            state.auditLogs.map((log) => (
              <div
                key={log.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
              >
                <div>
                  <p className="font-semibold text-[#102A43] dark:text-white">
                    {resolveOverride(
                      `audit.${log.action}`,
                      getAuditActionLabel(log.action, language)
                    )}
                  </p>
                  <p className="text-xs text-[#64748B]">
                    {log.actor} ({localizeAuditRole(log.role, language)}) · {ui.auditTarget}: {log.target}
                    {log.organizationId ? ` · ${ui.auditOrg}: ${log.organizationId}` : ""}
                    {log.reason ? ` · ${ui.auditReason}: ${log.reason}` : ""}
                  </p>
                </div>
                <span className="text-xs text-[#64748B] whitespace-nowrap">
                  {formatRelativeTimeVi(log.timestamp, language)}
                </span>
              </div>
            ))
          )}
        </div>
      )}
    </PortalLayout>
  );
}
