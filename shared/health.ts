import {
  APP_DB_VERSION,
  APP_SCHEMA_VERSION,
  APP_SERVICE_NAME,
  APP_VERSION,
} from "./appMeta.ts";

export interface HealthServiceStatuses {
  geminiAI: "connected" | "demo_fallback";
  database: "demo_local" | "configured";
  maps: "demo_map" | "configured";
  payments: "demo_simulated" | "configured";
  email: "not_configured" | "configured";
  sms: "not_configured" | "configured";
  automation: "demo_local" | "configured";
  erp: "demo_adapter" | "configured";
}

export interface HealthPayload {
  success: true;
  data: {
    status: "ok";
    mode: "demo";
    service: string;
    version: string;
    schemaVersion: string;
    dbVersion: number;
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
 * Shared health contract for Express dev/preview server and Vercel Serverless Function.
 * Deliberately exposes zero secrets, env var names, API keys, or sensitive host details.
 */
export function buildHealthPayload(options?: {
  hasGeminiKey?: boolean;
}): HealthPayload {
  const hasGeminiKey = Boolean(options?.hasGeminiKey);
  return {
    success: true,
    data: {
      status: "ok",
      mode: "demo",
      service: APP_SERVICE_NAME,
      version: APP_VERSION,
      schemaVersion: APP_SCHEMA_VERSION,
      dbVersion: APP_DB_VERSION,
      timestamp: new Date().toISOString(),
      services: {
        geminiAI: hasGeminiKey ? "connected" : "demo_fallback",
        database: "demo_local",
        maps: "demo_map",
        payments: "demo_simulated",
        email: "not_configured",
        sms: "not_configured",
        automation: "demo_local",
        erp: "demo_adapter",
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
