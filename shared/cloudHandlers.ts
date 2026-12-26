import {
  NestraConnectEventSchema,
  PayOSWebhookEnvelopeSchema,
  SlidingWindowRateLimiter,
  UploadValidationRequestSchema,
  errorResponse,
  generateRequestId,
  isEnvConfigured,
  okResponse,
  resolveRuntimeMode,
  verifyAdminDiagnosticsAuth,
  verifyPayOSWebhookSignature,
  verifyServiceSignature,
} from "./cloudCore.ts";
import { validateUploadRequest } from "./storagePolicy.ts";

/**
 * Shared Vercel Serverless & Express handlers (SMP 12 — Cloud Core V1.0).
 * Keeps zero duplicated logic between local Express runtime and Vercel Functions.
 */

const webhookLimiter = new SlidingWindowRateLimiter(120, 60_000);
const connectLimiter = new SlidingWindowRateLimiter(180, 60_000);
const seenPayOSReferences = new Set<string>();
const seenConnectEventIds = new Set<string>();

function boundedRemember(set: Set<string>, value: string, max = 5000): void {
  if (set.size >= max) {
    const first = set.values().next().value;
    if (first) set.delete(first);
  }
  set.add(value);
}

export interface HandlerResult {
  status: number;
  requestId: string;
  body: Record<string, unknown>;
}

export function handleDiagnosticsRequest(authHeader?: string | string[] | null): HandlerResult {
  const requestId = generateRequestId();
  const auth = verifyAdminDiagnosticsAuth(authHeader);
  if (!auth.authorized) {
    const status = auth.reason === "AUTH_NOT_CONFIGURED" ? 503 : 401;
    const message =
      auth.reason === "AUTH_NOT_CONFIGURED"
        ? "Diagnostics endpoint disabled: NESTRA_ADMIN_DIAGNOSTICS_TOKEN not configured."
        : "Unauthorized diagnostics request.";
    return {
      status,
      requestId,
      body: errorResponse(auth.reason || "UNAUTHORIZED", message, requestId) as unknown as Record<string, unknown>,
    };
  }

  const runtimeMode = resolveRuntimeMode(process.env.APP_RUNTIME_MODE || process.env.VITE_APP_MODE);
  return {
    status: 200,
    requestId,
    body: okResponse(
      {
        runtimeMode,
        nodeVersion: process.version,
        envPresence: {
          geminiAI: isEnvConfigured("GEMINI_API_KEY", "MY_GEMINI_API_KEY"),
          supabaseUrl: isEnvConfigured("SUPABASE_URL"),
          supabaseServiceRole: isEnvConfigured("SUPABASE_SERVICE_ROLE_KEY"),
          payosClientId: isEnvConfigured("PAYOS_CLIENT_ID"),
          payosApiKey: isEnvConfigured("PAYOS_API_KEY"),
          payosChecksumKey: isEnvConfigured("PAYOS_CHECKSUM_KEY"),
          emailApi: isEnvConfigured("EMAIL_PROVIDER_API_KEY"),
          smsApi: isEnvConfigured("SMS_PROVIDER_API_KEY"),
          objectStorage: isEnvConfigured("OBJECT_STORAGE_BUCKET"),
          mapTileUrl: isEnvConfigured("MAP_TILE_URL"),
          geocodingUrl: isEnvConfigured("MAP_GEOCODING_URL"),
          routingUrl: isEnvConfigured("MAP_ROUTING_URL"),
          n8nWebhook: isEnvConfigured("N8N_WEBHOOK_URL"),
          nexoErp: isEnvConfigured("NEXO_ERP_BASE_URL"),
          nestraConnect: isEnvConfigured("NESTRA_CONNECT_BASE_URL") && isEnvConfigured("NESTRA_CONNECT_WEBHOOK_SECRET"),
          smartBuildingGateway: isEnvConfigured("SMART_BUILDING_GATEWAY_URL"),
        },
        note: "Boolean presence indicates CONFIGURED only — never CONNECTED or LIVE_VERIFIED without live handshake.",
      },
      requestId
    ) as unknown as Record<string, unknown>,
  };
}

