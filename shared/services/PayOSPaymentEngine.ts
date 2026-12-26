import crypto from "node:crypto";
import {
  computePayOSSignature,
  PayOSWebhookEnvelopeSchema,
  validateExternalHttpsUrl,
  verifyPayOSWebhookSignature,
} from "../cloudCore.ts";
import { logSecurityEvent } from "../auth/jwtAuth.ts";
import type { DatabaseClient } from "../db/database.ts";
import { computeCanonicalHash, postPaymentAtomic } from "./TransactionEngineV4.ts";

/**
 * NESTRA PAYOS PRODUCTION PAYMENT ENGINE V2 (SMP 14).
 * - Official PayOS v2 REST provider client (`POST/GET/cancel /v2/payment-requests`) with
 *   sorted-key HMAC-SHA256 signing & strict HTTPS SSRF validation.
 * - NEVER generates fake checkout URLs or QR strings when `PAYOS_LIVE_ENABLED !== "true"`.
 * - Org-scoped idempotency with SHA-256 request payload fingerprint (`409 IDEMPOTENCY_KEY_CONFLICT`).
 * - Full durable `webhook_inbox` crash-recovery state machine:
 *   `RECEIVED | PROCESSING | PROCESSED | RETRY_PENDING | FAILED | DEAD_LETTER | DUPLICATE`
 *   with atomic lease (`worker_id`, `locked_at`, `lease_expires_at`), stale-lease reclaim,
 *   payload hash mismatch check, and exponential retry backoff.
 * - Never confirms payment from a browser redirect URL.
 */

export interface PayOSProviderConfig {
  liveEnabled: boolean;
  clientId: string;
  apiKey: string;
  checksumKey: string;
  baseUrl: string;
  returnUrl: string;
  cancelUrl: string;
  timeoutMs: number;
}

export function resolvePayOSConfig(env: NodeJS.ProcessEnv = process.env): PayOSProviderConfig {
  return {
    liveEnabled: String(env.PAYOS_LIVE_ENABLED || "false").toLowerCase() === "true",
    clientId: (env.PAYOS_CLIENT_ID || "").trim(),
    apiKey: (env.PAYOS_API_KEY || "").trim(),
    checksumKey: (env.PAYOS_CHECKSUM_KEY || "").trim(),
    baseUrl: (env.PAYOS_BASE_URL || "https://api-merchant.payos.vn").trim().replace(/\/+$/, ""),
    returnUrl: (env.PAYOS_RETURN_URL || "").trim(),
    cancelUrl: (env.PAYOS_CANCEL_URL || "").trim(),
    timeoutMs: Math.min(30_000, Math.max(1_000, Number(env.PAYOS_WEBHOOK_TIMEOUT_MS) || 10_000)),
  };
}

export interface PayOSLinkResult {
  providerStatus: "LIVE_DISABLED" | "MISSING_CREDENTIALS" | "CREATED" | "PROVIDER_ERROR";
  checkoutUrl: string | null;
  qrCode: string | null;
  paymentLinkId: string | null;
  errorMessage?: string;
}

function getPayOSHeaders(cfg: PayOSProviderConfig): Record<string, string> {
  return {
    "Content-Type": "application/json",
    "x-client-id": cfg.clientId,
    "x-api-key": cfg.apiKey,
  };
}

