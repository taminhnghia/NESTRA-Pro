import crypto from "node:crypto";
import { NestraConnectEventSchema, verifyServiceSignature } from "../cloudCore.ts";
import { consumeReplayNonce, logSecurityEvent } from "../auth/jwtAuth.ts";
import type { DatabaseClient } from "../db/database.ts";

/**
 * NESTRA CONNECT V3 — Durable Marketplace Synchronization Engine (SMP 13 — Phase 09).
 * Replaces in-memory Set dedup with PostgreSQL `webhook_inbox`, `replay_nonces`,
 * `connect_sync_logs`, `outbox_events`, and `dead_letter_events`.
 * NESTRA Pro remains authoritative for operational room availability.
 */

export async function ingestConnectEventDurable(
  db: DatabaseClient,
  input: {
    rawBody: string;
    body: unknown;
    signatureHeader?: string | string[] | null;
    timestampHeader?: string | string[] | null;
    webhookSecret: string;
    requestId?: string;
    sourceIp?: string;
    nowSeconds?: number;
  }
): Promise<{ status: number; ok: boolean; code: string; data?: Record<string, unknown>; message?: string }> {
  if (!input.webhookSecret) {
    return { status: 503, ok: false, code: "CONNECT_NOT_CONFIGURED", message: "Chưa cấu hình NESTRA_CONNECT_WEBHOOK_SECRET." };
  }

  const sig = String(Array.isArray(input.signatureHeader) ? input.signatureHeader[0] : input.signatureHeader || "");
  const ts = Number(Array.isArray(input.timestampHeader) ? input.timestampHeader[0] : input.timestampHeader);

  const check = verifyServiceSignature({
    rawBody: input.rawBody,
    timestampSeconds: ts,
    signature: sig,
    secret: input.webhookSecret,
    nowSeconds: input.nowSeconds,
  });
  if (!check.ok) {
    await logSecurityEvent(db, {
      eventType: `CONNECT_${check.reason || "INVALID_SIG"}`,
      severity: "HIGH",
      requestId: input.requestId,
      sourceIp: input.sourceIp,
    });
    return { status: 401, ok: false, code: check.reason || "INVALID_SIGNATURE", message: "Chữ ký Connect V3 không hợp lệ hoặc đã hết hạn." };
  }

  const freshNonce = await consumeReplayNonce(db, {
    provider: "NESTRA_CONNECT",
    signature: sig,
    timestampSeconds: ts,
    ttlSeconds: 600,
  });
  if (!freshNonce) {
    await logSecurityEvent(db, {
      eventType: "CONNECT_REPLAY_DETECTED",
      severity: "HIGH",
      requestId: input.requestId,
      sourceIp: input.sourceIp,
    });
    return { status: 409, ok: false, code: "REPLAY_DETECTED", message: "Phát hiện gửi lặp chữ ký webhook (replay blocked)." };
  }

  const parsed = NestraConnectEventSchema.safeParse(input.body);
  if (!parsed.success) {
    return { status: 400, ok: false, code: "INVALID_EVENT_DTO", message: "DTO sự kiện NESTRA Connect V3 không hợp lệ." };
  }
  const evt = parsed.data;
  const payloadHash = crypto.createHash("sha256").update(input.rawBody).digest("hex");

  // Confirm org exists in database before accepting foreign orgId
  const orgRes = await db.query<{ id: string }>("SELECT id FROM organizations WHERE id = $1 AND deleted_at IS NULL", [evt.organizationId]);
  if (orgRes.rowCount === 0) {
    return { status: 404, ok: false, code: "ORGANIZATION_NOT_FOUND", message: "Tổ chức đích không tồn tại." };
  }

  const inbox = await db.query<{ id: string }>(
    `INSERT INTO webhook_inbox (provider, external_event_id, organization_id, event_type, payload_hash, payload, signature_valid, status, attempts)
     VALUES ('NESTRA_CONNECT', $1, $2, $3, $4, $5::jsonb, TRUE, 'RECEIVED', 1)
     ON CONFLICT (provider, external_event_id) DO NOTHING
     RETURNING id`,
    [evt.eventId, evt.organizationId, evt.eventType, payloadHash, JSON.stringify(evt)]
  );

  if (inbox.rowCount === 0) {
    await db.query(
      `INSERT INTO connect_sync_logs (organization_id, direction, event_id, event_type, entity_id, status, details)
       VALUES ($1, 'INBOUND', $2, $3, $4, 'DUPLICATE', '{}'::jsonb)`,
      [evt.organizationId, evt.eventId, evt.eventType, evt.entityId]
    );
    return {
      status: 200,
      ok: true,
      code: "DUPLICATE_EVENT",
      data: { accepted: true, duplicate: true, eventId: evt.eventId },
    };
  }

  // Enqueue durable background processing job (never run inline timers)
  await db.query(
    `INSERT INTO background_jobs (organization_id, job_type, dedupe_key, payload, status)
     VALUES ($1, 'RECONCILE_CONNECT', $2, $3::jsonb, 'PENDING')
     ON CONFLICT (dedupe_key) DO NOTHING`,
    [
      evt.organizationId,
      `connect-job:${evt.eventId}`,
      JSON.stringify({ inboxId: inbox.rows[0].id, eventId: evt.eventId, eventType: evt.eventType, entityId: evt.entityId }),
    ]
  );

  await db.query(
    `INSERT INTO connect_sync_logs (organization_id, direction, event_id, event_type, entity_id, status, conflict_resolution)
     VALUES ($1, 'INBOUND', $2, $3, $4, 'SYNCED', 'NESTRA_PRO_AUTHORITATIVE_AVAILABILITY')`,
    [evt.organizationId, evt.eventId, evt.eventType, evt.entityId]
  );

  await db.query(
    `UPDATE webhook_inbox SET status = 'PROCESSED', processed_at = NOW() WHERE id = $1`,
    [inbox.rows[0].id]
  );

  return {
    status: 202,
    ok: true,
    code: "ACCEPTED",
    data: {
      accepted: true,
      duplicate: false,
      eventId: evt.eventId,
      eventType: evt.eventType,
      organizationId: evt.organizationId,
      inboxId: inbox.rows[0].id,
    },
  };
}

export async function recordConnectDeliveryFailure(
  db: DatabaseClient,
  input: {
    eventId: string;
    organizationId: string;
    errorMessage: string;
    maxAttempts?: number;
  }
): Promise<{ status: "FAILED" | "DLQ"; attempts: number }> {
  const max = input.maxAttempts ?? 3;
  const res = await db.query<{ attempts: number; payload: unknown }>(
    `UPDATE outbox_events
     SET attempts = attempts + 1,
         last_error = $1,
         status = CASE WHEN attempts + 1 >= $2 THEN 'DLQ' ELSE 'FAILED' END,
         updated_at = NOW()
     WHERE event_id = $3 AND organization_id = $4
     RETURNING attempts, payload`,
    [input.errorMessage, max, input.eventId, input.organizationId]
  );

  const row = res.rows[0];
  const attempts = Number(row?.attempts ?? 1);
  if (attempts >= max) {
    await db.query(
      `INSERT INTO dead_letter_events (source_event_id, organization_id, channel, error_message, payload)
       VALUES ($1, $2, 'NESTRA_CONNECT', $3, $4::jsonb)`,
      [input.eventId, input.organizationId, input.errorMessage, JSON.stringify(row?.payload ?? {})]
    );
    return { status: "DLQ", attempts };
  }
  return { status: "FAILED", attempts };
}
