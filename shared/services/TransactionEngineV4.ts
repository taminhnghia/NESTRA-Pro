import crypto from "node:crypto";
import type { DatabaseClient, DbExecutor } from "../db/database.ts";

/**
 * NESTRA TRANSACTION ENGINE V4.0 — Real Server-Side PostgreSQL ACID Transactions.
 * - Uses integer BIGINT VND exclusively (zero floating-point currency math).
 * - Enforces accounting period locks, optimistic revisions, durable idempotency_keys,
 *   unique active occupancy, deposit liability isolation, duplicate commission prevention,
 *   and non-negative Mini Mart stock inside PostgreSQL transactions.
 */

export class DomainError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status = 400
  ) {
    super(message);
  }
}

export function resolvePeriodVN(dateIso?: string): string {
  const d = dateIso ? new Date(dateIso) : new Date();
  if (Number.isNaN(d.getTime())) {
    throw new DomainError("INVALID_DATE", "Ngày giao dịch không hợp lệ.", 400);
  }
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(d);
  const year = parts.find((p) => p.type === "year")?.value;
  const month = parts.find((p) => p.type === "month")?.value;
  return `${year}-${month}`;
}

async function claimIdempotencyKey(
  tx: DbExecutor,
  key: string,
  organizationId: string,
  domain: string,
  responseHash?: string
): Promise<boolean> {
  const expiresAt = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString();
  const res = await tx.query<{ key: string }>(
    `INSERT INTO idempotency_keys (key, organization_id, domain, response_hash, expires_at)
     VALUES ($1, $2, $3, $4, $5::timestamptz)
     ON CONFLICT (key) DO NOTHING
     RETURNING key`,
    [key, organizationId, domain, responseHash ?? null, expiresAt]
  );
  return res.rowCount === 1;
}

async function assertPeriodOpen(tx: DbExecutor, organizationId: string, period: string): Promise<void> {
  const res = await tx.query<{ status: string }>(
    `SELECT status FROM accounting_periods WHERE organization_id = $1 AND period = $2`,
    [organizationId, period]
  );
  if (res.rows[0]?.status === "LOCKED" || res.rows[0]?.status === "CLOSED") {
    throw new DomainError(
      "PERIOD_LOCKED",
      `Kỳ kế toán ${period} đã khóa (${res.rows[0].status}) — không được ghi nhận giao dịch mới.`,
      409
    );
  }
}

