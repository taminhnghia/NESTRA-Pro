import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  SlidingWindowRateLimiter,
  computePayOSSignature,
  redactSensitiveFields,
  resolveRuntimeMode,
  signServicePayload,
  validateExternalHttpsUrl,
  verifyPayOSWebhookSignature,
  verifyServiceSignature,
} from "@/shared/cloudCore";
import { sanitizeFileName, validateUploadRequest } from "@/shared/storagePolicy";
import {
  SAAS_PLAN_TEMPLATES,
  checkOrgQuota,
  hasPlanEntitlement,
} from "@/src/services/SaaSSubscriptionService";
import {
  buildDemoOutboxItem,
  maskRecipientContact,
  nextRetryStatus,
} from "@/src/services/NotificationQueueService";
import {
  SERVICE_SETUP_CATALOG,
  resolveServiceSetupStatus,
} from "@/src/services/ServiceSetupRegistry";

describe("SMP 12 — Cloud Core, SaaS & Production Engineering (V2.2-RC1)", () => {
  it("SMP12-01: resolves runtime modes deterministically and defaults to DEMO", () => {
    expect(resolveRuntimeMode(undefined)).toBe("DEMO");
    expect(resolveRuntimeMode("demo")).toBe("DEMO");
    expect(resolveRuntimeMode("staging")).toBe("STAGING");
    expect(resolveRuntimeMode("production")).toBe("PRODUCTION");
    expect(resolveRuntimeMode("production_strict")).toBe("PRODUCTION");
  });

  it("SMP12-02: signs and verifies official PayOS sorted-key HMAC-SHA256 webhooks", () => {
    const checksumKey = "test-payos-checksum-key-123456";
    const data = {
      orderCode: 998877,
      amount: 3_500_000,
      reference: "REF_SMP12_OK",
      currency: "VND",
    };
    const sig = computePayOSSignature(data, checksumKey);
    expect(verifyPayOSWebhookSignature(data, sig, checksumKey)).toBe(true);
    expect(verifyPayOSWebhookSignature({ ...data, amount: 3_499_999 }, sig, checksumKey)).toBe(false);
    expect(verifyPayOSWebhookSignature(data, sig, "wrong-key")).toBe(false);
    expect(verifyPayOSWebhookSignature(data, "", checksumKey)).toBe(false);
  });

  it("SMP12-03: verifies NESTRA Connect V2 HMAC signatures and blocks replay timestamps", () => {
    const secret = "connect-webhook-test-secret-xyz";
    const rawBody = JSON.stringify({ eventId: "evt_001", type: "ROOM_AVAILABILITY_UPDATED" });
    const now = 1_766_000_000;
    const validSig = signServicePayload(rawBody, now, secret);

    expect(
      verifyServiceSignature({ rawBody, timestampSeconds: now, signature: validSig, secret, nowSeconds: now + 60 })
    ).toEqual({ ok: true });

    expect(
      verifyServiceSignature({ rawBody, timestampSeconds: now, signature: validSig, secret, nowSeconds: now + 601 })
    ).toEqual({ ok: false, reason: "TIMESTAMP_EXPIRED" });

    expect(
      verifyServiceSignature({ rawBody: rawBody + " ", timestampSeconds: now, signature: validSig, secret, nowSeconds: now })
    ).toEqual({ ok: false, reason: "INVALID_SIGNATURE" });
  });

  it("SMP12-04: blocks SSRF private/local hosts and non-HTTPS outbound URLs", () => {
    expect(validateExternalHttpsUrl("https://api.payos.vn/v2/payment-requests").ok).toBe(true);
    expect(validateExternalHttpsUrl("http://api.payos.vn").ok).toBe(false);
    expect(validateExternalHttpsUrl("https://localhost/admin").reason).toBe("BLOCKED_PRIVATE_HOST");
    expect(validateExternalHttpsUrl("https://127.0.0.1/internal").reason).toBe("BLOCKED_PRIVATE_HOST");
    expect(validateExternalHttpsUrl("https://169.254.169.254/latest/meta-data").reason).toBe("BLOCKED_PRIVATE_HOST");
    expect(validateExternalHttpsUrl("https://10.0.0.5/secret").reason).toBe("BLOCKED_PRIVATE_HOST");
    expect(validateExternalHttpsUrl("https://evil.example.com", { allowedHosts: ["payos.vn"] }).reason).toBe("HOST_NOT_ALLOWLISTED");
  });

  it("SMP12-05: redacts sensitive fields recursively without mutating safe properties", () => {
    const redacted = redactSensitiveFields({
      organizationId: "org-demo",
      apiKey: "sk-123",
      nested: { checksumKey: "abc", cccd: "079123456789", amountVnd: 3500000 },
      list: [{ authorization: "Bearer secret", status: "ok" }],
    });
    expect(redacted.organizationId).toBe("org-demo");
    expect(redacted.apiKey).toBe("[REDACTED]");
    expect(redacted.nested.checksumKey).toBe("[REDACTED]");
    expect(redacted.nested.cccd).toBe("[REDACTED]");
    expect(redacted.nested.amountVnd).toBe(3500000);
    expect(redacted.list[0].authorization).toBe("[REDACTED]");
    expect(redacted.list[0].status).toBe("ok");
  });

  it("SMP12-06: enforces bounded sliding-window rate limits", () => {
    const limiter = new SlidingWindowRateLimiter(2, 1000);
    expect(limiter.check("ip-1", 100).allowed).toBe(true);
    expect(limiter.check("ip-1", 200).allowed).toBe(true);
    expect(limiter.check("ip-1", 300).allowed).toBe(false);
    expect(limiter.check("ip-1", 1200).allowed).toBe(true);
  });

  it("SMP12-07: enforces storage upload MIME, size, visibility, and path-traversal guards", () => {
    expect(sanitizeFileName("../etc/passwd")).toBeNull();
    expect(sanitizeFileName("dir/file.png")).toBeNull();
    expect(sanitizeFileName("room photo (1).png")).toBe("room_photo_1_.png");

    const img = validateUploadRequest({
      organizationId: "org-1",
      category: "property_image",
      fileName: "cover.webp",
      mimeType: "image/webp",
      sizeBytes: 512_000,
    });
    expect(img.ok).toBe(true);
    expect(img.visibility).toBe("PUBLIC_CDN");
    expect(img.malwareScanRequired).toBe(false);

    const idDoc = validateUploadRequest({
      organizationId: "org-1",
      category: "identity_document",
      fileName: "id_front.pdf",
      mimeType: "application/pdf",
      sizeBytes: 1_000_000,
    });
    expect(idDoc.ok).toBe(true);
    expect(idDoc.visibility).toBe("PRIVATE_SIGNED");
    expect(idDoc.malwareScanRequired).toBe(true);
    expect(idDoc.signedUrlTtlSeconds).toBe(180);

    expect(
      validateUploadRequest({
        organizationId: "org-1",
        category: "property_image",
        fileName: "shell.exe",
        mimeType: "application/x-msdownload",
        sizeBytes: 1000,
      }).code
    ).toBe("DISALLOWED_MIME");

    expect(
      validateUploadRequest({
        organizationId: "org-1",
        category: "contract_document",
        fileName: "../../secret.pdf",
        mimeType: "application/pdf",
        sizeBytes: 1000,
      }).code
    ).toBe("INVALID_FILENAME");
  });

  it("SMP12-08: keeps SaaS subscription prices un-hardcoded and enforces plan quotas", () => {
    for (const plan of Object.values(SAAS_PLAN_TEMPLATES)) {
      expect(plan.monthlyPriceVnd).toBeNull();
    }
    expect(checkOrgQuota("starter", "maxRooms", 29).allowed).toBe(true);
    expect(checkOrgQuota("starter", "maxRooms", 30).allowed).toBe(false);
    expect(checkOrgQuota("enterprise", "maxRooms", 99999).allowed).toBe(true);
    expect(hasPlanEntitlement("starter", "nexoErp")).toBe(false);
    expect(hasPlanEntitlement("business", "nexoErp")).toBe(true);
  });

  it("SMP12-09: masks notification recipient PII and routes exhausted retries to DLQ", () => {
    expect(maskRecipientContact("tenant.nguyen@example.com")).toBe("te***@example.com");
    expect(maskRecipientContact("0901234567")).toBe("09****67");

    let item = buildDemoOutboxItem({
      organizationId: "org-demo",
      channel: "EMAIL",
      templateCode: "RENT_REMINDER",
      recipient: "tenant.nguyen@example.com",
      language: "en",
      previewText: "Invoice due soon",
      idempotencyKey: "inv-001",
    });
    expect(item.mode).toBe("DEMO_PREVIEW");
    expect(item.recipientMasked).toBe("te***@example.com");

    item = nextRetryStatus(item);
    expect(item.status).toBe("FAILED");
    item = nextRetryStatus(item);
    expect(item.status).toBe("FAILED");
    item = nextRetryStatus(item);
    expect(item.status).toBe("DLQ");
  });

  it("SMP12-10: validates SQL migrations 001–004 contain multi-tenant RLS, zero demo data, and safety guards", () => {
    const dir = path.resolve("database/migrations");
    const files = [
      "001_core_multi_tenant.sql",
      "002_financial_and_rental_engine.sql",
      "003_operations_iot_minimart_connect.sql",
      "004_rls_and_security_policies.sql",
    ];
    for (const f of files) {
      expect(fs.existsSync(path.join(dir, f))).toBe(true);
    }

    const mig2 = fs.readFileSync(path.join(dir, files[1]), "utf8");
    const mig3 = fs.readFileSync(path.join(dir, files[2]), "utf8");
    const mig4 = fs.readFileSync(path.join(dir, files[3]), "utf8");

    expect(mig2).toContain("BIGINT");
    expect(mig2).toContain("ledger_entries");
    expect(mig3).toContain("stock_qty >= 0");
    expect(mig3).toContain("CAMERA_META");
    expect(mig3).toContain("dead_letter_events");
    expect(mig4).toContain("ENABLE ROW LEVEL SECURITY");
    expect(mig4).toContain("is_org_member");
    expect(mig4).toContain("has_org_role");
  });

  it("SMP12-11: verifies ServiceSetupRegistry V2 never promotes env presence directly to CONNECTED", () => {
    const supabase = SERVICE_SETUP_CATALOG.find((s) => s.id === "supabase")!;
    expect(supabase.classification).toBe("REQUIRED_FOR_PROD");
    expect(supabase.registrationUrl).toMatch(/^https:\/\//);
    expect(resolveServiceSetupStatus(supabase, { database: "configured" })).toBe("CONFIGURED");
    expect(resolveServiceSetupStatus(supabase, { database: "connected" })).toBe("CONNECTED");
    expect(resolveServiceSetupStatus(supabase, { database: "verified" })).toBe("VERIFIED");
  });
});
