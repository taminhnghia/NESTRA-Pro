import { useState } from "react";
import { AlertCircle } from "lucide-react";
import { Listing } from "@/src/types/domain";
import { calculateTrueCost } from "@/src/utils/calculator";
import { formatVND } from "@/src/utils/format";
import { useHousehold } from "@/src/contexts/HouseholdContext";
import { CostScenarioSelector } from "@/src/components/marketplace/HouseholdCostControls";

export function TrueCostCalculatorWidget({ listing }: { listing: Listing }) {
  const { profile, updateProfile } = useHousehold();
  const [leaseMonths, setLeaseMonths] = useState(listing.minLeaseMonths || 12);

  const occupants = profile.occupants;
  const vehicles = profile.numberOfMotorcycles + profile.numberOfCars + profile.numberOfElectricVehicles;
  const electricityKwh = profile.estimatedElectricityKwh;
  const waterM3 = profile.estimatedWaterM3;

  const result = calculateTrueCost({
    baseRent: listing.baseRent,
    depositAmount: listing.depositAmount,
    feeRules: listing.feeRules,
    occupants,
    vehicles,
    electricityKwh,
    waterM3,
    leaseMonths,
    prepaidMonths: 1,
  });

  return (
    <div className="bg-[#F5F7FA] dark:bg-slate-900 rounded-2xl p-5 border border-[#E2E8F0] dark:border-slate-800 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-semibold text-[#102A43] dark:text-white">
          Ước tính tổng chi phí thực tế
        </h3>
        <span className="text-xs text-[#64748B] dark:text-slate-400">Đồng bộ toàn trang</span>
      </div>

      <CostScenarioSelector />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <label className="block">
          <span className="text-xs text-[#64748B] dark:text-slate-400 block mb-1">Số người</span>
          <input
            type="number"
            min={1}
            max={12}
            value={occupants}
            onChange={(e) => updateProfile({ occupants: Math.max(1, Number(e.target.value) || 1) })}
            className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-sm font-mono tabular-nums"
          />
        </label>
        <label className="block">
          <span className="text-xs text-[#64748B] dark:text-slate-400 block mb-1">Số xe máy</span>
          <input
            type="number"
            min={0}
            max={10}
            value={profile.numberOfMotorcycles}
            onChange={(e) => updateProfile({ numberOfMotorcycles: Math.max(0, Number(e.target.value) || 0) })}
            className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-sm font-mono tabular-nums"
          />
        </label>
        <label className="block">
          <span className="text-xs text-[#64748B] dark:text-slate-400 block mb-1">Điện (kWh)</span>
          <input
            type="number"
            min={0}
            step={10}
            value={electricityKwh}
            onChange={(e) => updateProfile({ estimatedElectricityKwh: Math.max(0, Number(e.target.value) || 0) })}
            className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-sm font-mono tabular-nums"
          />
        </label>
        <label className="block">
          <span className="text-xs text-[#64748B] dark:text-slate-400 block mb-1">Kỳ thuê (tháng)</span>
          <select
            value={leaseMonths}
            onChange={(e) => setLeaseMonths(Number(e.target.value))}
            className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-sm"
          >
            <option value={6}>6 tháng</option>
            <option value={12}>12 tháng</option>
          </select>
        </label>
      </div>

      {/* Breakdown lines */}
      <div className="divide-y divide-[#E2E8F0] dark:divide-slate-800 text-sm">
        {result.lines.map((line) => (
          <div key={line.label} className="py-2.5 flex items-center justify-between gap-4">
            <div>
              <p className="font-medium text-[#0F172A] dark:text-slate-100">{line.label}</p>
              <p className="text-xs text-[#64748B] dark:text-slate-400">{line.note}</p>
            </div>
            <span
              className={`font-mono text-sm font-medium tabular-nums ${
                line.status === "unknown"
                  ? "text-amber-600 dark:text-amber-400"
                  : "text-[#0F172A] dark:text-white"
              }`}
            >
              {line.amount === null ? "Chưa rõ" : line.status === "included" ? "Đã gồm" : formatVND(line.amount)}
            </span>
          </div>
        ))}
      </div>

      {result.unknownItems.length > 0 && (
        <div className="mt-3 flex items-start gap-2 text-xs text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 rounded-lg p-3 border border-amber-200 dark:border-amber-800/50">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <p>
            Khoản chưa có dữ liệu ({result.unknownItems.join(", ")}) không được tự tính là 0 đ. Hãy hỏi chủ nhà trước khi đặt cọc.
          </p>
        </div>
      )}

      {/* Summary Grid */}
      <div className="mt-5 pt-4 border-t border-[#CBD5E1] dark:border-slate-700 grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div>
          <p className="text-xs text-[#64748B] dark:text-slate-400">Tổng ước tính / tháng</p>
          <p className="font-mono text-lg font-bold text-[#102A43] dark:text-white tabular-nums">
            {formatVND(result.monthlyEstimatedCost)}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#64748B] dark:text-slate-400">Bình quân / người</p>
          <p className="font-mono text-lg font-bold text-[#007F64] dark:text-emerald-400 tabular-nums">
            {formatVND(result.costPerPerson)}
          </p>
        </div>
        <div className="col-span-2 sm:col-span-1">
          <p className="text-xs text-[#64748B] dark:text-slate-400">Chuẩn bị ban đầu (cọc + tháng 1)</p>
          <p className="font-mono text-lg font-bold text-[#102A43] dark:text-white tabular-nums">
            {formatVND(result.initialMoveInCost)}
          </p>
          <p className="text-[11px] text-[#64748B] dark:text-slate-400">
            Trong đó cọc hoàn lại: {formatVND(result.refundableDeposit)}
          </p>
        </div>
      </div>

      <input type="hidden" value={waterM3} onChange={(e) => updateProfile({ estimatedWaterM3: Math.max(0, Number(e.target.value) || 0) })} />
    </div>
  );
}
