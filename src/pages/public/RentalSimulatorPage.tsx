import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  BookmarkPlus,
  Building2,
  Calculator,
  Download,
  Printer,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { PublicLayout } from "@/src/components/layout/PublicLayout";
import { FinanceEngineService } from "@/src/services/FinanceEngineService";
import { useApp } from "@/src/contexts/AppContext";
import { formatVND } from "@/src/utils/format";

interface SavedScenario {
  id: string;
  name: string;
  totalRooms: number;
  avgRent: number;
  occupancyPercent: number;
  masterLeaseCost: number;
  operatingCost: number;
  monthlyProfit: number;
  breakEvenOccupancyPercent: number | null;
  maxAffordableMasterLease: number;
  createdAt: string;
}

const STORAGE_KEY = "nestra_sim_scenarios_v2";

function loadSaved(): SavedScenario[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function RentalSimulatorPage() {
  const { language, createProperty, activeOrganization, notify } = useApp();
  const isEn = language === "en";
  const [scenarioName, setScenarioName] = useState(isEn ? "District 3 Boarding House" : "Nhà trọ Quận 3 (mẫu)");
  const [totalRooms, setTotalRooms] = useState(12);
  const [avgRent, setAvgRent] = useState(4500000);
  const [occupancyPercent, setOccupancyPercent] = useState(85);
  const [masterLeaseCost, setMasterLeaseCost] = useState(28000000);
  const [operatingCost, setOperatingCost] = useState(5000000);
  const [variableCostPerRoom, setVariableCostPerRoom] = useState(250000);
  const [initialInvestment, setInitialInvestment] = useState(160000000);
  const [ownerDeposit, setOwnerDeposit] = useState(56000000);
  const [workingCapitalMonths, setWorkingCapitalMonths] = useState(2);
  const [targetMarginPercent, setTargetMarginPercent] = useState(20);
  const [saved, setSaved] = useState<SavedScenario[]>(loadSaved);

  const result = useMemo(
    () =>
      FinanceEngineService.simulateRentalBusiness({
        totalRooms,
        avgRent,
        occupancyPercent,
        masterLeaseCost,
        operatingCost,
        variableCostPerRoom,
        initialInvestment,
        ownerDeposit,
      }),
    [totalRooms, avgRent, occupancyPercent, masterLeaseCost, operatingCost, variableCostPerRoom, initialInvestment, ownerDeposit]
  );

  // Phase 1.8: 3 scenarios (Conservative / Base / Optimistic)
  const threeScenarios = useMemo(() => {
    const defs = [
      { id: "conservative", label: isEn ? "Conservative" : "Thận trọng", occDelta: -15, rentFactor: 0.92 },
      { id: "base", label: isEn ? "Base Case" : "Cơ sở", occDelta: 0, rentFactor: 1 },
      { id: "optimistic", label: isEn ? "Optimistic" : "Tích cực", occDelta: 10, rentFactor: 1.06 },
    ];
    return defs.map((d) => {
      const occ = Math.max(0, Math.min(100, occupancyPercent + d.occDelta));
      const rent = Math.round(avgRent * d.rentFactor);
      const sim = FinanceEngineService.simulateRentalBusiness({
        totalRooms,
        avgRent: rent,
        occupancyPercent: occ,
        masterLeaseCost,
        operatingCost,
        variableCostPerRoom,
        initialInvestment,
        ownerDeposit,
      });
      return { ...d, occ, rent, ...sim };
    });
  }, [isEn, totalRooms, avgRent, occupancyPercent, masterLeaseCost, operatingCost, variableCostPerRoom, initialInvestment, ownerDeposit]);

  const workingCapital = Math.round((masterLeaseCost + operatingCost) * workingCapitalMonths);
  const maxAffordableMasterLease = Math.max(
    0,
    Math.round(
      result.monthlyRevenue * (1 - targetMarginPercent / 100) -
        operatingCost -
        result.totalVariable
    )
  );
  const grandCapitalRequired = result.totalCapitalRequired + workingCapital;

  const handleSaveScenario = () => {
    const entry: SavedScenario = {
      id: `sim-${Date.now()}`,
      name: scenarioName.trim() || `${totalRooms}p @ ${avgRent}`,
      totalRooms,
      avgRent,
      occupancyPercent,
      masterLeaseCost,
      operatingCost,
      monthlyProfit: result.monthlyProfit,
      breakEvenOccupancyPercent: result.breakEven.breakEvenOccupancyPercent,
      maxAffordableMasterLease,
      createdAt: new Date().toISOString(),
    };
    const next = [entry, ...saved].slice(0, 12);
    setSaved(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
    notify(isEn ? "Scenario saved for comparison." : "Đã lưu kịch bản để so sánh.", "success");
  };

  const handleDeleteScenario = (id: string) => {
    const next = saved.filter((s) => s.id !== id);
    setSaved(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleExportCsv = () => {
    const rows = [
      ["Scenario", "Occupancy %", "Avg Rent", "Monthly Revenue", "Monthly Profit", "Break-Even %", "Payback Months"],
      ...threeScenarios.map((s) => [
        s.label,
        String(s.occ),
        String(s.rent),
        String(s.monthlyRevenue),
        String(s.monthlyProfit),
        String(s.breakEven.breakEvenOccupancyPercent ?? ""),
        String(s.paybackMonths ?? ""),
      ]),
    ];
    const csv = "\uFEFF" + rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `nestra-simulator-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveDraft = () => {
    if (!activeOrganization) {
      notify(
        isEn
          ? "Please switch to a Host / Operator account to save a draft property."
          : "Vui lòng chuyển sang tài khoản Chủ nhà / Vận hành để lưu bất động sản nháp.",
        "warning"
      );
      return;
    }
    createProperty({
      organizationId: activeOrganization.id,
      code: `SIM-${String(Date.now()).slice(-4)}`,
      name: scenarioName.trim() || (isEn ? `Simulated Project (${totalRooms} rooms)` : `Dự án mô phỏng ${totalRooms} phòng`),
      propertyType: "boarding_house",
      managementType: masterLeaseCost > 0 ? "master_lease" : "owned_operated",
      province: isEn ? "Ho Chi Minh City" : "TP.HCM",
      ward: isEn ? "Updating" : "Đang cập nhật",
      addressDisplay: isEn
        ? "Draft created from Rental Business Simulator"
        : "Dự thảo tạo từ công cụ mô phỏng kinh doanh cho thuê",
      description: isEn
        ? `Simulation: ${totalRooms} rooms, avg rent ${avgRent.toLocaleString("en-US")} VND, est. profit ${result.monthlyProfit.toLocaleString("en-US")} VND/mo.`
        : `Mô phỏng: ${totalRooms} phòng, giá trung bình ${avgRent.toLocaleString("vi-VN")} đ, lợi nhuận dự kiến ${result.monthlyProfit.toLocaleString("vi-VN")} đ/tháng.`,
      images: [],
      status: "PAUSED",
    });
    notify(
      isEn ? "Saved as a draft property in Host Portal." : "Đã lưu thành bất động sản nháp trong Cổng Chủ nhà.",
      "success"
    );
  };

  return (
    <PublicLayout>
      <div className="max-w-6xl mx-auto px-4 py-10 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#007F64] inline-flex items-center gap-1.5">
              <Calculator className="w-4 h-4" />
              {isEn ? "Rental Investment Simulator Pro" : "Mô phỏng đầu tư cho thuê Pro"}
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#102A43] dark:text-white">
              {isEn ? "3-Scenario Master Lease & Profitability Analyzer" : "Phân tích 3 kịch bản Thuê tổng & Hòa vốn"}
            </h1>
            <p className="text-sm text-[#64748B] max-w-2xl">
              {isEn
                ? "Compare Conservative / Base / Optimistic projections, working capital, and maximum affordable master lease rent."
                : "So sánh kịch bản Thận trọng / Cơ sở / Tích cực, vốn lưu động và giá thuê tổng tối đa có thể ký."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 print:hidden">
            <button type="button" onClick={handleExportCsv} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 text-xs font-semibold">
              <Download className="w-3.5 h-3.5" /> {isEn ? "Export Excel/CSV" : "Xuất Excel/CSV"}
            </button>
            <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 text-xs font-semibold">
              <Printer className="w-3.5 h-3.5" /> {isEn ? "Print PDF" : "In / PDF"}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-4">
            <h2 className="font-bold text-[#102A43] dark:text-white">{isEn ? "Model Assumptions" : "Giả định đầu vào"}</h2>
            <label className="space-y-1 block text-sm">
              <span className="text-xs text-[#64748B]">{isEn ? "Scenario name" : "Tên kịch bản"}</span>
              <input value={scenarioName} onChange={(e) => setScenarioName(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent text-sm" />
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <label className="space-y-1">
                <span className="text-xs text-[#64748B]">{isEn ? "Total rooms" : "Số phòng khai thác"}</span>
                <input type="number" min={1} max={500} value={totalRooms} onChange={(e) => setTotalRooms(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent font-mono" />
              </label>
              <label className="space-y-1">
                <span className="text-xs text-[#64748B]">{isEn ? "Base occupancy (%)" : "Tỷ lệ lấp đầy cơ sở (%)"}</span>
                <input type="number" min={0} max={100} value={occupancyPercent} onChange={(e) => setOccupancyPercent(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent font-mono" />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="text-xs text-[#64748B]">{isEn ? "Average rent / room / mo (VND)" : "Giá thuê TB / phòng / tháng (VND)"}</span>
                <input type="number" step={100000} value={avgRent} onChange={(e) => setAvgRent(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent font-mono" />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="text-xs text-[#64748B]">{isEn ? "Master lease rent / mo" : "Tiền thuê tổng / tháng"}</span>
                <input type="number" step={500000} value={masterLeaseCost} onChange={(e) => setMasterLeaseCost(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent font-mono" />
              </label>
              <label className="space-y-1">
                <span className="text-xs text-[#64748B]">{isEn ? "Fixed opex / mo" : "Vận hành cố định / tháng"}</span>
                <input type="number" step={500000} value={operatingCost} onChange={(e) => setOperatingCost(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent font-mono" />
              </label>
              <label className="space-y-1">
                <span className="text-xs text-[#64748B]">{isEn ? "Variable / room / mo" : "Biến phí / phòng / tháng"}</span>
                <input type="number" step={50000} value={variableCostPerRoom} onChange={(e) => setVariableCostPerRoom(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent font-mono" />
              </label>
              <label className="space-y-1">
                <span className="text-xs text-[#64748B]">{isEn ? "CAPEX / Setup" : "Vốn đầu tư ban đầu"}</span>
                <input type="number" step={5000000} value={initialInvestment} onChange={(e) => setInitialInvestment(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent font-mono" />
              </label>
              <label className="space-y-1">
                <span className="text-xs text-[#64748B]">{isEn ? "Owner deposit" : "Cọc đặt chủ nhà"}</span>
                <input type="number" step={2000000} value={ownerDeposit} onChange={(e) => setOwnerDeposit(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent font-mono" />
              </label>
              <label className="space-y-1">
                <span className="text-xs text-[#64748B]">{isEn ? "Working capital (mo)" : "Dự phòng vốn lưu động (tháng)"}</span>
                <input type="number" min={0} max={12} value={workingCapitalMonths} onChange={(e) => setWorkingCapitalMonths(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent font-mono" />
              </label>
              <label className="space-y-1">
                <span className="text-xs text-[#64748B]">{isEn ? "Target margin (%)" : "Biên lợi nhuận mục tiêu (%)"}</span>
                <input type="number" min={0} max={60} value={targetMarginPercent} onChange={(e) => setTargetMarginPercent(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent font-mono" />
              </label>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
                <p className="text-xs text-[#64748B]">{isEn ? "Operating profit / mo (Base)" : "Lợi nhuận vận hành / tháng (Cơ sở)"}</p>
                <p className={`font-mono text-2xl font-bold mt-1 tabular-nums ${result.monthlyProfit >= 0 ? "text-[#007F64]" : "text-[#FF6846]"}`}>
                  {formatVND(result.monthlyProfit, false, language)}
                </p>
              </div>
              <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
                <p className="text-xs text-[#64748B]">{isEn ? "Max affordable master lease" : "Giá thuê tổng tối đa nên ký"}</p>
                <p className="font-mono text-2xl font-bold text-[#007F64] mt-1 tabular-nums">
                  {formatVND(maxAffordableMasterLease, false, language)}
                </p>
              </div>
              <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
                <p className="text-xs text-[#64748B]">{isEn ? "Break-even occupancy" : "Điểm hòa vốn"}</p>
                <p className="font-mono text-2xl font-bold text-[#102A43] dark:text-white mt-1 tabular-nums">
                  {result.breakEven.breakEvenOccupancyPercent !== null
                    ? `${result.breakEven.breakEvenOccupancyPercent}% (${result.breakEven.breakEvenRooms}p)`
                    : "—"}
                </p>
              </div>
              <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
                <p className="text-xs text-[#64748B]">{isEn ? "Total capital (CAPEX + Deposit + WC)" : "Tổng vốn (Đầu tư + Cọc + Lưu động)"}</p>
                <p className="font-mono text-xl font-bold text-[#102A43] dark:text-white mt-1 tabular-nums">
                  {formatVND(grandCapitalRequired, false, language)}
                </p>
              </div>
            </div>

            {result.breakEven.warning && (
              <div className="flex items-start gap-2.5 p-4 rounded-2xl bg-[#FFF1EE] border border-[#FF6846]/30 text-sm text-[#102A43]">
                <AlertCircle className="w-5 h-5 text-[#FF6846] shrink-0 mt-0.5" />
                <span>{result.breakEven.warning}</span>
              </div>
            )}

            {/* 3-Scenario Comparison */}
            <div className="overflow-x-auto rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
              <div className="p-4 border-b border-[#E2E8F0] dark:border-slate-800 font-bold text-sm text-[#102A43] dark:text-white flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#00A982]" />
                {isEn ? "3-Scenario Sensitivity Matrix" : "So sánh 3 kịch bản (Thận trọng / Cơ sở / Tích cực)"}
              </div>
              <table className="w-full text-xs">
                <thead className="text-[#64748B] border-b border-[#E2E8F0] dark:border-slate-800">
                  <tr>
                    <th className="text-left p-3">{isEn ? "Scenario" : "Kịch bản"}</th>
                    <th className="text-right p-3">{isEn ? "Occ." : "Lấp đầy"}</th>
                    <th className="text-right p-3">{isEn ? "Revenue" : "Doanh thu"}</th>
                    <th className="text-right p-3">{isEn ? "Profit/mo" : "Lợi nhuận/tháng"}</th>
                    <th className="text-right p-3">{isEn ? "Payback" : "Hoàn vốn"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
                  {threeScenarios.map((s) => (
                    <tr key={s.id} className={s.id === "base" ? "bg-[#E5F8F2]/40 dark:bg-emerald-950/20 font-semibold" : ""}>
                      <td className="p-3">{s.label}</td>
                      <td className="p-3 text-right font-mono">{s.occ}%</td>
                      <td className="p-3 text-right font-mono">{formatVND(s.monthlyRevenue, false, language)}</td>
                      <td className={`p-3 text-right font-mono font-bold ${s.monthlyProfit >= 0 ? "text-[#007F64]" : "text-[#FF6846]"}`}>
                        {formatVND(s.monthlyProfit, false, language)}
                      </td>
                      <td className="p-3 text-right font-mono">{s.paybackMonths !== null ? `${s.paybackMonths}T` : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap gap-3 print:hidden">
              <button type="button" onClick={handleSaveScenario} className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#102A43] text-white text-xs font-semibold">
                <BookmarkPlus className="w-4 h-4" /> {isEn ? "Save scenario" : "Lưu kịch bản so sánh"}
              </button>
              <button type="button" onClick={handleSaveDraft} className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#00A982] hover:bg-[#007F64] text-white text-xs font-semibold">
                <Building2 className="w-4 h-4" /> {isEn ? "Convert to draft property" : "Chuyển thành BĐS nháp"}
              </button>
              <Link to="/host/profitability" className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#CBD5E1] dark:border-slate-700 text-xs font-semibold">
                {isEn ? "Open P&L Dashboard" : "Mở P&L BĐS"} <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>

        {saved.length > 0 && (
          <div className="overflow-x-auto rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            <div className="p-4 border-b border-[#E2E8F0] dark:border-slate-800 font-bold text-sm text-[#102A43] dark:text-white">
              {isEn ? `Saved Scenarios (${saved.length})` : `Kịch bản đã lưu để so sánh (${saved.length})`}
            </div>
            <table className="w-full text-xs">
              <thead className="text-[#64748B] border-b border-[#E2E8F0] dark:border-slate-800">
                <tr>
                  <th className="text-left p-3">{isEn ? "Name" : "Tên"}</th>
                  <th className="text-right p-3">{isEn ? "Rooms" : "Phòng"}</th>
                  <th className="text-right p-3">{isEn ? "Profit/mo" : "Lợi nhuận/tháng"}</th>
                  <th className="text-right p-3">{isEn ? "Max lease" : "Thuê tổng tối đa"}</th>
                  <th className="text-right p-3">{isEn ? "Action" : "Xóa"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
                {saved.map((sc) => (
                  <tr key={sc.id}>
                    <td className="p-3 font-semibold">{sc.name}</td>
                    <td className="p-3 text-right font-mono">{sc.totalRooms}p ({sc.occupancyPercent}%)</td>
                    <td className={`p-3 text-right font-mono font-bold ${sc.monthlyProfit >= 0 ? "text-[#007F64]" : "text-[#FF6846]"}`}>
                      {formatVND(sc.monthlyProfit, false, language)}
                    </td>
                    <td className="p-3 text-right font-mono">{formatVND(sc.maxAffordableMasterLease, false, language)}</td>
                    <td className="p-3 text-right">
                      <button type="button" onClick={() => handleDeleteScenario(sc.id)} className="text-[#FF6846] p-1">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </PublicLayout>
  );
}
