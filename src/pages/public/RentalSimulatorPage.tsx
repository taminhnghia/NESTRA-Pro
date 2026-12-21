import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Calculator, AlertCircle, TrendingUp, Building2, ArrowRight } from "lucide-react";
import { PublicLayout } from "@/src/components/layout/PublicLayout";
import { FinanceEngineService } from "@/src/services/FinanceEngineService";
import { useApp } from "@/src/contexts/AppContext";
import { formatVND } from "@/src/utils/format";

export function RentalSimulatorPage() {
  const { language, createProperty, activeOrganization, notify } = useApp();
  const isEn = language === "en";
  const [totalRooms, setTotalRooms] = useState(12);
  const [avgRent, setAvgRent] = useState(4500000);
  const [occupancyPercent, setOccupancyPercent] = useState(85);
  const [masterLeaseCost, setMasterLeaseCost] = useState(28000000);
  const [operatingCost, setOperatingCost] = useState(5000000);
  const [variableCostPerRoom, setVariableCostPerRoom] = useState(250000);
  const [initialInvestment, setInitialInvestment] = useState(160000000);
  const [ownerDeposit, setOwnerDeposit] = useState(56000000);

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
      name: isEn ? `Simulated Project (${totalRooms} rooms)` : `Dự án mô phỏng ${totalRooms} phòng`,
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
      isEn
        ? "Saved as a draft property in Host Portal."
        : "Đã lưu thành bất động sản nháp trong Cổng Chủ nhà.",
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
              {isEn ? "Rental Business Simulator" : "Công cụ mô phỏng kinh doanh cho thuê"}
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#102A43] dark:text-white">
              {isEn
                ? "Master Lease & Sublease Profitability Simulator"
                : "Mô phỏng lợi nhuận thuê tổng & cho thuê lại"}
            </h1>
            <p className="text-sm text-[#64748B] max-w-2xl">
              {isEn
                ? "Estimate monthly profit, break-even occupancy, payback period, and required capital before signing a master lease."
                : "Tính nhanh lợi nhuận tháng, tỷ lệ lấp đầy hòa vốn, thời gian hoàn vốn và tổng vốn cần chuẩn bị trước khi ký hợp đồng thuê tổng."}
            </p>
          </div>
          <span className="self-start md:self-auto px-3 py-1 rounded-full bg-[#FFF1EE] text-[#FF6846] text-xs font-semibold">
            {isEn ? "Simulated forecast only" : "Kết quả giả lập — tham khảo"}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Inputs */}
          <div className="lg:col-span-5 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-4">
            <h2 className="font-bold text-[#102A43] dark:text-white">
              {isEn ? "Model Assumptions" : "Giả định đầu vào"}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <label className="space-y-1">
                <span className="text-xs text-[#64748B]">
                  {isEn ? "Total rooms" : "Số phòng khai thác"}
                </span>
                <input type="number" min={1} max={500} value={totalRooms} onChange={(e) => setTotalRooms(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent font-mono" />
              </label>
              <label className="space-y-1">
                <span className="text-xs text-[#64748B]">
                  {isEn ? "Occupancy rate (%)" : "Tỷ lệ lấp đầy (%)"}
                </span>
                <input type="number" min={0} max={100} value={occupancyPercent} onChange={(e) => setOccupancyPercent(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent font-mono" />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="text-xs text-[#64748B]">
                  {isEn ? "Average rent / room / month (VND)" : "Giá thuê trung bình / phòng / tháng (VND)"}
                </span>
                <input type="number" step={100000} value={avgRent} onChange={(e) => setAvgRent(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent font-mono" />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="text-xs text-[#64748B]">
                  {isEn ? "Master lease rent / month (0 if self-owned)" : "Tiền thuê tổng / tháng (0 nếu tự sở hữu)"}
                </span>
                <input type="number" step={500000} value={masterLeaseCost} onChange={(e) => setMasterLeaseCost(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent font-mono" />
              </label>
              <label className="space-y-1">
                <span className="text-xs text-[#64748B]">
                  {isEn ? "Fixed operating cost / month" : "Vận hành cố định / tháng"}
                </span>
                <input type="number" step={500000} value={operatingCost} onChange={(e) => setOperatingCost(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent font-mono" />
              </label>
              <label className="space-y-1">
                <span className="text-xs text-[#64748B]">
                  {isEn ? "Variable cost / room / month" : "Biến phí / phòng / tháng"}
                </span>
                <input type="number" step={50000} value={variableCostPerRoom} onChange={(e) => setVariableCostPerRoom(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent font-mono" />
              </label>
              <label className="space-y-1">
                <span className="text-xs text-[#64748B]">
                  {isEn ? "Initial investment (CAPEX)" : "Vốn đầu tư ban đầu"}
                </span>
                <input type="number" step={5000000} value={initialInvestment} onChange={(e) => setInitialInvestment(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent font-mono" />
              </label>
              <label className="space-y-1">
                <span className="text-xs text-[#64748B]">
                  {isEn ? "Owner security deposit" : "Cọc đặt chủ nhà"}
                </span>
                <input type="number" step={2000000} value={ownerDeposit} onChange={(e) => setOwnerDeposit(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent font-mono" />
              </label>
            </div>
          </div>

          {/* Results */}
          <div className="lg:col-span-7 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
                <p className="text-xs text-[#64748B]">
                  {isEn
                    ? `Estimated revenue / month (${result.occupiedRooms} rooms)`
                    : `Doanh thu dự kiến / tháng (${result.occupiedRooms} phòng)`}
                </p>
                <p className="font-mono text-2xl font-bold text-[#102A43] dark:text-white mt-1 tabular-nums">
                  {formatVND(result.monthlyRevenue, false, language)}
                </p>
              </div>
              <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
                <p className="text-xs text-[#64748B]">
                  {isEn ? "Operating profit / month" : "Lợi nhuận vận hành / tháng"}
                </p>
                <p className={`font-mono text-2xl font-bold mt-1 tabular-nums ${result.monthlyProfit >= 0 ? "text-[#007F64]" : "text-[#FF6846]"}`}>
                  {formatVND(result.monthlyProfit, false, language)}
                </p>
              </div>
              <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
                <p className="text-xs text-[#64748B]">
                  {isEn ? "Break-even point" : "Điểm hòa vốn"}
                </p>
                <p className="font-mono text-2xl font-bold text-[#102A43] dark:text-white mt-1 tabular-nums">
                  {result.breakEven.breakEvenOccupancyPercent !== null
                    ? `${result.breakEven.breakEvenOccupancyPercent}% (${result.breakEven.breakEvenRooms} ${isEn ? "rooms" : "phòng"})`
                    : isEn
                      ? "Not feasible"
                      : "Không khả thi"}
                </p>
              </div>
              <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
                <p className="text-xs text-[#64748B]">
                  {isEn ? "Estimated payback / annual ROI" : "Hoàn vốn / Tỷ suất năm ước tính"}
                </p>
                <p className="font-mono text-2xl font-bold text-[#102A43] dark:text-white mt-1 tabular-nums">
                  {result.paybackMonths !== null ? `${result.paybackMonths} ${isEn ? "mo" : "tháng"}` : "—"}
                  {result.roiAnnualPercent !== null ? ` · ${result.roiAnnualPercent}%/${isEn ? "yr" : "năm"}` : ""}
                </p>
              </div>
            </div>

            {result.breakEven.warning && (
              <div className="flex items-start gap-2.5 p-4 rounded-2xl bg-[#FFF1EE] dark:bg-rose-950/30 border border-[#FF6846]/30 text-sm text-[#102A43] dark:text-white">
                <AlertCircle className="w-5 h-5 text-[#FF6846] shrink-0 mt-0.5" />
                <span>{result.breakEven.warning}</span>
              </div>
            )}

            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-[#64748B] flex items-center gap-1.5">
                  <TrendingUp className="w-4 h-4 text-[#00A982]" />{" "}
                  {isEn ? "Total monthly cost (Fixed + Variable)" : "Tổng chi phí tháng (Cố định + Biến phí)"}
                </span>
                <span className="font-mono font-semibold tabular-nums">{formatVND(result.totalFixed + result.totalVariable, false, language)}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-[#64748B] flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-[#00A982]" />{" "}
                  {isEn ? "Total capital required (CAPEX + Owner deposit)" : "Tổng vốn cần chuẩn bị (Đầu tư + Cọc chủ nhà)"}
                </span>
                <span className="font-mono font-semibold tabular-nums">{formatVND(result.totalCapitalRequired, false, language)}</span>
              </div>
              <div className="pt-3 border-t border-[#E2E8F0] dark:border-slate-800 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={handleSaveDraft}
                  className="px-4 py-2.5 rounded-xl bg-[#00A982] hover:bg-[#007F64] text-white text-sm font-semibold transition-colors"
                >
                  {isEn ? "Save as draft property" : "Lưu thành bất động sản nháp"}
                </button>
                <Link
                  to="/host/rental-business"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#CBD5E1] dark:border-slate-700 text-sm font-semibold text-[#102A43] dark:text-white"
                >
                  {isEn ? "Open master lease manager" : "Mở quản lý thuê tổng"}
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
