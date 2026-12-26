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

export function computeCanonicalHash(payload: Record<string, unknown>): string {
  const canonical = JSON.stringify(
    Object.keys(payload)
      .sort()
      .reduce<Record<string, unknown>>((acc, k) => {
        const v = payload[k];
        if (v !== undefined) acc[k] = v;
        return acc;
      }, {})
  );
  return crypto.createHash("sha256").update(canonical).digest("hex");
}

function scopeIdempotencyKey(organizationId: string, domain: string, key: string): string {
  return `${organizationId}:${domain}:${key}`;
}

async function claimIdempotencyKey(
  tx: DbExecutor,
  key: string,
  organizationId: string,
  domain: string,
  requestHash?: string,
  responseHash?: string
): Promise<boolean> {
  const scopedKey = scopeIdempotencyKey(organizationId, domain, key);
  const expiresAt = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString();
  const res = await tx.query<{ key: string }>(
    `INSERT INTO idempotency_keys (key, organization_id, domain, request_hash, response_hash, status, expires_at)
     VALUES ($1, $2, $3, $4, $5, 'COMPLETED', $6::timestamptz)
     ON CONFLICT (key) DO NOTHING
     RETURNING key`,
    [scopedKey, organizationId, domain, requestHash ?? null, responseHash ?? null, expiresAt]
  );
  if (res.rowCount === 1) return true;

  // Existing key found in same (org, domain, key): verify payload fingerprint!
  if (requestHash) {
    const existing = await tx.query<{ request_hash: string | null }>(
      `SELECT request_hash FROM idempotency_keys WHERE key = $1 AND organization_id = $2 AND domain = $3`,
      [scopedKey, organizationId, domain]
    );
    const storedHash = existing.rows[0]?.request_hash;
    if (storedHash && storedHash !== requestHash) {
      throw new DomainError(
        "IDEMPOTENCY_KEY_CONFLICT",
        "Idempotency key đã được sử dụng với payload khác — từ chối để đảm bảo toàn vẹn tài chính.",
        409
      );
    }
  }
  return false;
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

  const reqHash = computeCanonicalHash({
    code: input.code,
    roomId: input.roomId,
    tenantId: input.tenantId,
    monthlyRentVnd: input.monthlyRentVnd,
    depositVnd: input.depositVnd,
    startDate: input.startDate,
    endDate: input.endDate,
  });

  return db.withTransaction(async (tx) => {
    const claimed = await claimIdempotencyKey(tx, input.idempotencyKey, input.organizationId, "MOVE_IN", reqHash);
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

  const reqHash = computeCanonicalHash({
    contractId: input.contractId,
    refundVnd: input.refundVnd,
    forfeitVnd: input.forfeitVnd,
    checkoutDate: input.checkoutDate,
  });

  return db.withTransaction(async (tx) => {
    const claimed = await claimIdempotencyKey(tx, input.idempotencyKey, input.organizationId, "MOVE_OUT", reqHash);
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

  const scopedPaymentKey = `${input.organizationId}:${input.idempotencyKey}`;
  const reqHash = computeCanonicalHash({
    invoiceId: input.invoiceId,
    amountVnd: amount,
    provider: input.provider,
    orderCode: input.orderCode ?? null,
    providerReference: input.providerReference ?? null,
  });

  return db.withTransaction(async (tx) => {
    const claimed = await claimIdempotencyKey(tx, input.idempotencyKey, input.organizationId, "PAYMENT_RECEIPT", reqHash);
    if (!claimed) {
      const existingPay = await tx.query<{ id: string }>(
        "SELECT id FROM payments WHERE organization_id = $1 AND idempotency_key IN ($2, $3)",
        [input.organizationId, scopedPaymentKey, input.idempotencyKey]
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
        scopedPaymentKey,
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
      [input.organizationId, paymentPeriod, amount, paymentId, `ledger:pay:${scopedPaymentKey}`]
    );

    await tx.query(
      `INSERT INTO outbox_events (event_id, idempotency_key, organization_id, aggregate_type, aggregate_id, event_type, payload)
       VALUES ($1, $2, $3, 'payment', $4, 'PAYMENT_CONFIRMED', $5::jsonb)`,
      [
        crypto.randomUUID(),
        `outbox:pay:${scopedPaymentKey}`,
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

  const reqHash = computeCanonicalHash({ paymentId: input.paymentId, reason: input.reason.trim() });

  return db.withTransaction(async (tx) => {
    const claimed = await claimIdempotencyKey(tx, input.idempotencyKey, input.organizationId, "PAYMENT_REVERSAL", reqHash);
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
        `ledger:rev:${input.organizationId}:${input.idempotencyKey}`,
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

export async function renewContractAtomic(
  db: DatabaseClient,
  input: {
    organizationId: string;
    actorUserId?: string;
    actorRole: string;
    contractId: string;
    newEndDate: string;
    newMonthlyRentVnd: number;
    expectedRevision?: number;
    idempotencyKey: string;
    requestId?: string;
  }
): Promise<{ contractId: string; revision: number; endDate: string; monthlyRentVnd: number; duplicate: boolean }> {
  if (!Number.isInteger(input.newMonthlyRentVnd) || input.newMonthlyRentVnd < 0) {
    throw new DomainError("INVALID_RENT", "Giá thuê gia hạn phải là số nguyên VND >= 0.");
  }
  const reqHash = computeCanonicalHash({
    contractId: input.contractId,
    newEndDate: input.newEndDate,
    newMonthlyRentVnd: input.newMonthlyRentVnd,
  });

  return db.withTransaction(async (tx) => {
    const claimed = await claimIdempotencyKey(tx, input.idempotencyKey, input.organizationId, "CONTRACT_RENEWAL", reqHash);
    if (!claimed) {
      const ex = await tx.query<{ id: string; revision: string; end_date: string; monthly_rent_vnd: string }>(
        `SELECT id, revision, end_date::text AS end_date, monthly_rent_vnd FROM contracts WHERE id = $1 AND organization_id = $2`,
        [input.contractId, input.organizationId]
      );
      return {
        contractId: String(ex.rows[0]?.id || input.contractId),
        revision: Number(ex.rows[0]?.revision || 1),
        endDate: String(ex.rows[0]?.end_date || input.newEndDate),
        monthlyRentVnd: Number(ex.rows[0]?.monthly_rent_vnd || input.newMonthlyRentVnd),
        duplicate: true,
      };
    }

    const current = await tx.query<{ id: string; status: string; end_date: string; revision: string }>(
      `SELECT id, status, end_date::text AS end_date, revision FROM contracts WHERE id = $1 AND organization_id = $2`,
      [input.contractId, input.organizationId]
    );
    if (current.rowCount === 0) {
      throw new DomainError("CONTRACT_NOT_FOUND", "Không tìm thấy hợp đồng thuộc tổ chức.", 404);
    }
    const row = current.rows[0];
    if (row.status !== "ACTIVE" && row.status !== "EXPIRING_SOON" && row.status !== "RENEWED") {
      throw new DomainError("CONTRACT_NOT_RENEWABLE", "Chỉ có thể gia hạn hợp đồng đang hoạt động.", 409);
    }
    if (input.expectedRevision !== undefined && Number(row.revision) !== input.expectedRevision) {
      throw new DomainError("REVISION_CONFLICT", "Hợp đồng đã được cập nhật bởi phiên khác — vui lòng tải lại.", 409);
    }
    if (input.newEndDate <= row.end_date) {
      throw new DomainError("INVALID_END_DATE", "Ngày kết thúc mới phải lớn hơn ngày kết thúc hiện tại.", 400);
    }

    const updated = await tx.query<{ revision: string; end_date: string; monthly_rent_vnd: string }>(
      `UPDATE contracts
       SET end_date = $1::date, monthly_rent_vnd = $2, status = 'ACTIVE', revision = revision + 1, updated_at = NOW()
       WHERE id = $3 AND organization_id = $4
       RETURNING revision, end_date::text AS end_date, monthly_rent_vnd`,
      [input.newEndDate, input.newMonthlyRentVnd, input.contractId, input.organizationId]
    );

    await writeAudit(tx, {
      organizationId: input.organizationId,
      actorUserId: input.actorUserId,
      actorRole: input.actorRole,
      action: "CONTRACT_RENEWED",
      target: `contract:${input.contractId}`,
      requestId: input.requestId,
    });

    return {
      contractId: input.contractId,
      revision: Number(updated.rows[0].revision),
      endDate: String(updated.rows[0].end_date),
      monthlyRentVnd: Number(updated.rows[0].monthly_rent_vnd),
      duplicate: false,
    };
  });
}

export async function issueInvoiceAtomic(
  db: DatabaseClient,
  input: {
    organizationId: string;
    actorUserId?: string;
    actorRole: string;
    contractId: string;
    code: string;
    period: string;
    dueDate: string;
    totalVnd: number;
    discountVnd?: number;
    idempotencyKey: string;
    requestId?: string;
  }
): Promise<{ invoiceId: string; status: string; totalVnd: number; duplicate: boolean }> {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(input.period)) {
    throw new DomainError("INVALID_PERIOD", "Kỳ hóa đơn phải có định dạng YYYY-MM.");
  }
  const total = assertPositiveIntVnd(input.totalVnd, "Tổng tiền hóa đơn");
  const discount = Math.max(0, Math.round(input.discountVnd ?? 0));
  const reqHash = computeCanonicalHash({
    contractId: input.contractId,
    code: input.code,
    period: input.period,
    dueDate: input.dueDate,
    totalVnd: total,
    discountVnd: discount,
  });

  return db.withTransaction(async (tx) => {
    const claimed = await claimIdempotencyKey(tx, input.idempotencyKey, input.organizationId, "INVOICE_ISSUE", reqHash);
    if (!claimed) {
      const ex = await tx.query<{ id: string; status: string; total_vnd: string }>(
        `SELECT id, status, total_vnd FROM invoices WHERE organization_id = $1 AND code = $2`,
        [input.organizationId, input.code]
      );
      return {
        invoiceId: String(ex.rows[0]?.id || ""),
        status: String(ex.rows[0]?.status || "ISSUED"),
        totalVnd: Number(ex.rows[0]?.total_vnd || total),
        duplicate: true,
      };
    }

    await assertPeriodOpen(tx, input.organizationId, input.period);

    const cRes = await tx.query<{ id: string; room_id: string }>(
      `SELECT id, room_id FROM contracts WHERE id = $1 AND organization_id = $2`,
      [input.contractId, input.organizationId]
    );
    if (cRes.rowCount === 0) {
      throw new DomainError("CONTRACT_NOT_FOUND", "Không tìm thấy hợp đồng để lập hóa đơn.", 404);
    }

    const inserted = await tx.query<{ id: string }>(
      `INSERT INTO invoices (organization_id, code, contract_id, room_id, period, due_date, total_vnd, paid_vnd, discount_vnd, status)
       VALUES ($1, $2, $3, $4, $5, $6::date, $7, 0, $8, 'ISSUED')
       RETURNING id`,
      [input.organizationId, input.code, input.contractId, cRes.rows[0].room_id, input.period, input.dueDate, total, discount]
    );
    const invoiceId = String(inserted.rows[0].id);

    await writeAudit(tx, {
      organizationId: input.organizationId,
      actorUserId: input.actorUserId,
      actorRole: input.actorRole,
      action: "INVOICE_ISSUED",
      target: `invoice:${invoiceId}`,
      requestId: input.requestId,
    });

    return { invoiceId, status: "ISSUED", totalVnd: total, duplicate: false };
  });
}

export async function createReservationAtomic(
  db: DatabaseClient,
  input: {
    organizationId: string;
    actorUserId?: string;
    actorRole: string;
    roomId: string;
    tenantId?: string | null;
    prospectName: string;
    prospectPhoneMasked?: string | null;
    holdDepositVnd: number;
    moveInTargetDate?: string | null;
    expiresHours?: number;
    idempotencyKey: string;
    requestId?: string;
  }
): Promise<{ reservationId: string; status: string; expiresAt: string; duplicate: boolean }> {
  const prospectName = input.prospectName.trim();
  if (prospectName.length < 2) {
    throw new DomainError("INVALID_PROSPECT", "Vui lòng nhập họ tên khách giữ phòng.");
  }
  if (!Number.isInteger(input.holdDepositVnd) || input.holdDepositVnd < 0) {
    throw new DomainError("INVALID_HOLD_DEPOSIT", "Tiền giữ chỗ phải là số nguyên VND >= 0.");
  }
  const expiresHours = Math.max(1, Math.min(720, Math.round(input.expiresHours ?? 48)));
  const expiresAt = new Date(Date.now() + expiresHours * 3600 * 1000).toISOString();
  const scopedKey = `${input.organizationId}:RESERVATION:${input.idempotencyKey}`;
  const reqHash = computeCanonicalHash({
    roomId: input.roomId,
    prospectName,
    holdDepositVnd: input.holdDepositVnd,
    moveInTargetDate: input.moveInTargetDate ?? null,
  });

  return db.withTransaction(async (tx) => {
    const claimed = await claimIdempotencyKey(tx, input.idempotencyKey, input.organizationId, "RESERVATION_HOLD", reqHash);
    if (!claimed) {
      const ex = await tx.query<{ id: string; status: string; expires_at: string }>(
        `SELECT id, status, expires_at::text AS expires_at FROM reservations WHERE organization_id = $1 AND idempotency_key = $2`,
        [input.organizationId, scopedKey]
      );
      return {
        reservationId: String(ex.rows[0]?.id || ""),
        status: String(ex.rows[0]?.status || "ACTIVE"),
        expiresAt: String(ex.rows[0]?.expires_at || expiresAt),
        duplicate: true,
      };
    }

    const roomRes = await tx.query<{ occupancy_status: string }>(
      `SELECT occupancy_status FROM rooms WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
      [input.roomId, input.organizationId]
    );
    if (roomRes.rowCount === 0) {
      throw new DomainError("ROOM_NOT_FOUND", "Không tìm thấy phòng thuộc tổ chức này.", 404);
    }
    if (roomRes.rows[0].occupancy_status === "OCCUPIED" || roomRes.rows[0].occupancy_status === "MAINTENANCE") {
      throw new DomainError("ROOM_UNAVAILABLE", "Phòng hiện không trống để giữ chỗ.", 409);
    }

    const inserted = await tx.query<{ id: string; expires_at: string }>(
      `INSERT INTO reservations (
         organization_id, room_id, tenant_id, prospect_name, prospect_phone_masked,
         hold_deposit_vnd, move_in_target_date, expires_at, status, idempotency_key, created_by
       ) VALUES ($1, $2, $3, $4, $5, $6, $7::date, $8::timestamptz, 'ACTIVE', $9, $10)
       RETURNING id, expires_at::text AS expires_at`,
      [
        input.organizationId,
        input.roomId,
        input.tenantId ?? null,
        prospectName,
        input.prospectPhoneMasked ?? null,
        input.holdDepositVnd,
        input.moveInTargetDate ?? null,
        expiresAt,
        scopedKey,
        input.actorUserId ?? null,
      ]
    );

    await tx.query(
      `UPDATE rooms SET occupancy_status = 'RESERVED', revision = revision + 1, updated_at = NOW()
       WHERE id = $1 AND organization_id = $2`,
      [input.roomId, input.organizationId]
    );

    await writeAudit(tx, {
      organizationId: input.organizationId,
      actorUserId: input.actorUserId,
      actorRole: input.actorRole,
      action: "RESERVATION_CREATED",
      target: `reservation:${inserted.rows[0].id}`,
      requestId: input.requestId,
    });

    return {
      reservationId: String(inserted.rows[0].id),
      status: "ACTIVE",
      expiresAt: String(inserted.rows[0].expires_at),
      duplicate: false,
    };
  });
}

export async function signContractAtomic(
  db: DatabaseClient,
  input: {
    organizationId: string;
    actorUserId?: string;
    actorRole: string;
    contractId: string;
    signerName: string;
    signerRole: string;
    signerEmail?: string | null;
    method?: "AUTHENTICATED_CONSENT" | "OTP_CONFIRMED" | "WET_INK_UPLOAD";
    sourceIp?: string;
    requestId?: string;
  }
): Promise<{ signatureId: string; documentSha256: string; signedAt: string; duplicate: boolean }> {
  const signerName = input.signerName.trim();
  const signerRole = input.signerRole.trim();
  if (signerName.length < 2) {
    throw new DomainError("INVALID_SIGNER", "Tên người ký hợp đồng không hợp lệ.");
  }
  const method = input.method ?? "AUTHENTICATED_CONSENT";
  const ipHash = input.sourceIp
    ? crypto.createHash("sha256").update(input.sourceIp).digest("hex").slice(0, 24)
    : null;

  return db.withTransaction(async (tx) => {
    const cRes = await tx.query<{
      id: string;
      code: string;
      room_id: string;
      tenant_id: string;
      monthly_rent_vnd: string;
      deposit_vnd: string;
      start_date: string;
      end_date: string;
    }>(
      `SELECT id, code, room_id, tenant_id, monthly_rent_vnd, deposit_vnd,
              start_date::text AS start_date, end_date::text AS end_date
       FROM contracts WHERE id = $1 AND organization_id = $2`,
      [input.contractId, input.organizationId]
    );
    if (cRes.rowCount === 0) {
      throw new DomainError("CONTRACT_NOT_FOUND", "Không tìm thấy hợp đồng thuộc tổ chức.", 404);
    }
    const c = cRes.rows[0];
    const documentSha256 = computeCanonicalHash({
      contractId: c.id,
      code: c.code,
      roomId: c.room_id,
      tenantId: c.tenant_id,
      monthlyRentVnd: String(c.monthly_rent_vnd),
      depositVnd: String(c.deposit_vnd),
      startDate: c.start_date,
      endDate: c.end_date,
    });
    const emailKey = (input.signerEmail || `${input.actorUserId || "signer"}@nestra.local`).trim().toLowerCase();

    const existing = await tx.query<{ id: string; document_sha256: string; signed_at: string }>(
      `SELECT id, document_sha256, signed_at::text AS signed_at FROM contract_signatures
       WHERE contract_id = $1 AND organization_id = $2 AND signer_role = $3 AND signer_email = $4`,
      [c.id, input.organizationId, signerRole, emailKey]
    );
    if (existing.rowCount > 0) {
      return {
        signatureId: String(existing.rows[0].id),
        documentSha256: String(existing.rows[0].document_sha256),
        signedAt: String(existing.rows[0].signed_at),
        duplicate: true,
      };
    }

    const ins = await tx.query<{ id: string; signed_at: string }>(
      `INSERT INTO contract_signatures (
         organization_id, contract_id, signer_user_id, signer_name, signer_role,
         signer_email, document_sha256, ip_hash, method
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id, signed_at::text AS signed_at`,
      [
        input.organizationId,
        c.id,
        input.actorUserId ?? null,
        signerName,
        signerRole,
        emailKey,
        documentSha256,
        ipHash,
        method,
      ]
    );

    await writeAudit(tx, {
      organizationId: input.organizationId,
      actorUserId: input.actorUserId,
      actorRole: input.actorRole,
      action: "CONTRACT_SIGNED",
      target: `contract:${c.id}`,
      reason: `method=${method};sha256=${documentSha256.slice(0, 12)}`,
      requestId: input.requestId,
    });

    return {
      signatureId: String(ins.rows[0].id),
      documentSha256,
      signedAt: String(ins.rows[0].signed_at),
      duplicate: false,
    };
  });
}

export async function getPaymentHistory(
  db: DatabaseClient,
  input: { organizationId: string; invoiceId?: string | null; limit?: number }
): Promise<{
  payments: Record<string, unknown>[];
  intents: Record<string, unknown>[];
}> {
  const limit = Math.max(1, Math.min(100, Number(input.limit) || 25));
  const invId = input.invoiceId?.trim() || "";
  const paymentsRes = invId
    ? await db.query(
        `SELECT id, invoice_id, amount_vnd, currency, provider, order_code, provider_reference, webhook_verified, paid_at
         FROM payments WHERE organization_id = $1 AND invoice_id = $2
         ORDER BY paid_at DESC LIMIT $3`,
        [input.organizationId, invId, limit]
      )
    : await db.query(
        `SELECT id, invoice_id, amount_vnd, currency, provider, order_code, provider_reference, webhook_verified, paid_at
         FROM payments WHERE organization_id = $1
         ORDER BY paid_at DESC LIMIT $2`,
        [input.organizationId, limit]
      );

  const intentsRes = invId
    ? await db.query(
        `SELECT id, invoice_id, order_code, amount_vnd, status, provider_status, checkout_url, cancelled_at, created_at
         FROM payment_intents WHERE organization_id = $1 AND invoice_id = $2
         ORDER BY created_at DESC LIMIT $3`,
        [input.organizationId, invId, limit]
      )
    : await db.query(
        `SELECT id, invoice_id, order_code, amount_vnd, status, provider_status, checkout_url, cancelled_at, created_at
         FROM payment_intents WHERE organization_id = $1
         ORDER BY created_at DESC LIMIT $2`,
        [input.organizationId, limit]
      );

  return {
    payments: paymentsRes.rows,
    intents: intentsRes.rows,
  };
}


