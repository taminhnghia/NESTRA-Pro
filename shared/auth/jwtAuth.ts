import crypto from "node:crypto";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { extractBearerToken, redactSensitiveFields } from "../cloudCore.ts";
import type { DatabaseClient, DbExecutor } from "../db/database.ts";

/**
 * NESTRA CLOUD CORE V2 — Real Server-Side Supabase JWT Auth, RBAC & Distributed Security.
 * - Verifies cryptographic signature via HS256 (SUPABASE_JWT_SECRET) or RS256/ES256 JWKS.
 * - Enforces issuer, audience, expiration, and UUID `sub` claims.
 * - Resolves authoritative organization memberships from PostgreSQL (NEVER trusts browser orgId/role).
 * - Replaces process-local rate limits & replay sets with durable PostgreSQL tables.
 */

export interface VerifiedJwtIdentity {
  userId: string;
  email?: string;
  issuer?: string;
  audience?: string | string[];
  roleClaim?: string;
  mfaAal?: string;
  expiresAt?: number;
}

export interface AuthContext {
  userId: string;
  email?: string;
  organizationId: string;
  role: string;
  mfaAal?: string;
  memberships: Array<{ organizationId: string; role: string; status: string }>;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function verifySupabaseJwt(
  token: string,
  config?: {
    jwtSecret?: string;
    jwksUrl?: string;
    issuer?: string;
    audience?: string;
  }
): Promise<{ ok: true; identity: VerifiedJwtIdentity } | { ok: false; code: string; message: string }> {
  if (!token || token.split(".").length !== 3) {
    return { ok: false, code: "MALFORMED_TOKEN", message: "Bearer JWT không đúng định dạng." };
  }

  const jwtSecret = config?.jwtSecret ?? process.env.SUPABASE_JWT_SECRET?.trim() ?? "";
  const jwksUrl = config?.jwksUrl ?? process.env.SUPABASE_JWKS_URL?.trim() ?? "";
  const issuer = config?.issuer ?? process.env.SUPABASE_JWT_ISSUER?.trim() ?? undefined;
  const audience = config?.audience ?? (process.env.SUPABASE_JWT_AUDIENCE?.trim() || "authenticated");

  if (!jwtSecret && !jwksUrl) {
    return {
      ok: false,
      code: "AUTH_NOT_CONFIGURED",
      message: "Chưa cấu hình SUPABASE_JWT_SECRET hoặc SUPABASE_JWKS_URL phía server.",
    };
  }

  try {
    const verifyOptions: { issuer?: string; audience?: string; clockTolerance: number } = {
      clockTolerance: 15,
      ...(issuer ? { issuer } : {}),
      ...(audience ? { audience } : {}),
    };

    const verified = jwksUrl
      ? await jwtVerify(token, createRemoteJWKSet(new URL(jwksUrl)), verifyOptions)
      : await jwtVerify(token, new TextEncoder().encode(jwtSecret), {
          ...verifyOptions,
          algorithms: ["HS256"],
        });

    const sub = String(verified.payload.sub || "").trim();
    if (!UUID_REGEX.test(sub)) {
      return { ok: false, code: "INVALID_SUBJECT", message: "JWT thiếu claim sub dạng UUID hợp lệ." };
    }

    return {
      ok: true,
      identity: {
        userId: sub,
        email: typeof verified.payload.email === "string" ? verified.payload.email : undefined,
        issuer: verified.payload.iss,
        audience: verified.payload.aud,
        roleClaim: typeof verified.payload.role === "string" ? verified.payload.role : undefined,
        mfaAal: typeof verified.payload.aal === "string" ? verified.payload.aal : undefined,
        expiresAt: verified.payload.exp,
      },
    };
  } catch (err) {
    const name = err instanceof Error ? err.name : "";
    if (name === "JWTExpired") {
      return { ok: false, code: "TOKEN_EXPIRED", message: "Phiên đăng nhập JWT đã hết hạn." };
    }
    return { ok: false, code: "INVALID_TOKEN", message: "Chữ ký hoặc claim JWT không hợp lệ." };
  }
}

export async function logSecurityEvent(
  db: DbExecutor,
  event: {
    organizationId?: string | null;
    actorUserId?: string | null;
    eventType: string;
    severity: "INFO" | "WARN" | "HIGH" | "CRITICAL";
    requestId?: string;
    sourceIp?: string;
    details?: Record<string, unknown>;
  }
): Promise<void> {
  try {
    await db.query(
      `INSERT INTO security_events (organization_id, actor_user_id, event_type, severity, request_id, source_ip, details)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)`,
      [
        event.organizationId ?? null,
        event.actorUserId ?? null,
        event.eventType,
        event.severity,
        event.requestId ?? null,
        event.sourceIp ?? null,
        JSON.stringify(redactSensitiveFields(event.details ?? {})),
      ]
    );
  } catch {
    // Logging failure must never mask the primary security denial
  }
}

/**
 * Authenticates bearer JWT AND loads authoritative ACTIVE organization membership from PostgreSQL.
 * If client requests an organizationId header/query param, server strictly verifies membership in DB.
 */
export async function resolveServerAuthContext(input: {
  db: DatabaseClient;
  authHeader?: string | string[] | null;
  requestedOrgId?: string | null;
  requestId?: string;
  sourceIp?: string;
  jwtConfig?: { jwtSecret?: string; jwksUrl?: string; issuer?: string; audience?: string };
}): Promise<{ ok: true; ctx: AuthContext } | { ok: false; status: number; code: string; message: string }> {
  const token = extractBearerToken(input.authHeader);
  if (!token) {
    return { ok: false, status: 401, code: "MISSING_TOKEN", message: "Yêu cầu Bearer token xác thực." };
  }

  const jwtRes = await verifySupabaseJwt(token, input.jwtConfig);
  if (!jwtRes.ok) {
    await logSecurityEvent(input.db, {
      eventType: `AUTH_${jwtRes.code}`,
      severity: jwtRes.code === "AUTH_NOT_CONFIGURED" ? "CRITICAL" : "WARN",
      requestId: input.requestId,
      sourceIp: input.sourceIp,
    });
    return {
      ok: false,
      status: jwtRes.code === "AUTH_NOT_CONFIGURED" ? 503 : 401,
      code: jwtRes.code,
      message: jwtRes.message,
    };
  }

  const membershipsRes = await input.db.query<{ organization_id: string; role: string; status: string }>(
    `SELECT organization_id, role, status
     FROM organization_memberships
     WHERE user_id = $1 AND status = 'ACTIVE'
     ORDER BY created_at ASC`,
    [jwtRes.identity.userId]
  );

  if (membershipsRes.rows.length === 0) {
    await logSecurityEvent(input.db, {
      actorUserId: jwtRes.identity.userId,
      eventType: "NO_ACTIVE_ORG_MEMBERSHIP",
      severity: "WARN",
      requestId: input.requestId,
      sourceIp: input.sourceIp,
    });
    return {
      ok: false,
      status: 403,
      code: "NO_ACTIVE_MEMBERSHIP",
      message: "Tài khoản chưa thuộc tổ chức nào đang hoạt động.",
    };
  }

  const requested = input.requestedOrgId?.trim();
  const chosen = requested
    ? membershipsRes.rows.find((m) => m.organization_id === requested)
    : membershipsRes.rows[0];

  if (!chosen) {
    await logSecurityEvent(input.db, {
      actorUserId: jwtRes.identity.userId,
      eventType: "CROSS_ORG_ACCESS_DENIED",
      severity: "HIGH",
      requestId: input.requestId,
      sourceIp: input.sourceIp,
      details: { requestedOrgId: requested },
    });
    return {
      ok: false,
      status: 403,
      code: "ORG_ACCESS_DENIED",
      message: "Không có quyền truy cập tổ chức được yêu cầu (tenant isolation).",
    };
  }

  return {
    ok: true,
    ctx: {
      userId: jwtRes.identity.userId,
      email: jwtRes.identity.email,
      organizationId: chosen.organization_id,
      role: chosen.role,
      mfaAal: jwtRes.identity.mfaAal,
      memberships: membershipsRes.rows.map((m) => ({
        organizationId: m.organization_id,
        role: m.role,
        status: m.status,
      })),
    },
  };
}

export function hasServerRole(ctx: AuthContext, allowedRoles: readonly string[]): boolean {
  return allowedRoles.includes(ctx.role) || ctx.role === "platform_admin";
}

/**
 * Durable PostgreSQL-backed sliding/fixed window rate limiter (distributed across serverless instances).
 */
export async function checkDurableRateLimit(
  db: DatabaseClient,
  input: { bucketKey: string; maxRequests: number; windowSeconds: number; now?: Date }
): Promise<{ allowed: boolean; count: number; limit: number }> {
  const now = input.now ?? new Date();
  const windowMs = input.windowSeconds * 1000;
  const alignedStart = new Date(Math.floor(now.getTime() / windowMs) * windowMs).toISOString();

  const res = await db.query<{ hit_count: number; window_start: string }>(
    `INSERT INTO rate_limit_buckets (bucket_key, window_start, hit_count, updated_at)
     VALUES ($1, $2::timestamptz, 1, NOW())
     ON CONFLICT (bucket_key) DO UPDATE SET
       hit_count = CASE
         WHEN rate_limit_buckets.window_start = EXCLUDED.window_start
           THEN rate_limit_buckets.hit_count + 1
         ELSE 1
       END,
       window_start = EXCLUDED.window_start,
       updated_at = NOW()
     RETURNING hit_count, window_start`,
    [input.bucketKey, alignedStart]
  );

  const count = Number(res.rows[0]?.hit_count ?? 1);
  return { allowed: count <= input.maxRequests, count, limit: input.maxRequests };
}

/**
 * Durable replay protection across server instances & restarts.
 * Returns `true` if nonce was newly claimed, `false` if replayed.
 */
export async function consumeReplayNonce(
  db: DatabaseClient,
  input: { provider: string; signature: string; timestampSeconds: number; ttlSeconds?: number }
): Promise<boolean> {
  const ttl = input.ttlSeconds ?? 600;
  const nonceHash = crypto
    .createHash("sha256")
    .update(`${input.provider}:${input.timestampSeconds}:${input.signature}`)
    .digest("hex");
  const expiresAt = new Date(Date.now() + ttl * 1000).toISOString();

  // Opportunistic cleanup of expired nonces
  await db.query("DELETE FROM replay_nonces WHERE expires_at < NOW()").catch(() => undefined);

  const inserted = await db.query<{ nonce_key: string }>(
    `INSERT INTO replay_nonces (nonce_key, provider, expires_at)
     VALUES ($1, $2, $3::timestamptz)
     ON CONFLICT (nonce_key) DO NOTHING
     RETURNING nonce_key`,
    [nonceHash, input.provider, expiresAt]
  );
  return inserted.rowCount === 1;
}
