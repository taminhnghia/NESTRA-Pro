import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  BarChart3,
  Bot,
  Building2,
  CheckCircle2,
  CreditCard,
  Database,
  Download,
  FileText,
  Layers,
  Lock,
  Printer,
  Send,
  ShieldCheck,
  Sparkles,
  Upload,
} from "lucide-react";
import { useApp } from "@/src/contexts/AppContext";
import {
  INTEGRATION_ADAPTER_CATALOG,
  previewImportJson,
  recordWebhookDryRun,
} from "@/src/repositories/adapters";
import {
  BusinessCopilotService,
  EnterpriseService,
  FeatureEntitlementService,
  SAAS_PLANS,
  SmartAlertEngine,
} from "@/src/services/V2PlatformServices";
import type { SaaSPlanTier } from "@/src/types/domain";
import { formatDateVN, formatVND } from "@/src/utils/format";

// ======================================================
// PHASE 3: BUSINESS COPILOT, ALERTS, PRICING, OCCUPANCY & DOC DRAFT
// ======================================================
export function CopilotAndAlertsPage() {
  const { state, activeOrganization, language } = useApp();
  const orgId = activeOrganization?.id || "org-1";
  const [question, setQuestion] = useState("Tháng này lời bao nhiêu?");
  const [answers, setAnswers] = useState(() => [
    BusinessCopilotService.answer("Tháng này lời bao nhiêu?", state, orgId),
  ]);
  const [docKind, setDocKind] = useState<
    "RENT_NOTICE" | "PAYMENT_CONFIRM" | "RENEWAL_REMINDER" | "LISTING_COPY" | "EXECUTIVE_SUMMARY"
  >("RENT_NOTICE");

  const alerts = useMemo(() => SmartAlertEngine.computeAlerts(state, orgId), [state, orgId]);
  const orgRooms = state.rooms.filter((r) => r.organizationId === orgId);
  const orgContracts = state.contracts.filter((c) => c.organizationId === orgId);
  const pricing = useMemo(() => BusinessCopilotService.suggestRentPricing(orgRooms), [orgRooms]);
  const forecast = useMemo(
    () => BusinessCopilotService.forecastOccupancy(orgRooms, orgContracts),
    [orgRooms, orgContracts]
  );
  const docDraft = useMemo(
    () =>
      BusinessCopilotService.generateDocumentDraft(docKind, {
        tenantName: state.tenants[0]?.fullName || "Khách thuê mẫu",
        roomCode: orgRooms[0]?.code || "A101",
        amount: orgRooms[0]?.baseRent || 4500000,
        endDate: orgContracts[0]?.endDate || "31/12/2026",
        orgName: activeOrganization?.name || "NESTRA Pro",
      }),
    [docKind, state.tenants, orgRooms, orgContracts, activeOrganization]
  );

  const quickQuestions = [
    "Tháng này lời bao nhiêu?",
    "Tòa nhà nào đang lỗ?",
    "Phòng nào còn trống?",
    "Tuần tới phải trả chủ nhà bao nhiêu?",
    "Môi giới nào hiệu quả nhất?",
    "Có hợp đồng nào sắp hết hạn?",
    "Nếu giảm giá 5% cần lấp đầy bao nhiêu?",
  ];

  const handleAsk = (qText?: string) => {
    const q = (qText ?? question).trim();
    if (!q) return;
    const ans = BusinessCopilotService.answer(q, state, orgId);
    setAnswers((prev) => [ans, ...prev].slice(0, 6));
    if (!qText) setQuestion("");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-[#102A43] dark:text-white flex items-center gap-2">
            <Bot className="w-5 h-5 text-[#00A982]" />
            NESTRA Business Copilot & Cảnh báo thông minh
          </h1>
          <p className="text-xs text-[#64748B]">
            Chế độ Local Rule-Based (100% offline, bám sát dữ liệu tổ chức {activeOrganization?.name || orgId}, trích dẫn nguồn & công thức rõ ràng).
          </p>
        </div>
        <span className="px-2.5 py-1 rounded-lg bg-[#E5F8F2] text-[#007F64] text-[11px] font-semibold">
          LOCAL_RULE_BASED · Không dùng API trả phí
        </span>
      </div>

      {/* Copilot Chat */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {quickQuestions.map((qq) => (
              <button
                key={qq}
                type="button"
                onClick={() => handleAsk(qq)}
                className="px-2.5 py-1 rounded-lg bg-[#F5F7FA] dark:bg-slate-800 hover:bg-[#E5F8F2] text-[11px] font-medium text-[#102A43] dark:text-slate-200"
              >
                {qq}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleAsk()}
              placeholder="Hỏi dữ liệu vận hành của tổ chức..."
              className="flex-1 px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent text-sm"
            />
            <button
              type="button"
              onClick={() => handleAsk()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#00A982] text-white text-xs font-semibold"
            >
              <Send className="w-3.5 h-3.5" /> Hỏi
            </button>
          </div>
          <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
            {answers.map((a, idx) => (
              <div key={idx} className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-slate-800/60 border border-[#E2E8F0] dark:border-slate-700 space-y-1.5 text-sm">
                <p className="font-bold text-[#102A43] dark:text-white">{a.question}</p>
                <p className="text-[#334155] dark:text-slate-200">{a.answer}</p>
                <p className="text-[11px] text-[#64748B]">
                  <strong>Nguồn:</strong> {a.source} · <strong>Kỳ:</strong> {a.period} · <strong>Công thức:</strong> {a.formula}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Smart Alerts */}
        <div className="lg:col-span-5 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-3">
          <h2 className="font-bold text-sm text-[#102A43] dark:text-white flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#FF6846]" /> Cảnh báo điều hành ({alerts.length})
          </h2>
          {alerts.length === 0 ? (
            <p className="text-xs text-[#64748B]">Không có cảnh báo rủi ro nào cần xử lý ngay.</p>
          ) : (
            <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
              {alerts.map((al) => (
                <div key={al.id} className="p-3 rounded-xl border border-[#E2E8F0] dark:border-slate-700 space-y-1 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`font-bold ${al.severity === "CRITICAL" ? "text-[#FF6846]" : "text-[#102A43] dark:text-white"}`}>
                      {al.title}
                    </span>
                    <span className="font-mono text-[11px] text-[#007F64]">{al.metricValue}</span>
                  </div>
                  <p className="text-[#64748B]">{al.cause}</p>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-[#64748B]">Phụ trách: {al.ownerRole}</span>
                    <Link to={al.drilldownPath} className="text-[#007F64] font-semibold hover:underline">Xử lý ngay →</Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Pricing, Forecast, Document Assistant */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-2 text-sm">
          <h3 className="font-bold flex items-center gap-1.5 text-[#102A43] dark:text-white">
            <Sparkles className="w-4 h-4 text-[#00A982]" /> Gợi ý giá thuê thông minh
          </h3>
          {pricing ? (
            <div className="space-y-1.5 text-xs">
              <p>Phòng mẫu: <strong className="font-mono">{pricing.roomCode}</strong> · Hiện tại: <strong className="font-mono">{formatVND(pricing.currentRent, false, language)}</strong></p>
              <p>Độ tin cậy: <strong>{pricing.confidence}</strong> (mẫu {pricing.sampleSize} phòng tương đương)</p>
              <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                <div className="p-2 rounded-lg bg-[#F5F7FA] dark:bg-slate-800"><span className="block text-[10px] text-[#64748B]">Tối thiểu</span><strong className="font-mono">{formatVND(pricing.minRent, false, language)}</strong></div>
                <div className="p-2 rounded-lg bg-[#E5F8F2] text-[#007F64]"><span className="block text-[10px]">Mục tiêu</span><strong className="font-mono">{formatVND(pricing.targetRent, false, language)}</strong></div>
                <div className="p-2 rounded-lg bg-[#F5F7FA] dark:bg-slate-800"><span className="block text-[10px] text-[#64748B]">Thử nghiệm</span><strong className="font-mono">{formatVND(pricing.testRent, false, language)}</strong></div>
              </div>
              <p className="text-[11px] text-[#64748B] italic">Không tự động đổi giá khi chưa có phê duyệt người dùng.</p>
            </div>
          ) : (
            <p className="text-xs text-[#64748B]">Chưa có dữ liệu phòng để gợi ý giá.</p>
          )}
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-2 text-sm">
          <h3 className="font-bold text-[#102A43] dark:text-white">Dự báo lấp đầy 30/60/90 ngày</h3>
          <div className="space-y-2 text-xs">
            {forecast.map((f) => (
              <div key={f.horizonDays} className="p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 flex items-center justify-between">
                <div>
                  <strong className="text-[#102A43] dark:text-white">+{f.horizonDays} ngày</strong>
                  <p className="text-[10px] text-[#64748B]">{f.expiringCount} HĐ hết hạn · {f.assumptionLabel}</p>
                </div>
                <span className="font-mono font-bold text-[#007F64] text-sm">{f.projectedRatePercent}%</span>
              </div>
            ))}
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-2 text-sm">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-bold text-[#102A43] dark:text-white">Trợ lý soạn thảo văn bản</h3>
            <select value={docKind} onChange={(e) => setDocKind(e.target.value as typeof docKind)} className="px-2 py-1 rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-transparent text-[11px]">
              <option value="RENT_NOTICE">Nhắc tiền thuê</option>
              <option value="PAYMENT_CONFIRM">Xác nhận thu tiền</option>
              <option value="RENEWAL_REMINDER">Nhắc gia hạn</option>
              <option value="LISTING_COPY">Mô tả đăng phòng</option>
              <option value="EXECUTIVE_SUMMARY">Tóm tắt điều hành</option>
            </select>
          </div>
          <pre className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 text-[11px] whitespace-pre-wrap font-sans leading-relaxed max-h-40 overflow-y-auto">
            {docDraft}
          </pre>
        </div>
      </div>
    </div>
  );
}

// ======================================================
// PHASE 3.6: SMART REPORT CENTER
// ======================================================
export function SmartReportCenterPage() {
  const { state, activeOrganization, language } = useApp();
  const orgId = activeOrganization?.id || "org-1";

  const reports = [
    { id: "rooms", title: "Danh sách phòng & Trạng thái lấp đầy", count: state.rooms.filter((r) => r.organizationId === orgId).length },
    { id: "invoices", title: "Sổ hóa đơn & Công nợ phải thu", count: state.invoices.filter((i) => i.organizationId === orgId).length },
    { id: "expenses", title: "Chi phí vận hành theo danh mục", count: (state.expenses || []).filter((e) => e.organizationId === orgId).length },
    { id: "owner_settlements", title: "Đối soát chủ sở hữu", count: (state.ownerSettlements || []).filter((s) => s.organizationId === orgId).length },
    { id: "commissions", title: "Khoản hoa hồng môi giới", count: (state.commissionEntitlements || []).filter((c) => c.organizationId === orgId).length },
    { id: "maintenance", title: "Nhật ký bảo trì & Chi phí sửa chữa", count: (state.maintenanceTickets || []).filter((m) => m.organizationId === orgId).length },
  ];

  const exportCsv = (reportId: string) => {
    let rows: string[][] = [];
    if (reportId === "rooms") {
      rows = [["Code", "Floor", "Type", "Rent", "Status"], ...state.rooms.filter((r) => r.organizationId === orgId).map((r) => [r.code, String(r.floor), r.roomType, String(r.baseRent), r.status])];
    } else if (reportId === "invoices") {
      rows = [["Code", "Period", "Total", "Paid", "Status"], ...state.invoices.filter((i) => i.organizationId === orgId).map((i) => [i.code, i.period, String(i.totalAmount), String(i.paidAmount), i.status])];
    } else if (reportId === "expenses") {
      rows = [["Date", "Category", "Description", "Amount"], ...(state.expenses || []).filter((e) => e.organizationId === orgId).map((e) => [e.date, e.category, e.description, String(e.amount)])];
    } else if (reportId === "owner_settlements") {
      rows = [["Code", "Period", "Formula", "Entitled", "Paid", "Status"], ...(state.ownerSettlements || []).filter((s) => s.organizationId === orgId).map((s) => [s.settlementCode, s.period, s.formula, String(s.ownerEntitledAmount), String(s.paidAmount), s.status])];
    } else if (reportId === "commissions") {
      rows = [["Policy", "Type", "Gross", "Paid", "Remaining", "Status"], ...(state.commissionEntitlements || []).filter((c) => c.organizationId === orgId).map((c) => [c.policySnapshot.code, c.commissionType, String(c.grossAmount), String(c.paidAmount), String(c.remainingAmount), c.status])];
    } else {
      rows = [["Code", "Title", "Priority", "Cost", "Status"], ...(state.maintenanceTickets || []).filter((m) => m.organizationId === orgId).map((m) => [m.code, m.title, m.priority, String(m.actualCost || m.estimatedCost), m.status])];
    }
    const csv = "\uFEFF" + rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `nestra-report-${reportId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const totalCollected = state.invoices.filter((i) => i.organizationId === orgId && i.status !== "CANCELLED").reduce((s, i) => s + i.paidAmount, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#102A43] dark:text-white flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[#00A982]" /> Trung tâm Báo cáo thông minh
          </h1>
          <p className="text-xs text-[#64748B]">
            Tổng thực thu hiện hành (không tính cọc): <strong className="font-mono text-[#007F64]">{formatVND(totalCollected, false, language)}</strong>
          </p>
        </div>
        <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 text-xs font-semibold print:hidden">
          <Printer className="w-3.5 h-3.5" /> In / Xuất PDF
        </button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {reports.map((rep) => (
          <div key={rep.id} className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <FileText className="w-5 h-5 text-[#00A982] shrink-0" />
              <span className="font-mono text-xs text-[#64748B]">{rep.count} dòng</span>
            </div>
            <p className="font-bold text-sm text-[#102A43] dark:text-white">{rep.title}</p>
            <button type="button" onClick={() => exportCsv(rep.id)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#00A982] text-white text-xs font-semibold">
              <Download className="w-3.5 h-3.5" /> Xuất Excel/CSV
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

// ======================================================
// PHASE 4: SAAS SUBSCRIPTION, BILLING, USAGE & UPGRADE
// ======================================================
export function SaaSBillingPages({ tab }: { tab: "subscription" | "billing" | "usage" | "upgrade" }) {
  const { state, activeOrganization, mutateState, language } = useApp();
  const orgId = activeOrganization?.id || "org-1";
  const sub = (state.subscriptions || []).find((s) => s.organizationId === orgId);
  const currentPlan = FeatureEntitlementService.getPlan(sub?.planId || "FREE");
  const platformRevs = (state.platformRevenues || []).filter((r) => r.organizationId === orgId);
  const [promo, setPromo] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const propsCount = (state.properties || []).filter((p) => p.organizationId === orgId).length;
  const roomsCount = state.rooms.filter((r) => r.organizationId === orgId).length;
  const staffCount = (state.employees || []).filter((e) => e.organizationId === orgId).length;
  const branchesCount = (state.branches || []).filter((b) => b.organizationId === orgId).length;

  const handleChangePlan = (planId: SaaSPlanTier) => {
    const target = FeatureEntitlementService.getPlan(planId);
    const discount = promo.trim().toUpperCase() === "NESTRA20" ? 0.8 : 1;
    const price = Math.round(target.monthlyPriceDemo * discount);
    const now = new Date().toISOString();
    mutateState((prev) => {
      const existing = prev.subscriptions || [];
      const found = existing.find((s) => s.organizationId === orgId);
      const nextSub = found
        ? {
            ...found,
            planId,
            status: "ACTIVE" as const,
            monthlyRecurringAmount: price,
            paymentProvider: "SIMULATION" as const,
            history: [
              { id: `sh-${Date.now()}`, action: "PLAN_CHANGED", fromPlan: found.planId, toPlan: planId, amount: price, at: now },
              ...found.history,
            ],
          }
        : {
            id: `sub-${Date.now()}`,
            organizationId: orgId,
            planId,
            billingCycle: "MONTHLY" as const,
            status: "ACTIVE" as const,
            startedAt: now.slice(0, 10),
            currentPeriodEnd: new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10),
            monthlyRecurringAmount: price,
            paymentProvider: "SIMULATION" as const,
            aiCallsUsedThisMonth: 0,
            history: [{ id: `sh-${Date.now()}`, action: "CREATED", toPlan: planId, amount: price, at: now }],
          };
      const nextSubs = found ? existing.map((s) => (s.organizationId === orgId ? nextSub : s)) : [nextSub, ...existing];
      const nextRevs =
        price > 0
          ? [
              {
                id: `pr-${Date.now()}`,
                organizationId: orgId,
                source: "SUBSCRIPTION" as const,
                referenceCode: `SUB-${planId}-${Date.now().toString().slice(-4)}`,
                amount: price,
                period: now.slice(0, 7),
                isDemoSimulated: true as const,
                createdAt: now,
              },
              ...(prev.platformRevenues || []),
            ]
          : prev.platformRevenues || [];
      return { ...prev, subscriptions: nextSubs, platformRevenues: nextRevs };
    });
    setMsg(`Đã chuyển sang gói ${target.name} ở chế độ SIMULATION (bảo toàn 100% dữ liệu hiện hữu).`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#102A43] dark:text-white flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-[#00A982]" /> Gói thuê bao SaaS & Hạn mức (SIMULATION)
          </h1>
          <p className="text-xs text-[#64748B]">
            Doanh thu nền tảng (Platform Revenue) tách biệt tuyệt đối khỏi doanh thu tiền thuê phòng của khách hàng.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5 text-xs">
          <Link to="/host/subscription" className={`px-3 py-1.5 rounded-xl font-semibold ${tab === "subscription" ? "bg-[#102A43] text-white" : "bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700"}`}>Gói hiện tại</Link>
          <Link to="/host/usage" className={`px-3 py-1.5 rounded-xl font-semibold ${tab === "usage" ? "bg-[#102A43] text-white" : "bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700"}`}>Hạn mức</Link>
          <Link to="/host/upgrade" className={`px-3 py-1.5 rounded-xl font-semibold ${tab === "upgrade" ? "bg-[#102A43] text-white" : "bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700"}`}>Nâng cấp</Link>
          <Link to="/host/billing" className={`px-3 py-1.5 rounded-xl font-semibold ${tab === "billing" ? "bg-[#102A43] text-white" : "bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700"}`}>Hóa đơn SaaS</Link>
        </div>
      </div>

      {msg && <div className="p-3 rounded-xl bg-[#E5F8F2] text-[#007F64] text-xs font-semibold">{msg}</div>}

      {(tab === "subscription" || tab === "usage") && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-2">
            <p className="text-xs text-[#64748B]">Gói đang sử dụng</p>
            <p className="text-2xl font-bold text-[#007F64]">{currentPlan.name}</p>
            <p className="text-xs text-[#64748B]">{currentPlan.description}</p>
            <p className="font-mono text-sm font-bold pt-1">{formatVND(sub?.monthlyRecurringAmount ?? currentPlan.monthlyPriceDemo, false, language)} / tháng (SIMULATION)</p>
          </div>
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-2.5 text-xs">
            {[
              { label: "Bất động sản", used: propsCount, max: currentPlan.maxProperties },
              { label: "Phòng khai thác", used: roomsCount, max: currentPlan.maxRooms },
              { label: "Nhân sự", used: staffCount, max: currentPlan.maxStaff },
              { label: "Chi nhánh", used: branchesCount, max: currentPlan.maxBranches },
            ].map((q) => {
              const pct = Math.min(100, Math.round((q.used / Math.max(1, q.max)) * 100));
              return (
                <div key={q.label} className="space-y-1">
                  <div className="flex justify-between"><span>{q.label}</span><span className="font-mono font-bold">{q.used} / {q.max}</span></div>
                  <div className="h-2 rounded-full bg-[#F1F5F9] dark:bg-slate-800 overflow-hidden">
                    <div className={`h-full rounded-full ${pct >= 90 ? "bg-[#FF6846]" : "bg-[#00A982]"}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === "upgrade" && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 max-w-sm">
            <input value={promo} onChange={(e) => setPromo(e.target.value)} placeholder="Mã ưu đãi demo (vd: NESTRA20)" className="flex-1 px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent text-xs" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-3">
            {SAAS_PLANS.map((p) => (
              <div key={p.id} className={`p-4 rounded-2xl border space-y-2 text-xs ${currentPlan.id === p.id ? "border-[#00A982] bg-[#E5F8F2]/30" : "border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900"}`}>
                <p className="font-bold text-sm text-[#102A43] dark:text-white">{p.name}</p>
                <p className="font-mono text-base font-bold text-[#007F64]">{formatVND(p.monthlyPriceDemo, false, language)}</p>
                <ul className="text-[#64748B] space-y-1">
                  <li>• {p.maxProperties} BĐS / {p.maxRooms} phòng</li>
                  <li>• {p.maxStaff} nhân sự / {p.maxBranches} CN</li>
                  <li>• {p.monthlyAIQuota} lượt Copilot/tháng</li>
                </ul>
                <button
                  type="button"
                  disabled={currentPlan.id === p.id}
                  onClick={() => handleChangePlan(p.id)}
                  className="w-full py-2 rounded-lg bg-[#102A43] disabled:bg-[#00A982] text-white font-semibold"
                >
                  {currentPlan.id === p.id ? "Đang dùng" : "Chọn gói (Demo)"}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "billing" && (
        <div className="overflow-x-auto rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
          <table className="w-full text-sm">
            <thead className="text-xs text-[#64748B] border-b border-[#E2E8F0] dark:border-slate-800">
              <tr>
                <th className="text-left p-4">Ngày</th>
                <th className="text-left p-4">Loại doanh thu nền tảng</th>
                <th className="text-left p-4">Mô tả</th>
                <th className="text-right p-4">Số tiền</th>
                <th className="text-left p-4">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
              {platformRevs.map((r) => (
                <tr key={r.id}>
                  <td className="p-4 text-xs">{formatDateVN(r.createdAt)}</td>
                  <td className="p-4 text-xs font-mono">{r.source}</td>
                  <td className="p-4 font-mono text-xs">{r.referenceCode}</td>
                  <td className="p-4 text-right font-mono font-bold text-[#007F64]">{formatVND(r.amount, false, language)}</td>
                  <td className="p-4 text-xs font-semibold">{r.isDemoSimulated ? "SIMULATED_PAID" : "PAID"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ======================================================
// PHASE 5: ENTERPRISE HUB (CONSOLIDATION, HR, APPROVALS, TASKS, VAULT)
// ======================================================
export function EnterpriseHubPage() {
  const { state, activeOrganization, currentAccount, mutateState, language } = useApp();
  const [tab, setTab] = useState<"consolidation" | "approvals" | "hr" | "tasks" | "vault">("consolidation");
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const orgId = activeOrganization?.id || "org-1";

  const companies = state.companies || [];
  const interTxs = state.interCompanyTransactions || [];
  const consolidated = useMemo(() => {
    const metrics: Record<string, { revenue: number; expense: number }> = {};
    for (const c of companies) {
      const rev = state.invoices
        .filter((i) => i.organizationId === c.organizationId && i.status !== "CANCELLED")
        .reduce((s, i) => s + i.paidAmount, 0);
      const exp = (state.expenses || [])
        .filter((e) => e.organizationId === c.organizationId && e.status !== "CANCELLED")
        .reduce((s, e) => s + e.amount, 0);
      metrics[c.id] = { revenue: rev, expense: exp };
    }
    return EnterpriseService.consolidateCompanies(companies, metrics, interTxs);
  }, [companies, state.invoices, state.expenses, interTxs]);

  const handleApproval = (id: string, decision: "APPROVED" | "REJECTED") => {
    const target = (state.approvalRequests || []).find((a) => a.id === id);
    if (!target) return;
    const res = EnterpriseService.approveRequest(target, currentAccount.name, decision);
    if (!res.ok || !res.updated) {
      setMsg({ type: "err", text: res.error || "Không thể phê duyệt." });
      return;
    }
    mutateState((prev) => ({
      ...prev,
      approvalRequests: (prev.approvalRequests || []).map((a) => (a.id === id ? res.updated! : a)),
    }));
    setMsg({ type: "ok", text: `Đã cập nhật trạng thái phê duyệt: ${res.updated.status}.` });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#102A43] dark:text-white flex items-center gap-2">
            <Layers className="w-5 h-5 text-[#00A982]" /> Quản trị Doanh nghiệp (Enterprise)
          </h1>
          <p className="text-xs text-[#64748B]">
            Báo cáo hợp nhất quản trị (loại trừ giao dịch nội bộ), phê duyệt Maker-Checker, nhân sự, công việc & kho tài liệu.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5 text-xs">
          {[
            { id: "consolidation", label: "Hợp nhất đa công ty" },
            { id: "approvals", label: `Phê duyệt (${(state.approvalRequests || []).length})` },
            { id: "hr", label: `Nhân sự (${(state.employees || []).length})` },
            { id: "tasks", label: `Công việc (${(state.tasks || []).length})` },
            { id: "vault", label: `Tài liệu (${(state.managedDocuments || []).length})` },
          ].map((t) => (
            <button key={t.id} type="button" onClick={() => setTab(t.id as typeof tab)} className={`px-3 py-1.5 rounded-xl font-semibold ${tab === t.id ? "bg-[#102A43] text-white" : "bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700"}`}>
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {msg && <div className={`p-3 rounded-xl text-xs font-semibold ${msg.type === "ok" ? "bg-[#E5F8F2] text-[#007F64]" : "bg-[#FFF1EE] text-[#FF6846]"}`}>{msg.text}</div>}

      {tab === "consolidation" && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
              <p className="text-xs text-[#64748B]">Tổng DT trước loại trừ</p>
              <p className="font-mono text-lg font-bold">{formatVND(consolidated.grossRevenue, false, language)}</p>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
              <p className="text-xs text-[#64748B]">Loại trừ nội bộ (reconciled)</p>
              <p className="font-mono text-lg font-bold text-[#FF6846]">−{formatVND(consolidated.eliminatedAmount, false, language)}</p>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
              <p className="text-xs text-[#64748B]">DT hợp nhất quản trị</p>
              <p className="font-mono text-lg font-bold text-[#007F64]">{formatVND(consolidated.consolidatedRevenue, false, language)}</p>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
              <p className="text-xs text-[#64748B]">LN hợp nhất quản trị</p>
              <p className="font-mono text-lg font-bold text-[#007F64]">{formatVND(consolidated.consolidatedProfit, false, language)}</p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {companies.map((c) => (
              <div key={c.id} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 text-sm flex items-center justify-between">
                <div>
                  <p className="font-bold flex items-center gap-1.5"><Building2 className="w-4 h-4 text-[#00A982]" /> {c.name}</p>
                  <p className="text-xs text-[#64748B] font-mono">{c.code} · MST: {c.taxCodeMasked}</p>
                </div>
                <span className="text-xs font-semibold text-[#007F64]">{c.status}</span>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-[#64748B]">* Báo cáo hợp nhất quản trị nội bộ — không thay thế báo cáo tài chính hợp nhất kiểm toán theo chuẩn mực kế toán.</p>
        </div>
      )}

      {tab === "approvals" && (
        <div className="space-y-3">
          {(state.approvalRequests || []).map((a) => (
            <div key={a.id} className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
              <div>
                <p className="font-bold text-[#102A43] dark:text-white">{a.code} · {a.title}</p>
                <p className="text-xs text-[#64748B]">
                  Người tạo: <strong>{a.requestedBy}</strong> · Cấp {a.currentLevel}/{a.requiredLevel} · Trạng thái: <strong>{a.status}</strong> · Maker-Checker: {a.requireSeparationOfDuties ? "BẮT BUỘC" : "Tắt"}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono font-bold text-[#007F64] mr-2">{formatVND(a.amount, false, language)}</span>
                {a.status === "PENDING" && (
                  <>
                    <button type="button" onClick={() => handleApproval(a.id, "APPROVED")} className="px-3 py-1.5 rounded-lg bg-[#00A982] text-white text-xs font-semibold">Duyệt</button>
                    <button type="button" onClick={() => handleApproval(a.id, "REJECTED")} className="px-3 py-1.5 rounded-lg bg-[#FFF1EE] text-[#FF6846] text-xs font-semibold">Từ chối</button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "hr" && (
        <div className="overflow-x-auto rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
          <table className="w-full text-sm">
            <thead className="text-xs text-[#64748B] border-b border-[#E2E8F0] dark:border-slate-800">
              <tr><th className="text-left p-3">Họ tên</th><th className="text-left p-3">Phòng ban</th><th className="text-left p-3">Chức danh</th><th className="text-right p-3">KPI</th><th className="text-right p-3">Thưởng</th></tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
              {(state.employees || []).filter((e) => e.organizationId === orgId).map((e) => (
                <tr key={e.id}>
                  <td className="p-3 font-medium">{e.fullName}</td>
                  <td className="p-3 text-xs">{e.department}</td>
                  <td className="p-3 text-xs">{e.title}</td>
                  <td className="p-3 text-right font-mono font-bold text-[#007F64]">{e.kpiScore}</td>
                  <td className="p-3 text-right font-mono">{formatVND(e.bonusAmount, false, language)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "tasks" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(state.tasks || []).map((t) => (
            <div key={t.id} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-1 text-sm">
              <div className="flex justify-between">
                <span className="font-bold text-[#102A43] dark:text-white">{t.title}</span>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[#E5F8F2] text-[#007F64]">{t.priority}</span>
              </div>
              <p className="text-xs text-[#64748B]">Phụ trách: {t.assigneeName} · Hạn: {formatDateVN(t.dueDate)} · Lặp: {t.recurring}</p>
            </div>
          ))}
        </div>
      )}

      {tab === "vault" && (
        <div className="space-y-3">
          {(state.managedDocuments || []).map((d) => (
            <div key={d.id} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 flex items-center justify-between text-sm">
              <div className="flex items-center gap-2.5">
                <Lock className="w-4 h-4 text-[#00A982]" />
                <div>
                  <p className="font-bold">{d.title} (v{d.version})</p>
                  <p className="text-xs text-[#64748B]">{d.entityType} · Quyền: {d.visibility} · Hết hạn: {d.expiresAt ? formatDateVN(d.expiresAt) : "—"}</p>
                </div>
              </div>
              <ShieldCheck className="w-4 h-4 text-[#007F64]" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ======================================================
// PHASE 7 & 10: BACKUP, RESTORE PREVIEW, ADAPTERS & MASTER DEMO V2
// ======================================================
export function BackupAndMasterDemoPage() {
  const { state, activeOrganization, mutateState, loadMasterDemoV2 } = useApp();
  const [importPreview, setImportPreview] = useState<ReturnType<typeof previewImportJson> | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const handleExportBackup = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `nestra-v2-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMsg("Đã xuất tệp sao lưu JSON V2.0.");
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const existingCodes = new Set(state.rooms.map((r) => r.code));
      setImportPreview(previewImportJson(String(reader.result || ""), existingCodes));
    };
    reader.readAsText(file);
  };

  const handleTestWebhook = () => {
    const log = recordWebhookDryRun({
      organizationId: activeOrganization?.id || "org-1",
      eventType: "invoice.paid",
      targetUrl: "https://example.invalid/webhook",
      idempotencyKey: `wh-${Date.now()}`,
    });
    mutateState((prev) => ({ ...prev, webhookLogs: [log, ...(prev.webhookLogs || [])].slice(0, 20) }));
    setMsg("Đã ghi nhận dry-run webhook cục bộ (không gửi HTTP ra ngoài).");
  };

  const handleInjectMasterDemo = () => {
    const res = loadMasterDemoV2();
    setMsg(
      res.alreadyLoaded
        ? "Bộ Master Demo V2.0 đã được nạp trước đó (idempotent — không nhân bản dữ liệu)."
        : "Đã nạp thành công bộ Master Demo V2.0 (3 org, 25 BĐS, 150 phòng, 100 HĐ, 15 môi giới, 30 dịch vụ...)."
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-[#102A43] dark:text-white flex items-center gap-2">
          <Database className="w-5 h-5 text-[#00A982]" /> Sao lưu, Adapter Tích hợp & Master Demo V2.0
        </h1>
        <p className="text-xs text-[#64748B]">
          Schema v{state.schemaVersion || "2.0.0"} · Migration v{state.migrationVersion || "2.0.0"} · Lưu trữ cục bộ IndexedDB.
        </p>
      </div>

      {msg && <div className="p-3 rounded-xl bg-[#E5F8F2] text-[#007F64] text-xs font-semibold">{msg}</div>}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-3">
          <h2 className="font-bold text-sm">Sao lưu & Xem trước Khôi phục (JSON)</h2>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={handleExportBackup} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#00A982] text-white text-xs font-semibold">
              <Download className="w-3.5 h-3.5" /> Xuất sao lưu JSON
            </button>
            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 text-xs font-semibold cursor-pointer">
              <Upload className="w-3.5 h-3.5" /> Chọn file JSON xem trước
              <input type="file" accept=".json" onChange={handleFileChange} className="hidden" />
            </label>
          </div>
          {importPreview && (
            <div className={`p-3 rounded-xl text-xs ${importPreview.ok ? "bg-[#E5F8F2] text-[#007F64]" : "bg-[#FFF1EE] text-[#FF6846]"}`}>
              {importPreview.ok && importPreview.summary ? (
                <p>Hợp lệ: {importPreview.summary.organizations} tổ chức, {importPreview.summary.properties} BĐS, {importPreview.summary.rooms} phòng (trùng mã: {importPreview.summary.duplicateRoomCodes.length}).</p>
              ) : (
                <p>{importPreview.error}</p>
              )}
            </div>
          )}
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-3">
          <h2 className="font-bold text-sm">Bộ dữ liệu Master Demo V2.0 (Tùy chọn)</h2>
          <p className="text-xs text-[#64748B]">
            Chỉ nạp khi người dùng bấm nút này (không tự động ghi đè dữ liệu hiện tại). Trạng thái:{" "}
            <strong>{state.masterDemoV2Loaded ? "Đã nạp" : "Chưa nạp"}</strong>.
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={handleInjectMasterDemo} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#102A43] text-white text-xs font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5" /> Nạp Master Demo V2.0
            </button>
            <button type="button" onClick={handleTestWebhook} className="px-3 py-2 rounded-xl border border-[#CBD5E1] text-xs font-semibold">
              Test Webhook Dry-Run
            </button>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
        <div className="p-4 border-b border-[#E2E8F0] dark:border-slate-800 font-bold text-sm">
          Danh mục Adapter Tích hợp ({INTEGRATION_ADAPTER_CATALOG.length})
        </div>
        <table className="w-full text-xs">
          <thead className="text-[#64748B] border-b border-[#E2E8F0] dark:border-slate-800">
            <tr><th className="text-left p-3">Adapter</th><th className="text-left p-3">Loại</th><th className="text-left p-3">Chế độ</th><th className="text-left p-3">Ghi chú</th></tr>
          </thead>
          <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
            {INTEGRATION_ADAPTER_CATALOG.map((ad) => (
              <tr key={ad.id}>
                <td className="p-3 font-semibold">{ad.name}</td>
                <td className="p-3 font-mono">{ad.kind}</td>
                <td className="p-3"><span className={`px-2 py-0.5 rounded font-semibold ${ad.mode === "LOCAL_DEMO" ? "bg-[#E5F8F2] text-[#007F64]" : "bg-[#F5F7FA] text-[#64748B]"}`}>{ad.mode}</span></td>
                <td className="p-3 text-[#64748B]">{ad.description}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