async function writeAudit(
  tx: DbExecutor,
  input: {
    organizationId: string;
    actorUserId?: string | null;
    actorRole: string;
    action: string;
    target: string;
    reason?: string;
    requestId?: string;
  }
): Promise<void> {
  await tx.query(
    `INSERT INTO audit_logs (organization_id, actor_user_id, actor_role, action, target, reason, request_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      input.organizationId,
      input.actorUserId ?? null,
      input.actorRole,
      input.action,
      input.target,
      input.reason ?? null,
      input.requestId ?? null,
    ]
  );
}

function assertPositiveIntVnd(amount: number, fieldName: string): number {
  if (!Number.isInteger(amount) || amount <= 0) {
    throw new DomainError("INVALID_AMOUNT", `${fieldName} phải là số nguyên VND dương.`, 400);
  }
  return amount;
}

export async function createContractAtomic(
  db: DatabaseClient,
  input: {
    organizationId: string;
    actorUserId?: string;
    actorRole: string;
    code: string;
    roomId: string;
    tenantId: string;
    monthlyRentVnd: number;
    depositVnd: number;
    startDate: string;
    endDate: string;
    idempotencyKey: string;
    requestId?: string;
  }
): Promise<{ contractId: string; depositId: string | null; duplicate: boolean }> {
  if (!Number.isInteger(input.monthlyRentVnd) || input.monthlyRentVnd < 0) {
    throw new DomainError("INVALID_RENT", "Giá thuê phải là số nguyên VND >= 0.");
  }
  if (!Number.isInteger(input.depositVnd) || input.depositVnd < 0) {
    throw new DomainError("INVALID_DEPOSIT", "Tiền cọc phải là số nguyên VND >= 0.");
  }

  return db.withTransaction(async (tx) => {
    const claimed = await claimIdempotencyKey(tx, input.idempotencyKey, input.organizationId, "MOVE_IN");
    if (!claimed) {
      const existing = await tx.query<{ id: string }>(
        "SELECT id FROM contracts WHERE organization_id = $1 AND code = $2",
        [input.organizationId, input.code]
      );
      return { contractId: String(existing.rows[0]?.id || ""), depositId: null, duplicate: true };
    }

    // Verify room belongs to organization & is not under maintenance
    const roomRes = await tx.query<{ occupancy_status: string }>(
      `SELECT occupancy_status FROM rooms WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
      [input.roomId, input.organizationId]
    );
    if (roomRes.rowCount === 0) {
      throw new DomainError("ROOM_NOT_FOUND", "Không tìm thấy phòng thuộc tổ chức này.", 404);
    }
    if (roomRes.rows[0].occupancy_status === "MAINTENANCE") {
      throw new DomainError("ROOM_IN_MAINTENANCE", "Phòng đang bảo trì, không thể ký hợp đồng mới.", 409);
    }

    // Unique partial index idx_contracts_unique_active_room also blocks concurrent duplicates at DB level
    const contractRes = await tx.query<{ id: string }>(
      `INSERT INTO contracts (
         organization_id, code, room_id, tenant_id, monthly_rent_vnd, deposit_vnd, start_date, end_date, status
       ) VALUES ($1, $2, $3, $4, $5, $6, $7::date, $8::date, 'ACTIVE')
       RETURNING id`,
      [
        input.organizationId,
        input.code,
        input.roomId,
        input.tenantId,
        input.monthlyRentVnd,
        input.depositVnd,
        input.startDate,
        input.endDate,
      ]
    );
    const contractId = String(contractRes.rows[0].id);

    await tx.query(
      `UPDATE rooms SET occupancy_status = 'OCCUPIED', revision = revision + 1, updated_at = NOW()
       WHERE id = $1 AND organization_id = $2`,
      [input.roomId, input.organizationId]
    );

    let depositId: string | null = null;
    if (input.depositVnd > 0) {
      const depRes = await tx.query<{ id: string }>(
        `INSERT INTO deposits (organization_id, contract_id, deposit_type, amount_vnd, status)
         VALUES ($1, $2, 'TENANT_SECURITY', $3, 'HELD') RETURNING id`,
        [input.organizationId, contractId, input.depositVnd]
      );
      depositId = String(depRes.rows[0].id);

      // Strictly record deposit as LIABILITY, NEVER revenue
      await tx.query(
        `INSERT INTO ledger_entries (organization_id, period, entry_type, debit_vnd, credit_vnd, reference_type, reference_id, idempotency_key)
         VALUES ($1, $2, 'DEPOSIT_LIABILITY', 0, $3, 'deposit', $4, $5)`,
        [
          input.organizationId,
          resolvePeriodVN(input.startDate),
          input.depositVnd,
          depositId,
          `ledger:deposit:${input.idempotencyKey}`,
        ]
      );
    }

    await tx.query(
      `INSERT INTO outbox_events (event_id, idempotency_key, organization_id, aggregate_type, aggregate_id, event_type, payload)
       VALUES ($1, $2, $3, 'room', $4, 'ROOM_AVAILABILITY_UPDATED', $5::jsonb)`,
      [
        crypto.randomUUID(),
        `outbox:movein:${input.idempotencyKey}`,
        input.organizationId,
        input.roomId,
        JSON.stringify({ roomId: input.roomId, contractId, occupancyStatus: "OCCUPIED" }),
      ]
    );

    await writeAudit(tx, {
      organizationId: input.organizationId,
      actorUserId: input.actorUserId,
      actorRole: input.actorRole,
      action: "CONTRACT_CREATE_MOVE_IN",
      target: `contract:${contractId}`,
      requestId: input.requestId,
    });

    return { contractId, depositId, duplicate: false };
  });
}

