import { errorResponse, generateRequestId, okResponse } from "./cloudCore.ts";
import { getProductionDatabaseClient } from "./db/database.ts";
import { resolveServerAuthContext, hasServerRole, onboardOrganizationAtomic, ALLOWED_ORG_TYPES, type AllowedOrgType } from "./auth/jwtAuth.ts";
import {
  listBusinessResource,
  createBusinessResource,
  getBusinessResourceById,
  updateBusinessResource,
  deleteBusinessResource,
} from "./api/businessResourceRouter.ts";
import {
  processPayOSWebhookDurable,
  createPayOSPaymentIntent,
  getPaymentIntentStatus,
  cancelPaymentIntent,
} from "./services/PayOSPaymentEngine.ts";
import { ingestConnectEventDurable } from "./services/ConnectV3Engine.ts";
import { computePortfolioBI } from "./services/BIReportingEngine.ts";
import { enforceServerOrgQuota, ensureOrgSubscription } from "./services/SaaSServerEngine.ts";
import {
  processNotificationBatch,
  renderEmailTemplate,
  type EmailTemplateCode,
} from "./services/NotificationProcessorV2.ts";
import {
  DomainError,
  checkoutResidentAtomic,
  closeAccountingPeriodAtomic,
  createContractAtomic,
  createOwnerSettlementAtomic,
  createReservationAtomic,
  fulfillMiniMartOrderAtomic,
  getPaymentHistory,
  issueInvoiceAtomic,
  postBrokerCommissionAtomic,
  postPaymentAtomic,
  renewContractAtomic,
  resolvePeriodVN,
  reversePaymentAtomic,
  signContractAtomic,
} from "./services/TransactionEngineV4.ts";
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

/**
 * Customer Zero Organization Onboarding (`POST /api/v1/auth` — reuses existing Vercel function slot).
 * Requires verified Bearer JWT; assigns `org_owner` strictly server-side inside an atomic DB transaction.
 */
