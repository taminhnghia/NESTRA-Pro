import crypto from "node:crypto";
import { PayOSWebhookEnvelopeSchema, verifyPayOSWebhookSignature } from "../cloudCore.ts";
import { logSecurityEvent } from "../auth/jwtAuth.ts";
import type { DatabaseClient } from "../db/database.ts";
import { postPaymentAtomic } from "./TransactionEngineV4.ts";

/**
 * NESTRA PAYOS PRODUCTION PAYMENT ENGINE (SMP 13 — Phase 08).
 * Replaces in-memory Set acknowledgement with durable PostgreSQL `webhook_inbox`,
 * `payment_intents`, exact VND & org ownership verification, and ACID invoice reconciliation.
 * Never confirms payment from a browser redirect URL.
 */

export async function createPayOSPaymentIntent(
  db: DatabaseClient,
  input: {
    organizationId: string;
    invoiceId: string;
    idempotencyKey: string;
    expiresMinutes?: number;
  }
): Promise<{
  ok: true;
  intentId: string;
  orderCode: string;
  amountVnd: number;
  status: string;
  duplicate: boolean;
  providerLiveEnabled: boolean;
} | { ok: false; status: number; code: string; message: string }> {
  const existing = await db.query<{
    id: string;
    order_code: string;
    amount_vnd: string;
    status: string;
  }>(
    "SELECT id, order_code, amount_vnd, status FROM payment_intents WHERE idempotency_key = $1",
    [input.idempotencyKey]
  );
  if (existing.rowCount > 0) {
    return {
      ok: true,
      intentId: String(existing.rows[0].id),
      orderCode: String(existing.rows[0].order_code),
      amountVnd: Number(existing.rows[0].amount_vnd),
      status: String(existing.rows[0].status),
      duplicate: true,
      providerLiveEnabled: process.env.PAYOS_LIVE_ENABLED === "true",
    };
  }

  const invRes = await db.query<{ id: string; total_vnd: string; paid_vnd: string; status: string }>(
    `SELECT id, total_vnd, paid_vnd, status FROM invoices WHERE id = $1 AND organization_id = $2`,
    [input.invoiceId, input.organizationId]
  );
  if (invRes.rowCount === 0) {
    return { ok: false, status: 404, code: "INVOICE_NOT_FOUND", message: "Không tìm thấy hóa đơn." };
  }
  const remaining = Number(invRes.rows[0].total_vnd) - Number(invRes.rows[0].paid_vnd);
  if (remaining <= 0) {
    return { ok: false, status: 409, code: "INVOICE_ALREADY_PAID", message: "Hóa đơn đã được thanh toán đủ." };
  }

  // Unique numeric order code suitable for PayOS contract
  const orderCode = BigInt(Date.now()) * 1000n + BigInt(Math.floor(Math.random() * 900 + 100));
  const expiresAt = new Date(Date.now() + (input.expiresMinutes ?? 30) * 60_000).toISOString();

  const created = await db.query<{ id: string }>(
    `INSERT INTO payment_intents (
       organization_id, invoice_id, provider, order_code, amount_vnd, currency, status, idempotency_key, expires_at
     ) VALUES ($1, $2, 'PAYOS', $3, $4, 'VND', 'PENDING', $5, $6::timestamptz)
     RETURNING id`,
    [input.organizationId, input.invoiceId, orderCode.toString(), remaining, input.idempotencyKey, expiresAt]
  );

  return {
    ok: true,
    intentId: String(created.rows[0].id),
    orderCode: orderCode.toString(),
    amountVnd: remaining,
    status: "PENDING",
    duplicate: false,
    providerLiveEnabled: process.env.PAYOS_LIVE_ENABLED === "true",
  };
}

