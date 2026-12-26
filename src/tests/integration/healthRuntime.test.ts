import { describe, expect, it } from "vitest";
import {
  APP_DATA_VERSION,
  APP_DB_VERSION,
  APP_SCHEMA_VERSION,
  APP_SERVICE_NAME,
  APP_VERSION,
} from "@/shared/appMeta";
import {
  HEALTH_HEADERS,
  buildApiNotFoundPayload,
  buildHealthPayload,
} from "@/shared/health";
import { DATA_VERSION, SCHEMA_VERSION } from "@/src/repositories/indexeddb/IndexedDBRepository";

describe("Shared Health Contract & Version Parity (MEGA 09 / SMP 11)", () => {
  it("keeps IndexedDBRepository version constants synced with shared/appMeta.ts", () => {
    expect(SCHEMA_VERSION).toBe(APP_SCHEMA_VERSION);
    expect(DATA_VERSION).toBe(APP_DATA_VERSION);
    expect(APP_VERSION).toBe("2.2.0");
    expect(APP_DB_VERSION).toBe(4);
  });

  it("sets strict JSON and no-store cache headers", () => {
    expect(HEALTH_HEADERS["Content-Type"]).toBe("application/json; charset=utf-8");
    expect(HEALTH_HEADERS["Cache-Control"]).toBe("no-store");
  });

  it("returns exact shared health payload without secrets", () => {
    const payload = buildHealthPayload({ hasGeminiKey: false });
    expect(payload.success).toBe(true);
    expect(payload.error).toBeNull();
    expect(payload.data.status).toBe("ok");
    expect(payload.data.mode).toBe("demo");
    expect(payload.data.service).toBe(APP_SERVICE_NAME);
    expect(payload.data.version).toBe(APP_VERSION);
    expect(payload.data.release).toBe("V2.2-RC1");
    expect(payload.data.cloudCoreVersion).toBe("1.0.0");
    expect(payload.data.transactionEngine).toBe("V3.4");
    expect(payload.data.transactionDomains).toBe(41);
    expect(payload.data.mapEngine).toBe("Smart Map V3.1");
    expect(payload.data.schemaVersion).toBe(APP_SCHEMA_VERSION);
    expect(payload.data.dbVersion).toBe(APP_DB_VERSION);
    expect(Number.isNaN(Date.parse(payload.data.timestamp))).toBe(false);
    expect(payload.data.services.geminiAI).toBe("demo_fallback");
    expect(payload.data.services.connect).toBe("mock_only");

    const serialized = JSON.stringify(payload);
    expect(serialized).not.toMatch(/GEMINI_API_KEY|SUPABASE_URL|PAYOS_CHECKSUM_KEY|SECRET|PASSWORD/i);
  });

  it("builds structured JSON 404 payload for unknown API routes", () => {
    const err = buildApiNotFoundPayload("/api/does-not-exist");
    expect(err.success).toBe(false);
    expect(err.data).toBeNull();
    expect(err.error.code).toBe("NOT_FOUND");
    expect(err.error.message).toContain("/api/does-not-exist");
  });
});
