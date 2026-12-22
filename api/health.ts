/**
 * Vercel Serverless Function — Safe Health Check Endpoint.
 * Returns non-sensitive runtime/demo status only (zero secrets or stack traces).
 */
export default function handler(
  _req: unknown,
  res: { status: (code: number) => { json: (body: Record<string, unknown>) => void } }
) {
  res.status(200).json({
    ok: true,
    service: "nestra-pro",
    mode: process.env.VITE_APP_MODE || "demo",
    dataProvider: process.env.VITE_DATA_PROVIDER || "indexeddb",
    timezone: "Asia/Ho_Chi_Minh",
    timestamp: new Date().toISOString(),
  });
}
