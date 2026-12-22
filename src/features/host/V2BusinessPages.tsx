import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  FileSpreadsheet,
  Lock,
  Plus,
  ShieldAlert,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { useApp } from "@/src/contexts/AppContext";
import { CashFlowForecastService, type ForecastHorizon } from "@/src/services/CashFlowForecastService";
import { buildOwnerPayoutRequestId, computeCashAccountBalance } from "@/src/services/OwnerPayoutCoordinator";
import { OwnerSettlementService } from "@/src/services/OwnerSettlementService";
import { ProfitabilityService, type CostAllocationMethod } from "@/src/services/ProfitabilityService";
import type { OwnerSettlementFormula, ProfitabilityMode } from "@/src/types/domain";
import { formatDateVN, formatVND } from "@/src/utils/format";

const FORMULA_LABELS: Record<OwnerSettlementFormula, string> = {
  FIXED: "Cố định hàng tháng (FIXED)",
  PERCENT_REVENUE: "% Doanh thu hợp lệ",
  PERCENT_PROFIT: "% Lợi nhuận (DT − CP)",
  MGMT_FIXED: "Phí quản lý cố định",
  MGMT_PERCENT_REVENUE: "Phí quản lý % DT",
  MIN_GUARANTEE: "Cam kết tối thiểu",
  HYBRID: "Hỗn hợp (Hybrid)",
};

