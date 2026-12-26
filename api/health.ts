import { applyHealthHeaders, buildHealthPayload } from "../shared/health.ts";
import { isEnvConfigured, resolveRuntimeMode } from "../shared/cloudCore.ts";

/**
 * Vercel Serverless Function for GET /api/health.
 * Shares exact minimal public response contract and headers with server.ts.
 * Exposes ZERO secrets or environment variable names.
 */
export default function handler(
  _req: unknown,
  res: {
    setHeader: (name: string, value: string) => void;
    status: (code: number) => { json: (body: Record<string, unknown>) => void };
  }
) {
  applyHealthHeaders(res);
  const mode = resolveRuntimeMode(process.env.APP_RUNTIME_MODE || process.env.VITE_APP_MODE).toLowerCase() as
    | "demo"
    | "staging"
    | "production";

  res.status(200).json(
    buildHealthPayload({
      runtimeMode: mode,
      hasGeminiKey: isEnvConfigured("GEMINI_API_KEY", "MY_GEMINI_API_KEY"),
      hasDatabaseConfig: isEnvConfigured("SUPABASE_URL"),
      hasMapTileUrl: isEnvConfigured("MAP_TILE_URL"),
      hasPaymentConfig: isEnvConfigured("PAYOS_CHECKSUM_KEY") || isEnvConfigured("PAYMENT_GATEWAY_WEBHOOK_SECRET"),
      hasEmailConfig: isEnvConfigured("EMAIL_PROVIDER_API_KEY"),
      hasSmsConfig: isEnvConfigured("SMS_PROVIDER_API_KEY"),
      hasAutomationConfig: isEnvConfigured("N8N_WEBHOOK_URL"),
      hasErpConfig: isEnvConfigured("NEXO_ERP_BASE_URL"),
      hasConnectConfig: isEnvConfigured("NESTRA_CONNECT_BASE_URL") && isEnvConfigured("NESTRA_CONNECT_WEBHOOK_SECRET"),
    }) as unknown as Record<string, unknown>
  );
}
