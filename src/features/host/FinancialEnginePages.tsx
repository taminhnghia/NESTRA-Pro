import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Cpu, Gauge, Lock, RefreshCw, TrendingUp } from "lucide-react";
import { useApp } from "@/src/contexts/AppContext";
import { FinanceEngineService } from "@/src/services/FinanceEngineService";
import { FinancialPostingService } from "@/src/services/FinancialPostingService";
import { FutureFoundationService } from "@/src/services/FutureFoundationService";
import { formatDateVN, formatVND } from "@/src/utils/format";

export function FinancialEngineHubPage() {
  const {
    state,
    payPayable,
    generateRecurringBillsForPeriod,
    reverseFinancialPosting,
    language,
  } = useApp();
  const [tab, setTab] = useState<"ap" | "recurring" | "reconcile" | "utility" | "forecast" | "profit">("ap");
  const [scenario, setScenario] = useState<"CONSERVATIVE" | "BASE" | "OPTIMISTIC">("BASE");
  const currentPeriod = new Date().toISOString().slice(0, 7);

  const payables = state.payables || [];
  const recurring = state.recurringBills || [];
  const postings = state.financialPostings || [];
  const apSummary = useMemo(() => FinanceEngineService.summarizePayables(payables), [payables]);
  const reconciliation = useMemo(
    () =>
      FinancialPostingService.reconcileFinance({
        postings,
        payments: state.payments,
        deposits: state.deposits,
        expenses: state.expenses || [],
        cashAccounts: state.cashAccounts || [],
        cashTransactions: state.cashTransactions || [],
      }),
    [postings, state.payments, state.deposits, state.expenses, state.cashAccounts, state.cashTransactions]
  );
  const utilityRec = useMemo(
    () => FinanceEngineService.reconcileUtilityMeters(state.utilityMeterNodes || [], "bld-1", currentPeriod, "electricity"),
    [state.utilityMeterNodes, currentPeriod]
  );
  const cashForecast = useMemo(
    () =>
      FinanceEngineService.forecastCashFlow({
        horizonMonths: 6,
        scenario,
        cashAccounts: state.cashAccounts || [],
        cashTransactions: state.cashTransactions || [],
        deposits: state.deposits,
        invoices: state.invoices,
        payables,
        masterLeaseSchedules: state.masterLeaseSchedules || [],
        monthlyRecurringEstimate: recurring.reduce((s, r) => s + r.fixedAmount, 0),
      }),
    [scenario, state.cashAccounts, state.cashTransactions, state.deposits, state.invoices, payables, state.masterLeaseSchedules, recurring]
  );
  const profitability = useMemo(
    () =>
      FinanceEngineService.computeProfitability({
        postings,
        invoices: state.invoices,
        expenses: state.expenses || [],
        payables,
      }),
    [postings, state.invoices, state.expenses, payables]
  );
  const breakEven = useMemo(
    () =>
      FinanceEngineService.calculateBreakEven({
        fixedMonthlyCosts: 28000000 + recurring.reduce((s, r) => s + r.fixedAmount, 0),
        totalRooms: state.rooms.filter((r) => r.buildingId === "bld-1").length || 6,
        avgMonthlyRentPerRoom: 4600000,
        variableCostPerRoom: 250000,
      }),
    [recurring, state.rooms]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#102A43] dark:text-white">
            Trung tâm Tài chính, Công nợ & Đối soát
          </h1>
          <p className="text-xs text-[#64748B]">
            Quản lý AP, chi phí định kỳ (an toàn tháng 28/29/30/31), Financial Posting, đối soát điện nước & dòng tiền.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "ap", label: "Công nợ phải trả" },
            { id: "recurring", label: "Định kỳ" },
            { id: "reconcile", label: "Đối soát" },
            { id: "utility", label: "Điện nước" },
            { id: "forecast", label: "Dòng tiền" },
            { id: "profit", label: "Lợi nhuận & Hòa vốn" },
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

      {tab === "ap" && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
              <p className="text-xs text-[#64748B]">Tổng phải trả (AP)</p>
              <p className="font-mono text-xl font-bold text-[#102A43] dark:text-white mt-1 tabular-nums">{formatVND(apSummary.totalDue, false, language)}</p>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
              <p className="text-xs text-[#64748B]">Quá hạn</p>
              <p className="font-mono text-xl font-bold text-[#FF6846] mt-1 tabular-nums">{formatVND(apSummary.overdue, false, language)}</p>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
              <p className="text-xs text-[#64748B]">Sắp đến hạn (7 ngày)</p>
              <p className="font-mono text-xl font-bold text-[#102A43] dark:text-white mt-1 tabular-nums">{formatVND(apSummary.dueSoon7d, false, language)}</p>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
              <p className="text-xs text-[#64748B]">Đã thanh toán</p>
              <p className="font-mono text-xl font-bold text-[#007F64] mt-1 tabular-nums">{formatVND(apSummary.paid, false, language)}</p>
            </div>
          </div>
          <div className="overflow-x-auto rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            <table className="w-full text-sm">
              <thead className="text-xs text-[#64748B] border-b border-[#E2E8F0] dark:border-slate-800">
                <tr>
                  <th className="text-left p-3">Mã</th>
                  <th className="text-left p-3">Đối tác / Nội dung</th>
                  <th className="text-left p-3">Nguồn</th>
                  <th className="text-left p-3">Hạn trả</th>
                  <th className="text-right p-3">Còn phải trả</th>
                  <th className="text-right p-3">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
                {payables.map((ap) => (
                  <tr key={ap.id}>
                    <td className="p-3 font-mono text-xs">{ap.payableCode}</td>
                    <td className="p-3 font-medium">{ap.counterpartyName}</td>
                    <td className="p-3 text-xs">{ap.sourceType}</td>
                    <td className="p-3 text-xs tabular-nums">{formatDateVN(ap.dueDate)}</td>
                    <td className="p-3 text-right font-mono font-bold tabular-nums">{formatVND(ap.remainingAmount, false, language)}</td>
                    <td className="p-3 text-right">
                      {ap.remainingAmount > 0 ? (
                        <button type="button" onClick={() => payPayable(ap.id, ap.remainingAmount)} className="px-3 py-1 rounded-lg bg-[#00A982] text-white text-xs font-semibold">
                          Thanh toán
                        </button>
                      ) : (
                        <span className="text-xs font-semibold text-[#007F64]">PAID</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "recurring" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-[#64748B]">Sinh hóa đơn phải trả định kỳ theo kỳ (chống sinh trùng idempotent).</p>
            <button type="button" onClick={() => generateRecurringBillsForPeriod(currentPeriod)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#00A982] text-white text-xs font-semibold">
              <RefreshCw className="w-3.5 h-3.5" /> Sinh khoản chi kỳ {currentPeriod}
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {recurring.map((r) => (
              <div key={r.id} className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-1.5 text-sm">
                <p className="font-bold text-[#102A43] dark:text-white">{r.name}</p>
                <p className="text-xs text-[#64748B]">Chu kỳ: {r.billingCycle} · Ngày hạn: {r.dueDay} (tự kẹp ngày cuối tháng 28/29/30)</p>
                <p className="font-mono font-bold text-[#007F64]">{formatVND(r.fixedAmount, false, language)}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "reconcile" && (
        <div className="space-y-4">
          <div className={`p-4 rounded-2xl border flex items-center gap-3 ${reconciliation.isBalanced ? "bg-[#E5F8F2]/60 border-[#00A982]/30" : "bg-[#FFF1EE] border-[#FF6846]/30"}`}>
            {reconciliation.isBalanced ? <CheckCircle2 className="w-5 h-5 text-[#007F64]" /> : <AlertTriangle className="w-5 h-5 text-[#FF6846]" />}
            <div className="text-sm">
              <p className="font-bold text-[#102A43] dark:text-white">
                {reconciliation.isBalanced ? "Sổ cái FinancialPosting cân bằng (0 lỗi nghiêm trọng)" : "Phát hiện chênh lệch cần rà soát"}
              </p>
              <p className="text-xs text-[#64748B]">
                Đã kiểm tra {reconciliation.checkedCounts.postings} bút toán · {reconciliation.issues.length} cảnh báo/ghi chú.
              </p>
            </div>
          </div>
          <div className="overflow-x-auto rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            <table className="w-full text-sm">
              <thead className="text-xs text-[#64748B] border-b border-[#E2E8F0] dark:border-slate-800">
                <tr>
                  <th className="text-left p-3">Mã BT</th>
                  <th className="text-left p-3">Loại</th>
                  <th className="text-left p-3">Nguồn</th>
                  <th className="text-right p-3">Số tiền</th>
                  <th className="text-left p-3">Trạng thái</th>
                  <th className="text-right p-3">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
                {postings.map((p) => (
                  <tr key={p.id}>
                    <td className="p-3 font-mono text-xs">{p.transactionId}</td>
                    <td className="p-3 text-xs font-semibold">{p.type}</td>
                    <td className="p-3 text-xs">{p.sourceModule}</td>
                    <td className="p-3 text-right font-mono tabular-nums">{formatVND(p.amount, false, language)}</td>
                    <td className="p-3 text-xs">{p.status}</td>
                    <td className="p-3 text-right">
                      {p.status === "POSTED" && p.type !== "REVERSAL" && (
                        <button type="button" onClick={() => reverseFinancialPosting(p.id, "Đảo bút toán kiểm tra")} className="text-xs font-semibold text-[#FF6846]">
                          Đảo bút toán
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

      {tab === "utility" && (
        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-4">
          <div className="flex items-center gap-2 font-bold text-[#102A43] dark:text-white">
            <Gauge className="w-5 h-5 text-[#00A982]" /> Đối soát điện tổng vs phòng (Kỳ {currentPeriod} · bld-1)
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
            <div><span className="text-xs text-[#64748B]">Đồng hồ tổng (MAIN)</span><p className="font-mono text-xl font-bold">{utilityRec.mainTotal} kWh</p></div>
            <div><span className="text-xs text-[#64748B]">Dùng chung (COMMON)</span><p className="font-mono text-xl font-bold">{utilityRec.commonTotal} kWh</p></div>
            <div><span className="text-xs text-[#64748B]">Tổng các phòng (ROOM)</span><p className="font-mono text-xl font-bold">{utilityRec.roomTotal} kWh</p></div>
            <div><span className="text-xs text-[#64748B]">Chênh lệch / Hao hụt</span><p className={`font-mono text-xl font-bold ${utilityRec.anomalyFlag ? "text-[#FF6846]" : "text-[#007F64]"}`}>{utilityRec.variance} kWh ({utilityRec.variancePercent}%)</p></div>
          </div>
          <p className="text-xs text-[#64748B]">
            Đã tự động loại trừ {utilityRec.intermediateExcluded} kWh từ đồng hồ nhánh trung gian (SUB_INTERMEDIATE) để chống cộng trùng.
          </p>
        </div>
      )}

      {tab === "forecast" && (
        <div className="space-y-4">
          <div className="flex gap-2">
            {(["CONSERVATIVE", "BASE", "OPTIMISTIC"] as const).map((sc) => (
              <button key={sc} type="button" onClick={() => setScenario(sc)} className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${scenario === sc ? "bg-[#00A982] text-white" : "bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700"}`}>
                {sc === "CONSERVATIVE" ? "Thận trọng" : sc === "BASE" ? "Cơ sở" : "Lạc quan"}
              </button>
            ))}
          </div>
          <p className="text-xs text-[#64748B]">
            Tiền mặt khả dụng (đã tách {formatVND(cashForecast.heldTenantDeposits, false, language)} tiền cọc khách giữ hộ): <strong className="font-mono text-[#102A43] dark:text-white">{formatVND(cashForecast.freeStartingCash, false, language)}</strong>
          </p>
          <div className="overflow-x-auto rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            <table className="w-full text-sm">
              <thead className="text-xs text-[#64748B] border-b border-[#E2E8F0] dark:border-slate-800">
                <tr>
                  <th className="text-left p-3">Tháng tới</th>
                  <th className="text-right p-3">Dòng vào dự kiến</th>
                  <th className="text-right p-3">Dòng ra dự kiến</th>
                  <th className="text-right p-3">Ròng</th>
                  <th className="text-right p-3">Số dư cuối kỳ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
                {cashForecast.periods.map((p) => (
                  <tr key={p.month}>
                    <td className="p-3 font-mono text-xs">T+{p.month}</td>
                    <td className="p-3 text-right font-mono text-[#007F64] tabular-nums">{formatVND(p.inflow, false, language)}</td>
                    <td className="p-3 text-right font-mono text-[#FF6846] tabular-nums">{formatVND(p.outflow, false, language)}</td>
                    <td className="p-3 text-right font-mono tabular-nums">{formatVND(p.net, false, language)}</td>
                    <td className={`p-3 text-right font-mono font-bold tabular-nums ${p.isNegative ? "text-[#FF6846]" : ""}`}>{formatVND(p.endingFreeCash, false, language)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "profit" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-2 text-sm">
            <p className="font-bold flex items-center gap-1.5 text-[#102A43] dark:text-white">
              <TrendingUp className="w-4 h-4 text-[#00A982]" /> Lợi nhuận vận hành (Đã loại tiền cọc)
            </p>
            <div className="flex justify-between"><span className="text-[#64748B]">Doanh thu vận hành</span><span className="font-mono font-semibold text-[#007F64]">{formatVND(profitability.operatingRevenue, false, language)}</span></div>
            <div className="flex justify-between"><span className="text-[#64748B]">Chi phí thuê tổng + vận hành + HH</span><span className="font-mono">{formatVND(profitability.totalCosts, false, language)}</span></div>
            <div className="flex justify-between pt-2 border-t border-[#F1F5F9] dark:border-slate-800"><span className="font-bold">Lợi nhuận ròng ({profitability.marginPercent}%)</span><span className="font-mono font-bold">{formatVND(profitability.netProfit, false, language)}</span></div>
          </div>
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-2 text-sm">
            <p className="font-bold text-[#102A43] dark:text-white">Phân tích điểm hòa vốn (bld-1)</p>
            <p className="font-mono text-2xl font-bold text-[#007F64]">
              {breakEven.breakEvenOccupancyPercent !== null ? `${breakEven.breakEvenOccupancyPercent}% (${breakEven.breakEvenRooms} phòng)` : "—"}
            </p>
            <p className="text-xs text-[#64748B]">Biên đóng góp mỗi phòng: {formatVND(breakEven.contributionPerRoom, false, language)}/tháng.</p>
            {breakEven.warning && <p className="text-xs text-[#FF6846]">{breakEven.warning}</p>}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Group F — Safe Architecture Foundation Hub (Smart Access, Camera, Parking, IoT, NESTRA MART, Containers, Automation).
 */
export function FutureFoundationHubPage() {
  const { state, toggleAutomationRule, language } = useApp();
  const safeCameras = FutureFoundationService.getSafeCameraEntries(state.iotDevices || []);
  const storeSummary = FutureFoundationService.summarizeStoreInventory(state.storeProducts || []);
  const parkingSummary = FutureFoundationService.summarizeParking(state.vehicleRegistrations || []);
  const containers = (state.containerLedgers || []).map((c) => FutureFoundationService.computeOutstandingContainers(c));

  return (
    <div className="space-y-6">
      <div className="p-4 rounded-2xl bg-[#FFF1EE] dark:bg-rose-950/30 border border-[#FF6846]/30 flex items-start gap-3">
        <Lock className="w-5 h-5 text-[#FF6846] shrink-0 mt-0.5" />
        <div className="text-xs space-y-1">
          <p className="font-bold text-[#102A43] dark:text-white">
            Trạng thái: ARCHITECTURE_ONLY / DEMO FOUNDATION (Chưa kết nối phần cứng thực tế)
          </p>
          <p className="text-[#64748B]">
            Nguyên tắc an toàn: Tuyệt đối KHÔNG tự động khóa cửa hoặc cắt điện/nước vì lý do công nợ quá hạn. Không lưu mật khẩu camera hay dữ liệu sinh trắc học thô.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-1">
          <p className="text-xs text-[#64748B]">Thiết bị IoT / Camera chung</p>
          <p className="font-mono text-2xl font-bold text-[#102A43] dark:text-white">{(state.iotDevices || []).length} thiết bị</p>
          <p className="text-xs text-[#64748B]">{safeCameras.length} camera khu chung (NOT_CONFIGURED)</p>
        </div>
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-1">
          <p className="text-xs text-[#64748B]">Bãi xe (Parking Demo)</p>
          <p className="font-mono text-2xl font-bold text-[#102A43] dark:text-white">{parkingSummary.activeCount} xe</p>
          <p className="text-xs text-[#007F64] font-mono">{formatVND(parkingSummary.monthlyParkingRevenue, false, language)}/tháng</p>
        </div>
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-1">
          <p className="text-xs text-[#64748B]">NESTRA MART & Vỏ bình</p>
          <p className="font-mono text-2xl font-bold text-[#102A43] dark:text-white">{storeSummary.totalSku} SKU</p>
          <p className="text-xs text-[#64748B]">
            Vỏ bình đang giữ: {containers.reduce((s, c) => s + c.outstandingCount, 0)} vỏ
          </p>
        </div>
      </div>

      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-3">
        <div className="flex items-center gap-2 font-bold text-sm text-[#102A43] dark:text-white">
          <Cpu className="w-4 h-4 text-[#00A982]" /> Automation Center (Luôn yêu cầu phê duyệt con người)
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {(state.automationRules || []).map((rule) => (
            <label key={rule.id} className="flex items-center justify-between p-3 rounded-xl bg-[#F5F7FA] dark:bg-slate-800 text-xs cursor-pointer">
              <div>
                <p className="font-mono font-semibold text-[#102A43] dark:text-white">{rule.trigger}</p>
                <p className="text-[#64748B]">{rule.action} · Yêu cầu duyệt</p>
              </div>
              <input type="checkbox" checked={rule.enabled} onChange={() => toggleAutomationRule(rule.id)} />
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}
