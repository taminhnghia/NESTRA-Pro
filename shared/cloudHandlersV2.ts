import { errorResponse, generateRequestId, okResponse } from "./cloudCore.ts";
import { getProductionDatabaseClient } from "./db/database.ts";
import { resolveServerAuthContext, hasServerRole } from "./auth/jwtAuth.ts";
import { listBusinessResource, createBusinessResource } from "./api/businessResourceRouter.ts";
import { processPayOSWebhookDurable, createPayOSPaymentIntent } from "./services/PayOSPaymentEngine.ts";
import { ingestConnectEventDurable } from "./services/ConnectV3Engine.ts";
import { computePortfolioBI } from "./services/BIReportingEngine.ts";
import { enforceServerOrgQuota, ensureOrgSubscription } from "./services/SaaSServerEngine.ts";
import { processNotificationBatch } from "./services/NotificationProcessorV2.ts";
import { resolvePeriodVN } from "./services/TransactionEngineV4.ts";
import { handleConnectEventIngestion, handlePayOSWebhook, type HandlerResult } from "./cloudHandlers.ts";

/**
 * NESTRA CLOUD CORE V2 — Shared Express & Vercel Serverless Handlers (SMP 13).
 * Uses real PostgreSQL (`DATABASE_URL`) when configured; strictly fails closed in
 * STAGING/PRODUCTION when database or JWT auth is missing (NEVER falls back to demo data).
 */

function dbUnavailable(code: string, message: string, requestId: string): HandlerResult {
  return {
    status: 503,
    requestId,
    body: errorResponse(code, message, requestId) as unknown as Record<string, unknown>,
  };
}

export async function handleAuthSessionV2(input: {
  authHeader?: string | string[] | null;
  requestedOrgId?: string | null;
  sourceIp?: string;
}): Promise<HandlerResult> {
  const requestId = generateRequestId();
  const db = getProductionDatabaseClient();
  if (!db) {
    return dbUnavailable(
      "DATABASE_NOT_CONFIGURED",
      "Chưa cấu hình DATABASE_URL — xác thực production fail closed.",
      requestId
    );
  }
  const auth = await resolveServerAuthContext({
    db,
    authHeader: input.authHeader,
    requestedOrgId: input.requestedOrgId,
    requestId,
    sourceIp: input.sourceIp,
  });
  if (!auth.ok) {
    return {
      status: auth.status,
      requestId,
      body: errorResponse(auth.code, auth.message, requestId) as unknown as Record<string, unknown>,
    };
  }
  return {
    status: 200,
    requestId,
    body: okResponse(auth.ctx, requestId) as unknown as Record<string, unknown>,
  };
}

export async function handleBusinessResourceV2(input: {
  method: string;
  resource: string;
  authHeader?: string | string[] | null;
  requestedOrgId?: string | null;
  query?: Record<string, unknown>;
  body?: unknown;
  sourceIp?: string;
}): Promise<HandlerResult> {
  const requestId = generateRequestId();
  const db = getProductionDatabaseClient();
  if (!db) {
    return dbUnavailable(
      "DATABASE_NOT_CONFIGURED",
      "Chưa cấu hình DATABASE_URL — API nghiệp vụ production không dùng dữ liệu demo cục bộ.",
      requestId
    );
  }
  const auth = await resolveServerAuthContext({
    db,
    authHeader: input.authHeader,
    requestedOrgId: input.requestedOrgId,
    requestId,
    sourceIp: input.sourceIp,
  });
  if (!auth.ok) {
    return {
      status: auth.status,
      requestId,
      body: errorResponse(auth.code, auth.message, requestId) as unknown as Record<string, unknown>,
    };
  }

  try {
    if (input.method === "GET") {
      const res = await listBusinessResource(db, auth.ctx, input.resource, {
        page: Number(input.query?.page) || 1,
        pageSize: Number(input.query?.pageSize) || 20,
        search: typeof input.query?.search === "string" ? input.query.search : undefined,
        sortBy: typeof input.query?.sortBy === "string" ? input.query.sortBy : undefined,
        sortDir: input.query?.sortDir === "asc" ? "asc" : "desc",
      });
      return {
        status: res.status,
        requestId,
        body: (res.ok
          ? okResponse(res.data, requestId)
          : errorResponse(res.code || "ERROR", res.message || "Lỗi truy vấn dữ liệu.", requestId)) as unknown as Record<string, unknown>,
      };
    }
    if (input.method === "POST") {
      const payload = input.body && typeof input.body === "object" ? (input.body as Record<string, unknown>) : {};
      const res = await createBusinessResource(db, auth.ctx, input.resource, payload, requestId);
      return {
        status: res.status,
        requestId,
        body: (res.ok
          ? okResponse(res.data, requestId)
          : errorResponse(res.code || "ERROR", res.message || "Lỗi ghi dữ liệu.", requestId)) as unknown as Record<string, unknown>,
      };
    }
    return {
      status: 405,
      requestId,
      body: errorResponse("METHOD_NOT_ALLOWED", "Chỉ hỗ trợ GET và POST.", requestId) as unknown as Record<string, unknown>,
    };
  } catch (err) {
    return {
      status: 500,
      requestId,
      body: errorResponse("DB_OPERATION_ERROR", err instanceof Error ? err.message : "Database error", requestId) as unknown as Record<string, unknown>,
    };
  }
}