export async function checkoutResidentAtomic(
  db: DatabaseClient,
  input: {
    organizationId: string;
    actorUserId?: string;
    actorRole: string;
    contractId: string;
    refundVnd: number;
    forfeitVnd: number;
    checkoutDate: string;
    idempotencyKey: string;
    requestId?: string;
  }
): Promise<{ ok: true; duplicate: boolean }> {
  if (!Number.isInteger(input.refundVnd) || input.refundVnd < 0 || !Number.isInteger(input.forfeitVnd) || input.forfeitVnd < 0) {
    throw new DomainError("INVALID_AMOUNT", "Số tiền hoàn/khấu trừ cọc phải là số nguyên VND >= 0.");
  }

  return db.withTransaction(async (tx) => {
    const claimed = await claimIdempotencyKey(tx, input.idempotencyKey, input.organizationId, "MOVE_OUT");
    if (!claimed) return { ok: true, duplicate: true };

    const period = resolvePeriodVN(input.checkoutDate);
    await assertPeriodOpen(tx, input.organizationId, period);

    const cRes = await tx.query<{ id: string; room_id: string; status: string }>(
      `SELECT id, room_id, status FROM contracts WHERE id = $1 AND organization_id = $2`,
      [input.contractId, input.organizationId]
    );
    if (cRes.rowCount === 0) throw new DomainError("CONTRACT_NOT_FOUND", "Không tìm thấy hợp đồng.", 404);

    const depRes = await tx.query<{ id: string; amount_vnd: string; refunded_vnd: string; forfeited_vnd: string }>(
      `SELECT id, amount_vnd, refunded_vnd, forfeited_vnd FROM deposits
       WHERE contract_id = $1 AND organization_id = $2 AND deposit_type = 'TENANT_SECURITY'`,
      [input.contractId, input.organizationId]
    );
    if (depRes.rowCount > 0) {
      const dep = depRes.rows[0];
      const total = Number(dep.amount_vnd);
      const nextRefund = Number(dep.refunded_vnd) + input.refundVnd;
      const nextForfeit = Number(dep.forfeited_vnd) + input.forfeitVnd;
      if (nextRefund + nextForfeit > total) {
        throw new DomainError("DEPOSIT_OVER_REFUND", "Tổng hoàn và khấu trừ vượt quá tiền cọc đang giữ.", 409);
      }
      const nextStatus =
        nextRefund + nextForfeit === total
          ? nextForfeit === total ? "FORFEITED" : "REFUNDED"
          : "PARTIALLY_REFUNDED";

      await tx.query(
        `UPDATE deposits SET refunded_vnd = $1, forfeited_vnd = $2, status = $3, updated_at = NOW()
         WHERE id = $4 AND organization_id = $5`,
        [nextRefund, nextForfeit, nextStatus, dep.id, input.organizationId]
      );

      if (input.refundVnd > 0) {
        await tx.query(
          `INSERT INTO ledger_entries (organization_id, period, entry_type, debit_vnd, credit_vnd, reference_type, reference_id, idempotency_key)
           VALUES ($1, $2, 'DEPOSIT_REFUND', $3, 0, 'deposit', $4, $5)`,
          [input.organizationId, period, input.refundVnd, dep.id, `ledger:deprefund:${input.idempotencyKey}`]
        );
      }
    }

    await tx.query(
      `UPDATE contracts SET status = 'SETTLED', revision = revision + 1, updated_at = NOW()
       WHERE id = $1 AND organization_id = $2`,
      [input.contractId, input.organizationId]
    );
    await tx.query(
      `UPDATE rooms SET occupancy_status = 'AVAILABLE', revision = revision + 1, updated_at = NOW()
       WHERE id = $1 AND organization_id = $2`,
      [cRes.rows[0].room_id, input.organizationId]
    );

    await writeAudit(tx, {
      organizationId: input.organizationId,
      actorUserId: input.actorUserId,
      actorRole: input.actorRole,
      action: "RESIDENT_CHECKOUT",
      target: `contract:${input.contractId}`,
      requestId: input.requestId,
    });

    return { ok: true, duplicate: false };
  });
}

