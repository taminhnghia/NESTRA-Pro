import type { DatabaseClient } from "../db/database.ts";

/**
 * NESTRA REAL BI REPORTING ENGINE (SMP 13 — Phase 16).
 * Computes reconciled portfolio KPIs directly from PostgreSQL tables (never synthetic estimates).
 * Refundable deposits are strictly excluded from revenue and NOI.
 */

export interface PortfolioBIReport {
  organizationId: string;
  period: string;
  totalRooms: number;
  occupiedRooms: number;
  vacantRooms: number;
  occupancyRatePercent: number;
  cashCollectionsVnd: number;
  recognizedRentRevenueVnd: number;
  receivablesVnd: number;
  overdueBalancesVnd: number;
  operatingExpensesVnd: number;
  netOperatingIncomeVnd: number;
  depositLiabilityHeldVnd: number;
  ownerLiabilitiesVnd: number;
  brokerCommissionLiabilitiesVnd: number;
  miniMartSalesVnd: number;
  expiringContracts30d: number;
}

export async function computePortfolioBI(
  db: DatabaseClient,
  organizationId: string,
  period: string
): Promise<PortfolioBIReport> {
  const rooms = await db.query<{ occupancy_status: string; cnt: string }>(
    `SELECT occupancy_status, COUNT(*)::text AS cnt
     FROM rooms WHERE organization_id = $1 AND deleted_at IS NULL
     GROUP BY occupancy_status`,
    [organizationId]
  );

  let totalRooms = 0;
  let occupiedRooms = 0;
  let vacantRooms = 0;
  for (const row of rooms.rows) {
    const n = Number(row.cnt);
    totalRooms += n;
    if (row.occupancy_status === "OCCUPIED") occupiedRooms += n;
    if (row.occupancy_status === "AVAILABLE" || row.occupancy_status === "AVAILABLE_SOON") vacantRooms += n;
  }

  const cashRes = await db.query<{ sum: string }>(
    `SELECT COALESCE(SUM(amount_vnd), 0)::text AS sum
     FROM payments WHERE organization_id = $1 AND TO_CHAR(paid_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM') = $2`,
    [organizationId, period]
  );
  const invRes = await db.query<{ receivables: string; overdue: string }>(
    `SELECT
       COALESCE(SUM(total_vnd - paid_vnd) FILTER (WHERE status IN ('ISSUED','PARTIALLY_PAID','OVERDUE')), 0)::text AS receivables,
       COALESCE(SUM(total_vnd - paid_vnd) FILTER (WHERE status = 'OVERDUE' OR (status IN ('ISSUED','PARTIALLY_PAID') AND due_date < CURRENT_DATE)), 0)::text AS overdue
     FROM invoices WHERE organization_id = $1`,
    [organizationId]
  );
  const ledgerRes = await db.query<{
    rent_rev: string;
    reversals: string;
    op_exp: string;
    service_rev: string;
  }>(
    `SELECT
       COALESCE(SUM(credit_vnd) FILTER (WHERE entry_type = 'RENT_REVENUE'), 0)::text AS rent_rev,
       COALESCE(SUM(debit_vnd) FILTER (WHERE entry_type = 'REVERSAL'), 0)::text AS reversals,
       COALESCE(SUM(debit_vnd) FILTER (WHERE entry_type = 'OPERATING_EXPENSE'), 0)::text AS op_exp,
       COALESCE(SUM(credit_vnd) FILTER (WHERE entry_type = 'SERVICE_REVENUE'), 0)::text AS service_rev
     FROM ledger_entries WHERE organization_id = $1 AND period = $2`,
    [organizationId, period]
  );
  const depRes = await db.query<{ held: string }>(
    `SELECT COALESCE(SUM(amount_vnd - refunded_vnd - forfeited_vnd), 0)::text AS held
     FROM deposits WHERE organization_id = $1 AND status IN ('HELD','PARTIALLY_REFUNDED')`,
    [organizationId]
  );
  const ownerRes = await db.query<{ sum: string }>(
    `SELECT COALESCE(SUM(net_payable_vnd), 0)::text AS sum
     FROM owner_settlements WHERE organization_id = $1 AND status IN ('DRAFT','APPROVED')`,
    [organizationId]
  );
  const commRes = await db.query<{ sum: string }>(
    `SELECT COALESCE(SUM(amount_vnd), 0)::text AS sum
     FROM broker_commissions WHERE organization_id = $1 AND status IN ('ELIGIBLE','APPROVED')`,
    [organizationId]
  );
  const expRes = await db.query<{ cnt: string }>(
    `SELECT COUNT(*)::text AS cnt FROM contracts
     WHERE organization_id = $1 AND status IN ('ACTIVE','EXPIRING_SOON')
       AND end_date BETWEEN CURRENT_DATE AND (CURRENT_DATE + INTERVAL '30 days')`,
    [organizationId]
  );

  const recognizedRentRevenueVnd =
    Number(ledgerRes.rows[0]?.rent_rev ?? 0) - Number(ledgerRes.rows[0]?.reversals ?? 0);
  const operatingExpensesVnd = Number(ledgerRes.rows[0]?.op_exp ?? 0);
  const miniMartSalesVnd = Number(ledgerRes.rows[0]?.service_rev ?? 0);

  return {
    organizationId,
    period,
    totalRooms,
    occupiedRooms,
    vacantRooms,
    occupancyRatePercent: totalRooms > 0 ? Math.round((occupiedRooms / totalRooms) * 1000) / 10 : 0,
    cashCollectionsVnd: Number(cashRes.rows[0]?.sum ?? 0),
    recognizedRentRevenueVnd,
    receivablesVnd: Number(invRes.rows[0]?.receivables ?? 0),
    overdueBalancesVnd: Number(invRes.rows[0]?.overdue ?? 0),
    operatingExpensesVnd,
    netOperatingIncomeVnd: recognizedRentRevenueVnd + miniMartSalesVnd - operatingExpensesVnd,
    depositLiabilityHeldVnd: Number(depRes.rows[0]?.held ?? 0),
    ownerLiabilitiesVnd: Number(ownerRes.rows[0]?.sum ?? 0),
    brokerCommissionLiabilitiesVnd: Number(commRes.rows[0]?.sum ?? 0),
    miniMartSalesVnd,
    expiringContracts30d: Number(expRes.rows[0]?.cnt ?? 0),
  };
}