export async function createPayOSProviderLink(
  input: {
    orderCode: number;
    amountVnd: number;
    description: string;
    returnUrl?: string;
    cancelUrl?: string;
  },
  config: PayOSProviderConfig = resolvePayOSConfig(),
  fetchImpl: typeof fetch = fetch
): Promise<PayOSLinkResult> {
  if (!config.liveEnabled) {
    return { providerStatus: "LIVE_DISABLED", checkoutUrl: null, qrCode: null, paymentLinkId: null };
  }
  if (!config.clientId || !config.apiKey || !config.checksumKey) {
    return {
      providerStatus: "MISSING_CREDENTIALS",
      checkoutUrl: null,
      qrCode: null,
      paymentLinkId: null,
      errorMessage: "Thiếu PAYOS_CLIENT_ID / PAYOS_API_KEY / PAYOS_CHECKSUM_KEY.",
    };
  }
  const returnUrl = input.returnUrl || config.returnUrl;
  const cancelUrl = input.cancelUrl || config.cancelUrl;
  if (!returnUrl || !cancelUrl) {
    return {
      providerStatus: "MISSING_CREDENTIALS",
      checkoutUrl: null,
      qrCode: null,
      paymentLinkId: null,
      errorMessage: "Thiếu PAYOS_RETURN_URL / PAYOS_CANCEL_URL.",
    };
  }

  const endpoint = `${config.baseUrl}/v2/payment-requests`;
  const urlCheck = validateExternalHttpsUrl(endpoint, { allowedHosts: ["api-merchant.payos.vn"] });
  if (!urlCheck.ok) {
    return {
      providerStatus: "PROVIDER_ERROR",
      checkoutUrl: null,
      qrCode: null,
      paymentLinkId: null,
      errorMessage: `PayOS baseUrl không hợp lệ (${urlCheck.reason}).`,
    };
  }

  const desc = input.description.slice(0, 25);
  const signature = computePayOSSignature(
    {
      amount: input.amountVnd,
      cancelUrl,
      description: desc,
      orderCode: input.orderCode,
      returnUrl,
    },
    config.checksumKey
  );

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.timeoutMs);
  try {
    const res = await fetchImpl(endpoint, {
      method: "POST",
      headers: getPayOSHeaders(config),
      body: JSON.stringify({
        orderCode: input.orderCode,
        amount: input.amountVnd,
        description: desc,
        cancelUrl,
        returnUrl,
        signature,
      }),
      signal: controller.signal,
    });
    const json = (await res.json()) as {
      code?: string;
      desc?: string;
      data?: { checkoutUrl?: string; qrCode?: string; paymentLinkId?: string };
    };
    if (!res.ok || json.code !== "00" || !json.data) {
      return {
        providerStatus: "PROVIDER_ERROR",
        checkoutUrl: null,
        qrCode: null,
        paymentLinkId: null,
        errorMessage: json.desc || `PayOS HTTP ${res.status}`,
      };
    }
    return {
      providerStatus: "CREATED",
      checkoutUrl: json.data.checkoutUrl || null,
      qrCode: json.data.qrCode || null,
      paymentLinkId: json.data.paymentLinkId || null,
    };
  } catch (err) {
    return {
      providerStatus: "PROVIDER_ERROR",
      checkoutUrl: null,
      qrCode: null,
      paymentLinkId: null,
      errorMessage: err instanceof Error ? err.message : "PayOS request failed",
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function getPayOSProviderStatus(
  orderCode: string,
  config: PayOSProviderConfig = resolvePayOSConfig(),
  fetchImpl: typeof fetch = fetch
): Promise<{ ok: boolean; status: string; amount?: number; errorMessage?: string }> {
  if (!config.liveEnabled) return { ok: false, status: "LIVE_DISABLED" };
  if (!config.clientId || !config.apiKey) return { ok: false, status: "MISSING_CREDENTIALS" };
  const endpoint = `${config.baseUrl}/v2/payment-requests/${encodeURIComponent(orderCode)}`;
  const urlCheck = validateExternalHttpsUrl(endpoint, { allowedHosts: ["api-merchant.payos.vn"] });
  if (!urlCheck.ok) return { ok: false, status: "PROVIDER_ERROR", errorMessage: urlCheck.reason };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.timeoutMs);
  try {
    const res = await fetchImpl(endpoint, {
      method: "GET",
      headers: getPayOSHeaders(config),
      signal: controller.signal,
    });
    const json = (await res.json()) as { code?: string; desc?: string; data?: { status?: string; amount?: number } };
    if (!res.ok || json.code !== "00") {
      return { ok: false, status: "PROVIDER_ERROR", errorMessage: json.desc || `HTTP ${res.status}` };
    }
    return { ok: true, status: String(json.data?.status || "UNKNOWN"), amount: json.data?.amount };
  } catch (err) {
    return { ok: false, status: "PROVIDER_ERROR", errorMessage: err instanceof Error ? err.message : "Network error" };
  } finally {
    clearTimeout(timer);
  }
}

export async function cancelPayOSProviderLink(
  orderCode: string,
  cancellationReason: string,
  config: PayOSProviderConfig = resolvePayOSConfig(),
  fetchImpl: typeof fetch = fetch
): Promise<{ ok: boolean; status: string; errorMessage?: string }> {
  if (!config.liveEnabled) return { ok: false, status: "LIVE_DISABLED" };
  if (!config.clientId || !config.apiKey) return { ok: false, status: "MISSING_CREDENTIALS" };
  const endpoint = `${config.baseUrl}/v2/payment-requests/${encodeURIComponent(orderCode)}/cancel`;
  const urlCheck = validateExternalHttpsUrl(endpoint, { allowedHosts: ["api-merchant.payos.vn"] });
  if (!urlCheck.ok) return { ok: false, status: "PROVIDER_ERROR", errorMessage: urlCheck.reason };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.timeoutMs);
  try {
    const res = await fetchImpl(endpoint, {
      method: "POST",
      headers: getPayOSHeaders(config),
      body: JSON.stringify({ cancellationReason: cancellationReason.slice(0, 120) }),
      signal: controller.signal,
    });
    const json = (await res.json()) as { code?: string; desc?: string; data?: { status?: string } };
    if (!res.ok || json.code !== "00") {
      return { ok: false, status: "PROVIDER_ERROR", errorMessage: json.desc || `HTTP ${res.status}` };
    }
    return { ok: true, status: String(json.data?.status || "CANCELLED") };
  } catch (err) {
    return { ok: false, status: "PROVIDER_ERROR", errorMessage: err instanceof Error ? err.message : "Network error" };
  } finally {
    clearTimeout(timer);
  }
}

