import { FinanceEngineService } from "./FinanceEngineService";
import type {
  CommissionEntitlement,
  Contract,
  DepositRecord,
  ExpenseRecord,
  FinancialPosting,
  Invoice,
  PaymentRecord,
  ProfitabilityMode,
  Room,
} from "@/src/types/domain";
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

export interface ActualOperationInput {
  period: string; // YYYY-MM (VN business period, e.g. "2026-12")
  rooms: Room[];
  contracts: Contract[];
  invoices: Invoice[];
  payments: PaymentRecord[];
  expenses: ExpenseRecord[];
  commissionEntitlements: CommissionEntitlement[];
  financialPostings?: FinancialPosting[];
  deposits?: DepositRecord[];
  buildingId?: string; // "ALL" or undefined = all buildings in rooms
  initialInvestment?: number;
}

export interface ProfitabilityMetricsResult {
  mode?: ProfitabilityMode;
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

export interface ActualOperationResult extends ProfitabilityMetricsResult {
  mode: "ACTUAL_OPERATION";
  period: string;
  totalRooms: number;
  occupiedRooms: number;
  contractedRevenue: number; // Full monthly contract sum for active leases
  recognizedRevenue: number; // Prorated contract rent for active days in period minus discounts/free days
  invoicedRevenue: number; // Non-cancelled invoices for the period
  cashCollected: number; // Confirmed receipts in period (deposits excluded)
  outstandingDebt: number; // Unpaid portion of non-draft/non-cancelled invoices
  projectedRevenue: number; // Recognized + expected service billing
  unallocatedCommission: number;
  unallocatedExpenses: number;
  dedupedCommissionExpenses: number;
}

/**
 * Returns days in YYYY-MM safely using integer math (28/29/30/31-day safe, zero UTC drift).
 */
export function daysInPeriodYYYYMM(period: string): number {
  const [y, m] = period.split("-").map(Number);
  if (!y || !m || m < 1 || m > 12) return 30;
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

function parseVNDateParts(dateStr: string): number {
  // Returns integer YYYYMMDD for timezone-safe comparison
  const clean = (dateStr || "").slice(0, 10);
  const [y, m, d] = clean.split("-").map(Number);
  if (!y || !m || !d) return 0;
  return y * 10000 + m * 100 + d;
}

function dayNumberFromYMD(dateStr: string): number {
  const clean = (dateStr || "").slice(0, 10);
  const [y, m, d] = clean.split("-").map(Number);
  if (!y || !m || !d) return 0;
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
}

/**
 * V2.1 — Canonical Property Profitability Engine.
 * Strictly separates ACTUAL_OPERATION (contract-by-contract, period-scoped, zero average-rent fallacy)
 * from SIMULATION (modeling with average rent & hypothetical occupancy).
 * Deposits are NEVER added to revenue. Vacancy loss is strictly informational (no double deduction).
 */
export const ProfitabilityService = {
  calculateActualOperationKPIs(input: ActualOperationInput): ActualOperationResult {
    const period = input.period || new Date().toISOString().slice(0, 7);
    const daysInMonth = daysInPeriodYYYYMM(period);
    const periodStartStr = `${period}-01`;
    const periodEndStr = `${period}-${String(daysInMonth).padStart(2, "0")}`;
    const periodStartInt = parseVNDateParts(periodStartStr);
    const periodEndInt = parseVNDateParts(periodEndStr);
    const periodStartDay = dayNumberFromYMD(periodStartStr);
    const periodEndDay = dayNumberFromYMD(periodEndStr);

    const isBuildingScoped = Boolean(input.buildingId && input.buildingId !== "ALL");
    const scopedRooms = input.rooms.filter((r) => !isBuildingScoped || r.buildingId === input.buildingId);
    const scopedRoomIds = new Set(scopedRooms.map((r) => r.id));

    const potentialRevenue = Math.round(scopedRooms.reduce((s, r) => s + Math.max(0, safeNumber(r.baseRent, 0)), 0));
    const roomCount = scopedRooms.length;
    const avgRentReference = roomCount > 0 ? potentialRevenue / roomCount : 0;

    // 1. Contract-by-contract actual revenue (NEVER avgRent * occupiedRooms, NEVER vacant rooms!)
    const activeStatuses = new Set(["ACTIVE", "EXPIRING_SOON", "CHECKED_IN", "ENDED", "TERMINATED"]);
    const scopedContracts = input.contracts.filter((c) => {
      if (!activeStatuses.has(c.status)) return false;
      if (isBuildingScoped && !scopedRoomIds.has(c.roomId) && c.buildingId !== input.buildingId) return false;
      const startStr = c.moveInDate || c.startDate;
      const endStr = c.actualEndDate || c.endDate;
      const startInt = parseVNDateParts(startStr);
      const endInt = parseVNDateParts(endStr);
      if (!startInt || !endInt) return false;
      return startInt <= periodEndInt && endInt >= periodStartInt;
    });

    const occupiedRoomIdsFromContracts = new Set<string>();
    const scopedContractIds = new Set<string>();
    let contractedRevenue = 0;
    let recognizedRevenue = 0;

    for (const c of scopedContracts) {
      scopedContractIds.add(c.id);
      occupiedRoomIdsFromContracts.add(c.roomId);
      const rent = Math.max(0, safeNumber(c.monthlyRent, 0));
      const discount = Math.max(0, safeNumber(c.discountAmount, 0));
      const freeDays = Math.max(0, Math.min(daysInMonth, Math.round(safeNumber(c.rentFreeDays, 0))));

      contractedRevenue += rent;

      const cStartDay = Math.max(periodStartDay, dayNumberFromYMD(c.moveInDate || c.startDate));
      const cEndDay = Math.min(periodEndDay, dayNumberFromYMD(c.actualEndDate || c.endDate));
      const activeDays = Math.max(0, cEndDay - cStartDay + 1);
      const billableDays = Math.max(0, activeDays - freeDays);
      const prorated = activeDays === daysInMonth && freeDays === 0 ? rent : (rent * billableDays) / daysInMonth;
      recognizedRevenue += Math.max(0, prorated - discount);
    }

    // Fallback occupied count only for occupancy percentage when a room is OCCUPIED without contract row
    const occupiedRooms =
      scopedContracts.length > 0
        ? Math.min(roomCount, occupiedRoomIdsFromContracts.size)
        : scopedRooms.filter((r) => r.status === "OCCUPIED").length;
    const occupancyRate = roomCount > 0 ? Math.round((occupiedRooms / roomCount) * 10000) / 100 : 0;

    contractedRevenue = Math.round(contractedRevenue);
    recognizedRevenue = Math.round(recognizedRevenue);

    // 2. Invoices & Cash Collected (period-scoped, deposits strictly excluded!)
    const scopedInvoices = input.invoices.filter((i) => {
      if (i.status === "CANCELLED") return false;
      if (i.period !== period) return false;
      if (isBuildingScoped && !scopedRoomIds.has(i.roomId) && i.buildingId !== input.buildingId) return false;
      return true;
    });

    const invoicedRevenue = Math.round(
      scopedInvoices.reduce((s, i) => s + Math.max(0, safeNumber(i.totalAmount, 0)), 0)
    );
    const serviceIncome = Math.round(
      scopedInvoices.reduce(
        (s, i) =>
          s +
          (i.items || [])
            .filter((it) => ["electricity", "water", "service", "parking"].includes(it.category))
            .reduce((acc, it) => acc + Math.max(0, safeNumber(it.amount, 0)), 0),
        0
      )
    );
    const outstandingDebt = Math.round(
      scopedInvoices
        .filter((i) => i.status !== "DRAFT")
        .reduce((s, i) => s + Math.max(0, safeNumber(i.totalAmount, 0) - safeNumber(i.paidAmount, 0)), 0)
    );

    const invoiceIds = new Set(scopedInvoices.map((i) => i.id));
    const confirmedPayments = input.payments.filter((p) => {
      if (p.status !== "CONFIRMED") return false;
      if (p.paidAt && p.paidAt.slice(0, 7) !== period) return false;
      if (isBuildingScoped) {
        return invoiceIds.has(p.invoiceId);
      }
      return true;
    });
    const cashCollected = Math.round(
      confirmedPayments.length > 0
        ? confirmedPayments.reduce((s, p) => s + Math.max(0, safeNumber(p.amount, 0)), 0)
        : scopedInvoices.reduce((s, i) => s + Math.max(0, safeNumber(i.paidAmount, 0)), 0)
    );

    // 3. Expenses (period-scoped + separate unallocated bucket + NO double-count with commissions!)
    let masterLeaseCost = 0;
    let maintenanceCosts = 0;
    let operatingExpenses = 0;
    let unallocatedExpenses = 0;
    let expenseCommissionRaw = 0;

    for (const e of input.expenses) {
      if (e.status === "CANCELLED") continue;
      if (e.date && e.date.slice(0, 7) !== period) continue;
      if (e.expenseClass === "CAPEX") continue;

      if (e.category === "commission") {
        // Deduped below against commissionEntitlements / postings
        if (!isBuildingScoped || e.buildingId === input.buildingId) {
          expenseCommissionRaw += Math.max(0, safeNumber(e.amount, 0));
        }
        continue;
      }

      if (isBuildingScoped) {
        if (!e.buildingId) {
          unallocatedExpenses += Math.max(0, safeNumber(e.amount, 0));
          continue;
        }
        if (e.buildingId !== input.buildingId) continue;
      }

      if (e.category === "master_lease") masterLeaseCost += Math.max(0, safeNumber(e.amount, 0));
      else if (e.category === "maintenance") maintenanceCosts += Math.max(0, safeNumber(e.amount, 0));
      else operatingExpenses += Math.max(0, safeNumber(e.amount, 0));
    }

    // 4. Broker commissions (NEVER zeroed out when filtering by a building!)
    let brokerCommission = 0;
    let unallocatedCommission = 0;

    for (const c of input.commissionEntitlements) {
      if (c.status === "REVERSED" || c.status === "CANCELLED") continue;
      if (c.createdAt && c.createdAt.slice(0, 7) !== period) continue;

      const belongsToRoom = Boolean(c.roomId && scopedRoomIds.has(c.roomId));
      const belongsToContract = Boolean(c.sourceEntityId && scopedContractIds.has(c.sourceEntityId));
      const hasAllocation = Boolean(c.roomId || scopedContractIds.has(c.sourceEntityId));

      if (isBuildingScoped) {
        if (belongsToRoom || belongsToContract) {
          brokerCommission += Math.max(0, safeNumber(c.grossAmount, 0));
        } else if (!hasAllocation) {
          unallocatedCommission += Math.max(0, safeNumber(c.grossAmount, 0));
        }
      } else {
        brokerCommission += Math.max(0, safeNumber(c.grossAmount, 0));
        if (!hasAllocation) {
          unallocatedCommission += Math.max(0, safeNumber(c.grossAmount, 0));
        }
      }
    }

    // Deduplicate: only add expense commission if no commissionEntitlements exist for this scope/period
    const dedupedCommissionExpenses = brokerCommission > 0 ? Math.round(expenseCommissionRaw) : 0;
    if (brokerCommission === 0 && expenseCommissionRaw > 0) {
      brokerCommission = expenseCommissionRaw;
    }

    masterLeaseCost = Math.round(masterLeaseCost);
    maintenanceCosts = Math.round(maintenanceCosts);
    operatingExpenses = Math.round(operatingExpenses);
    brokerCommission = Math.round(brokerCommission);
    unallocatedCommission = Math.round(unallocatedCommission);
    unallocatedExpenses = Math.round(unallocatedExpenses);

    // 5. Held deposits strictly excluded from revenue
    const depositExcludedNote = Math.round(
      (input.deposits || [])
        .filter((d) => !isBuildingScoped || scopedRoomIds.has(d.roomId))
        .reduce((s, d) => {
          const bal =
            d.currentBalance !== undefined
              ? d.currentBalance
              : safeNumber(d.receivedAmount, 0) - safeNumber(d.refundedAmount, 0) - safeNumber(d.deductionAmount, 0);
          return s + Math.max(0, safeNumber(bal, 0));
        }, 0)
    );

    // Vacancy loss = potential - recognized rental income (informational only!)
    const vacancyLoss = Math.max(0, potentialRevenue - recognizedRevenue);
    const grossRevenue = recognizedRevenue + serviceIncome;
    const netRevenue = recognizedRevenue; // Core actual rental revenue (service fees shown cleanly beside it)
    const totalOperatingCosts = masterLeaseCost + operatingExpenses + maintenanceCosts + brokerCommission;
    const operatingProfit = netRevenue - totalOperatingCosts;
    const operatingMarginPercent =
      netRevenue > 0 ? Math.round((operatingProfit / netRevenue) * 10000) / 100 : 0;

    const be = FinanceEngineService.calculateBreakEven({
      fixedMonthlyCosts: masterLeaseCost + operatingExpenses,
      totalRooms: roomCount,
      avgMonthlyRentPerRoom: avgRentReference,
      variableCostPerRoom: 0,
    });

    const revPAR = roomCount > 0 ? Math.round(netRevenue / roomCount) : 0;
    const cashFlow = Math.round(cashCollected - totalOperatingCosts);
    const initialInvestment = Math.max(0, safeNumber(input.initialInvestment, 0));

    return {
      mode: "ACTUAL_OPERATION",
      period,
      totalRooms: roomCount,
      occupiedRooms,
      occupancyRate,
      potentialRevenue,
      contractedRevenue,
      recognizedRevenue,
      invoicedRevenue,
      cashCollected,
      outstandingDebt,
      projectedRevenue: contractedRevenue + serviceIncome,
      rentalIncome: recognizedRevenue,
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
      roiAnnualPercent:
        initialInvestment > 0
          ? Math.round(((operatingProfit * 12) / initialInvestment) * 10000) / 100
          : null,
      paybackMonths:
        initialInvestment > 0 && operatingProfit > 0
          ? Math.round((initialInvestment / operatingProfit) * 10) / 10
          : null,
      depositExcludedNote,
      unallocatedCommission,
      unallocatedExpenses,
      dedupedCommissionExpenses,
    };
  },

  /**
   * SIMULATION mode calculator (modeling with average rent & hypothetical occupancy).
   * Do NOT use this for ACTUAL_OPERATION financial reporting.
   */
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
      mode: "SIMULATION",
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

  allocateSharedCost(
    totalCost: number,
    _method: CostAllocationMethod,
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