export async function handleAuthOnboardV3(input: {
  authHeader?: string | string[] | null;
  body?: unknown;
  sourceIp?: string;
}): Promise<HandlerResult> {
  const requestId = generateRequestId();
  const db = getProductionDatabaseClient();
  if (!db) {
    return dbUnavailable(
      "DATABASE_NOT_CONFIGURED",
      "Chưa cấu hình DATABASE_URL — khởi tạo tổ chức production fail closed.",
      requestId
    );
  }
  const payload = input.body && typeof input.body === "object" ? (input.body as Record<string, unknown>) : {};
  const rawType = String(payload.orgType || "landlord").trim() as AllowedOrgType;
  const orgType = ALLOWED_ORG_TYPES.includes(rawType) ? rawType : ("" as AllowedOrgType);
  const res = await onboardOrganizationAtomic({
    db,
    authHeader: input.authHeader,
    name: String(payload.name || ""),
    orgType,
    city: String(payload.city || ""),
    fullName: typeof payload.fullName === "string" ? payload.fullName : undefined,
    requestId,
    sourceIp: input.sourceIp,
  });
  if (!res.ok) {
    return {
      status: res.status,
      requestId,
      body: errorResponse(res.code, res.message, requestId) as unknown as Record<string, unknown>,
    };
  }
  await ensureOrgSubscription(db, res.data.organization.id).catch(() => undefined);
  return {
    status: 201,
    requestId,
    body: okResponse(res.data, requestId) as unknown as Record<string, unknown>,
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
    const recordId = typeof input.query?.id === "string" ? input.query.id.trim() : "";
    if (input.method === "GET") {
      const res = recordId
        ? await getBusinessResourceById(db, auth.ctx, input.resource, recordId)
        : await listBusinessResource(db, auth.ctx, input.resource, {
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
    if (input.method === "PATCH") {
      const payload = input.body && typeof input.body === "object" ? (input.body as Record<string, unknown>) : {};
      const targetId = recordId || String(payload.id || "").trim();
      const res = await updateBusinessResource(db, auth.ctx, input.resource, targetId, payload, requestId);
      return {
        status: res.status,
        requestId,
        body: (res.ok
          ? okResponse(res.data, requestId)
          : errorResponse(res.code || "ERROR", res.message || "Lỗi cập nhật dữ liệu.", requestId)) as unknown as Record<string, unknown>,
      };
    }
    if (input.method === "DELETE") {
      const res = await deleteBusinessResource(db, auth.ctx, input.resource, recordId, requestId);
      return {
        status: res.status,
        requestId,
        body: (res.ok
          ? okResponse(res.data, requestId)
          : errorResponse(res.code || "ERROR", res.message || "Lỗi lưu trữ dữ liệu.", requestId)) as unknown as Record<string, unknown>,
      };
    }
    return {
      status: 405,
      requestId,
      body: errorResponse("METHOD_NOT_ALLOWED", "Chỉ hỗ trợ GET, POST, PATCH và DELETE.", requestId) as unknown as Record<string, unknown>,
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

/**
 * Unified transactional command endpoint (`/api/v1/commands` — 12th Vercel function).
 * Dispatches ALL explicit Transaction Engine V4 & PayOS operations under strict RBAC,
 * org isolation, durable idempotency, and ACID PostgreSQL guarantees.
 */
export async function handleCommandV2(input: {
  authHeader?: string | string[] | null;
  requestedOrgId?: string | null;
  body?: unknown;
  sourceIp?: string;
}): Promise<HandlerResult> {
  const requestId = generateRequestId();
  const db = getProductionDatabaseClient();
  if (!db) {
    return dbUnavailable(
      "DATABASE_NOT_CONFIGURED",
      "Chưa cấu hình DATABASE_URL — lệnh nghiệp vụ production fail closed.",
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
    return { status: auth.status, requestId, body: errorResponse(auth.code, auth.message, requestId) as unknown as Record<string, unknown> };
  }

  const raw = input.body && typeof input.body === "object" ? (input.body as Record<string, unknown>) : {};
  const command = String(raw.command || "").trim().toUpperCase();
  const p = raw.payload && typeof raw.payload === "object" ? (raw.payload as Record<string, unknown>) : raw;
  const idempotencyKey = String(raw.idempotencyKey || p.idempotencyKey || "").trim();

  const OPS = ["org_owner", "property_manager", "building_manager", "receptionist", "platform_admin"];
  const FIN = ["org_owner", "property_manager", "accountant", "platform_admin"];
  const ADMIN = ["org_owner", "platform_admin"];

  const deny = () => ({
    status: 403,
    requestId,
    body: errorResponse("FORBIDDEN", `Không có quyền thực thi lệnh ${command}.`, requestId) as unknown as Record<string, unknown>,
  });

  try {
    switch (command) {
      case "CONTRACT_CREATE": {
        if (!hasServerRole(auth.ctx, OPS)) return deny();
        const data = await createContractAtomic(db, {
          organizationId: auth.ctx.organizationId,
          actorUserId: auth.ctx.userId,
          actorRole: auth.ctx.role,
          code: String(p.code || ""),
          roomId: String(p.roomId || ""),
          tenantId: String(p.tenantId || ""),
          monthlyRentVnd: Number(p.monthlyRentVnd),
          depositVnd: Number(p.depositVnd),
          startDate: String(p.startDate || ""),
          endDate: String(p.endDate || ""),
          idempotencyKey,
          requestId,
        });
        return { status: 201, requestId, body: okResponse(data, requestId) as unknown as Record<string, unknown> };
      }
      case "CONTRACT_RENEW": {
        if (!hasServerRole(auth.ctx, OPS)) return deny();
        const data = await renewContractAtomic(db, {
          organizationId: auth.ctx.organizationId,
          actorUserId: auth.ctx.userId,
          actorRole: auth.ctx.role,
          contractId: String(p.contractId || ""),
          newEndDate: String(p.newEndDate || ""),
          newMonthlyRentVnd: Number(p.newMonthlyRentVnd),
          expectedRevision: p.expectedRevision !== undefined ? Number(p.expectedRevision) : undefined,
          idempotencyKey,
          requestId,
        });
        return { status: 200, requestId, body: okResponse(data, requestId) as unknown as Record<string, unknown> };
      }
      case "RESIDENT_CHECKOUT": {
        if (!hasServerRole(auth.ctx, OPS)) return deny();
        const data = await checkoutResidentAtomic(db, {
          organizationId: auth.ctx.organizationId,
          actorUserId: auth.ctx.userId,
          actorRole: auth.ctx.role,
          contractId: String(p.contractId || ""),
          refundVnd: Number(p.refundVnd || 0),
          forfeitVnd: Number(p.forfeitVnd || 0),
          checkoutDate: String(p.checkoutDate || new Date().toISOString().slice(0, 10)),
          idempotencyKey,
          requestId,
        });
        return { status: 200, requestId, body: okResponse(data, requestId) as unknown as Record<string, unknown> };
      }
      case "INVOICE_ISSUE": {
        if (!hasServerRole(auth.ctx, FIN)) return deny();
        const data = await issueInvoiceAtomic(db, {
          organizationId: auth.ctx.organizationId,
          actorUserId: auth.ctx.userId,
          actorRole: auth.ctx.role,
          contractId: String(p.contractId || ""),
          code: String(p.code || ""),
          period: String(p.period || resolvePeriodVN()),
          dueDate: String(p.dueDate || ""),
          totalVnd: Number(p.totalVnd),
          discountVnd: p.discountVnd !== undefined ? Number(p.discountVnd) : 0,
          idempotencyKey,
          requestId,
        });
        return { status: 201, requestId, body: okResponse(data, requestId) as unknown as Record<string, unknown> };
      }
      case "PAYMENT_POST": {
        if (!hasServerRole(auth.ctx, FIN)) return deny();
        const data = await postPaymentAtomic(db, {
          organizationId: auth.ctx.organizationId,
          actorUserId: auth.ctx.userId,
          actorRole: auth.ctx.role,
          invoiceId: String(p.invoiceId || ""),
          amountVnd: Number(p.amountVnd),
          provider: (String(p.provider || "BANK_TRANSFER").toUpperCase() as "CASH" | "BANK_TRANSFER" | "PAYOS" | "MANUAL_ADJUSTMENT"),
          providerReference: p.providerReference ? String(p.providerReference) : null,
          idempotencyKey,
          requestId,
        });
        return { status: 201, requestId, body: okResponse(data, requestId) as unknown as Record<string, unknown> };
      }
      case "PAYMENT_REVERSE": {
        if (!hasServerRole(auth.ctx, ADMIN.concat(["accountant"]))) return deny();
        const data = await reversePaymentAtomic(db, {
          organizationId: auth.ctx.organizationId,
          actorUserId: auth.ctx.userId,
          actorRole: auth.ctx.role,
          paymentId: String(p.paymentId || ""),
          reason: String(p.reason || ""),
          idempotencyKey,
          requestId,
        });
        return { status: 200, requestId, body: okResponse(data, requestId) as unknown as Record<string, unknown> };
      }
      case "PERIOD_CLOSE": {
        if (!hasServerRole(auth.ctx, FIN)) return deny();
        const data = await closeAccountingPeriodAtomic(db, {
          organizationId: auth.ctx.organizationId,
          actorUserId: auth.ctx.userId,
          actorRole: auth.ctx.role,
          period: String(p.period || resolvePeriodVN()),
          requestId,
        });
        return { status: 200, requestId, body: okResponse(data, requestId) as unknown as Record<string, unknown> };
      }
      case "OWNER_SETTLEMENT": {
        if (!hasServerRole(auth.ctx, FIN)) return deny();
        const data = await createOwnerSettlementAtomic(db, {
          organizationId: auth.ctx.organizationId,
          actorUserId: auth.ctx.userId,
          actorRole: auth.ctx.role,
          ownerUserId: String(p.ownerUserId || ""),
          buildingId: String(p.buildingId || ""),
          period: String(p.period || resolvePeriodVN()),
          grossRentCollectedVnd: Number(p.grossRentCollectedVnd || 0),
          operatingExpenseVnd: Number(p.operatingExpenseVnd || 0),
          managementFeePercent: Number(p.managementFeePercent || 0),
          idempotencyKey,
          requestId,
        });
        return { status: 201, requestId, body: okResponse(data, requestId) as unknown as Record<string, unknown> };
      }
      case "BROKER_COMMISSION": {
        if (!hasServerRole(auth.ctx, FIN)) return deny();
        const data = await postBrokerCommissionAtomic(db, {
          organizationId: auth.ctx.organizationId,
          actorUserId: auth.ctx.userId,
          actorRole: auth.ctx.role,
          contractId: String(p.contractId || ""),
          brokerUserId: String(p.brokerUserId || ""),
          amountVnd: Number(p.amountVnd),
          policyRef: String(p.policyRef || "STANDARD"),
          idempotencyKey,
          requestId,
        });
        return { status: 201, requestId, body: okResponse(data, requestId) as unknown as Record<string, unknown> };
      }
      case "MINIMART_ORDER": {
        if (!hasServerRole(auth.ctx, [...OPS, "sales_staff", "tenant"])) return deny();
        const data = await fulfillMiniMartOrderAtomic(db, {
          organizationId: auth.ctx.organizationId,
          actorUserId: auth.ctx.userId,
          actorRole: auth.ctx.role,
          orderCode: String(p.orderCode || `MM-${Date.now()}`),
          items: Array.isArray(p.items) ? (p.items as Array<{ productId: string; qty: number }>) : [],
          idempotencyKey,
          tenantId: p.tenantId ? String(p.tenantId) : null,
          roomId: p.roomId ? String(p.roomId) : null,
          requestId,
        });
        return { status: 201, requestId, body: okResponse(data, requestId) as unknown as Record<string, unknown> };
      }
      case "PAYOS_STATUS": {
        if (!hasServerRole(auth.ctx, FIN)) return deny();
        const res = await getPaymentIntentStatus(db, {
          organizationId: auth.ctx.organizationId,
          orderCode: String(p.orderCode || ""),
        });
        return {
          status: res.status,
          requestId,
          body: (res.ok
            ? okResponse(res.data, requestId)
            : errorResponse(res.code || "ERROR", res.message || "Lỗi kiểm tra thanh toán.", requestId)) as unknown as Record<string, unknown>,
        };
      }
      case "PAYOS_CANCEL": {
        if (!hasServerRole(auth.ctx, FIN)) return deny();
        const res = await cancelPaymentIntent(db, {
          organizationId: auth.ctx.organizationId,
          orderCode: String(p.orderCode || ""),
          reason: p.reason ? String(p.reason) : undefined,
        });
        return {
          status: res.status,
          requestId,
          body: (res.ok
            ? okResponse(res.data, requestId)
            : errorResponse(res.code || "ERROR", res.message || "Lỗi hủy payment intent.", requestId)) as unknown as Record<string, unknown>,
        };
      }
      case "EMAIL_DISPATCH": {
        if (!hasServerRole(auth.ctx, ADMIN)) return deny();
        const batch = await processNotificationBatch(db, { batchSize: Math.min(50, Number(p.batchSize) || 10) });
        return { status: 200, requestId, body: okResponse(batch, requestId) as unknown as Record<string, unknown> };
      }
      case "CONNECT_RETRY_DLQ": {
        if (!hasServerRole(auth.ctx, ADMIN)) return deny();
        const updated = await db.query(
          `UPDATE webhook_inbox SET status = 'RETRY_PENDING', attempts = 0, next_retry_at = NOW(), last_error = NULL
           WHERE organization_id = $1 AND provider = 'NESTRA_CONNECT' AND status IN ('DEAD_LETTER','DLQ','FAILED')
           RETURNING id`,
          [auth.ctx.organizationId]
        );
        return {
          status: 200,
          requestId,
          body: okResponse({ requeued: updated.rowCount }, requestId) as unknown as Record<string, unknown>,
        };
      }
      case "RESERVATION_CREATE": {
        if (!hasServerRole(auth.ctx, OPS)) return deny();
        const data = await createReservationAtomic(db, {
          organizationId: auth.ctx.organizationId,
          actorUserId: auth.ctx.userId,
          actorRole: auth.ctx.role,
          roomId: String(p.roomId || ""),
          tenantId: p.tenantId ? String(p.tenantId) : null,
          prospectName: String(p.prospectName || ""),
          prospectPhoneMasked: p.prospectPhoneMasked ? String(p.prospectPhoneMasked) : null,
          holdDepositVnd: Number(p.holdDepositVnd || 0),
          moveInTargetDate: p.moveInTargetDate ? String(p.moveInTargetDate) : null,
          expiresHours: p.expiresHours !== undefined ? Number(p.expiresHours) : 48,
          idempotencyKey,
          requestId,
        });
        return { status: 201, requestId, body: okResponse(data, requestId) as unknown as Record<string, unknown> };
      }
      case "CONTRACT_SIGN": {
        if (!hasServerRole(auth.ctx, [...OPS, "tenant", "property_owner"])) return deny();
        const rawMethod = String(p.method || "AUTHENTICATED_CONSENT").toUpperCase();
        const method = (["AUTHENTICATED_CONSENT", "OTP_CONFIRMED", "WET_INK_UPLOAD"].includes(rawMethod)
          ? rawMethod
          : "AUTHENTICATED_CONSENT") as "AUTHENTICATED_CONSENT" | "OTP_CONFIRMED" | "WET_INK_UPLOAD";
        const data = await signContractAtomic(db, {
          organizationId: auth.ctx.organizationId,
          actorUserId: auth.ctx.userId,
          actorRole: auth.ctx.role,
          contractId: String(p.contractId || ""),
          signerName: String(p.signerName || auth.ctx.email || "Signer"),
          signerRole: String(p.signerRole || auth.ctx.role),
          signerEmail: auth.ctx.email || (p.signerEmail ? String(p.signerEmail) : null),
          method,
          sourceIp: input.sourceIp,
          requestId,
        });
        return { status: 201, requestId, body: okResponse(data, requestId) as unknown as Record<string, unknown> };
      }
      case "PAYMENT_HISTORY": {
        if (!hasServerRole(auth.ctx, [...FIN, "tenant", "property_owner"])) return deny();
        const data = await getPaymentHistory(db, {
          organizationId: auth.ctx.organizationId,
          invoiceId: p.invoiceId ? String(p.invoiceId) : null,
          limit: p.limit !== undefined ? Number(p.limit) : 25,
        });
        return { status: 200, requestId, body: okResponse(data, requestId) as unknown as Record<string, unknown> };
      }
      case "EMAIL_TEMPLATE_PREVIEW": {
        if (!hasServerRole(auth.ctx, [...OPS, ...FIN])) return deny();
        const allowedTemplates: EmailTemplateCode[] = [
          "EMAIL_VERIFY",
          "PASSWORD_RESET",
          "INVOICE_ISSUED",
          "PAYMENT_CONFIRMED",
          "MAINTENANCE_UPDATE",
          "OPS_ALERT",
        ];
        const code = String(p.templateCode || "INVOICE_ISSUED").toUpperCase() as EmailTemplateCode;
        if (!allowedTemplates.includes(code)) {
          return {
            status: 400,
            requestId,
            body: errorResponse("INVALID_TEMPLATE", "Mã mẫu email không hợp lệ.", requestId) as unknown as Record<string, unknown>,
          };
        }
        const lang = p.language === "en" ? "en" : "vi";
        const preview = renderEmailTemplate(code, lang, (p.vars as Record<string, unknown>) || {});
        return { status: 200, requestId, body: okResponse(preview, requestId) as unknown as Record<string, unknown> };
      }
      default:
        return {
          status: 400,
          requestId,
          body: errorResponse("UNKNOWN_COMMAND", `Lệnh không được hỗ trợ: ${command || "(trống)"}`, requestId) as unknown as Record<string, unknown>,
        };
    }
  } catch (err) {
    if (err instanceof DomainError) {
      return {
        status: err.status,
        requestId,
        body: errorResponse(err.code, err.message, requestId) as unknown as Record<string, unknown>,
      };
    }
    return {
      status: 500,
      requestId,
      body: errorResponse("COMMAND_ERROR", err instanceof Error ? err.message : "Command execution failed", requestId) as unknown as Record<string, unknown>,
    };
  }
}