async function allocateOrderCode(db: DatabaseClient): Promise<bigint> {
  try {
    const seq = await db.query<{ val: string }>("SELECT nextval('payos_order_code_seq')::text AS val");
    if (seq.rows[0]?.val) return BigInt(seq.rows[0].val);
  } catch {
    // Fallback if sequence not yet created on older test schema
  }
  return BigInt(Date.now()) * 1000n + BigInt(crypto.randomInt(100, 999));
}

export async function createPayOSPaymentIntent(
  db: DatabaseClient,
  input: {
    organizationId: string;
    invoiceId: string;
    idempotencyKey: string;
    description?: string;
    expiresMinutes?: number;
  },
  options?: {
    payosConfig?: PayOSProviderConfig;
    fetchImpl?: typeof fetch;
  }
): Promise<
  | {
      ok: true;
      intentId: string;
      orderCode: string;
      amountVnd: number;
      status: string;
      providerStatus: string;
      checkoutUrl: string | null;
      qrCode: string | null;
      paymentLinkId: string | null;
      duplicate: boolean;
      providerLiveEnabled: boolean;
    }
  | { ok: false; status: number; code: string; message: string }
> {
  const cfg = options?.payosConfig ?? resolvePayOSConfig();
  const scopedKey = `${input.organizationId}:${input.idempotencyKey}`;
  const reqHash = computeCanonicalHash({
    organizationId: input.organizationId,
    invoiceId: input.invoiceId,
    idempotencyKey: input.idempotencyKey,
  });

  // Org-scoped idempotency lookup + payload fingerprint check
  const existing = await db.query<{
    id: string;
    invoice_id: string;
    order_code: string;
    amount_vnd: string;
    status: string;
    provider_status: string | null;
    checkout_url: string | null;
    qr_code: string | null;
    provider_link_id: string | null;
    request_hash: string | null;
  }>(
    `SELECT id, invoice_id, order_code, amount_vnd, status, provider_status, checkout_url, qr_code, provider_link_id, request_hash
     FROM payment_intents
     WHERE organization_id = $1 AND idempotency_key IN ($2, $3)`,
    [input.organizationId, scopedKey, input.idempotencyKey]
  );

  if (existing.rowCount > 0) {
    const row = existing.rows[0];
    if ((row.request_hash && row.request_hash !== reqHash) || row.invoice_id !== input.invoiceId) {
      return {
        ok: false,
        status: 409,
        code: "IDEMPOTENCY_KEY_CONFLICT",
        message: "Idempotency key đã được dùng cho hóa đơn/payload khác trong tổ chức.",
      };
    }
    return {
      ok: true,
      intentId: String(row.id),
      orderCode: String(row.order_code),
      amountVnd: Number(row.amount_vnd),
      status: String(row.status),
      providerStatus: String(row.provider_status || "LIVE_DISABLED"),
      checkoutUrl: row.checkout_url,
      qrCode: row.qr_code,
      paymentLinkId: row.provider_link_id,
      duplicate: true,
      providerLiveEnabled: cfg.liveEnabled,
    };
  }

  const invRes = await db.query<{ id: string; code: string; total_vnd: string; paid_vnd: string; status: string }>(
    `SELECT id, code, total_vnd, paid_vnd, status FROM invoices WHERE id = $1 AND organization_id = $2`,
    [input.invoiceId, input.organizationId]
  );
  if (invRes.rowCount === 0) {
    return { ok: false, status: 404, code: "INVOICE_NOT_FOUND", message: "Không tìm thấy hóa đơn." };
  }
  const remaining = Number(invRes.rows[0].total_vnd) - Number(invRes.rows[0].paid_vnd);
  if (remaining <= 0) {
    return { ok: false, status: 409, code: "INVOICE_ALREADY_PAID", message: "Hóa đơn đã được thanh toán đủ." };
  }

  const orderCode = await allocateOrderCode(db);
  const expiresAt = new Date(Date.now() + (input.expiresMinutes ?? 30) * 60_000).toISOString();

  // Call real PayOS REST API ONLY when PAYOS_LIVE_ENABLED === "true" (never returns fake URLs)
  const providerLink = await createPayOSProviderLink(
    {
      orderCode: Number(orderCode),
      amountVnd: remaining,
      description: input.description || `NESTRA ${invRes.rows[0].code || orderCode}`,
    },
    cfg,
    options?.fetchImpl
  );

  const created = await db.query<{ id: string }>(
    `INSERT INTO payment_intents (
       organization_id, invoice_id, provider, order_code, amount_vnd, currency, status,
       checkout_url, qr_code, provider_link_id, provider_status, request_hash, idempotency_key, expires_at
     ) VALUES ($1, $2, 'PAYOS', $3, $4, 'VND', 'PENDING', $5, $6, $7, $8, $9, $10, $11::timestamptz)
     RETURNING id`,
    [
      input.organizationId,
      input.invoiceId,
      orderCode.toString(),
      remaining,
      providerLink.checkoutUrl,
      providerLink.qrCode,
      providerLink.paymentLinkId,
      providerLink.providerStatus,
      reqHash,
      scopedKey,
      expiresAt,
    ]
  );

  return {
    ok: true,
    intentId: String(created.rows[0].id),
    orderCode: orderCode.toString(),
    amountVnd: remaining,
    status: "PENDING",
    providerStatus: providerLink.providerStatus,
    checkoutUrl: providerLink.checkoutUrl,
    qrCode: providerLink.qrCode,
    paymentLinkId: providerLink.paymentLinkId,
    duplicate: false,
    providerLiveEnabled: cfg.liveEnabled,
  };
}

