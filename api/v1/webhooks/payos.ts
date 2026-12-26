import { applyApiHeaders, errorResponse } from "../../../shared/cloudCore.ts";
import { handlePayOSWebhook } from "../../../shared/cloudHandlers.ts";

/**
 * Vercel Serverless Function: POST /api/v1/webhooks/payos
 * Verifies official PayOS sorted-key HMAC-SHA256 signature, currency, amount, and idempotency.
 */
export default function handler(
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
  const result = handlePayOSWebhook({ body: req.body, clientIp });
  applyApiHeaders(res, result.requestId);
  res.status(result.status).json(result.body);
}