export async function handlePayOSWebhookV2(input: {
  body: unknown;
  clientIp?: string;
}): Promise<HandlerResult> {
  const db = getProductionDatabaseClient();
  const checksumKey = process.env.PAYOS_CHECKSUM_KEY?.trim() || "";
  if (!db) {
    return handlePayOSWebhook(input);
  }
  const requestId = generateRequestId();
  const res = await processPayOSWebhookDurable(db, {
    body: input.body,
    checksumKey,
    requestId,
    sourceIp: input.clientIp,
  });
  return {
    status: res.status,
    requestId,
    body: (res.ok
      ? okResponse(res.data ?? { code: res.code }, requestId)
      : errorResponse(res.code, res.message || "Webhook rejected", requestId)) as unknown as Record<string, unknown>,
  };
}

export async function handleConnectEventsV2(input: {
  rawBody: string;
  body: unknown;
  signatureHeader?: string | string[] | null;
  timestampHeader?: string | string[] | null;
  clientIp?: string;
}): Promise<HandlerResult> {
  const db = getProductionDatabaseClient();
  const secret = process.env.NESTRA_CONNECT_WEBHOOK_SECRET?.trim() || "";
  if (!db) {
    return handleConnectEventIngestion(input);
  }
  const requestId = generateRequestId();
  const res = await ingestConnectEventDurable(db, {
    rawBody: input.rawBody,
    body: input.body,
    signatureHeader: input.signatureHeader,
    timestampHeader: input.timestampHeader,
    webhookSecret: secret,
    requestId,
    sourceIp: input.clientIp,
  });
  return {
    status: res.status,
    requestId,
    body: (res.ok
      ? okResponse(res.data ?? { code: res.code }, requestId)
      : errorResponse(res.code, res.message || "Event rejected", requestId)) as unknown as Record<string, unknown>,
  };
}

export async function handlePaymentIntentCreateV2(input: {
  authHeader?: string | string[] | null;
  requestedOrgId?: string | null;
  body?: unknown;
  sourceIp?: string;
}): Promise<HandlerResult> {
  const requestId = generateRequestId();
  const db = getProductionDatabaseClient();
  if (!db) {
    return dbUnavailable("DATABASE_NOT_CONFIGURED", "Chưa cấu hình DATABASE_URL cho Payment Intent.", requestId);
  }
  const auth = await resolveServerAuthContext({
    db,
    authHeader: input.authHeader,
    requestedOrgId: input.requestedOrgId,
    requestId,
    sourceIp: input.sourceIp,
  });
  if (!auth.ok) {
    return { status: auth.status, requestId, body: errorResponse(auth.code, auth.message, requestId) as unknown as Record<string, unknown> };
  }
  if (!hasServerRole(auth.ctx, ["org_owner", "property_manager", "accountant"])) {
    return { status: 403, requestId, body: errorResponse("FORBIDDEN", "Không có quyền tạo link thanh toán.", requestId) as unknown as Record<string, unknown> };
  }
  const payload = input.body && typeof input.body === "object" ? (input.body as Record<string, unknown>) : {};
  const invoiceId = String(payload.invoiceId || "").trim();
  const idempotencyKey = String(payload.idempotencyKey || "").trim();
  if (!invoiceId || !idempotencyKey) {
    return { status: 400, requestId, body: errorResponse("INVALID_REQUEST", "Thiếu invoiceId hoặc idempotencyKey.", requestId) as unknown as Record<string, unknown> };
  }
  const res = await createPayOSPaymentIntent(db, {
    organizationId: auth.ctx.organizationId,
    invoiceId,
    idempotencyKey,
  });
  return {
    status: res.ok ? 201 : res.status,
    requestId,
    body: (res.ok ? okResponse(res, requestId) : errorResponse(res.code, res.message, requestId)) as unknown as Record<string, unknown>,
  };
}