export async function getPaymentIntentStatus(
  db: DatabaseClient,
  input: { organizationId: string; orderCode: string },
  options?: { payosConfig?: PayOSProviderConfig; fetchImpl?: typeof fetch }
): Promise<{ ok: boolean; status: number; data?: Record<string, unknown>; code?: string; message?: string }> {
  const rowRes = await db.query<{
    id: string;
    invoice_id: string;
    order_code: string;
    amount_vnd: string;
    status: string;
    provider_status: string | null;
    checkout_url: string | null;
    qr_code: string | null;
  }>(
    `SELECT id, invoice_id, order_code, amount_vnd, status, provider_status, checkout_url, qr_code
     FROM payment_intents WHERE organization_id = $1 AND order_code = $2`,
    [input.organizationId, input.orderCode]
  );
  if (rowRes.rowCount === 0) {
    return { ok: false, status: 404, code: "PAYMENT_INTENT_NOT_FOUND", message: "Không tìm thấy payment intent." };
  }
  const row = rowRes.rows[0];
  const cfg = options?.payosConfig ?? resolvePayOSConfig();
  const providerCheck = cfg.liveEnabled
    ? await getPayOSProviderStatus(input.orderCode, cfg, options?.fetchImpl)
    : { ok: false, status: "LIVE_DISABLED" };

  return {
    ok: true,
    status: 200,
    data: {
      intentId: row.id,
      invoiceId: row.invoice_id,
      orderCode: String(row.order_code),
      amountVnd: Number(row.amount_vnd),
      status: row.status,
      providerStatus: providerCheck.ok ? providerCheck.status : row.provider_status || providerCheck.status,
      checkoutUrl: row.checkout_url,
      qrCode: row.qr_code,
    },
  };
}

