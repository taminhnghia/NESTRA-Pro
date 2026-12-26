import { applyApiHeaders, errorResponse } from "../../../shared/cloudCore.ts";
import { handleConnectEventIngestion } from "../../../shared/cloudHandlers.ts";

/**
 * Vercel Serverless Function: POST /api/v1/connect/events
 * Signed service-to-service event ingestion contract for NESTRA Connect V2.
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
  const rawBody = typeof req.body === "string" ? req.body : JSON.stringify(req.body ?? {});
  let parsedBody: unknown = req.body;
  if (typeof req.body === "string") {
    try {
      parsedBody = JSON.parse(req.body || "{}");
    } catch {
      applyApiHeaders(res);
      res.status(400).json(errorResponse("INVALID_JSON", "Payload JSON không hợp lệ.") as unknown as Record<string, unknown>);
      return;
    }
  }
  const forwarded = req.headers?.["x-forwarded-for"];
  const clientIp = Array.isArray(forwarded) ? forwarded[0] : String(forwarded || "").split(",")[0].trim();
  const result = handleConnectEventIngestion({
    rawBody,
    body: parsedBody,
    signatureHeader: req.headers?.["x-nestra-signature"],
    timestampHeader: req.headers?.["x-nestra-timestamp"],
    clientIp,
  });
  applyApiHeaders(res, result.requestId);
  res.status(result.status).json(result.body);
}
