import { applyApiHeaders, errorResponse } from "../../../shared/cloudCore.ts";
import { handlePayOSWebhookV2 } from "../../../shared/cloudHandlersV2.ts";

/**
 * Vercel Serverless Function: POST /api/v1/webhooks/payos (Cloud Core V2)
 * Uses durable PostgreSQL webhook_inbox + ACID invoice reconciliation when DATABASE_URL is set.
 */
export default async function handler(
  req: { method?: string; body?: unknown; headers?: Record<string, string | string[] | undefined> },
  res: {
    setHeader: (name: string, value: string) => void;
    status: (code: number) => { json: (body: Record<string, unknown>) => void };
  }
) {
  if (req.method !== "POST") {
    applyApiHeaders(res);
    res.status(405).json(errorResponse("METHOD_NOT_ALLOWED", "Chỉ hỗ trợ POST.") as unknown as Record<string, unknown>);
    return;
  }
  const forwarded = req.headers?.["x-forwarded-for"];
  const clientIp = Array.isArray(forwarded) ? forwarded[0] : String(forwarded || "").split(",")[0].trim();
  const result = await handlePayOSWebhookV2({ body: req.body, clientIp });
  applyApiHeaders(res, result.requestId);
  res.status(result.status).json(result.body);
}
