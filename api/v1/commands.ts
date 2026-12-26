import { applyApiHeaders, errorResponse } from "../../shared/cloudCore.ts";
import { handleCommandV2 } from "../../shared/cloudHandlersV2.ts";

interface VercelReq {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface VercelRes {
  setHeader(name: string, value: string): void;
  status(code: number): { json(payload: unknown): void };
}

/**
 * 12th Vercel Serverless Function (within Hobby 12-function limit).
 * Dispatches explicit Transaction Engine V4 & PayOS lifecycle commands.
 */
export default async function handler(req: VercelReq, res: VercelRes) {
  if (req.method !== "POST") {
    applyApiHeaders(res);
    res.status(405).json(errorResponse("METHOD_NOT_ALLOWED", "Chỉ hỗ trợ phương thức POST."));
    return;
  }
  const result = await handleCommandV2({
    authHeader: req.headers.authorization,
    requestedOrgId:
      typeof req.headers["x-organization-id"] === "string"
        ? req.headers["x-organization-id"]
        : null,
    body: req.body,
    sourceIp:
      typeof req.headers["x-forwarded-for"] === "string"
        ? req.headers["x-forwarded-for"]
        : "",
  });
  applyApiHeaders(res, result.requestId);
  res.status(result.status).json(result.body);
}
