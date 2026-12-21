import { FinanceEngineService } from "./FinanceEngineService";
import { safeNumber } from "@/src/utils/format";

export type CostAllocationMethod = "AREA" | "ROOMS" | "OPERATING_DAYS" | "REVENUE" | "CUSTOM";

export interface ProfitabilityMetricsInput {
  totalRooms: number;
  occupiedRooms: number;
  avgRentPerRoom: number;
  serviceIncome?: number;
  masterLeaseCost: number;
  operatingExpenses: number;
  brokerCommission: number;
  maintenanceCosts?: number;
  initialInvestment?: number;
  depositHeldExcluded?: number; // Informational only — NEVER added to revenue!
  cashCollected?: number;
  cashSpent?: number;
}

export interface ProfitabilityMetricsResult {
  occupancyRate: number;
  potentialRevenue: number;
  rentalIncome: number;
  serviceIncome: number;
  grossRevenue: number;
  netRevenue: number;
  vacancyLoss: number; // Informational ONLY — never double-deducted from rentalIncome!
  masterLeaseCost: number;
  operatingExpenses: number;
  brokerCommission: number;
  maintenanceCosts: number;
  totalOperatingCosts: number;
  operatingProfit: number;
  operatingMarginPercent: number;
  breakEvenOccupancyPercent: number | null;
  breakEvenRooms: number | null;
  revPAR: number;
  cashFlow: number;
  roiAnnualPercent: number | null;
  paybackMonths: number | null;
  depositExcludedNote: number;
}

/**
 * V2.0 Phase 1.5 — Canonical Property Profitability Engine.
 * Strictly separates revenue, cash collected, deposits (excluded), CAPEX, and vacancy loss (no double deduction!).
 */
export const ProfitabilityService = {
  calculateKPIs(input: ProfitabilityMetricsInput): ProfitabilityMetricsResult {
    const totalRooms = Math.max(0, Math.round(safeNumber(input.totalRooms, 0)));
    const occupiedRooms = Math.max(0, Math.min(totalRooms, Math.round(safeNumber(input.occupiedRooms, 0))));
    const avgRent = Math.max(0, safeNumber(input.avgRentPerRoom, 0));
    const serviceIncome = Math.round(Math.max(0, safeNumber(input.serviceIncome, 0)));
    const masterLeaseCost = Math.round(Math.max(0, safeNumber(input.masterLeaseCost, 0)));
    const operatingExpenses = Math.round(Math.max(0, safeNumber(input.operatingExpenses, 0)));
    const brokerCommission = Math.round(Math.max(0, safeNumber(input.brokerCommission, 0)));
    const maintenanceCosts = Math.round(Math.max(0, safeNumber(input.maintenanceCosts, 0)));
    const initialInvestment = Math.max(0, safeNumber(input.initialInvestment, 0));

    const occupancyRate = totalRooms > 0 ? Math.round((occupiedRooms / totalRooms) * 10000) / 100 : 0;
    const potentialRevenue = Math.round(totalRooms * avgRent);
    const rentalIncome = Math.round(occupiedRooms * avgRent);
    // Vacancy loss = potential - actual (STRICTLY informational — NOT subtracted again from rentalIncome!)
    const vacancyLoss = Math.max(0, potentialRevenue - rentalIncome);

    const grossRevenue = rentalIncome + serviceIncome;
    const netRevenue = grossRevenue;
    const totalOperatingCosts = masterLeaseCost + operatingExpenses + brokerCommission + maintenanceCosts;
    const operatingProfit = netRevenue - totalOperatingCosts;
    const operatingMarginPercent =
      netRevenue > 0 ? Math.round((operatingProfit / netRevenue) * 10000) / 100 : 0;

    const be = FinanceEngineService.calculateBreakEven({
      fixedMonthlyCosts: masterLeaseCost + operatingExpenses,
      totalRooms,
      avgMonthlyRentPerRoom: avgRent,
      variableCostPerRoom: 0,
    });

    const revPAR = totalRooms > 0 ? Math.round(netRevenue / totalRooms) : 0;
    const cashIn = input.cashCollected !== undefined ? input.cashCollected : netRevenue;
    const cashOut = input.cashSpent !== undefined ? input.cashSpent : totalOperatingCosts;
    const cashFlow = Math.round(cashIn - cashOut);

    const roiAnnualPercent =
      initialInvestment > 0
        ? Math.round(((operatingProfit * 12) / initialInvestment) * 10000) / 100
        : null;
    const paybackMonths =
      initialInvestment > 0 && operatingProfit > 0
        ? Math.round((initialInvestment / operatingProfit) * 10) / 10
        : null;

    return {
      occupancyRate,
      potentialRevenue,
      rentalIncome,
      serviceIncome,
      grossRevenue,
      netRevenue,
      vacancyLoss,
      masterLeaseCost,
      operatingExpenses,
      brokerCommission,
      maintenanceCosts,
      totalOperatingCosts,
      operatingProfit,
      operatingMarginPercent,
      breakEvenOccupancyPercent: be.breakEvenOccupancyPercent,
      breakEvenRooms: be.breakEvenRooms,
      revPAR,
      cashFlow,
      roiAnnualPercent,
      paybackMonths,
      depositExcludedNote: Math.round(Math.max(0, safeNumber(input.depositHeldExcluded, 0))),
    };
  },

  /**
   * Allocates a shared cost pool across properties/buildings without rounding drift.
   */
  allocateSharedCost(
    totalCost: number,
    method: CostAllocationMethod,
    targets: Array<{ id: string; weight: number }>
  ): Array<{ id: string; allocatedAmount: number }> {
    const cleanCost = Math.round(Math.max(0, safeNumber(totalCost, 0)));
    if (targets.length === 0) return [];
    const totalWeight = targets.reduce((s, t) => s + Math.max(0, safeNumber(t.weight, 0)), 0);
    if (totalWeight <= 0) {
      const equal = Math.floor(cleanCost / targets.length);
      return targets.map((t, i) => ({
        id: t.id,
        allocatedAmount: i === targets.length - 1 ? cleanCost - equal * (targets.length - 1) : equal,
      }));
    }
    let allocated = 0;
    return targets.map((t, i) => {
      if (i === targets.length - 1) {
        return { id: t.id, allocatedAmount: Math.max(0, cleanCost - allocated) };
      }
      const share = Math.round((cleanCost * Math.max(0, t.weight)) / totalWeight);
      allocated += share;
      return { id: t.id, allocatedAmount: share };
    });
  },
};
