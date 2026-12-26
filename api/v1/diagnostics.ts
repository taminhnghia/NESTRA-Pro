import { applyApiHeaders } from "../../shared/cloudCore.ts";
import { handleDiagnosticsRequest } from "../../shared/cloudHandlers.ts";

/**
 * Vercel Serverless Function: GET /api/v1/diagnostics
 * Admin-authenticated detailed configuration check (fails closed without valid bearer token).
 */
export default function handler(
  req: { method?: string; headers?: Record<string, string | string[] | undefined> },
  res: {
    setHeader: (name: string, value: string) => void;
    status: (code: number) => { json: (body: Record<string, unknown>) => void };
  }
) {
  const result = handleDiagnosticsRequest(req.headers?.authorization);
  applyApiHeaders(res, result.requestId);
  res.status(result.status).json(result.body);
}