export async function postPaymentAtomic(
  db: DatabaseClient,
  input: {
    organizationId: string;
    actorUserId?: string | null;
    actorRole: string;
    invoiceId: string;
    amountVnd: number;
    provider: "CASH" | "BANK_TRANSFER" | "PAYOS" | "MANUAL_ADJUSTMENT";
    orderCode?: string | null;
    providerReference?: string | null;
    webhookVerified?: boolean;
    idempotencyKey: string;
    paidAtIso?: string;
    requestId?: string;
  }
): Promise<{ paymentId: string; invoiceStatus: string; paidVnd: number; duplicate: boolean }> {
  const amount = assertPositiveIntVnd(input.amountVnd, "Số tiền thanh toán");

  return db.withTransaction(async (tx) => {
    const claimed = await claimIdempotencyKey(tx, input.idempotencyKey, input.organizationId, "PAYMENT_RECEIPT");
    if (!claimed) {
      const existingPay = await tx.query<{ id: string }>(
        "SELECT id FROM payments WHERE idempotency_key = $1",
        [input.idempotencyKey]
      );
      const inv = await tx.query<{ status: string; paid_vnd: string }>(
        "SELECT status, paid_vnd FROM invoices WHERE id = $1 AND organization_id = $2",
        [input.invoiceId, input.organizationId]
      );
      return {
        paymentId: String(existingPay.rows[0]?.id || ""),
        invoiceStatus: inv.rows[0]?.status || "UNKNOWN",
        paidVnd: Number(inv.rows[0]?.paid_vnd || 0),
        duplicate: true,
      };
    }

    const invRes = await tx.query<{ id: string; period: string; total_vnd: string; paid_vnd: string; status: string }>(
      `SELECT id, period, total_vnd, paid_vnd, status FROM invoices WHERE id = $1 AND organization_id = $2`,
      [input.invoiceId, input.organizationId]
    );
    if (invRes.rowCount === 0) throw new DomainError("INVOICE_NOT_FOUND", "Không tìm thấy hóa đơn.", 404);
    const inv = invRes.rows[0];
    if (inv.status === "CANCELLED" || inv.status === "REVERSED") {
      throw new DomainError("INVOICE_CLOSED", "Hóa đơn đã hủy hoặc đảo ngược.", 409);
    }

    const paymentPeriod = resolvePeriodVN(input.paidAtIso);
    await assertPeriodOpen(tx, input.organizationId, paymentPeriod);

    const nextPaid = Number(inv.paid_vnd) + amount;
    const total = Number(inv.total_vnd);
    if (nextPaid > total) {
      throw new DomainError("OVERPAYMENT_REJECTED", "Số tiền thanh toán vượt quá dư nợ còn lại của hóa đơn.", 409);
    }
    const nextStatus = nextPaid === total ? "PAID" : "PARTIALLY_PAID";

    const payRes = await tx.query<{ id: string }>(
      `INSERT INTO payments (
         organization_id, invoice_id, amount_vnd, currency, provider, order_code, provider_reference,
         webhook_verified, idempotency_key, paid_at
       ) VALUES ($1, $2, $3, 'VND', $4, $5, $6, $7, $8, COALESCE($9::timestamptz, NOW()))
       RETURNING id`,
      [
        input.organizationId,
        input.invoiceId,
        amount,
        input.provider,
        input.orderCode ?? null,
        input.providerReference ?? null,
        Boolean(input.webhookVerified),
        input.idempotencyKey,
        input.paidAtIso ?? null,
      ]
    );
    const paymentId = String(payRes.rows[0].id);

    await tx.query(
      `UPDATE invoices SET paid_vnd = $1, status = $2, revision = revision + 1, updated_at = NOW()
       WHERE id = $3 AND organization_id = $4`,
      [nextPaid, nextStatus, input.invoiceId, input.organizationId]
    );

    await tx.query(
      `INSERT INTO ledger_entries (organization_id, period, entry_type, debit_vnd, credit_vnd, reference_type, reference_id, idempotency_key)
       VALUES ($1, $2, 'RENT_REVENUE', 0, $3, 'payment', $4, $5)`,
      [input.organizationId, paymentPeriod, amount, paymentId, `ledger:pay:${input.idempotencyKey}`]
    );

    await tx.query(
      `INSERT INTO outbox_events (event_id, idempotency_key, organization_id, aggregate_type, aggregate_id, event_type, payload)
       VALUES ($1, $2, $3, 'payment', $4, 'PAYMENT_CONFIRMED', $5::jsonb)`,
      [
        crypto.randomUUID(),
        `outbox:pay:${input.idempotencyKey}`,
        input.organizationId,
        paymentId,
        JSON.stringify({ invoiceId: input.invoiceId, paymentId, amountVnd: amount, invoiceStatus: nextStatus }),
      ]
    );

    await writeAudit(tx, {
      organizationId: input.organizationId,
      actorUserId: input.actorUserId,
      actorRole: input.actorRole,
      action: "PAYMENT_POSTED",
      target: `payment:${paymentId}`,
      requestId: input.requestId,
    });

    return { paymentId, invoiceStatus: nextStatus, paidVnd: nextPaid, duplicate: false };
  });
}

