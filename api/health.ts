/**
 * Vercel Serverless Function for GET /api/health.
 * Matches server.ts JSON contract so Vercel returns clean JSON instead of 404/HTML fallback.
 */
export default function handler(
  _req: unknown,
  res: {
    setHeader: (name: string, value: string) => void;
    status: (code: number) => { json: (body: Record<string, unknown>) => void };
  }
) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.status(200).json({
    success: true,
    data: {
      status: "ok",
      mode: "demo",
      service: "NESTRA Pro",
      version: "2.0.0",
      schemaVersion: "3.0.0",
      dbVersion: 4,
      timestamp: new Date().toISOString(),
    },
  });
}