export function OwnerSettlementsPage() {
  const { state, activeOrganization, currentAccount, mutateState, executeOwnerPayoutAsync, language } = useApp();
  const orgId = activeOrganization?.id;
  const settlements = useMemo(
    () => (orgId ? (state.ownerSettlements || []).filter((s) => s.organizationId === orgId) : []),
    [state.ownerSettlements, orgId]
  );
  const owners = useMemo(
    () => (orgId ? (state.propertyOwners || []).filter((o) => o.organizationId === orgId) : []),
    [state.propertyOwners, orgId]
  );
  const properties = useMemo(
    () => (orgId ? (state.properties || []).filter((p) => p.organizationId === orgId) : []),
    [state.properties, orgId]
  );
  const cashAccounts = useMemo(
    () => (orgId ? (state.cashAccounts || []).filter((a) => a.organizationId === orgId) : []),
    [state.cashAccounts, orgId]
  );
  const ownerPayments = useMemo(
    () => (orgId ? (state.ownerPayments || []).filter((p) => p.organizationId === orgId) : []),
    [state.ownerPayments, orgId]
  );

  const [form, setForm] = useState({
    ownerId: owners[0]?.id || "",
    propertyId: properties[0]?.id || "",
    period: new Date().toISOString().slice(0, 7),
    formula: "PERCENT_PROFIT" as OwnerSettlementFormula,
    basisType: "COLLECTED" as "ACCRUED" | "COLLECTED",
    eligibleRevenue: 52000000,
    eligibleExpenses: 12000000,
    ownerPercent: 70,
    fixedAmount: 25000000,
    managementFixedFee: 4000000,
    managementPercent: 8,
    minimumGuarantee: 20000000,
    adjustments: 0,
  });
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [payoutDrafts, setPayoutDrafts] = useState<Record<string, string>>({});
  const [payoutAccounts, setPayoutAccounts] = useState<Record<string, string>>({});
  const [payoutRefs, setPayoutRefs] = useState<Record<string, string>>({});
  const [payoutRequestIds, setPayoutRequestIds] = useState<Record<string, string>>({});
  const [payoutBusyId, setPayoutBusyId] = useState<string | null>(null);
  const [editRevDrafts, setEditRevDrafts] = useState<Record<string, string>>({});

  const preview = useMemo(
    () =>
      OwnerSettlementService.calculate({
        ...form,
        openingBalance: 0,
      }),
    [form]
  );

  if (!orgId) {
    return (
      <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-[#FF6846]/30 flex items-center gap-3 text-sm">
        <ShieldAlert className="w-5 h-5 text-[#FF6846]" />
        <span>Vui lòng chọn tổ chức hợp lệ trước khi xem đối soát chủ nhà.</span>
      </div>
    );
  }

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedOwnerId = form.ownerId || owners[0]?.id;
    const resolvedPropId = form.propertyId || properties[0]?.id;
    if (!resolvedOwnerId || !resolvedPropId) {
      setFeedback({ type: "err", text: "Cần có ít nhất 1 chủ sở hữu và 1 bất động sản thuộc tổ chức này." });
      return;
    }
    const created = OwnerSettlementService.createSettlement({
      ...form,
      ownerId: resolvedOwnerId,
      propertyId: resolvedPropId,
      openingBalance: 0,
      organizationId: orgId,
      actor: currentAccount.name,
    });
    mutateState((prev) => ({
      ...prev,
      ownerSettlements: [created, ...(prev.ownerSettlements || [])],
    }));
    setFeedback({ type: "ok", text: `Đã lập kỳ đối soát ${created.settlementCode}.` });
  };

  const handleApproveLock = (id: string) => {
    const target = settlements.find((s) => s.id === id);
    if (!target) return;
    const res = OwnerSettlementService.approveAndLock(target, currentAccount.name);
    if (!res.ok || !res.updated) {
      setFeedback({ type: "err", text: res.error || "Không thể duyệt kỳ đối soát." });
      return;
    }
    mutateState((prev) => ({
      ...prev,
      ownerSettlements: (prev.ownerSettlements || []).map((s) => (s.id === id ? res.updated! : s)),
    }));
    setFeedback({ type: "ok", text: `Đã duyệt & khóa snapshot kỳ ${target.settlementCode}.` });
  };

  const handleUpdateRevenue = (id: string) => {
    const target = settlements.find((s) => s.id === id);
    if (!target) return;
    const nextRev = Number(editRevDrafts[id] ?? target.eligibleRevenue);
    const res = OwnerSettlementService.updateDraft(target, { eligibleRevenue: nextRev }, currentAccount.name);
    if (!res.ok || !res.updated) {
      setFeedback({ type: "err", text: res.error || "Không thể chỉnh sửa kỳ đã khóa." });
      return;
    }
    mutateState((prev) => ({
      ...prev,
      ownerSettlements: (prev.ownerSettlements || []).map((s) => (s.id === id ? res.updated! : s)),
    }));
    setFeedback({ type: "ok", text: "Đã cập nhật nháp kỳ đối soát." });
  };

  const handlePayout = async (id: string, maxAmt: number) => {
    if (payoutBusyId) return;
    const target = settlements.find((s) => s.id === id);
    if (!target) return;
    const cashAccountId = payoutAccounts[id] || cashAccounts[0]?.id || "";
    const amt = Number(payoutDrafts[id] ?? maxAmt);
    const stableReqId = payoutRequestIds[id] || buildOwnerPayoutRequestId(id);
    if (!payoutRequestIds[id]) {
      setPayoutRequestIds((p) => ({ ...p, [id]: stableReqId }));
    }

    setPayoutBusyId(id);
    try {
      const res = await executeOwnerPayoutAsync({
        settlementId: id,
        cashAccountId,
        amount: amt,
        requestId: stableReqId,
        method: cashAccounts.find((a) => a.id === cashAccountId)?.type === "cash" ? "cash" : "bank_transfer",
        referenceCode: payoutRefs[id] || undefined,
      });
      if (!res.ok) {
        setFeedback({ type: "err", text: res.error || "Chi trả chủ nhà thất bại — không thay đổi số dư." });
        return;
      }
      setPayoutDrafts((prev) => {
        const n = { ...prev };
        delete n[id];
        return n;
      });
      setPayoutRequestIds((prev) => {
        const n = { ...prev };
        delete n[id];
        return n;
      });
      setPayoutRefs((prev) => {
        const n = { ...prev };
        delete n[id];
        return n;
      });
      setFeedback({
        type: "ok",
        text: res.duplicate
          ? "Yêu cầu trùng requestId đã được xử lý trước đó — không chi trùng."
          : `Đã chi trả ${formatVND(amt, false, language)} nguyên tử (Sổ quỹ + Bút toán + Owner Portal + Audit).`,
      });
    } finally {
      setPayoutBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-[#102A43] dark:text-white flex items-center gap-2">
          <FileSpreadsheet className="w-5 h-5 text-[#00A982]" />
          Trung tâm Đối soát Chủ nhà (7 công thức, Khóa Snapshot & Chi trả Nguyên tử)
        </h1>
        <p className="text-xs text-[#64748B]">
          Mỗi lần chi trả đồng bộ nguyên tử: Owner Settlement + OwnerPayment + FinancialPosting + CashTransaction + AuditLog + Owner Portal.
        </p>
      </div>

      {/* Live Cash Accounts Strip */}
      {cashAccounts.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {cashAccounts.map((acc) => {
            const bal = computeCashAccountBalance(acc, state.cashTransactions || []);
            return (
              <div key={acc.id} className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 flex items-center justify-between text-xs">
                <div>
                  <p className="font-semibold text-[#102A43] dark:text-white">{acc.name}</p>
                  <p className="text-[#64748B]">{acc.type.toUpperCase()}</p>
                </div>
                <span className="font-mono font-bold text-[#007F64]">{formatVND(bal, false, language)}</span>
              </div>
            );
          })}
        </div>
      )}

      {feedback && (
        <div className={`p-3 rounded-xl text-xs font-semibold ${feedback.type === "ok" ? "bg-[#E5F8F2] text-[#007F64]" : "bg-[#FFF1EE] text-[#FF6846]"}`}>
          {feedback.text}
        </div>
      )}

      <form onSubmit={handleCreate} className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-4 text-sm">
        <div className="font-bold text-[#102A43] dark:text-white flex items-center gap-1.5">
          <Plus className="w-4 h-4 text-[#00A982]" /> Tạo kỳ đối soát mới
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          <label className="space-y-1">
            <span className="text-xs text-[#64748B]">Chủ sở hữu</span>
            <select value={form.ownerId || owners[0]?.id || ""} onChange={(e) => setForm({ ...form, ownerId: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent text-xs">
              {owners.map((o) => <option key={o.id} value={o.id}>{o.ownerCode} · {o.name}</option>)}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-xs text-[#64748B]">Bất động sản</span>
            <select value={form.propertyId || properties[0]?.id || ""} onChange={(e) => setForm({ ...form, propertyId: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent text-xs">
              {properties.map((p) => <option key={p.id} value={p.id}>{p.code} · {p.name}</option>)}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-xs text-[#64748B]">Kỳ (YYYY-MM)</span>
            <input value={form.period} onChange={(e) => setForm({ ...form, period: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent font-mono text-xs" />
          </label>
          <label className="space-y-1">
            <span className="text-xs text-[#64748B]">Công thức đối soát</span>
            <select value={form.formula} onChange={(e) => setForm({ ...form, formula: e.target.value as OwnerSettlementFormula })} className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent text-xs">
              {(Object.keys(FORMULA_LABELS) as OwnerSettlementFormula[]).map((k) => (
                <option key={k} value={k}>{FORMULA_LABELS[k]}</option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-xs text-[#64748B]">Doanh thu hợp lệ (không cọc)</span>
            <input type="number" value={form.eligibleRevenue} onChange={(e) => setForm({ ...form, eligibleRevenue: Number(e.target.value) || 0 })} className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent font-mono text-xs" />
          </label>
          <label className="space-y-1">
            <span className="text-xs text-[#64748B]">Chi phí hợp lệ</span>
            <input type="number" value={form.eligibleExpenses} onChange={(e) => setForm({ ...form, eligibleExpenses: Number(e.target.value) || 0 })} className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent font-mono text-xs" />
          </label>
          <label className="space-y-1">
            <span className="text-xs text-[#64748B]">Tỷ lệ chủ nhà (%)</span>
            <input type="number" min={0} max={100} value={form.ownerPercent} onChange={(e) => setForm({ ...form, ownerPercent: Number(e.target.value) || 0 })} className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent font-mono text-xs" />
          </label>
          <label className="space-y-1">
            <span className="text-xs text-[#64748B]">Điều chỉnh (+/−)</span>
            <input type="number" value={form.adjustments} onChange={(e) => setForm({ ...form, adjustments: Number(e.target.value) || 0 })} className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent font-mono text-xs" />
          </label>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#F1F5F9] dark:border-slate-800">
          <p className="text-xs text-[#64748B]">
            Xem trước phải trả chủ nhà: <strong className="font-mono text-sm text-[#007F64]">{formatVND(preview.ownerEntitledAmount, false, language)}</strong> · Phí QL: <strong className="font-mono">{formatVND(preview.managementFee, false, language)}</strong>
          </p>
          <button type="submit" className="px-4 py-2 rounded-xl bg-[#00A982] hover:bg-[#007F64] text-white text-xs font-semibold">
            Lập kỳ đối soát
          </button>
        </div>
      </form>

      <div className="space-y-3">
        {settlements.map((s) => (
          <div key={s.id} className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono font-bold text-[#007F64]">{s.settlementCode}</span>
                <span className="text-xs px-2 py-0.5 rounded bg-[#F5F7FA] dark:bg-slate-800">{s.period} · {FORMULA_LABELS[s.formula]}</span>
                <span className="text-xs font-bold">{s.status}</span>
                {s.lockedSnapshot && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded bg-[#E5F8F2] text-[#007F64]">
                    <Lock className="w-3 h-3" /> Đã khóa Snapshot
                  </span>
                )}
              </div>
              <span className="font-mono text-lg font-bold text-[#102A43] dark:text-white">{formatVND(s.ownerEntitledAmount, false, language)}</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div><span className="text-[#64748B] block">Doanh thu hợp lệ</span><span className="font-mono font-semibold">{formatVND(s.eligibleRevenue, false, language)}</span></div>
              <div><span className="text-[#64748B] block">Chi phí hợp lệ</span><span className="font-mono font-semibold">{formatVND(s.eligibleExpenses, false, language)}</span></div>
              <div><span className="text-[#64748B] block">Đã chi</span><span className="font-mono font-semibold text-[#007F64]">{formatVND(s.paidAmount, false, language)}</span></div>
              <div><span className="text-[#64748B] block">Còn phải trả</span><span className="font-mono font-bold text-[#FF6846]">{formatVND(s.remainingAmount, false, language)}</span></div>
            </div>
            {s.explanationRequest && (
              <div className="p-2.5 rounded-xl bg-[#FFF1EE] text-xs text-[#FF6846]">
                Yêu cầu giải trình từ chủ nhà: {s.explanationRequest}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#F1F5F9] dark:border-slate-800">
              {!s.lockedSnapshot && (
                <>
                  <input
                    type="number"
                    placeholder="Sửa DT hợp lệ"
                    value={editRevDrafts[s.id] ?? ""}
                    onChange={(e) => setEditRevDrafts((p) => ({ ...p, [s.id]: e.target.value }))}
                    className="w-36 px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-transparent font-mono text-xs"
                  />
                  <button type="button" onClick={() => handleUpdateRevenue(s.id)} className="px-3 py-1.5 rounded-lg border border-[#CBD5E1] text-xs font-semibold">
                    Cập nhật nháp
                  </button>
                  <button type="button" onClick={() => handleApproveLock(s.id)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#102A43] text-white text-xs font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Duyệt & Khóa Snapshot
                  </button>
                </>
              )}
              {["APPROVED", "PARTIALLY_PAID"].includes(s.status) && s.remainingAmount > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={payoutAccounts[s.id] || cashAccounts[0]?.id || ""}
                    onChange={(e) => setPayoutAccounts((p) => ({ ...p, [s.id]: e.target.value }))}
                    className="px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-transparent text-xs"
                  >
                    {cashAccounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({formatVND(computeCashAccountBalance(a, state.cashTransactions || []), true, language)})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    max={s.remainingAmount}
                    placeholder={String(s.remainingAmount)}
                    value={payoutDrafts[s.id] ?? ""}
                    onChange={(e) => setPayoutDrafts((p) => ({ ...p, [s.id]: e.target.value }))}
                    className="w-32 px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-transparent font-mono text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Mã tham chiếu"
                    value={payoutRefs[s.id] ?? ""}
                    onChange={(e) => setPayoutRefs((p) => ({ ...p, [s.id]: e.target.value }))}
                    className="w-28 px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-transparent text-xs"
                  />
                  <button
                    type="button"
                    disabled={payoutBusyId === s.id}
                    onClick={() => handlePayout(s.id, s.remainingAmount)}
                    className="px-3 py-1.5 rounded-lg bg-[#00A982] disabled:opacity-50 text-white text-xs font-semibold"
                  >
                    {payoutBusyId === s.id ? "Đang lưu..." : "Chi trả chủ nhà"}
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {ownerPayments.length > 0 && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 overflow-x-auto">
          <p className="px-4 py-3 font-bold text-xs text-[#102A43] dark:text-white border-b border-[#F1F5F9] dark:border-slate-800">
            Lịch sử giao dịch chi trả chủ nhà (OwnerPaymentRecord)
          </p>
          <table className="w-full text-xs">
            <thead className="text-[#64748B] border-b border-[#E2E8F0] dark:border-slate-800">
              <tr>
                <th className="text-left p-3">Mã tham chiếu</th>
                <th className="text-left p-3">Kỳ</th>
                <th className="text-left p-3">Request ID</th>
                <th className="text-right p-3">Số tiền</th>
                <th className="text-left p-3">Ngày chi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
              {ownerPayments.map((p) => (
                <tr key={p.id}>
                  <td className="p-3 font-mono font-semibold">{p.referenceCode || p.id}</td>
                  <td className="p-3">{p.period}</td>
                  <td className="p-3 font-mono text-[10px] text-[#64748B]">{p.requestId}</td>
                  <td className="p-3 text-right font-mono font-bold text-[#007F64]">{formatVND(p.amount, false, language)}</td>
                  <td className="p-3">{formatDateVN(p.paidAt.slice(0, 10))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function ProfitabilityPage() {
  const { state, activeOrganization, language } = useApp();
  const orgId = activeOrganization?.id;
  const [mode, setMode] = useState<ProfitabilityMode>("ACTUAL_OPERATION");
  const [period, setPeriod] = useState<string>(() => new Date().toISOString().slice(0, 7));
  const [selectedBuildingId, setSelectedBuildingId] = useState<string>("ALL");
  const [simOccPercent, setSimOccPercent] = useState<number>(85);
  const [allocPool, setAllocPool] = useState(10000000);
  const [allocMethod, setAllocMethod] = useState<CostAllocationMethod>("ROOMS");

  const buildings = useMemo(
    () => (orgId ? state.buildings.filter((b) => b.organizationId === orgId) : []),
    [state.buildings, orgId]
  );
  const orgRooms = useMemo(
    () => (orgId ? state.rooms.filter((r) => r.organizationId === orgId) : []),
    [state.rooms, orgId]
  );
  const orgContracts = useMemo(
    () => (orgId ? state.contracts.filter((c) => c.organizationId === orgId) : []),
    [state.contracts, orgId]
  );
  const orgInvoices = useMemo(
    () => (orgId ? state.invoices.filter((i) => i.organizationId === orgId) : []),
    [state.invoices, orgId]
  );
  const orgPayments = useMemo(
    () => (orgId ? state.payments.filter((p) => p.organizationId === orgId) : []),
    [state.payments, orgId]
  );
  const orgExpenses = useMemo(
    () => (orgId ? (state.expenses || []).filter((e) => e.organizationId === orgId) : []),
    [state.expenses, orgId]
  );
  const orgCommissions = useMemo(
    () => (orgId ? (state.commissionEntitlements || []).filter((c) => c.organizationId === orgId) : []),
    [state.commissionEntitlements, orgId]
  );
  const orgDeposits = useMemo(
    () => (orgId ? (state.deposits || []).filter((d) => d.organizationId === orgId) : []),
    [state.deposits, orgId]
  );

  const actualKpis = useMemo(
    () =>
      ProfitabilityService.calculateActualOperationKPIs({
        period,
        rooms: orgRooms,
        contracts: orgContracts,
        invoices: orgInvoices,
        payments: orgPayments,
        expenses: orgExpenses,
        commissionEntitlements: orgCommissions,
        deposits: orgDeposits,
        buildingId: selectedBuildingId,
      }),
    [period, orgRooms, orgContracts, orgInvoices, orgPayments, orgExpenses, orgCommissions, orgDeposits, selectedBuildingId]
  );

  const simKpis = useMemo(() => {
    const scopedRooms = orgRooms.filter((r) => selectedBuildingId === "ALL" || r.buildingId === selectedBuildingId);
    const avgRent = scopedRooms.length > 0 ? scopedRooms.reduce((s, r) => s + r.baseRent, 0) / scopedRooms.length : 0;
    const occCount = Math.round((scopedRooms.length * simOccPercent) / 100);
    return ProfitabilityService.calculateKPIs({
      totalRooms: scopedRooms.length,
      occupiedRooms: occCount,
      avgRentPerRoom: avgRent,
      masterLeaseCost: actualKpis.masterLeaseCost,
      operatingExpenses: actualKpis.operatingExpenses,
      brokerCommission: actualKpis.brokerCommission,
      maintenanceCosts: actualKpis.maintenanceCosts,
      depositHeldExcluded: actualKpis.depositExcludedNote,
    });
  }, [orgRooms, selectedBuildingId, simOccPercent, actualKpis]);

  const kpis = mode === "ACTUAL_OPERATION" ? actualKpis : simKpis;

  const allocation = useMemo(() => {
    const targets = buildings.map((b) => {
      const rms = orgRooms.filter((r) => r.buildingId === b.id);
      const area = rms.reduce((s, r) => s + r.area, 0);
      const rev = rms.reduce((s, r) => s + r.baseRent, 0);
      return {
        id: b.id,
        name: b.name,
        weight: allocMethod === "AREA" ? area : allocMethod === "REVENUE" ? rev : rms.length,
      };
    });
    const out = ProfitabilityService.allocateSharedCost(allocPool, allocMethod, targets);
    return out.map((o) => ({ ...o, name: targets.find((t) => t.id === o.id)?.name || o.id }));
  }, [buildings, orgRooms, allocPool, allocMethod]);

  if (!orgId) {
    return (
      <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-[#FF6846]/30 flex items-center gap-3 text-sm">
        <ShieldAlert className="w-5 h-5 text-[#FF6846]" />
        <span>Vui lòng chọn tổ chức hợp lệ trước khi xem P&L.</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#102A43] dark:text-white flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-[#00A982]" />
            Phân tích Lợi nhuận BĐS ({mode === "ACTUAL_OPERATION" ? "ACTUAL_OPERATION" : "SIMULATION"})
          </h1>
          <p className="text-xs text-[#64748B]">
            Chế độ thực tế tính trực tiếp từng hợp đồng hiệu lực theo ngày/tháng (KHÔNG lấy số phòng × giá TB). Hoa hồng lọc theo phòng/tòa nhà/kỳ, không trừ kép chi phí.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-[#CBD5E1] dark:border-slate-700 overflow-hidden text-xs font-semibold">
            <button
              type="button"
              onClick={() => setMode("ACTUAL_OPERATION")}
              className={`px-3 py-2 ${mode === "ACTUAL_OPERATION" ? "bg-[#102A43] text-white" : "bg-white dark:bg-slate-900 text-[#64748B]"}`}
            >
              Thực tế (Actual)
            </button>
            <button
              type="button"
              onClick={() => setMode("SIMULATION")}
              className={`px-3 py-2 ${mode === "SIMULATION" ? "bg-amber-600 text-white" : "bg-white dark:bg-slate-900 text-[#64748B]"}`}
            >
              Mô phỏng (Sim)
            </button>
          </div>
          <input
            type="month"
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
          />
          <select
            value={selectedBuildingId}
            onChange={(e) => setSelectedBuildingId(e.target.value)}
            className="px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
          >
            <option value="ALL">Toàn tổ chức ({buildings.length} tòa nhà)</option>
            {buildings.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </div>
      </div>

      {mode === "SIMULATION" && (
        <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 flex flex-wrap items-center justify-between gap-3 text-xs">
          <span className="font-semibold text-amber-800 dark:text-amber-300">
            Chế độ MÔ PHỎNG — sử dụng giá thuê trung bình giả định để lập kịch bản (không dùng cho báo cáo kế toán thực tế).
          </span>
          <label className="flex items-center gap-2">
            <span>Lấp đầy giả định: {simOccPercent}%</span>
            <input type="range" min={10} max={100} value={simOccPercent} onChange={(e) => setSimOccPercent(Number(e.target.value))} />
          </label>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
          <p className="text-xs text-[#64748B]">Tỷ lệ lấp đầy</p>
          <p className="font-mono text-2xl font-bold text-[#007F64] mt-1">{kpis.occupancyRate}%</p>
          <p className="text-[11px] text-[#64748B]">{actualKpis.occupiedRooms}/{actualKpis.totalRooms} phòng</p>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
          <p className="text-xs text-[#64748B]">
            {mode === "ACTUAL_OPERATION" ? `DT ghi nhận kỳ ${period}` : "DT ước tính mô phỏng"}
          </p>
          <p className="font-mono text-xl font-bold text-[#102A43] dark:text-white mt-1">{formatVND(kpis.netRevenue, false, language)}</p>
          <p className="text-[11px] text-[#64748B]">Tiềm năng: {formatVND(kpis.potentialRevenue, false, language)}</p>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
          <p className="text-xs text-[#64748B]">Lợi nhuận vận hành</p>
          <p className={`font-mono text-xl font-bold mt-1 ${kpis.operatingProfit >= 0 ? "text-[#007F64]" : "text-[#FF6846]"}`}>
            {formatVND(kpis.operatingProfit, false, language)}
          </p>
          <p className="text-[11px] text-[#64748B]">Biên LN: {kpis.operatingMarginPercent}%</p>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
          <p className="text-xs text-[#64748B]">RevPAR / Điểm hòa vốn</p>
          <p className="font-mono text-xl font-bold text-[#102A43] dark:text-white mt-1">{formatVND(kpis.revPAR, false, language)}</p>
          <p className="text-[11px] text-[#64748B]">
            Hòa vốn: {kpis.breakEvenOccupancyPercent !== null ? `${kpis.breakEvenOccupancyPercent}% (${kpis.breakEvenRooms}p)` : "—"}
          </p>
        </div>
      </div>

      {/* Distinct Revenue Dimensions Strip (V2.1) */}
      {mode === "ACTUAL_OPERATION" && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            <span className="text-[#64748B] block">DT theo hợp đồng</span>
            <span className="font-mono font-bold text-[#102A43] dark:text-white">{formatVND(actualKpis.contractedRevenue, true, language)}</span>
          </div>
          <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            <span className="text-[#64748B] block">DT ghi nhận</span>
            <span className="font-mono font-bold text-[#007F64]">{formatVND(actualKpis.recognizedRevenue, true, language)}</span>
          </div>
          <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            <span className="text-[#64748B] block">Đã lập hóa đơn</span>
            <span className="font-mono font-bold">{formatVND(actualKpis.invoicedRevenue, true, language)}</span>
          </div>
          <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            <span className="text-[#64748B] block">Tiền thực thu</span>
            <span className="font-mono font-bold text-[#007F64]">{formatVND(actualKpis.cashCollected, true, language)}</span>
          </div>
          <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            <span className="text-[#64748B] block">Công nợ</span>
            <span className="font-mono font-bold text-[#FF6846]">{formatVND(actualKpis.outstandingDebt, true, language)}</span>
          </div>
          <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            <span className="text-[#64748B] block">DT dự kiến</span>
            <span className="font-mono font-bold">{formatVND(actualKpis.projectedRevenue, true, language)}</span>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-2.5 text-sm">
          <h2 className="font-bold text-[#102A43] dark:text-white mb-2">Cấu trúc P&L chuẩn hóa ({period})</h2>
          <div className="flex justify-between"><span>Doanh thu tiền phòng thực tế</span><span className="font-mono font-semibold">{formatVND(kpis.rentalIncome, false, language)}</span></div>
          <div className="flex justify-between text-[#64748B] text-xs"><span>↳ Thất thoát phòng trống (tham khảo, không trừ kép)</span><span className="font-mono">{formatVND(kpis.vacancyLoss, false, language)}</span></div>
          <div className="flex justify-between text-[#64748B] text-xs"><span>↳ Cọc khách thuê đang giữ (loại trừ khỏi DT)</span><span className="font-mono">{formatVND(kpis.depositExcludedNote, false, language)}</span></div>
          <div className="flex justify-between pt-2 border-t border-[#F1F5F9] dark:border-slate-800"><span>Chi phí thuê tổng</span><span className="font-mono text-[#FF6846]">−{formatVND(kpis.masterLeaseCost, false, language)}</span></div>
          <div className="flex justify-between"><span>Chi phí vận hành</span><span className="font-mono text-[#FF6846]">−{formatVND(kpis.operatingExpenses, false, language)}</span></div>
          <div className="flex justify-between"><span>Chi phí bảo trì</span><span className="font-mono text-[#FF6846]">−{formatVND(kpis.maintenanceCosts, false, language)}</span></div>
          <div className="flex justify-between"><span>Hoa hồng môi giới (đã lọc theo tòa/kỳ)</span><span className="font-mono text-[#FF6846]">−{formatVND(kpis.brokerCommission, false, language)}</span></div>
          {(actualKpis.unallocatedCommission > 0 || actualKpis.unallocatedExpenses > 0) && (
            <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-800 dark:text-amber-300 space-y-1">
              {actualKpis.unallocatedCommission > 0 && (
                <div className="flex justify-between"><span>Hoa hồng chưa phân bổ tòa nhà:</span><span className="font-mono">{formatVND(actualKpis.unallocatedCommission, false, language)}</span></div>
              )}
              {actualKpis.unallocatedExpenses > 0 && (
                <div className="flex justify-between"><span>Chi phí chung chưa phân bổ:</span><span className="font-mono">{formatVND(actualKpis.unallocatedExpenses, false, language)}</span></div>
              )}
            </div>
          )}
          <div className="flex justify-between pt-2 border-t border-[#E2E8F0] dark:border-slate-800 font-bold">
            <span>Lợi nhuận vận hành ròng</span>
            <span className={`font-mono ${kpis.operatingProfit >= 0 ? "text-[#007F64]" : "text-[#FF6846]"}`}>{formatVND(kpis.operatingProfit, false, language)}</span>
          </div>
          <div className="flex flex-wrap gap-3 pt-2 text-xs">
            <Link to="/host/invoices" className="text-[#007F64] font-semibold hover:underline">Xem hóa đơn →</Link>
            <Link to="/host/brokers-commissions" className="text-[#007F64] font-semibold hover:underline">Xem hoa hồng →</Link>
            <Link to="/host/owner-settlements" className="text-[#007F64] font-semibold hover:underline">Đối soát chủ nhà →</Link>
          </div>
        </div>

        <div className="lg:col-span-5 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-3 text-sm">
          <h2 className="font-bold text-[#102A43] dark:text-white">Phân bổ chi phí chung</h2>
          <div className="grid grid-cols-2 gap-2">
            <input type="number" step={500000} value={allocPool} onChange={(e) => setAllocPool(Number(e.target.value) || 0)} className="px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent font-mono text-xs" />
            <select value={allocMethod} onChange={(e) => setAllocMethod(e.target.value as CostAllocationMethod)} className="px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent text-xs">
              <option value="ROOMS">Theo số phòng</option>
              <option value="AREA">Theo diện tích (m²)</option>
              <option value="REVENUE">Theo doanh thu</option>
            </select>
          </div>
          <div className="divide-y divide-[#F1F5F9] dark:divide-slate-800 text-xs">
            {allocation.map((a) => (
              <div key={a.id} className="py-2 flex justify-between">
                <span>{a.name}</span>
                <span className="font-mono font-bold text-[#007F64]">{formatVND(a.allocatedAmount, false, language)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function CashFlowPages({ mode }: { mode: "forecast" | "calendar" }) {
  const { state, activeOrganization, language } = useApp();
  const orgId = activeOrganization?.id;
  const [horizon, setHorizon] = useState<ForecastHorizon>("30D");

  const forecast = useMemo(
    () => (orgId ? CashFlowForecastService.forecastByHorizon(state, horizon, orgId) : null),
    [state, horizon, orgId]
  );
  const allEvents = useMemo(
    () => (orgId ? CashFlowForecastService.buildCalendarEvents(state, orgId) : []),
    [state, orgId]
  );

  if (!orgId || !forecast) {
    return (
      <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-[#FF6846]/30 flex items-center gap-3 text-sm">
        <ShieldAlert className="w-5 h-5 text-[#FF6846]" />
        <span>Vui lòng chọn tổ chức hợp lệ trước khi xem dòng tiền.</span>
      </div>
    );
  }

  const eventsToShow = mode === "calendar" ? allEvents : forecast.events;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#102A43] dark:text-white flex items-center gap-2">
            {mode === "calendar" ? <CalendarClock className="w-5 h-5 text-[#00A982]" /> : <Wallet className="w-5 h-5 text-[#00A982]" />}
            {mode === "calendar" ? "Lịch Tài chính Thu – Chi" : "Dự báo Dòng tiền (Tách ACTUAL / FORECAST)"}
          </h1>
          <p className="text-xs text-[#64748B]">
            Loại trừ tiền cọc khách thuê đang giữ khỏi tiền mặt khả dụng để tránh ảo giác thanh khoản.
          </p>
        </div>
        {mode === "forecast" && (
          <div className="flex gap-1.5">
            {(["7D", "30D", "90D", "12M"] as ForecastHorizon[]).map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => setHorizon(h)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${horizon === h ? "bg-[#102A43] text-white" : "bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 text-[#64748B]"}`}
              >
                {h}
              </button>
            ))}
          </div>
        )}
      </div>

      {forecast.shortfallWarning && (
        <div className="p-4 rounded-2xl bg-[#FFF1EE] border border-[#FF6846]/30 flex items-center gap-2.5 text-sm text-[#FF6846] font-semibold">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          Cảnh báo thiếu hụt thanh khoản dự kiến trong kỳ {horizon}: {formatVND(forecast.projectedEndingCash, false, language)}.
        </div>
      )}

      {mode === "forecast" && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            <p className="text-xs text-[#64748B]">Tiền khả dụng (đã trừ cọc)</p>
            <p className="font-mono text-xl font-bold text-[#102A43] dark:text-white mt-1">{formatVND(forecast.freeOpeningCash, false, language)}</p>
            <p className="text-[11px] text-[#64748B]">Cọc loại trừ: {formatVND(forecast.heldTenantDeposits, false, language)}</p>
          </div>
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            <p className="text-xs text-[#64748B]">Dự thu (FORECAST)</p>
            <p className="font-mono text-xl font-bold text-[#007F64] mt-1">{formatVND(forecast.forecastInflow, false, language)}</p>
            <p className="text-[11px] text-[#64748B]">Thực thu: {formatVND(forecast.actualInflow, false, language)}</p>
          </div>
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            <p className="text-xs text-[#64748B]">Dự chi (FORECAST)</p>
            <p className="font-mono text-xl font-bold text-[#FF6846] mt-1">{formatVND(forecast.forecastOutflow, false, language)}</p>
            <p className="text-[11px] text-[#64748B]">Thực chi: {formatVND(forecast.actualOutflow, false, language)}</p>
          </div>
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            <p className="text-xs text-[#64748B]">Số dư dự phóng cuối kỳ</p>
            <p className={`font-mono text-xl font-bold mt-1 ${forecast.projectedEndingCash >= 0 ? "text-[#007F64]" : "text-[#FF6846]"}`}>
              {formatVND(forecast.projectedEndingCash, false, language)}
            </p>
            <p className="text-[11px] text-[#64748B]">Đến {formatDateVN(forecast.endDate)}</p>
          </div>
        </div>
      )}

      <div className="overflow-x-auto rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
        <table className="w-full text-sm">
          <thead className="text-xs text-[#64748B] border-b border-[#E2E8F0] dark:border-slate-800">
            <tr>
              <th className="text-left p-4">Ngày</th>
              <th className="text-left p-4">Nội dung</th>
              <th className="text-left p-4">Loại</th>
              <th className="text-left p-4">Cơ sở</th>
              <th className="text-right p-4">Số tiền</th>
              <th className="text-left p-4">Trạng thái</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
            {eventsToShow.slice(0, 40).map((ev) => (
              <tr key={ev.id}>
                <td className="p-4 text-xs font-mono">{formatDateVN(ev.date)}</td>
                <td className="p-4 font-medium">{ev.title}</td>
                <td className="p-4 text-xs">{ev.kind}</td>
                <td className="p-4 text-[11px] font-bold">
                  <span className={ev.actualOrForecast === "ACTUAL" ? "text-[#007F64]" : "text-amber-600"}>
                    {ev.actualOrForecast}
                  </span>
                </td>
                <td className={`p-4 text-right font-mono font-semibold ${ev.direction === "INFLOW" ? "text-[#007F64]" : "text-[#FF6846]"}`}>
                  {ev.direction === "INFLOW" ? "+" : "−"}{formatVND(ev.amount, false, language)}
                </td>
                <td className="p-4 text-xs">{ev.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
