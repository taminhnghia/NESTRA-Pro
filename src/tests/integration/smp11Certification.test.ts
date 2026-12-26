import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  APP_MAP_ENGINE,
  APP_RELEASE_LABEL,
  APP_TRANSACTION_DOMAINS,
  APP_TRANSACTION_ENGINE,
  APP_VERSION,
} from "@/shared/appMeta";
import { ALL_TRANSACTION_DOMAINS } from "@/src/services/TransactionPolicyRegistry";
import {
  assertProductionFailClosed,
  buildPayOSIdempotencyKey,
  validatePayOSOrderAmount,
  verifyPayOSWebhookContract,
} from "@/src/services/adapters/ProductionAdapters";
import {
  SERVICE_SETUP_CATALOG,
  resolveServiceSetupStatus,
  sanitizeEnvDisplay,
} from "@/src/services/ServiceSetupRegistry";
import { FutureFoundationService } from "@/src/services/FutureFoundationService";

describe("SMP 11 — Unified Release Candidate V2.1 Certification", () => {
  it("SMP11-01: keeps package.json, shared/appMeta.ts, and TransactionPolicyRegistry in exact parity", () => {
    const pkg = JSON.parse(fs.readFileSync(path.resolve("package.json"), "utf8"));
    expect(pkg.version).toBe(APP_VERSION);
    expect(APP_VERSION).toBe("2.2.0");
    expect(APP_RELEASE_LABEL).toBe("V2.2-RC1");
    expect(APP_TRANSACTION_ENGINE).toBe("V3.4");
    expect(APP_MAP_ENGINE).toBe("Smart Map V3.1");
    expect(ALL_TRANSACTION_DOMAINS.length).toBe(APP_TRANSACTION_DOMAINS);
  });

  it("SMP11-02: enforces PayOS webhook amount, signature, idempotency, and strict-mode fail-closed", () => {
    const seen = new Set<string>(["REF_ALREADY_DONE"]);

    expect(validatePayOSOrderAmount(3_500_000, 3_500_000)).toBe(true);
    expect(validatePayOSOrderAmount(3_500_000, 3_499_999)).toBe(false);
    expect(validatePayOSOrderAmount(-100, -100)).toBe(false);

    expect(buildPayOSIdempotencyKey("org-1", 12345, "REF_ABC")).toBe("payos:org-1:12345:REF_ABC");

    const failClosed = verifyPayOSWebhookContract({
      payload: { orderCode: 100, amount: 500_000, reference: "REF_NEW1", signature: "sig-ok" },
      expectedAmountVnd: 500_000,
      seenReferences: seen,
      hasServerChecksumKey: false,
      isProductionStrict: true,
    });
    expect(failClosed.ok).toBe(false);
    expect(failClosed.code).toBe("PRODUCTION_NOT_CONFIGURED");

    const dup = verifyPayOSWebhookContract({
      payload: { orderCode: 100, amount: 500_000, reference: "REF_ALREADY_DONE", signature: "sig-ok" },
      expectedAmountVnd: 500_000,
      seenReferences: seen,
      hasServerChecksumKey: true,
      isProductionStrict: true,
    });
    expect(dup.ok).toBe(false);
    expect(dup.code).toBe("DUPLICATE_REFERENCE");

    const mismatch = verifyPayOSWebhookContract({
      payload: { orderCode: 100, amount: 400_000, reference: "REF_NEW2", signature: "sig-ok" },
      expectedAmountVnd: 500_000,
      seenReferences: seen,
      hasServerChecksumKey: true,
      isProductionStrict: true,
    });
    expect(mismatch.ok).toBe(false);
    expect(mismatch.code).toBe("AMOUNT_MISMATCH");

    const missingSig = verifyPayOSWebhookContract({
      payload: { orderCode: 100, amount: 500_000, reference: "REF_NEW3", signature: "" },
      expectedAmountVnd: 500_000,
      seenReferences: seen,
      hasServerChecksumKey: true,
      isProductionStrict: true,
    });
    expect(missingSig.ok).toBe(false);
    expect(missingSig.code).toBe("MISSING_SIGNATURE");

    const valid = verifyPayOSWebhookContract({
      payload: { orderCode: 100, amount: 500_000, reference: "REF_NEW4", signature: "hmac-sample" },
      expectedAmountVnd: 500_000,
      seenReferences: seen,
      hasServerChecksumKey: true,
      isProductionStrict: true,
    });
    expect(valid.ok).toBe(true);
    expect(valid.code).toBe("VALID");
  });

  it("SMP11-03: blocks demo account switching and missing DB/Auth in production mode", () => {
    expect(
      assertProductionFailClosed({
        appMode: "demo",
        allowDemoSwitch: true,
        hasDatabaseConfig: false,
        hasServerAuth: false,
      }).ok
    ).toBe(true);

    expect(
      assertProductionFailClosed({
        appMode: "production_strict",
        allowDemoSwitch: true,
        hasDatabaseConfig: true,
        hasServerAuth: true,
      }).ok
    ).toBe(false);

    expect(
      assertProductionFailClosed({
        appMode: "production",
        allowDemoSwitch: false,
        hasDatabaseConfig: false,
        hasServerAuth: true,
      }).ok
    ).toBe(false);

    expect(
      assertProductionFailClosed({
        appMode: "production_strict",
        allowDemoSwitch: false,
        hasDatabaseConfig: true,
        hasServerAuth: true,
      }).ok
    ).toBe(true);
  });

  it("SMP11-04: One-Time Service Setup Center covers all 13 integrations without leaking secrets", () => {
    expect(SERVICE_SETUP_CATALOG.length).toBe(13);
    expect(sanitizeEnvDisplay("")).toBe("NOT_SET");
    expect(sanitizeEnvDisplay("sk-live-very-secret-value")).toBe("CONFIGURED (REDACTED)");

    const payos = SERVICE_SETUP_CATALOG.find((s) => s.id === "payos")!;
    expect(resolveServiceSetupStatus(payos, { payments: "demo_simulated" })).toBe("DEMO_ONLY");
    expect(resolveServiceSetupStatus(payos, { payments: "configured" })).toBe("CONFIGURED");

    for (const entry of SERVICE_SETUP_CATALOG) {
      for (const envVar of entry.requiredEnvVars) {
        expect(envVar).not.toMatch(/^VITE_.*(SECRET|KEY|PASSWORD|SERVICE_ROLE)/i);
      }
    }
  });

  it("SMP11-05: enforces Smart Building humane safety rule (never auto-lock/cut utilities for overdue debt)", () => {
    const blocked = FutureFoundationService.canRevokeAccessGrant("DEBT_OVERDUE");
    expect(blocked.allowed).toBe(false);
    expect(blocked.error).toBeTruthy();
  });

  it("SMP11-06: verifies .env.example keeps private keys unprefixed and non-secret", () => {
    const envExample = fs.readFileSync(path.resolve(".env.example"), "utf8");
    expect(envExample).not.toMatch(/^VITE_.*(SERVICE_ROLE|CHECKSUM|API_KEY|WEBHOOK_SECRET)/m);
    expect(envExample).toContain("PAYOS_CHECKSUM_KEY=");
    expect(envExample).toContain("SUPABASE_SERVICE_ROLE_KEY=");
    expect(envExample).toContain("NESTRA_CONNECT_BASE_URL=");
  });
});
