import { useState } from "react";
import { Building2, CheckCircle2, FileText, ShieldAlert, ShieldCheck, Wallet } from "lucide-react";
import { useApp } from "@/src/contexts/AppContext";
import { RentalBusinessService } from "@/src/services/RentalBusinessService";
import { formatDateVN, formatVND } from "@/src/utils/format";

export function RentalBusinessHubPage() {
  const {
    state,
    activeOrganization,
    setSubleaseAuthorization,
    payMasterLeaseSchedule,
    recordOwnerDepositTx,
    language,
  } = useApp();
  const [tab, setTab] = useState<"leases" | "subleases" | "deposits" | "owners" | "investments">("leases");
  const orgId = activeOrganization?.id || "org-1";

  const owners = (state.propertyOwners || []).filter((o) => o.organizationId === orgId);
  const leases = (state.masterLeases || []).filter((m) => m.organizationId === orgId);
  const schedules = (state.masterLeaseSchedules || []).filter((s) => s.organizationId === orgId);
  const perms = (state.subleasePermissions || []).filter((p) => p.organizationId === orgId);
  const ownerDeposits = (state.ownerDeposits || []).filter((d) => d.organizationId === orgId);
  const investments = (state.propertyInvestments || []).filter((i) => i.organizationId === orgId);
  const invSummary = RentalBusinessService.summarizeInvestments(investments);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#102A43] dark:text-white">
            Kinh doanh Thuê - Cho thuê lại (Master Lease)
          </h1>
          <p className="text-xs text-[#64748B]">
            Quản lý chủ sở hữu, hợp đồng thuê tổng, quyền cho thuê lại (sublease), cọc chủ nhà & đầu tư CAPEX.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "leases", label: "Thuê tổng" },
            { id: "subleases", label: "Quyền Sublease" },
            { id: "deposits", label: "Cọc chủ nhà" },
            { id: "owners", label: "Chủ sở hữu" },
            { id: "investments", label: "Đầu tư (CAPEX)" },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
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

      {/* KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
          <p className="text-xs text-[#64748B]">Hợp đồng thuê tổng</p>
          <p className="font-mono text-2xl font-bold text-[#102A43] dark:text-white mt-1 tabular-nums">{leases.length}</p>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
          <p className="text-xs text-[#64748B]">Cọc chủ nhà đang đặt</p>
          <p className="font-mono text-xl font-bold text-[#007F64] mt-1 tabular-nums">
            {formatVND(
              ownerDeposits.reduce((s, d) => s + RentalBusinessService.computeOwnerDepositLedger(d).recoverableBalance, 0),
              false,
              language
            )}
          </p>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
          <p className="text-xs text-[#64748B]">Phải trả kỳ thuê tổng</p>
          <p className="font-mono text-xl font-bold text-[#FF6846] mt-1 tabular-nums">
            {formatVND(schedules.reduce((s, x) => s + x.remainingAmount, 0), false, language)}
          </p>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
          <p className="text-xs text-[#64748B]">Tổng đầu tư CAPEX</p>
          <p className="font-mono text-xl font-bold text-[#102A43] dark:text-white mt-1 tabular-nums">
            {formatVND(invSummary.totalActual, false, language)}
          </p>
        </div>
      </div>

      {tab === "leases" && (
        <div className="space-y-4">
          {leases.map((ml) => (
            <div key={ml.id} className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#00A982]" />
                  <span className="font-mono font-bold text-sm text-[#102A43] dark:text-white">{ml.contractNumber}</span>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-[#E5F8F2] text-[#007F64] font-semibold">{ml.status}</span>
                </div>
                <span className={`text-xs font-bold ${ml.subleaseAllowed ? "text-[#007F64]" : "text-[#FF6846]"}`}>
                  {ml.subleaseAllowed ? "Được phép cho thuê lại" : "CHƯA được phép cho thuê lại"}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div><span className="text-[#64748B]">Thời hạn</span><p className="font-mono font-semibold">{ml.startDate} → {ml.endDate}</p></div>
                <div><span className="text-[#64748B]">Thuê tổng / tháng</span><p className="font-mono font-bold">{formatVND(ml.baseMonthlyRent, false, language)}</p></div>
                <div><span className="text-[#64748B]">Miễn thuê</span><p className="font-mono">{ml.rentFreeMonths} tháng</p></div>
                <div><span className="text-[#64748B]">Tần suất trả</span><p className="font-semibold">{ml.paymentFrequency}</p></div>
              </div>
            </div>
          ))}

          <div className="overflow-x-auto rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            <div className="p-4 border-b border-[#E2E8F0] dark:border-slate-800 text-sm font-bold">Lịch thanh toán thuê tổng</div>
            <table className="w-full text-sm">
              <thead className="text-xs text-[#64748B] border-b border-[#E2E8F0] dark:border-slate-800">
                <tr>
                  <th className="text-left p-3">Kỳ</th>
                  <th className="text-left p-3">Hạn</th>
                  <th className="text-right p-3">Phải trả</th>
                  <th className="text-right p-3">Còn lại</th>
                  <th className="text-left p-3">Trạng thái</th>
                  <th className="text-right p-3">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
                {schedules.slice(0, 8).map((s) => (
                  <tr key={s.id}>
                    <td className="p-3 font-mono text-xs">{s.periodStart}</td>
                    <td className="p-3 text-xs tabular-nums">{formatDateVN(s.dueDate)}</td>
                    <td className="p-3 text-right font-mono tabular-nums">{formatVND(s.totalPayable, false, language)}</td>
                    <td className="p-3 text-right font-mono font-bold tabular-nums">{formatVND(s.remainingAmount, false, language)}</td>
                    <td className="p-3 text-xs font-semibold text-[#007F64]">{s.status}</td>
                    <td className="p-3 text-right">
                      {s.remainingAmount > 0 && (
                        <button
                          type="button"
                          onClick={() => payMasterLeaseSchedule(s.id, s.remainingAmount)}
                          className="px-3 py-1 rounded-lg bg-[#00A982] hover:bg-[#007F64] text-white text-xs font-semibold"
                        >
                          Thanh toán đủ
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "subleases" && (
        <div className="space-y-3">
          {perms.map((p) => (
            <div key={p.id} className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  {p.subleaseAllowed ? (
                    <ShieldCheck className="w-5 h-5 text-[#007F64]" />
                  ) : (
                    <ShieldAlert className="w-5 h-5 text-[#FF6846]" />
                  )}
                  <span className="font-bold text-sm text-[#102A43] dark:text-white">{p.propertyId} ({p.masterLeaseId})</span>
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-[#F5F7FA] dark:bg-slate-800">{p.status}</span>
                </div>
                <p className="text-xs text-[#64748B]">
                  Hiệu lực: {p.effectiveFrom} → {p.effectiveTo} · Tối đa {p.maxCapacityUnits} phòng
                </p>
                {p.notes && <p className="text-xs text-[#FF6846]">{p.notes}</p>}
              </div>
              <button
                type="button"
                onClick={() => setSubleaseAuthorization(p.id, !p.subleaseAllowed)}
                className={`px-4 py-2 rounded-xl text-xs font-semibold ${
                  p.subleaseAllowed
                    ? "border border-[#FF6846] text-[#FF6846]"
                    : "bg-[#00A982] text-white"
                }`}
              >
                {p.subleaseAllowed ? "Tạm khóa quyền cho thuê lại" : "Phê duyệt quyền cho thuê lại"}
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === "deposits" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {ownerDeposits.map((od) => {
            const ledger = RentalBusinessService.computeOwnerDepositLedger(od);
            return (
              <div key={od.id} className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-[#007F64] flex items-center gap-1.5">
                    <Wallet className="w-4 h-4" /> Cọc chủ nhà ({od.masterLeaseId})
                  </span>
                  <span className="text-xs font-semibold">{od.status}</span>
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between"><span className="text-[#64748B]">Phải đặt cọc</span><span className="font-mono">{formatVND(od.requiredAmount, false, language)}</span></div>
                  <div className="flex justify-between"><span className="text-[#64748B]">Đã đặt cọc</span><span className="font-mono font-semibold text-[#007F64]">{formatVND(ledger.paid, false, language)}</span></div>
                  <div className="flex justify-between"><span className="text-[#64748B]">Còn thiếu</span><span className="font-mono text-[#FF6846]">{formatVND(ledger.outstandingToPay, false, language)}</span></div>
                  <div className="flex justify-between pt-2 border-t border-[#F1F5F9] dark:border-slate-800"><span className="font-semibold">Số dư có thể thu hồi</span><span className="font-mono font-bold">{formatVND(ledger.recoverableBalance, false, language)}</span></div>
                </div>
                {ledger.outstandingToPay > 0 && (
                  <button
                    type="button"
                    onClick={() => recordOwnerDepositTx(od.id, { type: "ADDITIONAL_PAYMENT", amount: ledger.outstandingToPay, reason: "Đặt bổ sung đủ cọc thuê tổng" })}
                    className="w-full py-2 rounded-xl bg-[#00A982] text-white text-xs font-semibold"
                  >
                    Ghi nhận đặt bổ sung {formatVND(ledger.outstandingToPay, false, language)}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {tab === "owners" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {owners.map((o) => (
            <div key={o.id} className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-1.5 text-sm">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-[#00A982]" />
                <span className="font-bold text-[#102A43] dark:text-white">{o.name}</span>
              </div>
              <p className="font-mono text-xs text-[#64748B]">{o.ownerCode} · {o.ownerType} · {o.paymentAccountRef}</p>
              <p className="text-xs text-[#64748B]">{o.email} · {o.phone}</p>
              {o.notes && <p className="text-xs text-[#64748B] pt-1">{o.notes}</p>}
            </div>
          ))}
        </div>
      )}

      {tab === "investments" && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-[#E5F8F2]/60 dark:bg-emerald-950/30 flex items-center justify-between text-sm">
            <span className="flex items-center gap-2 font-semibold text-[#007F64]">
              <CheckCircle2 className="w-4 h-4" /> Khấu hao tuyến tính ước tính hàng tháng
            </span>
            <span className="font-mono font-bold text-[#102A43] dark:text-white">{formatVND(invSummary.monthlyDepreciation, false, language)}/tháng</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {investments.map((i) => (
              <div key={i.id} className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-1.5 text-sm">
                <p className="font-mono text-xs text-[#007F64]">{i.investmentCode} · {i.category} · {i.approvalStatus}</p>
                <p className="font-bold text-[#102A43] dark:text-white">{i.title}</p>
                <div className="flex justify-between text-xs pt-1"><span className="text-[#64748B]">Dự toán</span><span className="font-mono">{formatVND(i.budgetAmount, false, language)}</span></div>
                <div className="flex justify-between text-xs"><span className="text-[#64748B]">Thực chi</span><span className="font-mono font-bold">{formatVND(i.actualCost, false, language)}</span></div>
                <div className="flex justify-between text-xs"><span className="text-[#64748B]">Khấu hao</span><span className="font-mono">{i.usefulLifeMonths} tháng</span></div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
