import { useMemo, useState } from "react";
import { Calculator, TrendingUp } from "lucide-react";
import { useApp } from "@/src/contexts/AppContext";
import { RevenueManagementService } from "@/src/services/RevenueManagementService";
import { formatVND } from "@/src/utils/format";

export function RevenueManagementPage() {
  const { state, activeOrganization } = useApp();
  const [vacantDays, setVacantDays] = useState(35);
  const [seasonalFactor, setSeasonalFactor] = useState(0);
  const [masterLeaseCost, setMasterLeaseCost] = useState(45_000_000);
  const [fixedOpex, setFixedOpex] = useState(8_000_000);
  const [capex, setCapex] = useState(250_000_000);

  const rooms = useMemo(
    () => (activeOrganization ? state.rooms.filter((r) => r.organizationId === activeOrganization.id) : []),
    [state.rooms, activeOrganization]
  );
  const contracts = useMemo(
    () => (activeOrganization ? state.contracts.filter((c) => c.organizationId === activeOrganization.id) : []),
    [state.contracts, activeOrganization]
  );

  const occ = useMemo(() => RevenueManagementService.computeOccupancyIntelligence(rooms, contracts), [rooms, contracts]);
  const avgRent = useMemo(
    () => (rooms.length > 0 ? Math.round(rooms.reduce((s, r) => s + r.baseRent, 0) / rooms.length) : 4_000_000),
    [rooms]
  );
  const scenarios = useMemo(
    () =>
      RevenueManagementService.simulateMasterLeaseScenarios({
        totalUnits: Math.max(1, rooms.length),
        avgUnitRent: avgRent,
        masterLeaseMonthlyCost: masterLeaseCost,
        monthlyFixedOpex: fixedOpex,
        variableOpexPerOccupiedUnit: 250_000,
        monthlyBrokerCommissionBudget: 2_000_000,
        initialCapex: capex,
      }),
    [rooms.length, avgRent, masterLeaseCost, fixedOpex, capex]
  );

  if (!activeOrganization) return null;

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E2E8F0] dark:border-slate-800 pb-4">
        <p className="text-xs font-semibold text-[#007F64] dark:text-[#00A982]">V3.1 Revenue Management & Pricing</p>
        <h1 className="text-2xl font-bold text-[#102A43] dark:text-white mt-0.5">Tối ưu giá thuê & Mô phỏng Thuê tổng (Worst / Base / Best)</h1>
        <p className="text-xs text-[#64748B] mt-1">
          Giá đề xuất chỉ áp dụng cho niêm yết mới / gia hạn — tuyệt đối không tự động sửa hợp đồng đang hiệu lực.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-white dark:bg-[#0F1B2A] border border-[#E2E8F0] dark:border-slate-800">
          <p className="text-xs text-[#64748B]">Tỷ lệ lấp đầy</p>
          <p className="font-mono text-2xl font-bold text-[#007F64] mt-1">{occ.occupancyRatePercent}%</p>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-[#0F1B2A] border border-[#E2E8F0] dark:border-slate-800">
          <p className="text-xs text-[#64748B]">Phòng trống</p>
          <p className="font-mono text-2xl font-bold text-[#102A43] dark:text-white mt-1">{occ.vacant}/{occ.total}</p>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-[#0F1B2A] border border-[#E2E8F0] dark:border-slate-800">
          <p className="text-xs text-[#64748B]">HĐ hết hạn 30/60 ngày</p>
          <p className="font-mono text-2xl font-bold text-amber-600 mt-1">{occ.expiring30} / {occ.expiring60}</p>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-[#0F1B2A] border border-[#E2E8F0] dark:border-slate-800">
          <p className="text-xs text-[#64748B]">Thất thoát trống phòng/tháng</p>
          <p className="font-mono text-xl font-bold text-rose-600 mt-1">{formatVND(occ.monthlyVacancyLoss)}</p>
        </div>
      </div>

      <div className="p-5 rounded-2xl bg-white dark:bg-[#0F1B2A] border border-[#E2E8F0] dark:border-slate-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-bold flex items-center gap-2"><Calculator className="w-4 h-4 text-[#00A982]" /> Mô phỏng kịch bản Master Lease</h2>
          <div className="flex flex-wrap gap-2 text-xs">
            <label className="flex items-center gap-1.5">
              Thuê tổng/tháng:
              <input type="number" step={1000000} value={masterLeaseCost} onChange={(e) => setMasterLeaseCost(Number(e.target.value))} className="w-28 px-2 py-1 rounded border font-mono" />
            </label>
            <label className="flex items-center gap-1.5">
              Định phí:
              <input type="number" step={500000} value={fixedOpex} onChange={(e) => setFixedOpex(Number(e.target.value))} className="w-24 px-2 py-1 rounded border font-mono" />
            </label>
            <label className="flex items-center gap-1.5">
              CAPEX ban đầu:
              <input type="number" step={10000000} value={capex} onChange={(e) => setCapex(Number(e.target.value))} className="w-28 px-2 py-1 rounded border font-mono" />
            </label>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {scenarios.map((s) => (
            <div key={s.scenario} className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-slate-800/70 border border-[#E2E8F0] dark:border-slate-700 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm">{s.scenario === "WORST" ? "Thận trọng (Worst)" : s.scenario === "BASE" ? "Cơ sở (Base)" : "Tích cực (Best)"}</span>
                <span className="font-mono font-semibold text-[#007F64]">{s.occupancyPercent}%</span>
              </div>
              <div className="flex justify-between"><span>Doanh thu gộp</span><span className="font-mono">{formatVND(s.grossRevenue)}</span></div>
              <div className="flex justify-between"><span>Lợi nhuận ròng/tháng</span><span className={`font-mono font-bold ${s.netMonthlyProfit >= 0 ? "text-[#007F64]" : "text-rose-600"}`}>{formatVND(s.netMonthlyProfit)}</span></div>
              <div className="flex justify-between"><span>Hòa vốn lấp đầy</span><span className="font-mono">{s.breakEvenOccupancyPercent}%</span></div>
              <div className="flex justify-between"><span>Hoàn vốn ước tính</span><span className="font-mono">{s.paybackMonths ? `${s.paybackMonths} tháng` : "Không hoàn vốn"}</span></div>
            </div>
          ))}
        </div>
      </div>

      <div className="p-5 rounded-2xl bg-white dark:bg-[#0F1B2A] border border-[#E2E8F0] dark:border-slate-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold flex items-center gap-2"><TrendingUp className="w-4 h-4 text-[#00A982]" /> Gợi ý giá theo từng phòng</h2>
          <div className="flex gap-3 text-xs">
            <label className="flex items-center gap-1.5">
              Giả định trống (ngày):
              <input type="number" value={vacantDays} onChange={(e) => setVacantDays(Number(e.target.value))} className="w-16 px-2 py-1 rounded border font-mono" />
            </label>
            <label className="flex items-center gap-1.5">
              Mùa vụ (%):
              <input type="number" value={seasonalFactor} onChange={(e) => setSeasonalFactor(Number(e.target.value))} className="w-16 px-2 py-1 rounded border font-mono" />
            </label>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="border-b border-[#E2E8F0] dark:border-slate-800 text-[#64748B]">
              <tr>
                <th className="text-left py-2">Phòng</th>
                <th className="text-left py-2">Trạng thái</th>
                <th className="text-right py-2">Giá gốc</th>
                <th className="text-right py-2">Giá đề xuất</th>
                <th className="text-right py-2">Chênh lệch</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
              {rooms.slice(0, 12).map((rm) => {
                const sug = RevenueManagementService.suggestRoomPrice({
                  room: rm,
                  occupancyRatePercent: occ.occupancyRatePercent,
                  vacantDays: rm.status === "AVAILABLE" ? vacantDays : 0,
                  seasonalFactorPercent: seasonalFactor,
                });
                return (
                  <tr key={rm.id}>
                    <td className="py-2 font-mono font-bold">{rm.code}</td>
                    <td className="py-2">{rm.status}</td>
                    <td className="py-2 text-right font-mono">{formatVND(sug.currentBaseRent)}</td>
                    <td className="py-2 text-right font-mono font-bold text-[#007F64]">{formatVND(sug.suggestedRent)}</td>
                    <td className={`py-2 text-right font-mono ${sug.deltaAmount >= 0 ? "text-[#007F64]" : "text-amber-600"}`}>
                      {sug.deltaPercent >= 0 ? "+" : ""}{sug.deltaPercent}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
