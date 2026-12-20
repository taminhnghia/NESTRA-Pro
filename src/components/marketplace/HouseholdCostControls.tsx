import { Users, Bike, Zap, Droplets, RotateCcw } from "lucide-react";
import { useHousehold } from "@/src/contexts/HouseholdContext";
import { useApp } from "@/src/contexts/AppContext";
import { CostScenario } from "@/src/types/domain";
import { CostCalculatorResult } from "@/src/utils/calculator";
import { formatVND } from "@/src/utils/format";
import { COST_SCENARIO_LABELS, TRANSLATIONS } from "@/src/i18n/translations";

export function CostScenarioSelector() {
  const { language } = useApp();
  const { profile, setScenario } = useHousehold();
  const t = TRANSLATIONS[language];
  const sc = COST_SCENARIO_LABELS[language];

  const options: Array<{ key: CostScenario; label: string }> = [
    { key: "ECONOMY", label: sc.ECONOMY },
    { key: "STANDARD", label: sc.STANDARD },
    { key: "HIGH_USAGE", label: sc.HIGH_USAGE },
    { key: "CUSTOM", label: t.household.customScenario },
  ];
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const active = profile.costScenario === o.key;
        return (
          <button
            key={o.key}
            type="button"
            onClick={() => setScenario(o.key)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
              active
                ? "bg-[#102A43] text-white border-[#102A43] dark:bg-[#00A982] dark:border-[#00A982]"
                : "bg-white dark:bg-slate-800 text-[#64748B] border-[#E2E8F0] dark:border-slate-700 hover:border-[#00A982]"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function HouseholdCostCalculator({ compact = false }: { compact?: boolean }) {
  const { language } = useApp();
  const { profile, updateProfile, resetProfile } = useHousehold();
  const t = TRANSLATIONS[language];

  return (
    <div className={`rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 ${compact ? "p-3.5 space-y-3" : "p-4 sm:p-5 space-y-4"}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold text-[#102A43] dark:text-white">
            {t.household.title}
          </p>
          <p className="text-[11px] text-[#64748B]">
            {t.household.subtitle}
          </p>
        </div>
        <button
          type="button"
          onClick={resetProfile}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#64748B] hover:text-[#102A43]"
        >
          <RotateCcw className="w-3 h-3" /> {t.common.reset}
        </button>
      </div>

      <CostScenarioSelector />

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        <label className="block">
          <span className="text-[11px] text-[#64748B] flex items-center gap-1 mb-1">
            <Users className="w-3 h-3" /> {t.household.occupants}
          </span>
          <input
            type="number"
            min={1}
            max={12}
            value={profile.occupants}
            onChange={(e) => updateProfile({ occupants: Math.max(1, Number(e.target.value) || 1) })}
            className="w-full px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 text-xs font-mono"
          />
        </label>
        <label className="block">
          <span className="text-[11px] text-[#64748B] flex items-center gap-1 mb-1">
            <Bike className="w-3 h-3" /> {t.household.motorbikes}
          </span>
          <input
            type="number"
            min={0}
            max={10}
            value={profile.numberOfMotorcycles}
            onChange={(e) => updateProfile({ numberOfMotorcycles: Math.max(0, Number(e.target.value) || 0) })}
            className="w-full px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 text-xs font-mono"
          />
        </label>
        <label className="block">
          <span className="text-[11px] text-[#64748B] block mb-1">{t.household.cars}</span>
          <input
            type="number"
            min={0}
            max={4}
            value={profile.numberOfCars}
            onChange={(e) => updateProfile({ numberOfCars: Math.max(0, Number(e.target.value) || 0) })}
            className="w-full px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 text-xs font-mono"
          />
        </label>
        <label className="block">
          <span className="text-[11px] text-[#64748B] block mb-1">{t.household.ev}</span>
          <input
            type="number"
            min={0}
            max={6}
            value={profile.numberOfElectricVehicles}
            onChange={(e) => updateProfile({ numberOfElectricVehicles: Math.max(0, Number(e.target.value) || 0) })}
            className="w-full px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 text-xs font-mono"
          />
        </label>
        <label className="block">
          <span className="text-[11px] text-[#64748B] flex items-center gap-1 mb-1">
            <Zap className="w-3 h-3" /> {t.household.electricity}
          </span>
          <input
            type="number"
            min={0}
            max={2000}
            value={profile.estimatedElectricityKwh}
            onChange={(e) => updateProfile({ estimatedElectricityKwh: Math.max(0, Number(e.target.value) || 0) })}
            className="w-full px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 text-xs font-mono"
          />
        </label>
        <label className="block">
          <span className="text-[11px] text-[#64748B] flex items-center gap-1 mb-1">
            <Droplets className="w-3 h-3" /> {t.household.water}
          </span>
          <input
            type="number"
            min={0}
            max={200}
            value={profile.estimatedWaterM3}
            onChange={(e) => updateProfile({ estimatedWaterM3: Math.max(0, Number(e.target.value) || 0) })}
            className="w-full px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 text-xs font-mono"
          />
        </label>
      </div>
    </div>
  );
}

export function CostBreakdown({ result }: { result: CostCalculatorResult }) {
  const { language } = useApp();
  const t = TRANSLATIONS[language];

  return (
    <div className="space-y-2 text-xs">
      {result.lines.map((line, i) => (
        <div key={`${line.label}-${i}`} className="flex items-center justify-between gap-2 py-1 border-b border-dashed border-[#E2E8F0] dark:border-slate-800">
          <div>
            <p className="font-medium text-[#102A43] dark:text-white">{line.label}</p>
            <p className="text-[10px] text-[#64748B]">{line.note}</p>
          </div>
          <span className={`font-mono font-semibold tabular-nums ${line.status === "unknown" ? "text-amber-600" : ""}`}>
            {line.amount === null ? t.common.unknown : line.status === "included" ? t.common.included : formatVND(line.amount, false, language)}
          </span>
        </div>
      ))}
      <div className="flex items-center justify-between pt-2 text-sm font-bold text-[#102A43] dark:text-white">
        <span>{t.household.monthlyTotal}</span>
        <span className="font-mono text-[#007F64] tabular-nums">{formatVND(result.monthlyEstimatedCost, false, language)}</span>
      </div>
      <div className="flex items-center justify-between text-[11px] text-[#64748B]">
        <span>{t.household.moveInTotal}</span>
        <span className="font-mono font-semibold">{formatVND(result.initialMoveInCost, false, language)}</span>
      </div>
    </div>
  );
}
