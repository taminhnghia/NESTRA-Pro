import {
  CashAccount,
  CashTransaction,
  DepositRecord,
  ExpenseRecord,
  FinancialPosting,
  Invoice,
  MasterLeasePaymentSchedule,
  PayableRecord,
  RecurringBillRule,
  RecurringCycle,
  Room,
  UtilityMeterNode,
} from "@/src/types/domain";
import { getTodayISO, safeNumber } from "@/src/utils/format";

function cycleMonths(cycle: RecurringCycle): number {
  switch (cycle) {
    case "MONTHLY":
      return 1;
    case "BIMONTHLY":
      return 2;
    case "QUARTERLY":
      return 3;
    case "SEMI_ANNUAL":
      return 6;
    case "ANNUAL":
      return 12;
    default:
      return 1;
  }
}

/**
 * Safe date clamping across 28/29/30/31-day months (e.g., dueDay=31 in Feb -> Feb 28 or Feb 29 leap year).
 */
export function computeSafeNextDueDate(year: number, month1Based: number, dueDay: number): string {
  const daysInMonth = new Date(Date.UTC(year, month1Based, 0)).getUTCDate();
  const clampedDay = Math.max(1, Math.min(dueDay, daysInMonth));
  return `${year}-${String(month1Based).padStart(2, "0")}-${String(clampedDay).padStart(2, "0")}`;
}