export function handlePayOSWebhook(input: {
  body: unknown;
  clientIp?: string;
}): HandlerResult {
  const requestId = generateRequestId();
  const limit = webhookLimiter.check(`payos:${input.clientIp || "unknown"}`);
  if (!limit.allowed) {
    return {
      status: 429,
      requestId,
      body: errorResponse("RATE_LIMITED", "Too many webhook requests.", requestId) as unknown as Record<string, unknown>,
    };
  }

  const runtimeMode = resolveRuntimeMode(process.env.APP_RUNTIME_MODE || process.env.VITE_APP_MODE);
  const checksumKey = process.env.PAYOS_CHECKSUM_KEY?.trim() || "";

  if (!checksumKey) {
    return {
      status: 503,
      requestId,
      body: errorResponse(
        "PAYMENT_WEBHOOK_NOT_CONFIGURED",
        runtimeMode === "DEMO"
          ? "PayOS webhook chưa cấu hình PAYOS_CHECKSUM_KEY — chỉ dùng mô phỏng cục bộ ở DEMO mode."
          : "Fail-closed: PAYOS_CHECKSUM_KEY chưa được cấu hình.",
        requestId
      ) as unknown as Record<string, unknown>,
    };
  }

  const parsed = PayOSWebhookEnvelopeSchema.safeParse(input.body);
  if (!parsed.success) {
    return {
      status: 400,
      requestId,
      body: errorResponse("INVALID_PAYLOAD", "Payload webhook PayOS không đúng định dạng.", requestId) as unknown as Record<string, unknown>,
    };
  }

  const envelope = parsed.data;
  if (String(envelope.data.currency || "VND").toUpperCase() !== "VND") {
    return {
      status: 400,
      requestId,
      body: errorResponse("UNSUPPORTED_CURRENCY", "Chỉ hỗ trợ tiền tệ VND.", requestId) as unknown as Record<string, unknown>,
    };
  }

  const validSig = verifyPayOSWebhookSignature(
    envelope.data as unknown as Record<string, unknown>,
    envelope.signature,
    checksumKey
  );
  if (!validSig) {
    return {
      status: 401,
      requestId,
      body: errorResponse("INVALID_SIGNATURE", "Chữ ký HMAC webhook PayOS không hợp lệ.", requestId) as unknown as Record<string, unknown>,
    };
  }

  const ref = envelope.data.reference.trim();
  if (seenPayOSReferences.has(ref)) {
    return {
      status: 200,
      requestId,
      body: okResponse({ accepted: true, duplicate: true, reference: ref }, requestId) as unknown as Record<string, unknown>,
    };
  }

  boundedRemember(seenPayOSReferences, ref);
  return {
    status: 200,
    requestId,
    body: okResponse(
      {
        accepted: true,
        duplicate: false,
        orderCode: envelope.data.orderCode,
        amountVnd: envelope.data.amount,
        currency: "VND",
        reference: ref,
        note: "Signature verified. Persist invoice reconciliation inside server-side database transaction.",
      },
      requestId
    ) as unknown as Record<string, unknown>,
  };
}

export function handleConnectEventIngestion(input: {
  rawBody: string;
  body: unknown;
  signatureHeader?: string | string[] | null;
  timestampHeader?: string | string[] | null;
  clientIp?: string;
}): HandlerResult {
  const requestId = generateRequestId();
  const limit = connectLimiter.check(`connect:${input.clientIp || "unknown"}`);
  if (!limit.allowed) {
    return {
      status: 429,
      requestId,
      body: errorResponse("RATE_LIMITED", "Too many NESTRA Connect requests.", requestId) as unknown as Record<string, unknown>,
    };
  }

  const secret = process.env.NESTRA_CONNECT_WEBHOOK_SECRET?.trim() || "";
  if (!secret) {
    return {
      status: 503,
      requestId,
      body: errorResponse(
        "CONNECT_NOT_CONFIGURED",
        "NESTRA_CONNECT_WEBHOOK_SECRET chưa được cấu hình — fail closed.",
        requestId
      ) as unknown as Record<string, unknown>,
    };
  }

  const sig = Array.isArray(input.signatureHeader) ? input.signatureHeader[0] : input.signatureHeader;
  const tsRaw = Array.isArray(input.timestampHeader) ? input.timestampHeader[0] : input.timestampHeader;
  const sigCheck = verifyServiceSignature({
    rawBody: input.rawBody,
    timestampSeconds: Number(tsRaw),
    signature: String(sig || ""),
    secret,
  });

  if (!sigCheck.ok) {
    return {
      status: 401,
      requestId,
      body: errorResponse(sigCheck.reason || "INVALID_SIGNATURE", "Xác thực chữ ký NESTRA Connect thất bại.", requestId) as unknown as Record<string, unknown>,
    };
  }

  const parsed = NestraConnectEventSchema.safeParse(input.body);
  if (!parsed.success) {
    return {
      status: 400,
      requestId,
      body: errorResponse("INVALID_EVENT_DTO", "DTO sự kiện NESTRA Connect không hợp lệ.", requestId) as unknown as Record<string, unknown>,
    };
  }

  const evt = parsed.data;
  if (seenConnectEventIds.has(evt.eventId)) {
    return {
      status: 200,
      requestId,
      body: okResponse({ accepted: true, duplicate: true, eventId: evt.eventId }, requestId) as unknown as Record<string, unknown>,
    };
  }

  boundedRemember(seenConnectEventIds, evt.eventId);
  return {
    status: 202,
    requestId,
    body: okResponse(
      {
        accepted: true,
        duplicate: false,
        eventId: evt.eventId,
        idempotencyKey: evt.idempotencyKey,
        eventType: evt.eventType,
        organizationId: evt.organizationId,
      },
      requestId
    ) as unknown as Record<string, unknown>,
  };
}

export function handleStorageUploadValidation(body: unknown): HandlerResult {
  const requestId = generateRequestId();
  const parsed = UploadValidationRequestSchema.safeParse(body);
  if (!parsed.success) {
    return {
      status: 400,
      requestId,
      body: errorResponse("INVALID_UPLOAD_REQUEST", "Thông tin tệp tải lên không hợp lệ.", requestId) as unknown as Record<string, unknown>,
    };
  }

  const result = validateUploadRequest(parsed.data);
  if (!result.ok) {
    return {
      status: 400,
      requestId,
      body: errorResponse(result.code || "UPLOAD_REJECTED", result.error || "Tệp bị từ chối.", requestId) as unknown as Record<string, unknown>,
    };
  }

  return {
    status: 200,
    requestId,
    body: okResponse(
      {
        allowed: true,
        bucketVisibility: result.visibility,
        sanitizedPath: result.sanitizedPath,
        signedUrlTtlSeconds: result.signedUrlTtlSeconds,
        malwareScanRequired: result.malwareScanRequired,
      },
      requestId
    ) as unknown as Record<string, unknown>,
  };
}
