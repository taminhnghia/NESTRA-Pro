import { useMemo, useState } from "react";
import {
  ArrowLeftRight,
  Lock,
  LockOpen,
  PackageCheck,
  PieChart,
  TrendingUp,
} from "lucide-react";
import { useApp } from "@/src/contexts/AppContext";
import { EnterpriseOpsService } from "@/src/services/EnterpriseOpsService";
import { computeCashAccountBalance } from "@/src/services/OwnerPayoutCoordinator";
import { runAppTransaction } from "@/src/services/TransactionRunner";
import { formatDateVN, formatVND } from "@/src/utils/format";

export function EnterpriseOpsHubPage() {
  const { state, activeOrganization, currentAccount, mutateState, applyCommittedTransactionState, language } = useApp();
  const orgId = activeOrganization?.id || "";

  const [tab, setTab] = useState<"procurement" | "transfers" | "closing" | "budget" | "roi">("procurement");
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Internal transfer draft
  const [fromId, setFromId] = useState("");
  const [toId, setToId] = useState("");
  const [transferAmt, setTransferAmt] = useState(5_000_000);
  const [transferNote, setTransferNote] = useState("Điều chuyển quỹ nội bộ vận hành");
  const [reopenReason, setReopenReason] = useState<Record<string, string>>({});

  const suppliers = useMemo(
    () => (state.suppliers || []).filter((s) => s.organizationId === orgId),
    [state.suppliers, orgId]
  );
  const pos = useMemo(
    () => (state.procurementOrders || []).filter((p) => p.organizationId === orgId),
    [state.procurementOrders, orgId]
  );
  const cashAccounts = useMemo(
    () => (state.cashAccounts || []).filter((a) => a.organizationId === orgId),
    [state.cashAccounts, orgId]
  );
  const transfers = useMemo(
    () => (state.cashTransfers || []).filter((t) => t.organizationId === orgId),
    [state.cashTransfers, orgId]
  );
  const closings = useMemo(
    () => (state.monthEndClosings || []).filter((c) => c.organizationId === orgId),
    [state.monthEndClosings, orgId]
  );
  const budgetLines = useMemo(
    () => (state.budgetLines || []).filter((b) => b.organizationId === orgId),
    [state.budgetLines, orgId]
  );
  const investments = useMemo(
    () => (state.propertyInvestments || []).filter((i) => i.organizationId === orgId),
    [state.propertyInvestments, orgId]
  );

  const currentPeriod = new Date().toISOString().slice(0, 7);
  const budgetComparison = useMemo(
    () =>
      EnterpriseOpsService.compareBudgetVsActual(
        budgetLines,
        (state.expenses || []).filter((e) => e.organizationId === orgId),
        budgetLines[0]?.period || currentPeriod
      ),
    [budgetLines, state.expenses, orgId, currentPeriod]
  );

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    const fromAcc = cashAccounts.find((a) => a.id === (fromId || cashAccounts[0]?.id));
    const toAcc = cashAccounts.find((a) => a.id === (toId || cashAccounts[1]?.id));
    if (!fromAcc || !toAcc) {
      setFeedback({ type: "err", text: "Cần ít nhất 2 quỹ tiền mặt/ngân hàng để chuyển nội bộ." });
      return;
    }
    const reqId = `ctr-ui-${fromAcc.id}-${toAcc.id}-${transferAmt}-${currentPeriod}-${Date.now()}`;
    const txRes = await runAppTransaction({
      requestId: reqId,
      domain: "INTERNAL_TRANSFER",
      account: currentAccount,
      organizationId: orgId,
      allowedRoles: ["landlord", "org_owner", "property_manager", "accountant", "admin", "super_admin"],
      accountingPeriod: currentPeriod,
      requireResourceOwnership: true,
      resolveResourceOrgId: (auth) =>
        (auth.cashAccounts || []).find((a) => a.id === fromAcc.id)?.organizationId,
      payload: { fromAccountId: fromAcc.id, toAccountId: toAcc.id, amount: transferAmt, note: transferNote },
      fallbackState: state,
      execute: (auth) => {
        const authFrom = (auth.cashAccounts || []).find((a) => a.id === fromAcc.id);
        const authTo = (auth.cashAccounts || []).find((a) => a.id === toAcc.id);
        if (!authFrom || !authTo) return { ok: false, error: "Không tìm thấy quỹ nguồn hoặc quỹ đích." };
        const res = EnterpriseOpsService.executeInternalCashTransfer({
          requestId: reqId,
          organizationId: orgId,
          fromAccount: authFrom,
          toAccount: authTo,
          amount: transferAmt,
          note: transferNote,
          actor: currentAccount.name,
          actorRole: currentAccount.role,
          monthEndClosings: auth.monthEndClosings,
          deposits: auth.deposits,
          existingTransfers: auth.cashTransfers || [],
          existingCashTransactions: auth.cashTransactions || [],
          existingPostings: auth.financialPostings || [],
        });
        if (!res.ok || !res.transfer) return { ok: false, error: res.error || "Không thể chuyển quỹ nội bộ." };
        return {
          ok: true,
          resultRef: res.transfer.id,
          summary: `Chuyển quỹ nội bộ ${formatVND(transferAmt, false, language)} ${authFrom.name} → ${authTo.name}`,
          nextState: {
            ...auth,
            cashTransfers: [res.transfer, ...(auth.cashTransfers || [])],
            cashTransactions: [res.cashOut!, res.cashIn!, ...(auth.cashTransactions || [])],
            financialPostings: res.posting ? [res.posting, ...(auth.financialPostings || [])] : auth.financialPostings,
          },
        };
      },
      onCommitted: ({ nextState, revision, persistedAt }) => {
        applyCommittedTransactionState(nextState, revision, persistedAt);
      },
    });
    if (!txRes.ok) {
      setFeedback({ type: "err", text: txRes.error || "Không thể chuyển quỹ nội bộ." });
      return;
    }
    setFeedback({
      type: "ok",
      text: `Đã chuyển quỹ nội bộ ${formatVND(transferAmt, false, language)} từ ${fromAcc.name} → ${toAcc.name} qua Transaction Engine V3 (không tính vào DT/CP).`,
    });
  };

  const handleToggleChecklist = (closingId: string, idx: number) => {
    mutateState((prev) => ({
      ...prev,
      monthEndClosings: (prev.monthEndClosings || []).map((c) => {
        if (c.id !== closingId || c.status === "LOCKED") return c;
        const nextList = c.checklist.map((item, i) => (i === idx ? { ...item, checked: !item.checked } : item));
        return { ...c, checklist: nextList };
      }),
    }));
  };

  const handleLock = async (closingId: string) => {
    const c = closings.find((x) => x.id === closingId);
    if (!c) return;
    const reqId = `close-${c.id}-${c.period}-${Date.now()}`;
    const txRes = await runAppTransaction({
      requestId: reqId,
      domain: "PERIOD_CLOSE",
      account: currentAccount,
      organizationId: orgId,
      allowedRoles: ["landlord", "org_owner", "accountant", "admin", "super_admin"],
      accountingPeriod: c.period,
      requireResourceOwnership: true,
      resolveResourceOrgId: (auth) =>
        (auth.monthEndClosings || []).find((x) => x.id === closingId)?.organizationId,
      payload: { closingId, period: c.period, action: "LOCK" },
      fallbackState: state,
      execute: (auth) => {
        const authClosing = (auth.monthEndClosings || []).find((x) => x.id === closingId);
        if (!authClosing) return { ok: false, error: "Không tìm thấy kỳ kế toán." };
        const res = EnterpriseOpsService.lockPeriod(authClosing, currentAccount.name);
        if (!res.ok || !res.updated) return { ok: false, error: res.error || "Chưa đủ điều kiện khóa sổ." };
        return {
          ok: true,
          resultRef: closingId,
          summary: `Khóa sổ kỳ ${authClosing.period}`,
          nextState: {
            ...auth,
            monthEndClosings: (auth.monthEndClosings || []).map((x) => (x.id === closingId ? res.updated! : x)),
          },
        };
      },
      onCommitted: ({ nextState, revision, persistedAt }) => {
        applyCommittedTransactionState(nextState, revision, persistedAt);
      },
    });
    if (!txRes.ok) {
      setFeedback({ type: "err", text: txRes.error || "Chưa đủ điều kiện khóa sổ." });
      return;
    }
    setFeedback({ type: "ok", text: `Đã khóa sổ kỳ ${c.period} qua Transaction Engine V3.` });
  };

  const handleReopen = async (closingId: string) => {
    const c = closings.find((x) => x.id === closingId);
    if (!c) return;
    const reason = reopenReason[closingId] || "";
    const reqId = `reopen-${c.id}-${c.period}-${Date.now()}`;
    const txRes = await runAppTransaction({
      requestId: reqId,
      domain: "POST_LOCK_ADJUSTMENT",
      account: currentAccount,
      organizationId: orgId,
      allowedRoles: ["org_owner", "admin", "super_admin"],
      accountingPeriod: c.period,
      requireResourceOwnership: true,
      resolveResourceOrgId: (auth) =>
        (auth.monthEndClosings || []).find((x) => x.id === closingId)?.organizationId,
      payload: { closingId, period: c.period, action: "REOPEN", reason },
      fallbackState: state,
      execute: (auth) => {
        const authClosing = (auth.monthEndClosings || []).find((x) => x.id === closingId);
        if (!authClosing) return { ok: false, error: "Không tìm thấy kỳ kế toán." };
        const res = EnterpriseOpsService.reopenPeriod(authClosing, currentAccount.name, reason);
        if (!res.ok || !res.updated) return { ok: false, error: res.error || "Không mở lại được kỳ kế toán." };
        return {
          ok: true,
          resultRef: closingId,
          summary: `Mở lại kỳ ${authClosing.period}: ${reason}`,
          nextState: {
            ...auth,
            monthEndClosings: (auth.monthEndClosings || []).map((x) => (x.id === closingId ? res.updated! : x)),
          },
        };
      },
      onCommitted: ({ nextState, revision, persistedAt }) => {
        applyCommittedTransactionState(nextState, revision, persistedAt);
      },
    });
    if (!txRes.ok) {
      setFeedback({ type: "err", text: txRes.error || "Không mở lại được kỳ kế toán." });
      return;
    }
    setReopenReason((prev) => ({ ...prev, [closingId]: "" }));
    setFeedback({ type: "ok", text: `Đã mở lại kỳ ${c.period} qua Transaction Engine V3 và lưu lịch sử kiểm toán.` });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#102A43] dark:text-white flex items-center gap-2">
            <PieChart className="w-5 h-5 text-[#00A982]" />
            Enterprise OS — Mua sắm, Quỹ Nội bộ, Khóa sổ & ROI
          </h1>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "procurement", label: `Mua sắm & NCC (${pos.length})` },
            { id: "transfers", label: `Chuyển quỹ (${transfers.length})` },
            { id: "closing", label: `Khóa sổ (${closings.length})` },
            { id: "budget", label: "Ngân sách" },
            { id: "roi", label: `ROI Đầu tư (${investments.length})` },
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

      {tab === "procurement" && (
        <div className="space-y-4">
          <div className="overflow-x-auto rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            <table className="w-full text-xs">
              <thead className="border-b border-[#E2E8F0] dark:border-slate-800 text-[#64748B]">
                <tr>
                  <th className="text-left p-3">Mã PO</th>
                  <th className="text-left p-3">Nhà cung cấp</th>
                  <th className="text-left p-3">Hạng mục</th>
                  <th className="text-right p-3">Tổng tiền</th>
                  <th className="text-left p-3">Trạng thái</th>
                  <th className="text-right p-3">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
                {pos.map((p) => (
                  <tr key={p.id}>
                    <td className="p-3 font-mono font-bold text-[#007F64]">{p.poCode}</td>
                    <td className="p-3">{suppliers.find((s) => s.id === p.supplierId)?.name || p.supplierId}</td>
                    <td className="p-3">{p.items.map((i) => `${i.name} × ${i.quantity}`).join(", ")}</td>
                    <td className="p-3 text-right font-mono font-bold">{formatVND(p.totalAmount, false, language)}</td>
                    <td className="p-3 font-semibold">{p.status}</td>
                    <td className="p-3 text-right">
                      {p.status !== "RECEIVED" && (
                        <button
                          type="button"
                          onClick={async () => {
                            const reqId = `grn-${p.id}-${Date.now()}`;
                            const txRes = await runAppTransaction({
                              requestId: reqId,
                              domain: "PROCUREMENT_RECEIPT",
                              account: currentAccount,
                              organizationId: orgId,
                              allowedRoles: ["landlord", "org_owner", "property_manager", "building_manager", "receptionist", "accountant", "admin", "super_admin"],
                              accountingPeriod: currentPeriod,
                              requireResourceOwnership: true,
                              resolveResourceOrgId: (auth) =>
                                (auth.procurementOrders || []).find((x) => x.id === p.id)?.organizationId,
                              payload: { poId: p.id, poCode: p.poCode, totalAmount: p.totalAmount },
                              fallbackState: state,
                              execute: (auth) => {
                                const target = (auth.procurementOrders || []).find((x) => x.id === p.id);
                                if (!target) return { ok: false, error: "Không tìm thấy đơn mua hàng." };
                                if (target.status === "RECEIVED") return { ok: false, error: "Đơn mua hàng đã được nhận trước đó." };
                                return {
                                  ok: true,
                                  resultRef: p.id,
                                  summary: `Nhận GRN đơn mua ${p.poCode}`,
                                  nextState: {
                                    ...auth,
                                    procurementOrders: (auth.procurementOrders || []).map((x) =>
                                      x.id === p.id ? { ...x, status: "RECEIVED", receivedAt: new Date().toISOString() } : x
                                    ),
                                  },
                                };
                              },
                              onCommitted: ({ nextState, revision, persistedAt }) => {
                                applyCommittedTransactionState(nextState, revision, persistedAt);
                              },
                            });
                            if (!txRes.ok) {
                              setFeedback({ type: "err", text: txRes.error || "Không nhận được GRN." });
                              return;
                            }
                            setFeedback({ type: "ok", text: `Đã xác nhận nhận hàng (GRN) cho đơn ${p.poCode} qua Transaction Engine V3.` });
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#00A982] text-white font-semibold"
                        >
                          <PackageCheck className="w-3 h-3" /> Nhận GRN
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            {suppliers.map((s) => (
              <div key={s.id} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
                <p className="font-mono font-bold text-[#007F64]">{s.code}</p>
                <p className="font-bold text-sm text-[#102A43] dark:text-white">{s.name}</p>
                <p className="text-[#64748B]">{s.category} · {s.phone}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "transfers" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {cashAccounts.map((a) => (
              <div key={a.id} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 text-xs">
                <p className="text-[#64748B]">{a.name}</p>
                <p className="font-mono text-lg font-bold text-[#007F64] mt-1 tabular-nums">
                  {formatVND(computeCashAccountBalance(a, state.cashTransactions || []), false, language)}
                </p>
              </div>
            ))}
          </div>

          <form onSubmit={handleTransfer} className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
            <select value={fromId || cashAccounts[0]?.id || ""} onChange={(e) => setFromId(e.target.value)} className="px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent">
              {cashAccounts.map((a) => <option key={a.id} value={a.id}>Từ: {a.name}</option>)}
            </select>
            <select value={toId || cashAccounts[1]?.id || ""} onChange={(e) => setToId(e.target.value)} className="px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent">
              {cashAccounts.map((a) => <option key={a.id} value={a.id}>Đến: {a.name}</option>)}
            </select>
            <input type="number" min={1} value={transferAmt} onChange={(e) => setTransferAmt(Number(e.target.value))} className="px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent font-mono" />
            <button type="submit" className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#102A43] text-white font-semibold">
              <ArrowLeftRight className="w-3.5 h-3.5" /> Chuyển quỹ nội bộ
            </button>
            <input value={transferNote} onChange={(e) => setTransferNote(e.target.value)} placeholder="Diễn giải" className="px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent md:col-span-4" />
          </form>

          <div className="p-4 rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/50 text-xs space-y-1.5">
            <p className="font-bold text-[#102A43] dark:text-white">Lịch sử chuyển quỹ nội bộ ({transfers.length}) — Không ghi nhận DT/CP</p>
            {transfers.map((tr) => (
              <div key={tr.id} className="flex justify-between py-1 border-b border-[#E2E8F0] dark:border-slate-700 last:border-0">
                <span>{formatDateVN(tr.createdAt)} · {tr.note}</span>
                <span className="font-mono font-bold">{formatVND(tr.amount, false, language)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "closing" && (
        <div className="space-y-4">
          {closings.map((c) => (
            <div key={c.id} className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-base font-bold text-[#102A43] dark:text-white">Kỳ kế toán {c.period}</span>
                <span className={`px-2.5 py-1 rounded-full font-semibold ${c.status === "LOCKED" ? "bg-[#102A43] text-white" : "bg-[#E5F8F2] text-[#007F64]"}`}>
                  {c.status === "LOCKED" ? "ĐÃ KHÓA SỔ" : "ĐANG MỞ"}
                </span>
              </div>
              <div className="space-y-1.5">
                {c.checklist.map((item, idx) => (
                  <label key={item.key} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={item.checked}
                      disabled={c.status === "LOCKED"}
                      onChange={() => handleToggleChecklist(c.id, idx)}
                    />
                    <span className={item.checked ? "line-through text-[#64748B]" : "font-medium"}>{item.label}</span>
                  </label>
                ))}
              </div>
              {c.status === "OPEN" ? (
                <button type="button" onClick={() => handleLock(c.id)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#102A43] text-white font-semibold">
                  <Lock className="w-3.5 h-3.5" /> Khóa sổ kỳ {c.period}
                </button>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <input value={reopenReason[c.id] || ""} onChange={(e) => setReopenReason((prev) => ({ ...prev, [c.id]: e.target.value }))} placeholder="Bắt buộc nhập lý do mở lại kỳ..." className="flex-1 px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent" />
                  <button type="button" onClick={() => handleReopen(c.id)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 text-white font-semibold">
                    <LockOpen className="w-3.5 h-3.5" /> Mở lại kỳ
                  </button>
                </div>
              )}
              {(c.reopenHistory || []).length > 0 && (
                <div className="pt-2 border-t border-[#F1F5F9] dark:border-slate-800 space-y-1 text-[11px] text-[#64748B]">
                  <p className="font-semibold">Lịch sử mở lại:</p>
                  {(c.reopenHistory || []).map((h, i) => (
                    <p key={i}>{formatDateVN(h.at)} · {h.actor}: {h.reason}</p>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === "budget" && (
        <div className="overflow-x-auto rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
          <table className="w-full text-xs">
            <thead className="border-b border-[#E2E8F0] dark:border-slate-800 text-[#64748B]">
              <tr>
                <th className="text-left p-3">Kỳ</th>
                <th className="text-left p-3">Danh mục</th>
                <th className="text-right p-3">Ngân sách</th>
                <th className="text-right p-3">Thực tế</th>
                <th className="text-right p-3">Chênh lệch</th>
                <th className="text-right p-3">Tỷ lệ dùng</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
              {budgetComparison.map((row) => (
                <tr key={row.id}>
                  <td className="p-3 font-mono">{row.period}</td>
                  <td className="p-3 font-medium">{row.category}</td>
                  <td className="p-3 text-right font-mono">{formatVND(row.budgetAmount, false, language)}</td>
                  <td className="p-3 text-right font-mono font-bold">{formatVND(row.actualAmount, false, language)}</td>
                  <td className={`p-3 text-right font-mono font-bold ${row.overBudget ? "text-[#FF6846]" : "text-[#007F64]"}`}>
                    {row.variance > 0 ? "+" : ""}{formatVND(row.variance, false, language)}
                  </td>
                  <td className={`p-3 text-right font-mono font-bold ${row.overBudget ? "text-[#FF6846]" : ""}`}>{row.utilizationPercent}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "roi" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {investments.map((inv) => {
            const totalRev = state.invoices
              .filter((i) => i.organizationId === orgId && i.status !== "CANCELLED")
              .reduce((s, i) => s + i.paidAmount, 0);
            const monthlyRev = Math.round(totalRev / Math.max(1, investments.length));
            const monthlyExp = Math.round(monthlyRev * 0.55);
            const res = EnterpriseOpsService.analyzeInvestmentPerformance({
              investment: inv,
              monthlyRevenue: monthlyRev,
              monthlyOperatingExpenses: monthlyExp,
              remainingMonths: 24,
            });
            return (
              <div key={inv.id} className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 text-xs space-y-2">
                <p className="font-mono font-bold text-[#007F64] flex items-center gap-1.5"><TrendingUp className="w-4 h-4" /> {inv.investmentCode}</p>
                <p className="font-bold text-sm text-[#102A43] dark:text-white">{inv.title}</p>
                <div className="grid grid-cols-2 gap-2 pt-1 font-mono">
                  <span>Vốn đầu tư: <strong>{formatVND(res.totalInitialCapital, true, language)}</strong></span>
                  <span>Lãi/tháng (ước): <strong className="text-[#007F64]">{formatVND(res.monthlyProfit, true, language)}</strong></span>
                  <span>Hoàn vốn: <strong>{res.paybackMonths ? `${res.paybackMonths} tháng` : "—"}</strong></span>
                  <span>ROI/năm: <strong className="text-[#007F64]">{res.roiAnnualPercent ?? 0}%</strong></span>
                </div>
                <p className="text-[11px] font-semibold text-[#102A43] dark:text-slate-300 pt-1">Khuyến nghị: {res.recommendation}</p>
              </div>
            );
          })}
          {investments.length === 0 && <p className="text-xs text-[#64748B]">Chưa có hồ sơ đầu tư CAPEX nào trong tổ chức hiện tại.</p>}
        </div>
      )}
    </div>
  );
}