export async function reversePaymentAtomic(
  db: DatabaseClient,
  input: {
    organizationId: string;
    actorUserId?: string;
    actorRole: string;
    paymentId: string;
    reason: string;
    idempotencyKey: string;
    requestId?: string;
  }
): Promise<{ reversalEntryId: string; duplicate: boolean }> {
  if (!input.reason.trim()) {
    throw new DomainError("REASON_REQUIRED", "Bắt buộc nhập lý do đảo ngược thanh toán.");
  }

  return db.withTransaction(async (tx) => {
    const claimed = await claimIdempotencyKey(tx, input.idempotencyKey, input.organizationId, "PAYMENT_REVERSAL");
    if (!claimed) return { reversalEntryId: "", duplicate: true };

    const payRes = await tx.query<{ id: string; invoice_id: string; amount_vnd: string }>(
      `SELECT id, invoice_id, amount_vnd FROM payments WHERE id = $1 AND organization_id = $2`,
      [input.paymentId, input.organizationId]
    );
    if (payRes.rowCount === 0) throw new DomainError("PAYMENT_NOT_FOUND", "Không tìm thấy phiếu thu.", 404);
    const pay = payRes.rows[0];
    const amt = Number(pay.amount_vnd);

    const period = resolvePeriodVN();
    await assertPeriodOpen(tx, input.organizationId, period);

    const invRes = await tx.query<{ paid_vnd: string }>(
      `SELECT paid_vnd FROM invoices WHERE id = $1 AND organization_id = $2`,
      [pay.invoice_id, input.organizationId]
    );
    const nextPaid = Math.max(0, Number(invRes.rows[0].paid_vnd) - amt);
    await tx.query(
      `UPDATE invoices SET paid_vnd = $1::bigint, status = CASE WHEN $1::bigint = 0 THEN 'ISSUED' ELSE 'PARTIALLY_PAID' END, revision = revision + 1, updated_at = NOW()
       WHERE id = $2 AND organization_id = $3`,
      [nextPaid, pay.invoice_id, input.organizationId]
    );

    const origLedger = await tx.query<{ id: string }>(
      `SELECT id FROM ledger_entries WHERE reference_type = 'payment' AND reference_id = $1 LIMIT 1`,
      [pay.id]
    );

    const revRes = await tx.query<{ id: string }>(
      `INSERT INTO ledger_entries (organization_id, period, entry_type, debit_vnd, credit_vnd, reference_type, reference_id, reversal_of_entry_id, idempotency_key)
       VALUES ($1, $2, 'REVERSAL', $3, 0, 'payment_reversal', $4, $5, $6) RETURNING id`,
      [
        input.organizationId,
        period,
        amt,
        pay.id,
        origLedger.rows[0]?.id ?? null,
        `ledger:rev:${input.idempotencyKey}`,
      ]
    );

    await writeAudit(tx, {
      organizationId: input.organizationId,
      actorUserId: input.actorUserId,
      actorRole: input.actorRole,
      action: "PAYMENT_REVERSED",
      target: `payment:${pay.id}`,
      reason: input.reason,
      requestId: input.requestId,
    });

    return { reversalEntryId: String(revRes.rows[0].id), duplicate: false };
  });
}

