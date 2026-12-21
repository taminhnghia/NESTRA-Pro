import type { AppStateData } from "@/src/types/domain";
import { getTodayISO } from "@/src/utils/format";

export type ForecastHorizon = "7D" | "30D" | "90D" | "12M";

export interface FinancialCalendarEvent {
  id: string;
  date: string; // YYYY-MM-DD
  direction: "INFLOW" | "OUTFLOW";
  kind: "TENANT_RENT" | "MASTER_LEASE" | "COMMISSION" | "OPERATING_EXPENSE" | "DEPOSIT_REFUND";
  title: string;
  amount: number;
  actualOrForecast: "ACTUAL" | "FORECAST";
  status: string;
}

export const CashFlowForecastService = {
  buildCalendarEvents(state: AppStateData, organizationId?: string): FinancialCalendarEvent[] {
    const events: FinancialCalendarEvent[] = [];
    const orgMatch = (id: string) => !organizationId || id === organizationId;

    // Tenant invoices (inflows)
    for (const inv of state.invoices || []) {
      if (!orgMatch(inv.organizationId) || inv.status === "CANCELLED") continue;
      const rem = Math.max(0, inv.totalAmount - inv.paidAmount);
      events.push({
        id: `cal-inv-${inv.id}`,
        date: inv.dueDate.slice(0, 10),
        direction: "INFLOW",
        kind: "TENANT_RENT",
        title: `Hóa đơn ${inv.code} (${inv.period})`,
        amount: rem > 0 ? rem : inv.paidAmount,
        actualOrForecast: rem === 0 ? "ACTUAL" : "FORECAST",
        status: inv.status,
      });
    }

    // Master lease schedules (outflows)
    for (const sch of state.masterLeaseSchedules || []) {
      if (!orgMatch(sch.organizationId) || sch.status === "CANCELLED") continue;
      events.push({
        id: `cal-ml-${sch.id}`,
        date: sch.dueDate.slice(0, 10),
        direction: "OUTFLOW",
        kind: "MASTER_LEASE",
        title: `Thuê tổng kỳ ${sch.periodStart}`,
        amount: sch.remainingAmount > 0 ? sch.remainingAmount : sch.paidAmount,
        actualOrForecast: sch.remainingAmount === 0 ? "ACTUAL" : "FORECAST",
        status: sch.status,
      });
    }

    // Commissions remaining payable (outflows)
    for (const c of state.commissionEntitlements || []) {
      if (!orgMatch(c.organizationId) || !["APPROVED", "PAYABLE", "PARTIALLY_PAID"].includes(c.status)) continue;
      events.push({
        id: `cal-comm-${c.id}`,
        date: c.createdAt.slice(0, 10),
        direction: "OUTFLOW",
        kind: "COMMISSION",
        title: `Hoa hồng ${c.policySnapshot.code}`,
        amount: c.remainingAmount,
        actualOrForecast: "FORECAST",
        status: c.status,
      });
    }

    // Payables / Operating expenses (outflows)
    for (const ap of state.payables || []) {
      if (!orgMatch(ap.organizationId) || ap.status === "CANCELLED") continue;
      events.push({
        id: `cal-ap-${ap.id}`,
        date: ap.dueDate.slice(0, 10),
        direction: "OUTFLOW",
        kind: "OPERATING_EXPENSE",
        title: `${ap.payableCode} · ${ap.counterpartyName}`,
        amount: ap.remainingAmount > 0 ? ap.remainingAmount : ap.paidAmount,
        actualOrForecast: ap.remainingAmount === 0 ? "ACTUAL" : "FORECAST",
        status: ap.status,
      });
    }

    return events.sort((a, b) => a.date.localeCompare(b.date));
  },

  forecastByHorizon(state: AppStateData, horizon: ForecastHorizon, organizationId?: string) {
    const today = getTodayISO();
    const days = horizon === "7D" ? 7 : horizon === "30D" ? 30 : horizon === "90D" ? 90 : 365;
    const endMs = new Date(today).getTime() + days * 86400_000;
    const endDate = new Date(endMs).toISOString().slice(0, 10);

    const cashAccounts = (state.cashAccounts || []).filter((a) => !organizationId || a.organizationId === organizationId);
    const cashTxs = (state.cashTransactions || []).filter((t) => !organizationId || t.organizationId === organizationId);
    const deposits = (state.deposits || []).filter((d) => !organizationId || d.organizationId === organizationId);

    const openingRaw =
      cashAccounts.reduce((s, a) => s + (a.openingBalance || 0), 0) +
      cashTxs
        .filter((t) => t.status === "CONFIRMED")
        .reduce((s, t) => s + (t.type === "RECEIPT" ? t.amount : t.type === "PAYMENT" ? -t.amount : 0), 0);

    const heldTenantDeposits = deposits.reduce((s, d) => s + (d.currentBalance || 0), 0);
    const freeOpeningCash = Math.max(0, openingRaw - heldTenantDeposits);

    const events = this.buildCalendarEvents(state, organizationId).filter(
      (e) => e.date >= today && e.date <= endDate
    );

    const actualInflow = events
      .filter((e) => e.direction === "INFLOW" && e.actualOrForecast === "ACTUAL")
      .reduce((s, e) => s + e.amount, 0);
    const forecastInflow = events
      .filter((e) => e.direction === "INFLOW" && e.actualOrForecast === "FORECAST")
      .reduce((s, e) => s + e.amount, 0);
    const actualOutflow = events
      .filter((e) => e.direction === "OUTFLOW" && e.actualOrForecast === "ACTUAL")
      .reduce((s, e) => s + e.amount, 0);
    const forecastOutflow = events
      .filter((e) => e.direction === "OUTFLOW" && e.actualOrForecast === "FORECAST")
      .reduce((s, e) => s + e.amount, 0);

    const projectedEndingCash = Math.round(freeOpeningCash + forecastInflow - forecastOutflow);

    return {
      horizon,
      today,
      endDate,
      freeOpeningCash: Math.round(freeOpeningCash),
      heldTenantDeposits: Math.round(heldTenantDeposits),
      actualInflow: Math.round(actualInflow),
      forecastInflow: Math.round(forecastInflow),
      actualOutflow: Math.round(actualOutflow),
      forecastOutflow: Math.round(forecastOutflow),
      projectedEndingCash,
      shortfallWarning: projectedEndingCash < 0,
      events,
    };
  },
};
