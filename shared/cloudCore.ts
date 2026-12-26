import crypto from "node:crypto";
import { z } from "zod";
import { APP_CLOUD_CORE_VERSION, APP_RELEASE_LABEL, APP_VERSION } from "./appMeta.ts";

/**
 * NESTRA CLOUD CORE (SMP 12 — V2.2-RC1)
 * Runtime-agnostic, Vercel-serverless-safe shared backend utilities.
 * Zero dependency on Express so both `server.ts` and `api/*.ts` share exact contracts.
 */

export type RuntimeMode = "DEMO" | "STAGING" | "PRODUCTION";

export interface ApiEnvelope<T> {
  success: boolean;
  requestId: string;
  timestamp: string;
  version: string;
  release: string;
  cloudCoreVersion: string;
  data: T | null;
  error: { code: string; message: string; details?: Record<string, unknown> } | null;
}

export function generateRequestId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `req-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
  }
}

export function resolveRuntimeMode(raw?: string | null): RuntimeMode {
  const normalized = String(raw || "").trim().toUpperCase();
  if (normalized === "PRODUCTION" || normalized === "PRODUCTION_STRICT") return "PRODUCTION";
  if (normalized === "STAGING") return "STAGING";
  return "DEMO";
}

export function okResponse<T>(data: T, requestId = generateRequestId()): ApiEnvelope<T> {
  return {
    success: true,
    requestId,
    timestamp: new Date().toISOString(),
    version: APP_VERSION,
    release: APP_RELEASE_LABEL,
    cloudCoreVersion: APP_CLOUD_CORE_VERSION,
    data,
    error: null,
  };
}

export function errorResponse(
  code: string,
  message: string,
  requestId = generateRequestId(),
  details?: Record<string, unknown>
): ApiEnvelope<null> {
  return {
    success: false,
    requestId,
    timestamp: new Date().toISOString(),
    version: APP_VERSION,
    release: APP_RELEASE_LABEL,
    cloudCoreVersion: APP_CLOUD_CORE_VERSION,
    data: null,
    error: details ? { code, message, details } : { code, message },
  };
}

export function isEnvConfigured(name: string, placeholder?: string): boolean {
  const val = process.env[name]?.trim() || "";
  if (!val) return false;
  if (placeholder && val === placeholder) return false;
  return val.length >= 6;
}

// =========================================================================
// Security Headers (aligned between Express server.ts and Vercel serverless)
// =========================================================================

export const API_SECURITY_HEADERS: Readonly<Record<string, string>> = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-XSS-Protection": "0",
};

export function applyApiHeaders(
  res: { setHeader: (name: string, value: string) => void },
  requestId?: string
): void {
  for (const [k, v] of Object.entries(API_SECURITY_HEADERS)) {
    res.setHeader(k, v);
  }
  if (requestId) {
    res.setHeader("X-Request-Id", requestId);
  }
}

// =========================================================================
// Sensitive Data Redaction
// =========================================================================

const SENSITIVE_KEY_PATTERN = /(secret|password|token|api[_-]?key|checksum|authorization|cookie|service[_-]?role|private[_-]?key|biometric|cccd|id[_-]?card)/i;

export function redactSensitiveFields<T>(input: T): T {
  if (input === null || input === undefined) return input;
  if (Array.isArray(input)) {
    return input.map((item) => redactSensitiveFields(item)) as unknown as T;
  }
  if (typeof input === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(k)) {
        out[k] = "[REDACTED]";
      } else {
        out[k] = redactSensitiveFields(v);
      }
    }
    return out as T;
  }
  return input;
}

// =========================================================================
// Timing-Safe HMAC-SHA256 Signing & PayOS Official Webhook Verification
// =========================================================================

export function timingSafeHexEqual(expectedHex: string, actualHex: string): boolean {
  const a = Buffer.from(String(expectedHex || "").trim().toLowerCase(), "utf8");
  const b = Buffer.from(String(actualHex || "").trim().toLowerCase(), "utf8");
  if (a.length === 0 || a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Computes canonical sorted key=value&... HMAC-SHA256 signature matching PayOS webhook spec.
 */
export function computePayOSSignature(data: Record<string, unknown>, checksumKey: string): string {
  const sortedKeys = Object.keys(data).sort();
  const query = sortedKeys
    .map((key) => {
      const val = data[key];
      const strVal =
        val === null || val === undefined || val === "null" || val === "undefined"
          ? ""
          : typeof val === "object"
            ? JSON.stringify(val)
            : String(val);
      return `${key}=${strVal}`;
    })
    .join("&");
  return crypto.createHmac("sha256", checksumKey).update(query).digest("hex");
}

export function verifyPayOSWebhookSignature(
  data: Record<string, unknown>,
  providedSignature: string,
  checksumKey: string
): boolean {
  if (!checksumKey || !providedSignature) return false;
  const expected = computePayOSSignature(data, checksumKey);
  return timingSafeHexEqual(expected, providedSignature);
}

/**
 * Signs service-to-service event payloads (NESTRA Connect V2, NEXO ERP, n8n).
 * Includes unix-seconds timestamp header to prevent replay attacks.
 */
export function signServicePayload(
  rawBody: string,
  timestampSeconds: number,
  secret: string
): string {
  const signingString = `${timestampSeconds}.${rawBody}`;
  return crypto.createHmac("sha256", secret).update(signingString).digest("hex");
}

export function verifyServiceSignature(input: {
  rawBody: string;
  timestampSeconds: number;
  signature: string;
  secret: string;
  nowSeconds?: number;
  maxSkewSeconds?: number;
}): { ok: boolean; reason?: "MISSING_CREDENTIALS" | "TIMESTAMP_EXPIRED" | "INVALID_SIGNATURE" } {
  if (!input.secret || !input.signature || !Number.isFinite(input.timestampSeconds)) {
    return { ok: false, reason: "MISSING_CREDENTIALS" };
  }
  const now = input.nowSeconds ?? Math.floor(Date.now() / 1000);
  const maxSkew = input.maxSkewSeconds ?? 300;
  if (Math.abs(now - input.timestampSeconds) > maxSkew) {
    return { ok: false, reason: "TIMESTAMP_EXPIRED" };
  }
  const expected = signServicePayload(input.rawBody, input.timestampSeconds, input.secret);
  if (!timingSafeHexEqual(expected, input.signature)) {
    return { ok: false, reason: "INVALID_SIGNATURE" };
  }
  return { ok: true };
}

// =========================================================================
// SSRF-Safe Outbound URL Validator
// =========================================================================

const PRIVATE_IP_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^0\.0\.0\.0$/,
  /^169\.254\./,
  /^10\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^192\.168\./,
  /^\[?::1\]?$/,
  /^\[?fc00:/i,
  /^\[?fe80:/i,
  /\.local$/i,
  /\.internal$/i,
];

export function validateExternalHttpsUrl(
  rawUrl: string,
  options?: { allowHttpInDev?: boolean; allowedHosts?: string[] }
): { ok: boolean; reason?: string; parsedHost?: string } {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { ok: false, reason: "INVALID_URL" };
  }

  const isHttps = parsed.protocol === "https:";
  const isHttpAllowed = Boolean(options?.allowHttpInDev) && parsed.protocol === "http:";
  if (!isHttps && !isHttpAllowed) {
    return { ok: false, reason: "DISALLOWED_PROTOCOL" };
  }

  const host = parsed.hostname.toLowerCase();
  if (PRIVATE_IP_PATTERNS.some((rx) => rx.test(host))) {
    return { ok: false, reason: "BLOCKED_PRIVATE_HOST" };
  }

  if (options?.allowedHosts && options.allowedHosts.length > 0) {
    const allowed = options.allowedHosts.some(
      (h) => host === h.toLowerCase() || host.endsWith(`.${h.toLowerCase()}`)
    );
    if (!allowed) {
      return { ok: false, reason: "HOST_NOT_ALLOWLISTED" };
    }
  }

  return { ok: true, parsedHost: host };
}

// =========================================================================
// Bounded Sliding-Window Rate Limiter (Serverless warm-instance safe)
// =========================================================================

export class SlidingWindowRateLimiter {
  private readonly hits = new Map<string, number[]>();

  constructor(
    private readonly maxRequests: number,
    private readonly windowMs: number,
    private readonly maxKeys = 2000
  ) {}

  check(key: string, nowMs = Date.now()): { allowed: boolean; remaining: number; resetAtMs: number } {
    const cutoff = nowMs - this.windowMs;
    if (this.hits.size > this.maxKeys) {
      // Opportunistic eviction of oldest entries
      for (const [k, list] of this.hits.entries()) {
        const active = list.filter((t) => t > cutoff);
        if (active.length === 0) this.hits.delete(k);
        else this.hits.set(k, active);
        if (this.hits.size <= this.maxKeys * 0.8) break;
      }
    }

    const recent = (this.hits.get(key) || []).filter((t) => t > cutoff);
    if (recent.length >= this.maxRequests) {
      return {
        allowed: false,
        remaining: 0,
        resetAtMs: recent[0] + this.windowMs,
      };
    }
    recent.push(nowMs);
    this.hits.set(key, recent);
    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - recent.length),
      resetAtMs: recent[0] + this.windowMs,
    };
  }
}

// =========================================================================
// Server-Side Bearer Token & Admin Diagnostics Auth Guard
// =========================================================================

export function extractBearerToken(authHeader?: string | string[] | null): string | null {
  const raw = Array.isArray(authHeader) ? authHeader[0] : authHeader;
  if (!raw || typeof raw !== "string") return null;
  const match = raw.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}

export function verifyAdminDiagnosticsAuth(authHeader?: string | string[] | null): {
  authorized: boolean;
  reason?: "AUTH_NOT_CONFIGURED" | "MISSING_TOKEN" | "INVALID_TOKEN";
} {
  const configuredToken = process.env.NESTRA_ADMIN_DIAGNOSTICS_TOKEN?.trim() || "";
  if (!configuredToken || configuredToken.length < 16) {
    return { authorized: false, reason: "AUTH_NOT_CONFIGURED" };
  }
  const presented = extractBearerToken(authHeader);
  if (!presented) {
    return { authorized: false, reason: "MISSING_TOKEN" };
  }
  if (!timingSafeHexEqual(configuredToken, presented)) {
    return { authorized: false, reason: "INVALID_TOKEN" };
  }
  return { authorized: true };
}

// =========================================================================
// Zod Validation Schemas (Shared by Vercel serverless & Express server)
// =========================================================================

export const PayOSWebhookEnvelopeSchema = z.object({
  code: z.string().min(1),
  desc: z.string().optional(),
  success: z.boolean().optional(),
  data: z.object({
    orderCode: z.union([z.number().int().positive(), z.string().min(1)]),
    amount: z.number().int().positive(),
    description: z.string().optional(),
    accountNumber: z.string().optional(),
    reference: z.string().min(4),
    transactionDateTime: z.string().optional(),
    currency: z.string().default("VND"),
    paymentLinkId: z.string().optional(),
    code: z.string().optional(),
    desc: z.string().optional(),
  }),
  signature: z.string().min(1),
});

export const NestraConnectEventSchema = z.object({
  schemaVersion: z.literal("3.0.0"),
  eventId: z.string().min(6).max(128),
  idempotencyKey: z.string().min(6).max(200),
  eventType: z.enum([
    "PROPERTY_UPSERTED",
    "ROOM_AVAILABILITY_UPDATED",
    "RENT_PRICE_UPDATED",
    "LISTING_PUBLISHED",
    "LISTING_WITHDRAWN",
    "LEAD_CREATED",
    "VIEWING_BOOKED",
    "RESERVATION_REQUESTED",
    "BROKER_REFERRAL_CREATED",
    "CONTRACT_STATUS_UPDATED",
  ]),
  organizationId: z.string().min(2).max(100),
  entityId: z.string().min(1).max(128),
  occurredAt: z.string().min(10),
  payload: z.record(z.string(), z.unknown()),
});

export const UploadValidationRequestSchema = z.object({
  organizationId: z.string().min(2).max(100),
  category: z.enum([
    "property_image",
    "room_image",
    "contract_document",
    "identity_document",
    "receipt",
    "invoice",
    "maintenance_image",
    "asset_document",
  ]),
  fileName: z.string().min(1).max(180),
  mimeType: z.string().min(3).max(120),
  sizeBytes: z.number().int().positive().max(25 * 1024 * 1024),
});