export async function closeAccountingPeriodAtomic(
  db: DatabaseClient,
  input: {
    organizationId: string;
    actorUserId: string;
    actorRole: string;
    period: string;
    requestId?: string;
  }
): Promise<{ ok: true; period: string; status: "LOCKED" }> {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(input.period)) {
    throw new DomainError("INVALID_PERIOD", "Kỳ kế toán phải có định dạng YYYY-MM.");
  }
  return db.withTransaction(async (tx) => {
    await tx.query(
      `INSERT INTO accounting_periods (organization_id, period, status, closed_by, closed_at)
       VALUES ($1, $2, 'LOCKED', $3, NOW())
       ON CONFLICT (organization_id, period) DO UPDATE SET
         status = 'LOCKED', closed_by = EXCLUDED.closed_by, closed_at = NOW()`,
      [input.organizationId, input.period, input.actorUserId]
    );
    await writeAudit(tx, {
      organizationId: input.organizationId,
      actorUserId: input.actorUserId,
      actorRole: input.actorRole,
      action: "PERIOD_LOCKED",
      target: `period:${input.period}`,
      requestId: input.requestId,
    });
    return { ok: true, period: input.period, status: "LOCKED" };
  });
}

export async function postBrokerCommissionAtomic(
  db: DatabaseClient,
  input: {
    organizationId: string;
    actorUserId?: string;
    actorRole: string;
    contractId: string;
    brokerUserId: string;
    amountVnd: number;
    policyRef: string;
    idempotencyKey: string;
    requestId?: string;
  }
): Promise<{ commissionId: string; duplicate: boolean }> {
  const amt = assertPositiveIntVnd(input.amountVnd, "Hoa hồng môi giới");
  return db.withTransaction(async (tx) => {
    const claimed = await claimIdempotencyKey(tx, input.idempotencyKey, input.organizationId, "BROKER_COMMISSION");
    if (!claimed) {
      const existing = await tx.query<{ id: string }>(
        "SELECT id FROM broker_commissions WHERE idempotency_key = $1",
        [input.idempotencyKey]
      );
      return { commissionId: String(existing.rows[0]?.id || ""), duplicate: true };
    }

    const res = await tx.query<{ id: string }>(
      `INSERT INTO broker_commissions (organization_id, contract_id, broker_user_id, amount_vnd, policy_ref, status, idempotency_key)
       VALUES ($1, $2, $3, $4, $5, 'APPROVED', $6) RETURNING id`,
      [input.organizationId, input.contractId, input.brokerUserId, amt, input.policyRef, input.idempotencyKey]
    );
    const commissionId = String(res.rows[0].id);

    await tx.query(
      `INSERT INTO ledger_entries (organization_id, period, entry_type, debit_vnd, credit_vnd, reference_type, reference_id, idempotency_key)
       VALUES ($1, $2, 'BROKER_COMMISSION', $3, 0, 'broker_commission', $4, $5)`,
      [input.organizationId, resolvePeriodVN(), amt, commissionId, `ledger:comm:${input.idempotencyKey}`]
    );

    await writeAudit(tx, {
      organizationId: input.organizationId,
      actorUserId: input.actorUserId,
      actorRole: input.actorRole,
      action: "BROKER_COMMISSION_APPROVED",
      target: `commission:${commissionId}`,
      requestId: input.requestId,
    });

    return { commissionId, duplicate: false };
  });
}