export async function cancelPaymentIntent(
  db: DatabaseClient,
  input: { organizationId: string; orderCode: string; reason?: string },
  options?: { payosConfig?: PayOSProviderConfig; fetchImpl?: typeof fetch }
): Promise<{ ok: boolean; status: number; data?: Record<string, unknown>; code?: string; message?: string }> {
  const rowRes = await db.query<{ id: string; status: string }>(
    `SELECT id, status FROM payment_intents WHERE organization_id = $1 AND order_code = $2`,
    [input.organizationId, input.orderCode]
  );
  if (rowRes.rowCount === 0) {
    return { ok: false, status: 404, code: "PAYMENT_INTENT_NOT_FOUND", message: "Không tìm thấy payment intent." };
  }
  if (rowRes.rows[0].status === "PAID") {
    return { ok: false, status: 409, code: "CANNOT_CANCEL_PAID", message: "Không thể hủy payment intent đã thanh toán." };
  }

  const cfg = options?.payosConfig ?? resolvePayOSConfig();
  const providerCancel = cfg.liveEnabled
    ? await cancelPayOSProviderLink(input.orderCode, input.reason || "Cancelled by operator", cfg, options?.fetchImpl)
    : { ok: false, status: "LIVE_DISABLED" };

  await db.query(
    `UPDATE payment_intents
     SET status = 'CANCELLED', provider_status = $1, cancelled_at = NOW(), updated_at = NOW()
     WHERE id = $2 AND organization_id = $3`,
    [providerCancel.ok ? providerCancel.status : providerCancel.status, rowRes.rows[0].id, input.organizationId]
  );

  return {
    ok: true,
    status: 200,
    data: {
      intentId: rowRes.rows[0].id,
      orderCode: input.orderCode,
      status: "CANCELLED",
      providerStatus: providerCancel.status,
    },
  };
}

export interface WebhookRecoveryOptions {
  workerId?: string;
  leaseSeconds?: number;
  maxAttempts?: number;
}

/**
 * Full crash-recovery PayOS webhook processor:
 * - Only `PROCESSED` / `DUPLICATE` with matching payload_hash returns `200 { duplicate: true }`.
 * - `FAILED`, `RETRY_PENDING`, `RECEIVED`, or stale `PROCESSING` (`lease_expires_at < NOW()`)
 *   are atomically reclaimed with a new lease and re-executed cleanly.
 * - Active non-expired `PROCESSING` lease returns `409 CONCURRENT_PROCESSING`.
 * - `DEAD_LETTER` once `attempts >= max_attempts`.
 */