export const FinanceEngineService = {
  /**
   * E01 — Accounts Payable aging & summary.
   */
  summarizePayables(payables: PayableRecord[], asOfDate = getTodayISO()) {
    const asOfMs = new Date(asOfDate).getTime();
    let totalDue = 0;
    let overdue = 0;
    let dueSoon7d = 0;
    let paid = 0;
    const aging = { current: 0, d1_30: 0, d31_60: 0, d61_plus: 0 };

    for (const p of payables) {
      if (p.status === "CANCELLED") continue;
      paid += p.paidAmount;
      if (p.remainingAmount <= 0) continue;
      totalDue += p.remainingAmount;
      const diffDays = Math.floor((asOfMs - new Date(p.dueDate).getTime()) / 86400_000);
      if (diffDays > 0) {
        overdue += p.remainingAmount;
        if (diffDays <= 30) aging.d1_30 += p.remainingAmount;
        else if (diffDays <= 60) aging.d31_60 += p.remainingAmount;
        else aging.d61_plus += p.remainingAmount;
      } else {
        aging.current += p.remainingAmount;
        if (diffDays >= -7) dueSoon7d += p.remainingAmount;
      }
    }

    return {
      totalDue: Math.round(totalDue),
      overdue: Math.round(overdue),
      dueSoon7d: Math.round(dueSoon7d),
      paid: Math.round(paid),
      aging,
    };
  },

  /**
   * E02 — Generates an idempotent PayableRecord from a RecurringBillRule for a specific YYYY-MM period.
   * Handles 28/29/30/31-day months safely and prevents duplicates.
   */
  generateRecurringPayableForPeriod(
    rule: RecurringBillRule,
    periodYYYYMM: string,
    existingPayables: PayableRecord[]
  ): { ok: boolean; payable?: PayableRecord; duplicate?: boolean; error?: string } {
    if (rule.status !== "ACTIVE") {
      return { ok: false, error: "Quy tắc chi phí định kỳ đang tạm dừng." };
    }
    const duplicate = existingPayables.find(
      (p) =>
        p.sourceType === "RECURRING_BILL" &&
        p.sourceId === rule.id &&
        p.invoiceDate.slice(0, 7) === periodYYYYMM
    );
    if (duplicate) {
      return { ok: true, payable: duplicate, duplicate: true };
    }
    const [y, m] = periodYYYYMM.split("-").map(Number);
    const dueDate = computeSafeNextDueDate(y, m, rule.dueDay);
    const amount = rule.amountType === "FIXED" ? rule.fixedAmount : rule.estimatedAmount;
    const payable: PayableRecord = {
      id: `ap-rec-${rule.id}-${periodYYYYMM}`,
      payableCode: `PC-DK-${periodYYYYMM.replace("-", "")}-${rule.id.slice(-3).toUpperCase()}`,
      organizationId: rule.organizationId,
      propertyId: rule.propertyId,
      buildingId: rule.buildingId,
      counterpartyName: rule.name,
      supplierId: rule.supplierId,
      sourceType: "RECURRING_BILL",
      sourceId: rule.id,
      category: rule.category,
      invoiceDate: `${periodYYYYMM}-01`,
      dueDate,
      totalAmount: Math.round(Math.max(0, amount)),
      paidAmount: 0,
      remainingAmount: Math.round(Math.max(0, amount)),
      status: rule.amountType === "FIXED" ? "UPCOMING" : "PENDING_APPROVAL",
      note: `Tự động sinh từ lịch định kỳ (${rule.billingCycle}, ngày ${rule.dueDay})`,
    };
    return { ok: true, payable, duplicate: false };
  },

  advanceRecurringNextDueDate(rule: RecurringBillRule): string {
    const [y, m] = rule.nextDueDate.slice(0, 7).split("-").map(Number);
    const step = cycleMonths(rule.billingCycle);
    const total = y * 12 + (m - 1) + step;
    const ny = Math.floor(total / 12);
    const nm = (total % 12) + 1;
    return computeSafeNextDueDate(ny, nm, rule.dueDay);
  },

  /**
   * E10 — Utility Reconciliation: compares Main Meter vs Common + Room sub-meters.
   * CRITICAL: NEVER double-counts SUB_INTERMEDIATE meters inside room sum!
   */
  reconcileUtilityMeters(nodes: UtilityMeterNode[], buildingId: string, period: string, type: "electricity" | "water") {
    const scoped = nodes.filter(
      (n) => n.buildingId === buildingId && n.period === period && n.type === type
    );
    const mainTotal = scoped
      .filter((n) => n.level === "MAIN")
      .reduce((s, n) => s + safeNumber(n.consumption, 0), 0);
    const commonTotal = scoped
      .filter((n) => n.level === "COMMON")
      .reduce((s, n) => s + safeNumber(n.consumption, 0), 0);
    const roomTotal = scoped
      .filter((n) => n.level === "ROOM")
      .reduce((s, n) => s + safeNumber(n.consumption, 0), 0);
    const intermediateExcluded = scoped
      .filter((n) => n.level === "SUB_INTERMEDIATE")
      .reduce((s, n) => s + safeNumber(n.consumption, 0), 0);

    const accountedTotal = commonTotal + roomTotal;
    const variance = Math.round((mainTotal - accountedTotal) * 100) / 100;
    const variancePercent = mainTotal > 0 ? Math.round((variance / mainTotal) * 1000) / 10 : 0;

    return {
      buildingId,
      period,
      type,
      mainTotal,
      commonTotal,
      roomTotal,
      intermediateExcluded,
      accountedTotal,
      variance,
      variancePercent,
      anomalyFlag: Math.abs(variancePercent) > 10,
      hasData: mainTotal > 0 || accountedTotal > 0,
    };
  },

  /**
   * E06 — Cash Flow Forecast across CONSERVATIVE / BASE / OPTIMISTIC scenarios.
   * CRITICAL: Excludes held tenant deposits from FREE operating cash!
   */
  forecastCashFlow(input: {
    horizonMonths: number;
    scenario: "CONSERVATIVE" | "BASE" | "OPTIMISTIC";
    cashAccounts: CashAccount[];
    cashTransactions: CashTransaction[];
    deposits: DepositRecord[];
    invoices: Invoice[];
    payables: PayableRecord[];
    masterLeaseSchedules: MasterLeasePaymentSchedule[];
    monthlyRecurringEstimate: number;
  }) {
    const openingCash = input.cashAccounts.reduce((s, a) => s + (a.openingBalance || 0), 0) +
      input.cashTransactions
        .filter((t) => t.status === "CONFIRMED")
        .reduce((s, t) => s + (t.type === "RECEIPT" ? t.amount : t.type === "PAYMENT" ? -t.amount : 0), 0);
    const heldTenantDeposits = input.deposits.reduce((s, d) => s + (d.currentBalance || 0), 0);
    const freeStartingCash = Math.max(0, openingCash - heldTenantDeposits);

    const collectionFactor =
      input.scenario === "CONSERVATIVE" ? 0.85 : input.scenario === "OPTIMISTIC" ? 1.0 : 0.95;
    const costFactor =
      input.scenario === "CONSERVATIVE" ? 1.08 : input.scenario === "OPTIMISTIC" ? 0.97 : 1.0;

    const avgMonthlyBilling = Math.max(
      input.invoices.reduce((s, i) => s + i.totalAmount, 0) / Math.max(1, new Set(input.invoices.map((i) => i.period)).size),
      0
    );
    const monthlyMasterLease =
      input.masterLeaseSchedules.reduce((s, m) => s + m.totalPayable, 0) /
      Math.max(1, input.masterLeaseSchedules.length);

    let runningCash = freeStartingCash;
    const periods: Array<{
      month: number;
      inflow: number;
      outflow: number;
      net: number;
      endingFreeCash: number;
      isNegative: boolean;
    }> = [];

    for (let m = 1; m <= input.horizonMonths; m++) {
      const inflow = Math.round(avgMonthlyBilling * collectionFactor);
      const outflow = Math.round((monthlyMasterLease + input.monthlyRecurringEstimate) * costFactor);
      const net = inflow - outflow;
      runningCash += net;
      periods.push({
        month: m,
        inflow,
        outflow,
        net,
        endingFreeCash: Math.round(runningCash),
        isNegative: runningCash < 0,
      });
    }

    return {
      scenario: input.scenario,
      openingCash: Math.round(openingCash),
      heldTenantDeposits: Math.round(heldTenantDeposits),
      freeStartingCash: Math.round(freeStartingCash),
      periods,
      hasShortfall: periods.some((p) => p.isNegative),
    };
  },

  /**
   * E07 — Property Profitability (strictly excludes held deposits & prevents double counting).
   */
  computeProfitability(input: {
    postings: FinancialPosting[];
    invoices: Invoice[];
    expenses: ExpenseRecord[];
    payables: PayableRecord[];
    buildingId?: string;
    propertyId?: string;
  }) {
    const filteredPostings = input.postings.filter((p) => {
      if (p.status === "REVERSED") return false;
      if (input.buildingId && p.buildingId !== input.buildingId) return false;
      if (input.propertyId && p.propertyId !== input.propertyId) return false;
      return true;
    });

    if (filteredPostings.length > 0) {
      let operatingRevenue = 0;
      let masterLeaseCost = 0;
      let commissionCost = 0;
      let operatingExpense = 0;
      let capex = 0;

      for (const p of filteredPostings) {
        if (["RENT_RECEIPT", "UTILITY_RECEIPT", "SERVICE_RECEIPT", "PRODUCT_RECEIPT"].includes(p.type)) {
          operatingRevenue += p.amount;
        } else if (p.type === "MASTER_LEASE_PAYMENT") {
          masterLeaseCost += p.amount;
        } else if (p.type === "COMMISSION_PAYMENT") {
          commissionCost += p.amount;
        } else if (["OPERATING_EXPENSE", "SUPPLIER_PAYMENT"].includes(p.type)) {
          operatingExpense += p.amount;
        } else if (p.type === "ASSET_PURCHASE") {
          capex += p.amount;
        }
        // Deposits & internal transfers are intentionally excluded
      }
      const totalCosts = masterLeaseCost + commissionCost + operatingExpense;
      const netProfit = operatingRevenue - totalCosts;
      const marginPercent = operatingRevenue > 0 ? Math.round((netProfit / operatingRevenue) * 1000) / 10 : 0;
      return {
        operatingRevenue: Math.round(operatingRevenue),
        masterLeaseCost: Math.round(masterLeaseCost),
        commissionCost: Math.round(commissionCost),
        operatingExpense: Math.round(operatingExpense),
        capex: Math.round(capex),
        totalCosts: Math.round(totalCosts),
        netProfit: Math.round(netProfit),
        marginPercent,
        source: "FINANCIAL_POSTINGS" as const,
      };
    }

    // Fallback read from Invoices/Expenses when postings aren't yet created
    const invScoped = input.invoices.filter(
      (i) => i.status !== "CANCELLED" && (!input.buildingId || i.buildingId === input.buildingId)
    );
    const expScoped = input.expenses.filter(
      (e) => e.status !== "CANCELLED" && (!input.buildingId || e.buildingId === input.buildingId)
    );
    const operatingRevenue = invScoped.reduce((s, i) => s + i.paidAmount, 0);
    const masterLeaseCost = expScoped.filter((e) => e.category === "master_lease").reduce((s, e) => s + e.amount, 0);
    const commissionCost = expScoped.filter((e) => e.category === "commission").reduce((s, e) => s + e.amount, 0);
    const operatingExpense = expScoped
      .filter((e) => e.category !== "master_lease" && e.category !== "commission" && e.expenseClass !== "CAPEX")
      .reduce((s, e) => s + e.amount, 0);
    const totalCosts = masterLeaseCost + commissionCost + operatingExpense;
    const netProfit = operatingRevenue - totalCosts;
    const marginPercent = operatingRevenue > 0 ? Math.round((netProfit / operatingRevenue) * 1000) / 10 : 0;
    return {
      operatingRevenue: Math.round(operatingRevenue),
      masterLeaseCost: Math.round(masterLeaseCost),
      commissionCost: Math.round(commissionCost),
      operatingExpense: Math.round(operatingExpense),
      capex: 0,
      totalCosts: Math.round(totalCosts),
      netProfit: Math.round(netProfit),
      marginPercent,
      source: "INVOICES_AND_EXPENSES" as const,
    };
  },

  /**
   * E08 — Break-Even Occupancy Analysis.
   * CRITICAL: Safely guards zero or negative contribution margin (never returns Infinity or NaN).
   */
  calculateBreakEven(input: {
    fixedMonthlyCosts: number; // master lease + fixed staff + fixed bills
    totalRooms: number;
    avgMonthlyRentPerRoom: number;
    variableCostPerRoom: number;
  }) {
    const fixed = Math.max(0, safeNumber(input.fixedMonthlyCosts, 0));
    const rooms = Math.max(0, Math.round(safeNumber(input.totalRooms, 0)));
    const rent = Math.max(0, safeNumber(input.avgMonthlyRentPerRoom, 0));
    const varCost = Math.max(0, safeNumber(input.variableCostPerRoom, 0));
    const contributionPerRoom = rent - varCost;

    if (rooms === 0 || contributionPerRoom <= 0) {
      return {
        isAchievable: false,
        contributionPerRoom: Math.round(contributionPerRoom),
        breakEvenRooms: null,
        breakEvenOccupancyPercent: null,
        warning:
          rooms === 0
            ? "Chưa có phòng để tính điểm hòa vốn."
            : "Biên đóng góp mỗi phòng ≤ 0 (giá thuê không bù đủ chi phí biến đổi).",
      };
    }

    const exactRooms = fixed / contributionPerRoom;
    const breakEvenRooms = Math.ceil(exactRooms);
    const breakEvenOccupancyPercent = Math.round((exactRooms / rooms) * 1000) / 10;

    return {
      isAchievable: breakEvenRooms <= rooms,
      contributionPerRoom: Math.round(contributionPerRoom),
      breakEvenRooms,
      breakEvenOccupancyPercent,
      warning:
        breakEvenRooms > rooms
          ? `Cần ${breakEvenRooms} phòng để hòa vốn nhưng chỉ có ${rooms} phòng.`
          : undefined,
    };
  },

  /**
   * E09 — Public Rental Business Simulator (Master Lease / Self-Owned).
   */
  simulateRentalBusiness(input: {
    totalRooms: number;
    avgRent: number;
    occupancyPercent: number;
    masterLeaseCost: number;
    operatingCost: number;
    variableCostPerRoom: number;
    initialInvestment: number;
    ownerDeposit: number;
  }) {
    const rooms = Math.max(0, Math.round(safeNumber(input.totalRooms, 0)));
    const occupiedRooms = Math.round((rooms * Math.max(0, Math.min(100, input.occupancyPercent))) / 100);
    const monthlyRevenue = Math.round(occupiedRooms * Math.max(0, input.avgRent));
    const totalFixed = Math.round(Math.max(0, input.masterLeaseCost) + Math.max(0, input.operatingCost));
    const totalVariable = Math.round(occupiedRooms * Math.max(0, input.variableCostPerRoom));
    const monthlyProfit = monthlyRevenue - totalFixed - totalVariable;
    const totalCapitalRequired = Math.round(Math.max(0, input.initialInvestment) + Math.max(0, input.ownerDeposit));
    const paybackMonths =
      monthlyProfit > 0 ? Math.round((input.initialInvestment / monthlyProfit) * 10) / 10 : null;
    const roiAnnualPercent =
      totalCapitalRequired > 0
        ? Math.round(((monthlyProfit * 12) / totalCapitalRequired) * 1000) / 10
        : null;

    const breakEven = this.calculateBreakEven({
      fixedMonthlyCosts: totalFixed,
      totalRooms: rooms,
      avgMonthlyRentPerRoom: input.avgRent,
      variableCostPerRoom: input.variableCostPerRoom,
    });

    return {
      occupiedRooms,
      monthlyRevenue,
      totalFixed,
      totalVariable,
      monthlyProfit,
      totalCapitalRequired,
      paybackMonths,
      roiAnnualPercent,
      breakEven,
      isSimulatedForecast: true as const,
    };
  },
};

export function summarizeRoomPortfolioYield(rooms: Room[], masterLeaseTotalMonthly: number) {
  const potential = rooms.reduce((s, r) => s + r.baseRent, 0);
  const spread = potential - masterLeaseTotalMonthly;
  return { potential, masterLeaseTotalMonthly, spread };
}
