import { applyHealthHeaders, buildHealthPayload } from "../shared/health.ts";

function isEnvConfigured(name: string, placeholder?: string): boolean {
  const val = process.env[name]?.trim() || "";
  if (!val) return false;
  if (placeholder && val === placeholder) return false;
  return val.length >= 6;
}

/**
 * Vercel Serverless Function for GET /api/health.
 * Shares exact response contract and headers with server.ts.
 * Exposes zero secrets or environment variable names.
 */
export default function handler(
  _req: unknown,
  res: {
    setHeader: (name: string, value: string) => void;
    status: (code: number) => { json: (body: Record<string, unknown>) => void };
  }
) {
  applyHealthHeaders(res);
  res.status(200).json(
    buildHealthPayload({
      hasGeminiKey: isEnvConfigured("GEMINI_API_KEY", "MY_GEMINI_API_KEY"),
      hasDatabaseConfig: isEnvConfigured("SUPABASE_URL"),
      hasMapTileUrl: isEnvConfigured("MAP_TILE_URL"),
      hasPaymentConfig: isEnvConfigured("PAYOS_CHECKSUM_KEY") || isEnvConfigured("PAYMENT_GATEWAY_WEBHOOK_SECRET"),
      hasEmailConfig: isEnvConfigured("EMAIL_PROVIDER_API_KEY"),
      hasSmsConfig: isEnvConfigured("SMS_PROVIDER_API_KEY"),
      hasAutomationConfig: isEnvConfigured("N8N_WEBHOOK_URL"),
      hasErpConfig: isEnvConfigured("NEXO_ERP_BASE_URL"),
    }) as unknown as Record<string, unknown>
  );
}
