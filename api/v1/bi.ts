import { applyApiHeaders } from "../../shared/cloudCore.ts";
import { handleBIReportV2 } from "../../shared/cloudHandlersV2.ts";

interface ApiReq { query?: Record<string, string | string[] | undefined>; headers?: Record<string, string | string[] | undefined>; }
interface ApiRes { setHeader: (n: string, v: string) => void; status: (c: number) => { json: (b: unknown) => void }; }

export default async function handler(req: ApiReq, res: ApiRes) {
  const period = typeof req.query?.period === "string" ? req.query.period : null;
  const result = await handleBIReportV2({
    authHeader: req.headers?.authorization,
    requestedOrgId: typeof req.headers?.["x-organization-id"] === "string" ? req.headers["x-organization-id"] : null,
    period,
  });
  applyApiHeaders(res, result.requestId);
  res.status(result.status).json(result.body);
}
