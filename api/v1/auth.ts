import { applyApiHeaders } from "../../shared/cloudCore.ts";
import { handleAuthSessionV2 } from "../../shared/cloudHandlersV2.ts";

interface ApiReq { method?: string; headers?: Record<string, string | string[] | undefined>; }
interface ApiRes { setHeader: (n: string, v: string) => void; status: (c: number) => { json: (b: unknown) => void }; }

export default async function handler(req: ApiReq, res: ApiRes) {
  const result = await handleAuthSessionV2({
    authHeader: req.headers?.authorization,
    requestedOrgId: typeof req.headers?.["x-organization-id"] === "string" ? req.headers["x-organization-id"] : null,
  });
  applyApiHeaders(res, result.requestId);
  res.status(result.status).json(result.body);
}
