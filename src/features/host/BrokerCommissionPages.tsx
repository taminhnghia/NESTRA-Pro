import { useState } from "react";
import { Award, CheckCircle2, Handshake, ShieldAlert, Users, Wallet } from "lucide-react";
import { useApp } from "@/src/contexts/AppContext";
import { BrokerNetworkService } from "@/src/services/BrokerNetworkService";
import { formatVND } from "@/src/utils/format";

export function BrokerCommissionHubPage() {
  const {
    state,
    approveCommissionEntitlement,
    payCommissionEntitlement,
    reverseCommissionEntitlement,
    createCommissionDispute,
    language,
  } = useApp();
  const [tab, setTab] = useState<"policies" | "entitlements" | "brokers" | "disputes">("entitlements");

  const agencies = state.brokerAgencies || [];
  const brokers = state.brokers || [];
  const deals = state.brokerDeals || [];
  const leads = state.brokerLeads || [];
  const policies = state.commissionPolicies || [];
  const entitlements = state.commissionEntitlements || [];
  const leadDisputes = state.leadDisputes || [];
  const commDisputes = state.commissionDisputes || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#102A43] dark:text-white">
            Mạng lưới Môi giới & Động cơ Hoa hồng
          </h1>
          <p className="text-xs text-[#64748B]">
            Tách biệt rõ 3 nhóm: Hoa hồng cho thuê (RENTAL), Hoa hồng dịch vụ (SERVICE) & Hoa hồng sản phẩm (PRODUCT).
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "entitlements", label: "Khoản hoa hồng" },
            { id: "policies", label: "6 Chính sách" },
            { id: "brokers", label: "Sàn & Môi giới" },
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

      {tab === "entitlements" && (
        <div className="space-y-3">
          {entitlements.map((e) => (
            <div key={e.id} className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-[#00A982]" />
                  <span className="font-mono font-bold text-[#102A43] dark:text-white">{e.policySnapshot.code}</span>
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#E5F8F2] text-[#007F64] font-semibold">{e.commissionType}</span>
                  <span className="text-xs font-bold">{e.status}</span>
                </div>
                <span className="font-mono text-lg font-bold text-[#007F64] tabular-nums">{formatVND(e.grossAmount, false, language)}</span>
              </div>
              <p className="text-xs text-[#64748B]">{e.explanation}</p>
              <div className="flex flex-wrap gap-2">
                {e.splits.map((s) => (
                  <span key={s.recipientId} className="px-2.5 py-1 rounded-lg bg-[#F5F7FA] dark:bg-slate-800 text-xs">
                    {s.recipientName} ({s.percent}%): <strong className="font-mono">{formatVND(s.amount, false, language)}</strong>
                  </span>
                ))}
              </div>
              <div className="flex flex-wrap gap-2 pt-2 border-t border-[#F1F5F9] dark:border-slate-800">
                {e.status === "PENDING_ELIGIBILITY" || e.status === "ELIGIBLE" ? (
                  <button type="button" onClick={() => approveCommissionEntitlement(e.id)} className="px-3 py-1.5 rounded-lg bg-[#102A43] text-white text-xs font-semibold">
                    Duyệt hoa hồng
                  </button>
                ) : null}
                {e.remainingAmount > 0 && e.status === "APPROVED" && (
                  <button type="button" onClick={() => payCommissionEntitlement(e.id, e.remainingAmount)} className="px-3 py-1.5 rounded-lg bg-[#00A982] text-white text-xs font-semibold">
                    Thanh toán đủ ({formatVND(e.remainingAmount, false, language)})
                  </button>
                )}
                {e.status !== "REVERSED" && (
                  <>
                    <button type="button" onClick={() => createCommissionDispute(e.id, "Kiểm tra lại điều kiện chia hoa hồng")} className="px-3 py-1.5 rounded-lg border border-[#CBD5E1] text-xs font-semibold">
                      Mở tranh chấp
                    </button>
                    <button type="button" onClick={() => reverseCommissionEntitlement(e.id, "Hợp đồng hủy trong thời hạn bảo hành")} className="px-3 py-1.5 rounded-lg text-[#FF6846] bg-[#FFF1EE] text-xs font-semibold">
                      Đảo/Thu hồi
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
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
