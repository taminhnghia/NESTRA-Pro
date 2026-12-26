import { applyApiHeaders, errorResponse } from "../../../shared/cloudCore.ts";
import { handleStorageUploadValidation } from "../../../shared/cloudHandlers.ts";

/**
 * Vercel Serverless Function: POST /api/v1/storage/validate-upload
 * Enforces MIME allowlist, size limit, path traversal rejection, and private/public bucket policy.
 */
export default function handler(
  req: { method?: string; body?: unknown },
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
  const result = handleStorageUploadValidation(req.body);
  applyApiHeaders(res, result.requestId);
  res.status(result.status).json(result.body);
}
