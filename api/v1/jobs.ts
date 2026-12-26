import { applyApiHeaders, errorResponse } from "../../shared/cloudCore.ts";
import { handleJobsCronV2 } from "../../shared/cloudHandlersV2.ts";

interface ApiReq { method?: string; headers?: Record<string, string | string[] | undefined>; }
interface ApiRes { setHeader: (n: string, v: string) => void; status: (c: number) => { json: (b: unknown) => void }; }

export default async function handler(req: ApiReq, res: ApiRes) {
  if (req.method !== "POST") {
    applyApiHeaders(res);
    res.status(405).json(errorResponse("METHOD_NOT_ALLOWED", "Chỉ hỗ trợ POST."));
    return;
  }
  const result = await handleJobsCronV2({ authHeader: req.headers?.authorization });
  applyApiHeaders(res, result.requestId);
  res.status(result.status).json(result.body);
}