export async function processPayOSWebhookDurable(
  db: DatabaseClient,
  input: {
    body: unknown;
    checksumKey: string;
    requestId?: string;
    sourceIp?: string;
  }
): Promise<{ status: number; ok: boolean; code: string; data?: Record<string, unknown>; message?: string }> {
  if (!input.checksumKey) {
    return { status: 503, ok: false, code: "PAYMENT_WEBHOOK_NOT_CONFIGURED", message: "Thiếu PAYOS_CHECKSUM_KEY." };
  }

  const parsed = PayOSWebhookEnvelopeSchema.safeParse(input.body);
  if (!parsed.success) {
    return { status: 400, ok: false, code: "INVALID_PAYLOAD", message: "Payload webhook PayOS không đúng định dạng." };
  }

  const env = parsed.data;
  if (String(env.data.currency || "VND").toUpperCase() !== "VND") {
    return { status: 400, ok: false, code: "UNSUPPORTED_CURRENCY", message: "Chỉ hỗ trợ tiền tệ VND." };
  }

  const signatureValid = verifyPayOSWebhookSignature(
    env.data as unknown as Record<string, unknown>,
    env.signature,
    input.checksumKey
  );
  const payloadHash = crypto.createHash("sha256").update(JSON.stringify(env.data)).digest("hex");
  const ref = env.data.reference.trim();

  if (!signatureValid) {
    await logSecurityEvent(db, {
      eventType: "PAYOS_INVALID_SIGNATURE",
      severity: "HIGH",
      requestId: input.requestId,
      sourceIp: input.sourceIp,
      details: { orderCode: String(env.data.orderCode), reference: ref },
    });
    return { status: 401, ok: false, code: "INVALID_SIGNATURE", message: "Chữ ký HMAC PayOS không hợp lệ." };
  }

  // Persist into durable webhook_inbox BEFORE acknowledging (prevents loss & cross-restart duplicates)
  const inboxRes = await db.query<{ id: string; status: string }>(
    `INSERT INTO webhook_inbox (provider, external_event_id, event_type, payload_hash, payload, signature_valid, status, attempts)
     VALUES ('PAYOS', $1, 'PAYOS_PAYMENT', $2, $3::jsonb, TRUE, 'PROCESSING', 1)
     ON CONFLICT (provider, external_event_id) DO NOTHING
     RETURNING id, status`,
    [ref, payloadHash, JSON.stringify(env)]
  );

  if (inboxRes.rowCount === 0) {
    return {
      status: 200,
      ok: true,
      code: "DUPLICATE_REFERENCE",
      data: { accepted: true, duplicate: true, reference: ref },
    };
  }
  const inboxId = String(inboxRes.rows[0].id);

  // Only process successful PayOS transaction code ("00")
  if (env.code !== "00" || env.success === false) {
    await db.query(
      `UPDATE webhook_inbox SET status = 'PROCESSED', processed_at = NOW(), last_error = $1 WHERE id = $2`,
      [`Non-success code: ${env.code}`, inboxId]
    );
    return {
      status: 200,
      ok: true,
      code: "IGNORED_NON_SUCCESS",
      data: { accepted: true, reconciled: false, code: env.code, reference: ref },
    };
  }

  const intentRes = await db.query<{
    id: string;
    organization_id: string;
    invoice_id: string;
    amount_vnd: string;
    status: string;
  }>(
    `SELECT id, organization_id, invoice_id, amount_vnd, status
     FROM payment_intents WHERE order_code = $1`,
    [String(env.data.orderCode)]
  );

  if (intentRes.rowCount === 0) {
    await db.query(
      `UPDATE webhook_inbox SET status = 'FAILED', last_error = 'PAYMENT_INTENT_NOT_FOUND' WHERE id = $1`,
      [inboxId]
    );
    return { status: 404, ok: false, code: "PAYMENT_INTENT_NOT_FOUND", message: "Không tìm thấy payment intent khớp orderCode." };
  }

  const intent = intentRes.rows[0];
  const expectedAmount = Number(intent.amount_vnd);
  if (env.data.amount !== expectedAmount) {
    await db.query(
      `UPDATE webhook_inbox SET organization_id = $1, status = 'FAILED', last_error = 'AMOUNT_MISMATCH' WHERE id = $2`,
      [intent.organization_id, inboxId]
    );
    await logSecurityEvent(db, {
      organizationId: intent.organization_id,
      eventType: "PAYOS_AMOUNT_MISMATCH",
      severity: "HIGH",
      requestId: input.requestId,
      details: { orderCode: String(env.data.orderCode), expectedAmount, receivedAmount: env.data.amount },
    });
    return { status: 409, ok: false, code: "AMOUNT_MISMATCH", message: "Số tiền webhook không khớp với hóa đơn." };
  }

  const paymentKey = `payos:${intent.organization_id}:${env.data.orderCode}:${ref}`;
  const posted = await postPaymentAtomic(db, {
    organizationId: intent.organization_id,
    actorRole: "payos_webhook",
    invoiceId: intent.invoice_id,
    amountVnd: env.data.amount,
    provider: "PAYOS",
    orderCode: String(env.data.orderCode),
    providerReference: ref,
    webhookVerified: true,
    idempotencyKey: paymentKey,
    requestId: input.requestId,
  });

  await db.query(
    `UPDATE payment_intents SET status = 'PAID', provider_reference = $1, paid_at = NOW(), updated_at = NOW() WHERE id = $2`,
    [ref, intent.id]
  );
  await db.query(
    `UPDATE webhook_inbox SET organization_id = $1, status = $2, processed_at = NOW() WHERE id = $3`,
    [intent.organization_id, posted.duplicate ? "DUPLICATE" : "PROCESSED", inboxId]
  );

  // Enqueue confirmation notification (never sent inline inside webhook handler)
  await db.query(
    `INSERT INTO notification_outbox (organization_id, channel, template_code, recipient_masked, payload, status, idempotency_key)
     VALUES ($1, 'IN_APP', 'PAYMENT_CONFIRMED', '***', $2::jsonb, 'PENDING', $3)
     ON CONFLICT (idempotency_key) DO NOTHING`,
    [
      intent.organization_id,
      JSON.stringify({ invoiceId: intent.invoice_id, amountVnd: env.data.amount, reference: ref }),
      `notif:payos:${ref}`,
    ]
  );

  return {
    status: 200,
    ok: true,
    code: "RECONCILED",
    data: {
      accepted: true,
      reconciled: true,
      duplicate: posted.duplicate,
      paymentId: posted.paymentId,
      invoiceStatus: posted.invoiceStatus,
      amountVnd: env.data.amount,
      reference: ref,
    },
  };
}