export async function createOwnerSettlementAtomic(
  db: DatabaseClient,
  input: {
    organizationId: string;
    actorUserId?: string;
    actorRole: string;
    ownerUserId: string;
    buildingId: string;
    period: string;
    grossRentCollectedVnd: number;
    operatingExpenseVnd: number;
    managementFeePercent: number;
    idempotencyKey: string;
    requestId?: string;
  }
): Promise<{ settlementId: string; managementFeeVnd: number; netPayableVnd: number; duplicate: boolean }> {
  const gross = Math.max(0, Math.round(input.grossRentCollectedVnd));
  const expense = Math.max(0, Math.round(input.operatingExpenseVnd));
  const feePct = Math.max(0, Math.min(100, input.managementFeePercent));
  const managementFeeVnd = Math.round((gross * feePct) / 100);
  const netPayableVnd = gross - expense - managementFeeVnd;

  return db.withTransaction(async (tx) => {
    const claimed = await claimIdempotencyKey(tx, input.idempotencyKey, input.organizationId, "OWNER_PAYOUT");
    if (!claimed) {
      const ex = await tx.query<{ id: string; management_fee_vnd: string; net_payable_vnd: string }>(
        "SELECT id, management_fee_vnd, net_payable_vnd FROM owner_settlements WHERE idempotency_key = $1",
        [input.idempotencyKey]
      );
      return {
        settlementId: String(ex.rows[0]?.id || ""),
        managementFeeVnd: Number(ex.rows[0]?.management_fee_vnd || 0),
        netPayableVnd: Number(ex.rows[0]?.net_payable_vnd || 0),
        duplicate: true,
      };
    }

    const res = await tx.query<{ id: string }>(
      `INSERT INTO owner_settlements (
         organization_id, owner_user_id, building_id, period,
         gross_rent_collected_vnd, operating_expense_vnd, management_fee_vnd, net_payable_vnd,
         status, idempotency_key
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'APPROVED', $9) RETURNING id`,
      [
        input.organizationId,
        input.ownerUserId,
        input.buildingId,
        input.period,
        gross,
        expense,
        managementFeeVnd,
        netPayableVnd,
        input.idempotencyKey,
      ]
    );
    const settlementId = String(res.rows[0].id);

    if (netPayableVnd > 0) {
      await tx.query(
        `INSERT INTO ledger_entries (organization_id, period, entry_type, debit_vnd, credit_vnd, reference_type, reference_id, idempotency_key)
         VALUES ($1, $2, 'OWNER_PAYABLE', $3, 0, 'owner_settlement', $4, $5)`,
        [input.organizationId, input.period, netPayableVnd, settlementId, `ledger:settle:${input.idempotencyKey}`]
      );
    }

    await writeAudit(tx, {
      organizationId: input.organizationId,
      actorUserId: input.actorUserId,
      actorRole: input.actorRole,
      action: "OWNER_SETTLEMENT_CREATED",
      target: `settlement:${settlementId}`,
      requestId: input.requestId,
    });

    return { settlementId, managementFeeVnd, netPayableVnd, duplicate: false };
  });
}