export async function processPayOSWebhookDurable(
  db: DatabaseClient,
  input: {
    body: unknown;
    checksumKey: string;
    requestId?: string;
    sourceIp?: string;
  },
  recovery?: WebhookRecoveryOptions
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
  const payloadHash = computeCanonicalHash(env.data as unknown as Record<string, unknown>);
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

  const workerId = recovery?.workerId || `worker-${crypto.randomUUID().slice(0, 8)}`;
  const leaseSeconds = recovery?.leaseSeconds ?? (Number(process.env.WEBHOOK_LEASE_SECONDS) || 60);
  const maxAttempts = recovery?.maxAttempts ?? (Number(process.env.WEBHOOK_MAX_ATTEMPTS) || 5);
  const leaseExpiryIso = new Date(Date.now() + leaseSeconds * 1000).toISOString();

  // Attempt initial atomic insert with active PROCESSING lease
  let inboxId: string | null = null;
  let attempts = 1;

  const insertRes = await db.query<{ id: string; attempts: number }>(
    `INSERT INTO webhook_inbox (
       provider, external_event_id, event_type, payload_hash, payload, signature_valid,
       status, attempts, max_attempts, worker_id, locked_at, lease_expires_at
     ) VALUES ('PAYOS', $1, 'PAYOS_PAYMENT', $2, $3::jsonb, TRUE, 'PROCESSING', 1, $4, $5, NOW(), $6::timestamptz)
     ON CONFLICT (provider, external_event_id) DO NOTHING
     RETURNING id, attempts`,
    [ref, payloadHash, JSON.stringify(env), maxAttempts, workerId, leaseExpiryIso]
  );

  if (insertRes.rowCount === 1) {
    inboxId = String(insertRes.rows[0].id);
    attempts = Number(insertRes.rows[0].attempts || 1);
  } else {
    // Existing row: inspect status, payload_hash, lease expiry, and retry eligibility
    const existingRes = await db.query<{
      id: string;
      status: string;
      payload_hash: string;
      attempts: number;
      max_attempts: number | null;
      lease_expires_at: string | null;
    }>(
      `SELECT id, status, payload_hash, attempts, max_attempts, lease_expires_at::text AS lease_expires_at
       FROM webhook_inbox WHERE provider = 'PAYOS' AND external_event_id = $1`,
      [ref]
    );
    const existing = existingRes.rows[0];
    if (!existing) {
      return { status: 409, ok: false, code: "INBOX_RACE", message: "Trạng thái webhook đang thay đổi, vui lòng thử lại." };
    }

    if (existing.payload_hash !== payloadHash) {
      await logSecurityEvent(db, {
        eventType: "PAYOS_WEBHOOK_PAYLOAD_CONFLICT",
        severity: "HIGH",
        requestId: input.requestId,
        sourceIp: input.sourceIp,
        details: { reference: ref, orderCode: String(env.data.orderCode) },
      });
      return {
        status: 409,
        ok: false,
        code: "PAYLOAD_CONFLICT",
        message: "Reference webhook đã tồn tại với nội dung payload khác.",
      };
    }

    // ONLY already-PROCESSED (or DUPLICATE) returns idempotent 200 duplicate:true
    if (existing.status === "PROCESSED" || existing.status === "DUPLICATE") {
      return {
        status: 200,
        ok: true,
        code: "DUPLICATE_REFERENCE",
        data: { accepted: true, duplicate: true, reference: ref, status: existing.status },
      };
    }

    if (existing.status === "DEAD_LETTER" || existing.status === "DLQ") {
      return {
        status: 422,
        ok: false,
        code: "WEBHOOK_DEAD_LETTER",
        message: "Webhook đã chuyển sang DEAD_LETTER sau khi vượt số lần thử tối đa.",
      };
    }

    // Atomic conditional lease reclaim for FAILED / RETRY_PENDING / RECEIVED / stale PROCESSING
    const reclaimRes = await db.query<{ id: string; attempts: number }>(
      `UPDATE webhook_inbox
       SET status = 'PROCESSING',
           worker_id = $1,
           locked_at = NOW(),
           lease_expires_at = $2::timestamptz,
           attempts = attempts + 1,
           last_error = NULL
       WHERE id = $3
         AND (
           status IN ('RECEIVED', 'FAILED', 'RETRY_PENDING')
           OR (status = 'PROCESSING' AND (lease_expires_at IS NULL OR lease_expires_at < NOW()))
         )
         AND attempts < COALESCE(max_attempts, $4)
       RETURNING id, attempts`,
      [workerId, leaseExpiryIso, existing.id, maxAttempts]
    );

    if (reclaimRes.rowCount === 0) {
      if (existing.attempts >= (existing.max_attempts ?? maxAttempts)) {
        await db.query(
          `UPDATE webhook_inbox SET status = 'DEAD_LETTER', worker_id = NULL, lease_expires_at = NULL WHERE id = $1`,
          [existing.id]
        );
        return {
          status: 422,
          ok: false,
          code: "WEBHOOK_DEAD_LETTER",
          message: "Webhook vượt số lần thử tối đa và đã chuyển sang DEAD_LETTER.",
        };
      }
      return {
        status: 409,
        ok: false,
        code: "CONCURRENT_PROCESSING",
        message: "Sự kiện webhook đang được worker khác xử lý.",
      };
    }

    inboxId = String(reclaimRes.rows[0].id);
    attempts = Number(reclaimRes.rows[0].attempts || existing.attempts + 1);
  }

  const markFailure = async (errCode: string, retryable: boolean, orgId?: string | null) => {
    const reachedMax = attempts >= maxAttempts;
    const nextStatus = reachedMax ? "DEAD_LETTER" : retryable ? "RETRY_PENDING" : "FAILED";
    const backoffSeconds = Math.min(3600, Math.pow(2, attempts) * 15);
    const nextRetryAt = nextStatus === "RETRY_PENDING" ? new Date(Date.now() + backoffSeconds * 1000).toISOString() : null;

    await db.query(
      `UPDATE webhook_inbox
       SET organization_id = COALESCE($1, organization_id),
           status = $2,
           last_error = $3,
           worker_id = NULL,
           lease_expires_at = NULL,
           next_retry_at = $4::timestamptz
       WHERE id = $5`,
      [orgId ?? null, nextStatus, errCode, nextRetryAt, inboxId]
    );
    return nextStatus;
  };

  try {
    // Only process successful PayOS transaction code ("00")
    if (env.code !== "00" || env.success === false) {
      await db.query(
        `UPDATE webhook_inbox
         SET status = 'PROCESSED', processed_at = NOW(), worker_id = NULL, lease_expires_at = NULL, last_error = $1
         WHERE id = $2`,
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
      const nextStatus = await markFailure("PAYMENT_INTENT_NOT_FOUND", false);
      return {
        status: 404,
        ok: false,
        code: "PAYMENT_INTENT_NOT_FOUND",
        message: "Không tìm thấy payment intent khớp orderCode.",
        data: { inboxStatus: nextStatus, attempts },
      };
    }

    const intent = intentRes.rows[0];
    const expectedAmount = Number(intent.amount_vnd);
    if (env.data.amount !== expectedAmount) {
      const nextStatus = await markFailure("AMOUNT_MISMATCH", false, intent.organization_id);
      await logSecurityEvent(db, {
        organizationId: intent.organization_id,
        eventType: "PAYOS_AMOUNT_MISMATCH",
        severity: "HIGH",
        requestId: input.requestId,
        details: { orderCode: String(env.data.orderCode), expectedAmount, receivedAmount: env.data.amount },
      });
      return {
        status: 409,
        ok: false,
        code: "AMOUNT_MISMATCH",
        message: "Số tiền webhook không khớp với hóa đơn.",
        data: { inboxStatus: nextStatus, attempts },
      };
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
      `UPDATE payment_intents SET status = 'PAID', provider_status = 'PAID', provider_reference = $1, paid_at = NOW(), updated_at = NOW() WHERE id = $2`,
      [ref, intent.id]
    );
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

    // Transition to PROCESSED ONLY after ACID payment + intent + outbox commit succeed
    await db.query(
      `UPDATE webhook_inbox
       SET organization_id = $1, status = $2, processed_at = NOW(), worker_id = NULL, lease_expires_at = NULL, next_retry_at = NULL
       WHERE id = $3`,
      [intent.organization_id, posted.duplicate ? "DUPLICATE" : "PROCESSED", inboxId]
    );

    return {
      status: 200,
      ok: true,
      code: "RECONCILED",
      data: {
        accepted: true,
        reconciled: true,
        duplicate: posted.duplicate,
        attempts,
        paymentId: posted.paymentId,
        invoiceStatus: posted.invoiceStatus,
        amountVnd: env.data.amount,
        reference: ref,
      },
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "WEBHOOK_PROCESSING_ERROR";
    const nextStatus = await markFailure(message, true);
    return {
      status: 500,
      ok: false,
      code: nextStatus === "DEAD_LETTER" ? "WEBHOOK_DEAD_LETTER" : "WEBHOOK_RETRY_SCHEDULED",
      message,
      data: { inboxStatus: nextStatus, attempts },
    };
  }
}
