import { applyHealthHeaders, buildHealthPayload } from "../shared/health.ts";

/**
 * Vercel Serverless Function for GET /api/health.
 * Shares exact response contract and headers with server.ts.
 */
export default function handler(
  _req: unknown,
  res: {
    setHeader: (name: string, value: string) => void;
    status: (code: number) => { json: (body: Record<string, unknown>) => void };
  }
) {
  applyHealthHeaders(res);
  res.status(200).json(buildHealthPayload({ hasGeminiKey: false }) as unknown as Record<string, unknown>);
}
