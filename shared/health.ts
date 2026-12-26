import {
  APP_CLOUD_CORE_VERSION,
  APP_DB_VERSION,
  APP_MAP_ENGINE,
  APP_RELEASE_LABEL,
  APP_SCHEMA_VERSION,
  APP_SERVICE_NAME,
  APP_TRANSACTION_DOMAINS,
  APP_TRANSACTION_ENGINE,
  APP_VERSION,
} from "./appMeta.ts";

export interface HealthServiceStatuses {
  geminiAI: "configured" | "demo_fallback";
  database: "demo_local" | "configured";
  maps: "demo_map" | "configured";
  payments: "demo_simulated" | "configured";
  email: "not_configured" | "configured";
  sms: "not_configured" | "configured";
  automation: "demo_local" | "configured";
  erp: "demo_adapter" | "configured";
  connect: "mock_only" | "configured";
}

export interface HealthPayload {
  success: true;
  data: {
    status: "ok";
    mode: "demo" | "staging" | "production";
    service: string;
    version: string;
    release: string;
    cloudCoreVersion: string;
    schemaVersion: string;
    dbVersion: number;
    transactionEngine: string;
    transactionDomains: number;
    mapEngine: string;
    timestamp: string;
    services: HealthServiceStatuses;
  };
  error: null;
}

export const HEALTH_HEADERS: Readonly<Record<string, string>> = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
};

/**
 * Shared minimal public health contract for Express dev/preview server and Vercel Serverless Function.
 * Deliberately exposes ZERO secrets, env var names, API keys, or sensitive host details.
 * Note: env var presence reports `configured` — NEVER falsely claims `connected` or `live_verified`.
 */
export function buildHealthPayload(options?: {
  runtimeMode?: "demo" | "staging" | "production";
  hasGeminiKey?: boolean;
  hasDatabaseConfig?: boolean;
  hasMapTileUrl?: boolean;
  hasPaymentConfig?: boolean;
  hasEmailConfig?: boolean;
  hasSmsConfig?: boolean;
  hasAutomationConfig?: boolean;
  hasErpConfig?: boolean;
  hasConnectConfig?: boolean;
}): HealthPayload {
  return {
    success: true,
    data: {
      status: "ok",
      mode: options?.runtimeMode || "demo",
      service: APP_SERVICE_NAME,
      version: APP_VERSION,
      release: APP_RELEASE_LABEL,
      cloudCoreVersion: APP_CLOUD_CORE_VERSION,
      schemaVersion: APP_SCHEMA_VERSION,
      dbVersion: APP_DB_VERSION,
      transactionEngine: APP_TRANSACTION_ENGINE,
      transactionDomains: APP_TRANSACTION_DOMAINS,
      mapEngine: APP_MAP_ENGINE,
      timestamp: new Date().toISOString(),
      services: {
        geminiAI: options?.hasGeminiKey ? "configured" : "demo_fallback",
        database: options?.hasDatabaseConfig ? "configured" : "demo_local",
        maps: options?.hasMapTileUrl ? "configured" : "demo_map",
        payments: options?.hasPaymentConfig ? "configured" : "demo_simulated",
        email: options?.hasEmailConfig ? "configured" : "not_configured",
        sms: options?.hasSmsConfig ? "configured" : "not_configured",
        automation: options?.hasAutomationConfig ? "configured" : "demo_local",
        erp: options?.hasErpConfig ? "configured" : "demo_adapter",
        connect: options?.hasConnectConfig ? "configured" : "mock_only",
      },
    },
    error: null,
  };
}

export function applyHealthHeaders(res: {
  setHeader: (name: string, value: string) => void;
}): void {
  for (const [key, value] of Object.entries(HEALTH_HEADERS)) {
    res.setHeader(key, value);
  }
}

export function buildApiNotFoundPayload(requestPath: string) {
  return {
    success: false,
    data: null,
    error: {
      code: "NOT_FOUND",
      message: `API endpoint not found: ${requestPath}`,
    },
  };
}
