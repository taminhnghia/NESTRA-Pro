import { applyApiHeaders } from "../../shared/cloudCore.ts";
import { handleBusinessResourceV2 } from "../../shared/cloudHandlersV2.ts";

interface ApiReq {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
  body?: unknown;
  headers?: Record<string, string | string[] | undefined>;
}
interface ApiRes { setHeader: (n: string, v: string) => void; status: (c: number) => { json: (b: unknown) => void }; }

export default async function handler(req: ApiReq, res: ApiRes) {
  const resource = String(Array.isArray(req.query?.resource) ? req.query.resource[0] : req.query?.resource || "");
  const result = await handleBusinessResourceV2({
    method: req.method || "GET",
    resource,
    authHeader: req.headers?.authorization,
    requestedOrgId: typeof req.headers?.["x-organization-id"] === "string" ? req.headers["x-organization-id"] : null,
    query: req.query,
    body: req.body,
  });
  applyApiHeaders(res, result.requestId);
  res.status(result.status).json(result.body);
}