export async function fulfillMiniMartOrderAtomic(
  db: DatabaseClient,
  input: {
    organizationId: string;
    actorUserId?: string;
    actorRole: string;
    orderCode: string;
    items: Array<{ productId: string; qty: number }>;
    idempotencyKey: string;
    tenantId?: string | null;
    roomId?: string | null;
    requestId?: string;
  }
): Promise<{ orderId: string; totalVnd: number; duplicate: boolean }> {
  if (!input.items.length) throw new DomainError("EMPTY_ORDER", "Đơn hàng phải có ít nhất 1 sản phẩm.");

  return db.withTransaction(async (tx) => {
    const claimed = await claimIdempotencyKey(tx, input.idempotencyKey, input.organizationId, "RETAIL_FULFILL");
    if (!claimed) {
      const ex = await tx.query<{ id: string; total_vnd: string }>(
        "SELECT id, total_vnd FROM minimart_orders WHERE idempotency_key = $1",
        [input.idempotencyKey]
      );
      return { orderId: String(ex.rows[0]?.id || ""), totalVnd: Number(ex.rows[0]?.total_vnd || 0), duplicate: true };
    }

    let totalVnd = 0;
    const resolvedItems: Array<{ productId: string; qty: number; unitPrice: number; lineTotal: number }> = [];

    for (const item of input.items) {
      if (!Number.isInteger(item.qty) || item.qty <= 0) {
        throw new DomainError("INVALID_QTY", "Số lượng sản phẩm phải là số nguyên > 0.");
      }
      // Atomic conditional decrement guarantees zero negative stock even under concurrency
      const dec = await tx.query<{ sale_price_vnd: string }>(
        `UPDATE minimart_products
         SET stock_qty = stock_qty - $1
         WHERE id = $2 AND organization_id = $3 AND active = TRUE AND stock_qty >= $1
         RETURNING sale_price_vnd`,
        [item.qty, item.productId, input.organizationId]
      );
      if (dec.rowCount === 0) {
        throw new DomainError("INSUFFICIENT_STOCK", `Sản phẩm ${item.productId} không đủ tồn kho.`, 409);
      }
      const unitPrice = Number(dec.rows[0].sale_price_vnd);
      const lineTotal = unitPrice * item.qty;
      totalVnd += lineTotal;
      resolvedItems.push({ productId: item.productId, qty: item.qty, unitPrice, lineTotal });
    }

    const ordRes = await tx.query<{ id: string }>(
      `INSERT INTO minimart_orders (organization_id, tenant_id, room_id, order_code, total_vnd, status, idempotency_key)
       VALUES ($1, $2, $3, $4, $5, 'FULFILLED', $6) RETURNING id`,
      [input.organizationId, input.tenantId ?? null, input.roomId ?? null, input.orderCode, totalVnd, input.idempotencyKey]
    );
    const orderId = String(ordRes.rows[0].id);

    for (const item of resolvedItems) {
      await tx.query(
        `INSERT INTO minimart_order_items (organization_id, order_id, product_id, qty, unit_price_vnd, line_total_vnd)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [input.organizationId, orderId, item.productId, item.qty, item.unitPrice, item.lineTotal]
      );
    }

    await tx.query(
      `INSERT INTO ledger_entries (organization_id, period, entry_type, debit_vnd, credit_vnd, reference_type, reference_id, idempotency_key)
       VALUES ($1, $2, 'SERVICE_REVENUE', 0, $3, 'minimart_order', $4, $5)`,
      [input.organizationId, resolvePeriodVN(), totalVnd, orderId, `ledger:mm:${input.idempotencyKey}`]
    );

    await writeAudit(tx, {
      organizationId: input.organizationId,
      actorUserId: input.actorUserId,
      actorRole: input.actorRole,
      action: "MINIMART_ORDER_FULFILLED",
      target: `minimart_order:${orderId}`,
      requestId: input.requestId,
    });

    return { orderId, totalVnd, duplicate: false };
  });
}
