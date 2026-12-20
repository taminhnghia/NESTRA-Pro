import {
  Booking,
  Contract,
  DepositRecord,
  ExpenseRecord,
  Invoice,
  MaintenanceTicket,
  PaymentRecord,
  Room,
} from "@/src/types/domain";
import { hoursSince, safeDivide, safeNumber } from "@/src/utils/format";
import { DepositService } from "./DepositService";
import { DebtService } from "./PaymentService";

export interface FinancialDashboardKPIs {
  totalRooms: number;
  activeOperationalRooms: number;
  occupiedRooms: number;
  availableRooms: number;
  availableSoonRooms: number;
  maintenanceRooms: number;
  unconfirmedRooms: number;
  occupancyRate: number;
  billedRevenue: number;
  issuedInvoiceValue: number;
  collectedRevenue: number;
  outstandingDebt: number;
  heldDeposits: number;
  totalExpenses: number;
  maintenanceCost: number;
  netCashFlow: number;
  operatingResult: number;
  avgRevenuePerRoom: number;
  collectionRate: number;
  expiringContracts: number;
  bookingConversionRate: number;
  debtAging: ReturnType<typeof DebtService.computeAgingReport>;
}

export const AnalyticsService = {
  /**
   * Computes all 25 core Host KPIs strictly from transactional records.
   * Guarantees:
   * - Cancelled & draft invoices are excluded from revenue/collection/debt.
   * - Held deposits are strictly separated from rental revenue.
   * - Safe division prevents NaN and Infinity everywhere.
   */
  computeHostKPIs(input: {
    rooms: Room[];
    contracts: Contract[];
    invoices: Invoice[];
    payments: PaymentRecord[];
    deposits: DepositRecord[];
    expenses?: ExpenseRecord[];
    tickets: MaintenanceTicket[];
    bookings: Booking[];
    referenceDate?: string;
  }): FinancialDashboardKPIs {
    const refDate = input.referenceDate || new Date().toISOString().slice(0, 10);
    const refTs = new Date(refDate).getTime();

    const totalRooms = input.rooms.length;
    const activeOperationalRooms = input.rooms.filter(
      (r) => (r.operationalStatus || (r.status === "INACTIVE" ? "INACTIVE" : r.status === "MAINTENANCE" ? "MAINTENANCE" : "ACTIVE")) === "ACTIVE"
    ).length;
    const occupiedRooms = input.rooms.filter((r) => r.status === "OCCUPIED").length;
    const availableRooms = input.rooms.filter((r) => r.status === "AVAILABLE").length;
    const availableSoonRooms = input.rooms.filter((r) => r.status === "AVAILABLE_SOON").length;
    const maintenanceRooms = input.rooms.filter((r) => r.status === "MAINTENANCE").length;
    const unconfirmedRooms = input.rooms.filter(
      (r) => r.status === "UNCONFIRMED" || (r.status === "AVAILABLE" && hoursSince(r.lastConfirmedAt) > 168)
    ).length;

    const occupancyRate = Math.round(safeDivide(occupiedRooms, activeOperationalRooms || totalRooms, 0) * 100);

    // Exclude CANCELLED and DRAFT invoices from financial KPIs
    const validInvoices = input.invoices.filter((i) => !["CANCELLED", "DRAFT"].includes(i.status));
    const billedRevenue = validInvoices.reduce((s, i) => s + safeNumber(i.totalAmount, 0), 0);
    const issuedInvoiceValue = validInvoices
      .filter((i) => i.status !== "PENDING_DATA" && i.status !== "PENDING_APPROVAL")
      .reduce((s, i) => s + safeNumber(i.totalAmount, 0), 0);

    const confirmedPayments = input.payments.filter(
      (p) => !["REVERSED", "CANCELLED", "FAILED", "PENDING"].includes(p.status || "CONFIRMED")
    );
    const collectedRevenue =
      confirmedPayments.length > 0
        ? confirmedPayments.reduce((s, p) => s + Math.max(0, safeNumber(p.amount, 0) - safeNumber(p.refundedAmount, 0)), 0)
        : validInvoices.reduce((s, i) => s + safeNumber(i.paidAmount, 0), 0);

    const debtAging = DebtService.computeAgingReport(validInvoices, refDate);
    const outstandingDebt = debtAging.totalOutstanding;

    const depositSummary = DepositService.summarizePortfolio(input.deposits);
    const heldDeposits = depositSummary.heldBalance;

    const maintenanceCost = input.tickets.reduce((s, t) => s + safeNumber(t.actualCost, 0), 0);
    const extraExpenses = (input.expenses || []).reduce((s, e) => s + safeNumber(e.amount, 0), 0);
    const totalExpenses = maintenanceCost + extraExpenses;

    const netCashFlow = Math.round(collectedRevenue - totalExpenses);
    const operatingResult = Math.round(billedRevenue - totalExpenses);
    const avgRevenuePerRoom = Math.round(safeDivide(billedRevenue, Math.max(1, occupiedRooms), 0));
    const collectionRate = Math.round(safeDivide(collectedRevenue, issuedInvoiceValue || billedRevenue, 0) * 100);

    const expiringContracts = input.contracts.filter((c) => {
      const endTs = new Date(c.endDate).getTime();
      const diff = (endTs - refTs) / (1000 * 60 * 60 * 24);
      return c.status === "EXPIRING_SOON" || (c.status === "ACTIVE" && diff <= 30 && diff >= 0);
    }).length;

    const completedBookings = input.bookings.filter((b) => b.status === "COMPLETED" || b.convertedLeadId).length;
    const bookingConversionRate = Math.round(safeDivide(completedBookings, input.bookings.length, 0) * 100);

    return {
      totalRooms,
      activeOperationalRooms,
      occupiedRooms,
      availableRooms,
      availableSoonRooms,
      maintenanceRooms,
      unconfirmedRooms,
      occupancyRate,
      billedRevenue: Math.round(billedRevenue),
      issuedInvoiceValue: Math.round(issuedInvoiceValue),
      collectedRevenue: Math.round(collectedRevenue),
      outstandingDebt,
      heldDeposits,
      totalExpenses: Math.round(totalExpenses),
      maintenanceCost: Math.round(maintenanceCost),
      netCashFlow,
      operatingResult,
      avgRevenuePerRoom,
      collectionRate,
      expiringContracts,
      bookingConversionRate,
      debtAging,
    };
  },
};
