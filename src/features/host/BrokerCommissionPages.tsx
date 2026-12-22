import { useState } from "react";
import { Award, CheckCircle2, Handshake, RotateCcw, ShieldAlert, Users, Wallet } from "lucide-react";
import { useApp } from "@/src/contexts/AppContext";
import { BrokerNetworkService } from "@/src/services/BrokerNetworkService";
import { COMMISSION_TRANSITIONS, buildCommissionRequestId } from "@/src/services/CommissionCoordinator";
import { formatDateVN, formatVND } from "@/src/utils/format";

export function BrokerCommissionHubPage() {
  const {
    state,
    approveCommissionEntitlement,
    payCommissionEntitlementAsync,
    reverseCommissionEntitlement,
    recordCommissionClawbackRefund,
    createCommissionDispute,
    language,
  } = useApp();

  const [tab, setTab] = useState<"entitlements" | "clawbacks" | "policies" | "brokers" | "disputes">("entitlements");
  const [feedback, setFeedback] = useState<{ type: "ok" | "err" | "warn"; text: string } | null>(null);
  const [busyPayId, setBusyPayId] = useState<string | null>(null);

  // Per-entitlement interactive draft states (no hardcoded reasons, stable requestId per payment intent!)
  const [payAmounts, setPayAmounts] = useState<Record<string, string>>({});
  const [payRequestIds, setPayRequestIds] = useState<Record<string, string>>({});
  const [lastSubmittedIntent, setLastSubmittedIntent] = useState<Record<string, { requestId: string; amount: number }>>({});
  const [disputeReasons, setDisputeReasons] = useState<Record<string, string>>({});
  const [reversalReasons, setReversalReasons] = useState<Record<string, string>>({});
  const [openModal, setOpenModal] = useState<{ id: string; mode: "dispute" | "reverse" } | null>(null);
  const [refundDrafts, setRefundDrafts] = useState<Record<string, string>>({});

  const agencies = state.brokerAgencies || [];
  const brokers = state.brokers || [];
  const deals = state.brokerDeals || [];
  const leads = state.brokerLeads || [];
  const policies = state.commissionPolicies || [];
  const entitlements = state.commissionEntitlements || [];
  const payments = state.commissionPayments || [];
  const clawbacks = state.commissionClawbacks || [];
  const leadDisputes = state.leadDisputes || [];
  const commDisputes = state.commissionDisputes || [];

  const getStableRequestId = (id: string, amount: number) => {
    const existing = payRequestIds[id];
    if (existing) return existing;
    const generated = buildCommissionRequestId(id, String(Math.round(amount)));
    setPayRequestIds((prev) => ({ ...prev, [id]: generated }));
    return generated;
  };

  const handlePay = async (id: string, remaining: number, retryIntent?: { requestId: string; amount: number }) => {
    if (busyPayId) return;
    const rawAmt = retryIntent ? retryIntent.amount : Number(payAmounts[id] ?? remaining);
    if (!Number.isFinite(rawAmt) || rawAmt <= 0) {
      setFeedback({ type: "err", text: "Vui lòng nhập số tiền chi trả lớn hơn 0." });
      return;
    }
    const requestId = retryIntent ? retryIntent.requestId : getStableRequestId(id, rawAmt);
    setBusyPayId(id);
    try {
      const res = await payCommissionEntitlementAsync(id, rawAmt, { requestId, method: "bank_transfer" });

      if (res.ok && res.duplicate) {
        setFeedback({
          type: "warn",
          text: `Yêu cầu trùng (${requestId}) đã được chặn an toàn — không phát sinh chi trả kép.`,
        });
        return;
      }
      if (!res.ok) {
        setFeedback({ type: "err", text: res.error || "Không thể ghi nhận chi trả hoa hồng vào IndexedDB." });
        return;
      }

      setLastSubmittedIntent((prev) => ({ ...prev, [id]: { requestId, amount: rawAmt } }));
      if (!retryIntent) {
        setPayRequestIds((prev) => {
          const next = { ...prev };
          delete next[id];
          return next;
        });
        setPayAmounts((prev) => {
          const next = { ...prev };
          delete next[id];
          return next;
        });
      }
      setFeedback({
        type: "ok",
        text: `Đã chi trả & lưu IndexedDB thành công ${formatVND(rawAmt, false, language)} (mã yêu cầu: ${requestId}).`,
      });
    } finally {
      setBusyPayId(null);
    }
  };

  const handleApprove = (id: string) => {
    const res = approveCommissionEntitlement(id);
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error || "Không thể duyệt khoản hoa hồng này." });
      return;
    }
    setFeedback({ type: "ok", text: "Đã duyệt khoản hoa hồng." });
  };

  const handleSubmitDispute = (id: string) => {
    const reason = (disputeReasons[id] || "").trim();
    if (!reason) {
      setFeedback({ type: "err", text: "Vui lòng nhập lý do tranh chấp rõ ràng." });
      return;
    }
    const res = createCommissionDispute(id, reason);
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error || "Không thể mở tranh chấp." });
      return;
    }
    setDisputeReasons((prev) => ({ ...prev, [id]: "" }));
    setOpenModal(null);
    setFeedback({ type: "ok", text: "Đã mở hồ sơ tranh chấp hoa hồng." });
  };

  const handleSubmitReverse = async (id: string) => {
    const reason = (reversalReasons[id] || "").trim();
    if (!reason) {
      setFeedback({ type: "err", text: "Vui lòng nhập lý do đảo / thu hồi hoa hồng." });
      return;
    }
    const res = await reverseCommissionEntitlement(id, reason);
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error || "Không thể đảo khoản hoa hồng." });
      return;
    }
    setReversalReasons((prev) => ({ ...prev, [id]: "" }));
    setOpenModal(null);
    setFeedback({ type: "ok", text: "Đã đảo bút toán hoa hồng và tạo khoản phải thu hồi nếu đã chi trả." });
  };

  const handleRefundClawback = async (cbId: string, remaining: number) => {
    const raw = Number(refundDrafts[cbId] ?? remaining);
    const res = await recordCommissionClawbackRefund(cbId, raw, undefined, "Hoàn trả hoa hồng thu hồi");
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error || "Không thể ghi nhận hoàn tiền thu hồi." });
      return;
    }
    setRefundDrafts((prev) => {
      const next = { ...prev };
      delete next[cbId];
      return next;
    });
    setFeedback({ type: "ok", text: `Đã ghi nhận thu hồi ${formatVND(raw, false, language)}.` });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#102A43] dark:text-white">
            Mạng lưới Môi giới & Động cơ Hoa hồng
          </h1>
          <p className="text-xs text-[#64748B]">
            Chi trả từng phần / toàn phần nguyên tử (chống chi kép bằng requestId), đảo hoa hồng tạo phải thu hồi và kiểm soát tranh chấp thực tế.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "entitlements", label: `Khoản hoa hồng (${entitlements.length})` },
            { id: "clawbacks", label: `Phải thu hồi (${clawbacks.length})` },
            { id: "policies", label: `Chính sách (${policies.length})` },
            { id: "brokers", label: `Sàn & Môi giới (${brokers.length})` },
            { id: "disputes", label: `Tranh chấp (${leadDisputes.length + commDisputes.length})` },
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
        <div
          className={`p-3 rounded-xl text-xs font-semibold ${
            feedback.type === "ok"
              ? "bg-[#E5F8F2] text-[#007F64]"
              : feedback.type === "warn"
              ? "bg-amber-50 text-amber-800 border border-amber-200"
              : "bg-[#FFF1EE] text-[#FF6846]"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {tab === "entitlements" && (
        <div className="space-y-4">
          {entitlements.map((e) => {
            const allowed = COMMISSION_TRANSITIONS[e.status] || [];
            const canApprove = allowed.includes("APPROVED") && (e.status === "PENDING_ELIGIBILITY" || e.status === "ELIGIBLE" || e.status === "PENDING_APPROVAL");
            const canPay = e.remainingAmount > 0 && (e.status === "APPROVED" || e.status === "PARTIALLY_PAID");
            const canDispute = allowed.includes("DISPUTED");
            const canReverse = allowed.includes("REVERSED");
            const txList = payments.filter((p) => p.entitlementId === e.id);
            const lastIntent = lastSubmittedIntent[e.id];

            return (
              <div key={e.id} className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Wallet className="w-4 h-4 text-[#00A982]" />
                    <span className="font-mono font-bold text-[#102A43] dark:text-white">{e.policySnapshot.code}</span>
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#E5F8F2] text-[#007F64] font-semibold">{e.commissionType}</span>
                    <span className="text-xs font-bold px-2 py-0.5 rounded bg-[#F5F7FA] dark:bg-slate-800">{e.status}</span>
                  </div>
                  <div className="text-right">
                    <span className="font-mono text-lg font-bold text-[#007F64] tabular-nums block">
                      {formatVND(e.grossAmount, false, language)}
                    </span>
                    <span className="text-[11px] text-[#64748B]">
                      Đã chi: <strong className="font-mono text-[#007F64]">{formatVND(e.paidAmount, false, language)}</strong> · Còn lại:{" "}
                      <strong className="font-mono text-[#FF6846]">{formatVND(e.remainingAmount, false, language)}</strong>
                    </span>
                  </div>
                </div>

                <p className="text-xs text-[#64748B]">{e.explanation}</p>
                <div className="flex flex-wrap gap-2">
                  {e.splits.map((s) => (
                    <span key={s.recipientId} className="px-2.5 py-1 rounded-lg bg-[#F5F7FA] dark:bg-slate-800 text-xs">
                      {s.recipientName} ({s.percent}%): <strong className="font-mono">{formatVND(s.amount, false, language)}</strong>
                    </span>
                  ))}
                </div>

                {txList.length > 0 && (
                  <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-slate-800/60 space-y-1">
                    <p className="text-[11px] font-semibold text-[#64748B]">Lịch sử chi trả ({txList.length} giao dịch):</p>
                    {txList.map((tx) => (
                      <div key={tx.id} className="flex flex-wrap items-center justify-between text-xs gap-2">
                        <span className="font-mono">{tx.requestId}</span>
                        <span>{formatDateVN(tx.paidAt)}</span>
                        <span className="font-mono font-bold text-[#007F64]">{formatVND(tx.amount, false, language)}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#F1F5F9] dark:border-slate-800">
                  {canApprove && (
                    <button
                      type="button"
                      onClick={() => handleApprove(e.id)}
                      className="px-3 py-1.5 rounded-lg bg-[#102A43] text-white text-xs font-semibold"
                    >
                      Duyệt hoa hồng
                    </button>
                  )}

                  {canPay && (
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="number"
                        min={1}
                        max={e.remainingAmount}
                        placeholder={String(e.remainingAmount)}
                        value={payAmounts[e.id] ?? ""}
                        onChange={(ev) => setPayAmounts((prev) => ({ ...prev, [e.id]: ev.target.value }))}
                        className="w-36 px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-transparent font-mono text-xs"
                      />
                      <button
                        type="button"
                        disabled={busyPayId === e.id}
                        onClick={() => handlePay(e.id, e.remainingAmount)}
                        className="px-3 py-1.5 rounded-lg bg-[#00A982] hover:bg-[#007F64] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold"
                      >
                        {busyPayId === e.id
                          ? "Đang lưu IndexedDB..."
                          : `Chi trả (tối đa ${formatVND(e.remainingAmount, false, language)})`}
                      </button>
                    </div>
                  )}

                  {lastIntent && (
                    <button
                      type="button"
                      onClick={() => handlePay(e.id, e.remainingAmount, lastIntent)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-300 bg-amber-50 text-amber-800 text-[11px] font-semibold"
                      title="Kiểm tra idempotency bằng cách gửi lại cùng requestId"
                    >
                      <RotateCcw className="w-3 h-3" /> Thử lại cùng requestId
                    </button>
                  )}

                  {canDispute && (
                    <button
                      type="button"
                      onClick={() => setOpenModal(openModal?.id === e.id && openModal.mode === "dispute" ? null : { id: e.id, mode: "dispute" })}
                      className="px-3 py-1.5 rounded-lg border border-[#CBD5E1] dark:border-slate-700 text-xs font-semibold"
                    >
                      Mở tranh chấp
                    </button>
                  )}
                  {canReverse && (
                    <button
                      type="button"
                      onClick={() => setOpenModal(openModal?.id === e.id && openModal.mode === "reverse" ? null : { id: e.id, mode: "reverse" })}
                      className="px-3 py-1.5 rounded-lg text-[#FF6846] bg-[#FFF1EE] text-xs font-semibold"
                    >
                      Đảo / Thu hồi
                    </button>
                  )}
                </div>

                {openModal?.id === e.id && openModal.mode === "dispute" && (
                  <div className="flex flex-col sm:flex-row gap-2 p-3 rounded-xl bg-[#F8FAFC] dark:bg-slate-800">
                    <input
                      value={disputeReasons[e.id] || ""}
                      onChange={(ev) => setDisputeReasons((prev) => ({ ...prev, [e.id]: ev.target.value }))}
                      placeholder="Nhập lý do mở tranh chấp cụ thể (bắt buộc)..."
                      className="flex-1 px-3 py-1.5 rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => handleSubmitDispute(e.id)}
                      className="px-3 py-1.5 rounded-lg bg-[#102A43] text-white text-xs font-semibold shrink-0"
                    >
                      Xác nhận tranh chấp
                    </button>
                  </div>
                )}

                {openModal?.id === e.id && openModal.mode === "reverse" && (
                  <div className="flex flex-col sm:flex-row gap-2 p-3 rounded-xl bg-[#FFF1EE]/60 dark:bg-rose-950/30">
                    <input
                      value={reversalReasons[e.id] || ""}
                      onChange={(ev) => setReversalReasons((prev) => ({ ...prev, [e.id]: ev.target.value }))}
                      placeholder="Nhập lý do đảo / thu hồi cụ thể (bắt buộc)..."
                      className="flex-1 px-3 py-1.5 rounded-lg border border-[#FF6846]/40 bg-white dark:bg-slate-900 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => handleSubmitReverse(e.id)}
                      className="px-3 py-1.5 rounded-lg bg-[#FF6846] text-white text-xs font-semibold shrink-0"
                    >
                      Xác nhận đảo bút toán
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {tab === "clawbacks" && (
        <div className="space-y-3">
          {clawbacks.length === 0 ? (
            <div className="p-8 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 text-center text-sm text-[#64748B]">
              Chưa có khoản phải thu hồi hoa hồng (Clawback Receivable) nào.
            </div>
          ) : (
            clawbacks.map((cb) => {
              const rem = Math.max(0, cb.originalPaidAmount - cb.recoveredAmount);
              return (
                <div key={cb.id} className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#FF6846]/30 space-y-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono font-bold text-[#FF6846]">{cb.id}</span>
                      <span className="ml-2 text-xs font-semibold">{cb.status}</span>
                      <p className="text-xs text-[#64748B] mt-0.5">{cb.reason}</p>
                    </div>
                    <div className="text-right font-mono text-xs">
                      <p>Phải thu hồi: <strong>{formatVND(cb.originalPaidAmount, false, language)}</strong></p>
                      <p className="text-[#007F64]">Đã thu hồi: <strong>{formatVND(cb.recoveredAmount, false, language)}</strong></p>
                      <p className="text-[#FF6846]">Còn lại: <strong>{formatVND(rem, false, language)}</strong></p>
                    </div>
                  </div>
                  {rem > 0 && (
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#F1F5F9] dark:border-slate-800">
                      <input
                        type="number"
                        min={1}
                        max={rem}
                        placeholder={String(rem)}
                        value={refundDrafts[cb.id] ?? ""}
                        onChange={(ev) => setRefundDrafts((prev) => ({ ...prev, [cb.id]: ev.target.value }))}
                        className="w-36 px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-transparent font-mono text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => handleRefundClawback(cb.id, rem)}
                        className="px-3 py-1.5 rounded-lg bg-[#00A982] text-white text-xs font-semibold"
                      >
                        Ghi nhận hoàn tiền thu hồi
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === "policies" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {policies.map((p) => (
            <div key={p.id} className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-[#007F64] flex items-center gap-1.5">
                  <Award className="w-4 h-4" /> {p.code} (v{p.version})
                </span>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#F5F7FA] dark:bg-slate-800">
                  {p.commissionType}
                </span>
              </div>
              <p className="font-bold text-[#102A43] dark:text-white">{p.name}</p>
              <p className="text-xs text-[#64748B]">
                Phạm vi: <strong>{p.scope}</strong> · Phương thức: <strong>{p.method}</strong> · Ưu tiên: {p.priority}
              </p>
              <p className="text-xs text-[#64748B]">
                {p.percentage !== undefined ? `Tỷ lệ: ${p.percentage}% ` : ""}
                {p.fixedAmount !== undefined ? `Cố định: ${formatVND(p.fixedAmount, false, language)} ` : ""}
                · Chờ: {p.waitingDays} ngày
              </p>
            </div>
          ))}
        </div>
      )}

      {tab === "brokers" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {agencies.map((ag) => {
              const s = BrokerNetworkService.summarizeAgency(ag, brokers, deals, leads);
              return (
                <div key={ag.id} className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-2 text-sm">
                  <div className="flex items-center gap-2 font-bold text-[#102A43] dark:text-white">
                    <Users className="w-4 h-4 text-[#00A982]" /> {ag.name} ({ag.code})
                  </div>
                  <p className="text-xs text-[#64748B]">Khu vực: {ag.workingAreas.join(", ")} · KPI: {ag.monthlyTargetDeals} deal/tháng</p>
                  <div className="flex flex-wrap gap-3 text-xs pt-1">
                    <span>Nhân sự: <strong>{s.activeBrokers}/{s.brokerCount}</strong></span>
                    <span>Lead: <strong>{s.leadCount}</strong></span>
                    <span>Deal: <strong>{s.dealCount}</strong></span>
                    <span>HH dự kiến: <strong className="font-mono text-[#007F64]">{formatVND(s.estimatedCommission, false, language)}</strong></span>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="overflow-x-auto rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            <table className="w-full text-sm">
              <thead className="text-xs text-[#64748B] border-b border-[#E2E8F0] dark:border-slate-800">
                <tr>
                  <th className="text-left p-3">Mã</th>
                  <th className="text-left p-3">Họ tên</th>
                  <th className="text-left p-3">Phân loại</th>
                  <th className="text-left p-3">Mã giới thiệu</th>
                  <th className="text-left p-3">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
                {brokers.map((b) => (
                  <tr key={b.id}>
                    <td className="p-3 font-mono text-xs">{b.brokerCode}</td>
                    <td className="p-3 font-medium">{b.fullName}</td>
                    <td className="p-3 text-xs">{b.brokerType}</td>
                    <td className="p-3 font-mono text-xs text-[#007F64]">{b.referralCode}</td>
                    <td className="p-3 text-xs font-semibold">{b.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "disputes" && (
        <div className="space-y-3">
          {leadDisputes.length === 0 && commDisputes.length === 0 ? (
            <div className="p-8 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 text-center text-sm text-[#64748B] flex flex-col items-center gap-2">
              <CheckCircle2 className="w-6 h-6 text-[#00A982]" />
              Không có hồ sơ tranh chấp bảo hộ lead hoặc hoa hồng nào đang mở.
            </div>
          ) : (
            <>
              {leadDisputes.map((d) => (
                <div key={d.id} className="p-4 rounded-2xl bg-[#FFF1EE] dark:bg-rose-950/30 border border-[#FF6846]/30 text-sm flex items-start gap-2">
                  <ShieldAlert className="w-4 h-4 text-[#FF6846] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">Tranh chấp Lead ({d.status})</p>
                    <p className="text-xs text-[#64748B]">{d.reason} · Claim: {d.claimantBrokerId} vs {d.respondentBrokerId}</p>
                  </div>
                </div>
              ))}
              {commDisputes.map((d) => (
                <div key={d.id} className="p-4 rounded-2xl bg-[#FFF1EE] dark:bg-rose-950/30 border border-[#FF6846]/30 text-sm flex items-start gap-2">
                  <Handshake className="w-4 h-4 text-[#FF6846] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">Tranh chấp Hoa hồng ({d.status})</p>
                    <p className="text-xs text-[#64748B]">{d.reason} · Khoản: {d.entitlementId}</p>
                  </div>
                </div>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}