export async function handleBIReportV2(input: {
  authHeader?: string | string[] | null;
  requestedOrgId?: string | null;
  period?: string | null;
  sourceIp?: string;
}): Promise<HandlerResult> {
  const requestId = generateRequestId();
  const db = getProductionDatabaseClient();
  if (!db) {
    return dbUnavailable("DATABASE_NOT_CONFIGURED", "Chưa cấu hình DATABASE_URL cho BI Reporting.", requestId);
  }
  const auth = await resolveServerAuthContext({
    db,
    authHeader: input.authHeader,
    requestedOrgId: input.requestedOrgId,
    requestId,
    sourceIp: input.sourceIp,
  });
  if (!auth.ok) {
    return { status: auth.status, requestId, body: errorResponse(auth.code, auth.message, requestId) as unknown as Record<string, unknown> };
  }
  const period = input.period && /^\d{4}-\d{2}$/.test(input.period) ? input.period : resolvePeriodVN();
  const report = await computePortfolioBI(db, auth.ctx.organizationId, period);
  return { status: 200, requestId, body: okResponse(report, requestId) as unknown as Record<string, unknown> };
}

export async function handleSaaSStatusV2(input: {
  authHeader?: string | string[] | null;
  requestedOrgId?: string | null;
  sourceIp?: string;
}): Promise<HandlerResult> {
  const requestId = generateRequestId();
  const db = getProductionDatabaseClient();
  if (!db) {
    return dbUnavailable("DATABASE_NOT_CONFIGURED", "Chưa cấu hình DATABASE_URL cho SaaS Engine.", requestId);
  }
  const auth = await resolveServerAuthContext({
    db,
    authHeader: input.authHeader,
    requestedOrgId: input.requestedOrgId,
    requestId,
    sourceIp: input.sourceIp,
  });
  if (!auth.ok) {
    return { status: auth.status, requestId, body: errorResponse(auth.code, auth.message, requestId) as unknown as Record<string, unknown> };
  }
  const sub = await ensureOrgSubscription(db, auth.ctx.organizationId);
  const buildings = await enforceServerOrgQuota(db, auth.ctx.organizationId, "buildings");
  const rooms = await enforceServerOrgQuota(db, auth.ctx.organizationId, "rooms");
  const staff = await enforceServerOrgQuota(db, auth.ctx.organizationId, "staff");
  return {
    status: 200,
    requestId,
    body: okResponse({ subscription: sub, quotas: { buildings, rooms, staff } }, requestId) as unknown as Record<string, unknown>,
  };
}

export async function handleJobsCronV2(input: { authHeader?: string | string[] | null }): Promise<HandlerResult> {
  const requestId = generateRequestId();
  const cronSecret = process.env.CRON_SECRET?.trim() || "";
  if (!cronSecret || cronSecret.length < 16) {
    return dbUnavailable("CRON_NOT_CONFIGURED", "CRON_SECRET chưa được cấu hình — fail closed.", requestId);
  }
  const raw = String(Array.isArray(input.authHeader) ? input.authHeader[0] : input.authHeader || "");
  if (raw !== `Bearer ${cronSecret}`) {
    return { status: 401, requestId, body: errorResponse("UNAUTHORIZED", "Token CRON không hợp lệ.", requestId) as unknown as Record<string, unknown> };
  }
  const db = getProductionDatabaseClient();
  if (!db) {
    return dbUnavailable("DATABASE_NOT_CONFIGURED", "Chưa cấu hình DATABASE_URL cho job processor.", requestId);
  }
  const batch = await processNotificationBatch(db, { batchSize: 25 });
  return { status: 200, requestId, body: okResponse(batch, requestId) as unknown as Record<string, unknown> };
}
