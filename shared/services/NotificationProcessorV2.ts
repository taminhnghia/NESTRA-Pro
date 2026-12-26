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

export type EmailTemplateCode =
  | "EMAIL_VERIFY"
  | "PASSWORD_RESET"
  | "INVOICE_ISSUED"
  | "PAYMENT_CONFIRMED"
  | "MAINTENANCE_UPDATE"
  | "OPS_ALERT";

function escapeHtmlSafe(raw: unknown): string {
  return String(raw ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeActionUrl(raw?: unknown): string {
  const value = String(raw ?? "").trim();
  if (!value) return "#";
  try {
    const parsed = new URL(value);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return escapeHtmlSafe(parsed.toString());
    }
  } catch {
    // Reject non-URL schemes (e.g. javascript:)
  }
  return "#";
}

export interface RenderedEmailTemplate {
  code: EmailTemplateCode;
  language: "vi" | "en";
  subject: string;
  text: string;
  html: string;
  smtpConfigured: boolean;
}

/**
 * Renders safe, bilingual VI/EN email notifications with strict HTML escaping.
 * Never auto-enables paid SMTP; surfaces honest `smtpConfigured` flag.
 */
export function renderEmailTemplate(
  code: EmailTemplateCode,
  language: "vi" | "en",
  vars: Record<string, unknown> = {}
): RenderedEmailTemplate {
  const isEn = language === "en";
  const name = escapeHtmlSafe(vars.name || (isEn ? "there" : "bạn"));
  const ref = escapeHtmlSafe(vars.reference || "");
  const amount = escapeHtmlSafe(vars.amount || "0 đ");
  const actionUrl = safeActionUrl(vars.actionUrl);
  const smtpConfigured = Boolean(
    process.env.EMAIL_PROVIDER_API_KEY?.trim() || (process.env.SMTP_HOST?.trim() && process.env.SMTP_USER?.trim())
  );

  const specs: Record<EmailTemplateCode, { subject: string; bodyText: string; ctaLabel: string }> = {
    EMAIL_VERIFY: {
      subject: isEn ? "Verify your NESTRA Pro email" : "Xác minh email tài khoản NESTRA Pro",
      bodyText: isEn
        ? `Hello ${name}, please confirm your email address to activate your NESTRA Pro workspace.`
        : `Xin chào ${name}, vui lòng xác nhận địa chỉ email để kích hoạt không gian làm việc NESTRA Pro.`,
      ctaLabel: isEn ? "Verify Email" : "Xác minh email",
    },
    PASSWORD_RESET: {
      subject: isEn ? "Reset your NESTRA Pro password" : "Khôi phục mật khẩu NESTRA Pro",
      bodyText: isEn
        ? `Hello ${name}, we received a password reset request for your account. Ignore this message if you did not ask for it.`
        : `Xin chào ${name}, chúng tôi nhận được yêu cầu đặt lại mật khẩu. Nếu bạn không thực hiện, vui lòng bỏ qua email này.`,
      ctaLabel: isEn ? "Reset Password" : "Đặt lại mật khẩu",
    },
    INVOICE_ISSUED: {
      subject: isEn ? `New invoice ${ref} issued` : `Hóa đơn mới ${ref} đã phát hành`,
      bodyText: isEn
        ? `Hello ${name}, invoice ${ref} totaling ${amount} has been issued. Check your tenant portal for details.`
        : `Xin chào ${name}, hóa đơn ${ref} tổng cộng ${amount} đã được phát hành. Vui lòng kiểm tra chi tiết trên cổng cư dân.`,
      ctaLabel: isEn ? "View Invoice" : "Xem hóa đơn",
    },
    PAYMENT_CONFIRMED: {
      subject: isEn ? `Payment confirmed for ${ref}` : `Xác nhận thanh toán ${ref}`,
      bodyText: isEn
        ? `Hello ${name}, we received your verified payment of ${amount} for ${ref}.`
        : `Xin chào ${name}, hệ thống đã ghi nhận khoản thanh toán ${amount} đã đối soát cho ${ref}.`,
      ctaLabel: isEn ? "View Receipt" : "Xem biên nhận",
    },
    MAINTENANCE_UPDATE: {
      subject: isEn ? `Maintenance update ${ref}` : `Cập nhật bảo trì ${ref}`,
      bodyText: isEn
        ? `Hello ${name}, ticket ${ref} has been updated. Review the latest progress in NESTRA Pro.`
        : `Xin chào ${name}, yêu cầu bảo trì ${ref} vừa được cập nhật tiến độ trên NESTRA Pro.`,
      ctaLabel: isEn ? "Track Request" : "Theo dõi yêu cầu",
    },
    OPS_ALERT: {
      subject: isEn ? `[NESTRA Pro Alert] ${ref}` : `[Cảnh báo NESTRA Pro] ${ref}`,
      bodyText: isEn
        ? `Operational alert recorded: ${ref}. Please review in the Admin Portal.`
        : `Cảnh báo vận hành được ghi nhận: ${ref}. Vui lòng kiểm tra trong Cổng Quản trị.`,
      ctaLabel: isEn ? "Open Admin Portal" : "Mở Cổng Quản trị",
    },
  };

  const spec = specs[code];
  const html = `<!doctype html><html lang="${language}"><body style="font-family:system-ui,-apple-system,sans-serif;color:#102A43;background:#F5F7FA;padding:24px"><div style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #E2E8F0;border-radius:12px;padding:24px"><p style="font-weight:700;font-size:16px;margin:0 0 12px">NESTRA Pro</p><p style="font-size:14px;line-height:1.5;margin:0 0 16px">${spec.bodyText}</p><a href="${actionUrl}" style="display:inline-block;padding:10px 16px;background:#102A43;color:#ffffff;text-decoration:none;border-radius:8px;font-size:13px;font-weight:600">${spec.ctaLabel}</a></div></body></html>`;

  return {
    code,
    language,
    subject: spec.subject,
    text: spec.bodyText.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'"),
    html,
    smtpConfigured,
  };
}

