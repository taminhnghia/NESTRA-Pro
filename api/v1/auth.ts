import { applyApiHeaders, errorResponse } from "../../shared/cloudCore.ts";
import { handleAuthOnboardV3, handleAuthSessionV2 } from "../../shared/cloudHandlersV2.ts";

interface ApiReq { method?: string; headers?: Record<string, string | string[] | undefined>; body?: unknown; }
interface ApiRes { setHeader: (n: string, v: string) => void; status: (c: number) => { json: (b: unknown) => void }; }

export default async function handler(req: ApiReq, res: ApiRes) {
  const method = (req.method || "GET").toUpperCase();
  if (method === "POST") {
    const forwarded = req.headers?.["x-forwarded-for"];
    const result = await handleAuthOnboardV3({
      authHeader: req.headers?.authorization,
      body: req.body,
      sourceIp: typeof forwarded === "string" ? forwarded.split(",")[0]?.trim() : undefined,
    });
    applyApiHeaders(res, result.requestId);
    res.status(result.status).json(result.body);
    return;
  }
  if (method !== "GET") {
    applyApiHeaders(res);
    res.status(405).json(errorResponse("METHOD_NOT_ALLOWED", "Chỉ hỗ trợ GET và POST."));
    return;
  }
  const result = await handleAuthSessionV2({
    authHeader: req.headers?.authorization,
    requestedOrgId: typeof req.headers?.["x-organization-id"] === "string" ? req.headers["x-organization-id"] : null,
  });
  applyApiHeaders(res, result.requestId);
  res.status(result.status).json(result.body);
}
