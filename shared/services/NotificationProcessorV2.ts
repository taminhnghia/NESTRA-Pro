import type { DatabaseClient } from "../db/database.ts";
import { maskRecipientContact } from "../../src/services/NotificationQueueService.ts";

/**
 * NESTRA DURABLE NOTIFICATION ENGINE (SMP 13 — Phase 12).
 * - Replaces demo-only queue with persistent PostgreSQL `notification_outbox` + `background_jobs`.
 * - Respects `notification_preferences`, retries safely, and moves exhausted jobs to `DLQ`.
 * - Serverless-safe: invoked by `/api/v1/jobs` cron endpoint (NO `setInterval` inside handlers).
 */

export async function enqueueNotificationDurable(
  db: DatabaseClient,
  input: {
    organizationId: string;
    recipientUserId?: string | null;
    channel: "EMAIL" | "SMS" | "IN_APP" | "ZALO_OA";
    templateCode: string;
    recipientAddress: string;
    payload: Record<string, unknown>;
    idempotencyKey: string;
  }
): Promise<{ queued: boolean; skippedByPreference: boolean; id?: string }> {
  if (input.recipientUserId) {
    const pref = await db.query<{ enabled: boolean }>(
      `SELECT enabled FROM notification_preferences
       WHERE organization_id = $1 AND user_id = $2 AND channel = $3`,
      [input.organizationId, input.recipientUserId, input.channel]
    );
    if (pref.rows[0]?.enabled === false) {
      return { queued: false, skippedByPreference: true };
    }
  }

  const inserted = await db.query<{ id: string }>(
    `INSERT INTO notification_outbox (organization_id, channel, template_code, recipient_masked, payload, status, idempotency_key)
     VALUES ($1, $2, $3, $4, $5::jsonb, 'PENDING', $6)
     ON CONFLICT (idempotency_key) DO NOTHING
     RETURNING id`,
    [
      input.organizationId,
      input.channel,
      input.templateCode,
      maskRecipientContact(input.recipientAddress),
      JSON.stringify(input.payload),
      input.idempotencyKey,
    ]
  );

  if (inserted.rowCount === 0) {
    return { queued: false, skippedByPreference: false };
  }

  await db.query(
    `INSERT INTO background_jobs (organization_id, job_type, dedupe_key, payload, status)
     VALUES ($1, 'SEND_NOTIFICATION', $2, $3::jsonb, 'PENDING')
     ON CONFLICT (dedupe_key) DO NOTHING`,
    [
      input.organizationId,
      `notif-job:${input.idempotencyKey}`,
      JSON.stringify({ notificationId: inserted.rows[0].id }),
    ]
  );

  return { queued: true, skippedByPreference: false, id: String(inserted.rows[0].id) };
}

export interface DispatchBatchResult {
  claimed: number;
  sent: number;
  failed: number;
  dlq: number;
  providerConfigured: boolean;
}

export async function processNotificationBatch(
  db: DatabaseClient,
  options?: {
    batchSize?: number;
    maxAttempts?: number;
    sender?: (item: {
      id: string;
      channel: string;
      templateCode: string;
      payload: Record<string, unknown>;
    }) => Promise<{ ok: boolean; error?: string }>;
  }
): Promise<DispatchBatchResult> {
  const limit = Math.min(options?.batchSize ?? 20, 100);
  const maxAttempts = options?.maxAttempts ?? 3;
  const emailApiKey = process.env.EMAIL_PROVIDER_API_KEY?.trim() || "";
  const providerConfigured = Boolean(emailApiKey || options?.sender);

  const pending = await db.query<{
    id: string;
    organization_id: string;
    channel: string;
    template_code: string;
    payload: Record<string, unknown>;
    attempts: number;
  }>(
    `SELECT id, organization_id, channel, template_code, payload, attempts
     FROM notification_outbox
     WHERE status IN ('PENDING','FAILED') AND attempts < $1
     ORDER BY created_at ASC
     LIMIT $2`,
    [maxAttempts, limit]
  );

  let sent = 0;
  let failed = 0;
  let dlq = 0;

  for (const row of pending.rows) {
    let outcome: { ok: boolean; error?: string };
    if (options?.sender) {
      outcome = await options.sender({
        id: row.id,
        channel: row.channel,
        templateCode: row.template_code,
        payload: row.payload,
      });
    } else if (row.channel === "IN_APP") {
      // IN_APP notifications deliver directly to durable DB state
      outcome = { ok: true };
    } else if (!providerConfigured) {
      outcome = { ok: false, error: "PROVIDER_NOT_CONFIGURED" };
    } else {
      outcome = { ok: false, error: "EXTERNAL_DISPATCH_ADAPTER_REQUIRED" };
    }

    if (outcome.ok) {
      await db.query(
        `UPDATE notification_outbox SET status = 'SENT', attempts = attempts + 1, updated_at = NOW() WHERE id = $1`,
        [row.id]
      );
      sent += 1;
    } else {
      const nextAttempts = Number(row.attempts) + 1;
      const nextStatus = nextAttempts >= maxAttempts ? "DLQ" : "FAILED";
      await db.query(
        `UPDATE notification_outbox SET status = $1, attempts = $2, updated_at = NOW() WHERE id = $3`,
        [nextStatus, nextAttempts, row.id]
      );
      if (nextStatus === "DLQ") {
        await db.query(
          `INSERT INTO dead_letter_events (source_event_id, organization_id, channel, error_message, payload)
           VALUES ($1, $2, 'NOTIFICATION', $3, $4::jsonb)`,
          [row.id, row.organization_id, outcome.error || "MAX_RETRIES_EXCEEDED", JSON.stringify(row.payload)]
        );
        dlq += 1;
      } else {
        failed += 1;
      }
    }
  }

  return { claimed: pending.rows.length, sent, failed, dlq, providerConfigured };
}
