import type { DatabaseClient } from "../db/database.ts";
import { hasServerRole, type AuthContext } from "../auth/jwtAuth.ts";
import { enforceServerOrgQuota } from "../services/SaaSServerEngine.ts";

/**
 * NESTRA BUSINESS API ROUTER (SMP 13 — Phase 05).
 * Authenticated, org-isolated, RBAC-enforced, paginated PostgreSQL CRUD handler
 * covering all 27 business resource collections with parameterized SQL ONLY.
 */

export interface ResourceSpec {
  table: string;
  orgScoped: boolean;
  orgColumn?: string;
  allowedWriteRoles: readonly string[];
  searchableColumn?: string;
  orderByAllowlist: readonly string[];
  writableColumns: readonly string[];
  quotaMetric?: "buildings" | "rooms" | "staff";
  hasSoftDelete?: boolean;
}

const OPS = ["org_owner", "property_manager", "building_manager", "receptionist", "platform_admin"] as const;
const FIN = ["org_owner", "property_manager", "accountant", "platform_admin"] as const;
const ADMIN = ["org_owner", "platform_admin"] as const;

export const BUSINESS_RESOURCE_REGISTRY: Record<string, ResourceSpec> = {
  organizations: {
    table: "organizations",
    orgScoped: true,
    orgColumn: "id",
    allowedWriteRoles: ADMIN,
    searchableColumn: "name",
    orderByAllowlist: ["created_at", "name"],
    writableColumns: ["name", "city", "timezone"],
    hasSoftDelete: true,
  },
  memberships: {
    table: "organization_memberships",
    orgScoped: true,
    allowedWriteRoles: ADMIN,
    orderByAllowlist: ["created_at", "role"],
    writableColumns: ["user_id", "role", "status"],
    quotaMetric: "staff",
  },
  properties: {
    table: "properties",
    orgScoped: true,
    allowedWriteRoles: OPS,
    searchableColumn: "name",
    orderByAllowlist: ["created_at", "name", "city"],
    writableColumns: ["owner_user_id", "name", "property_mode", "city", "ward", "street_address"],
    hasSoftDelete: true,
  },
  buildings: {
    table: "buildings",
    orgScoped: true,
    allowedWriteRoles: OPS,
    searchableColumn: "name",
    orderByAllowlist: ["created_at", "name", "city"],
    writableColumns: ["property_id", "name", "slug", "city", "ward", "street_address", "lat", "lng", "location_confirmed", "floors_count"],
    quotaMetric: "buildings",
    hasSoftDelete: true,
  },
  floors: {
    table: "floors",
    orgScoped: true,
    allowedWriteRoles: OPS,
    orderByAllowlist: ["floor_number"],
    writableColumns: ["building_id", "floor_number", "label"],
  },
  rooms: {
    table: "rooms",
    orgScoped: true,
    allowedWriteRoles: OPS,
    searchableColumn: "code",
    orderByAllowlist: ["created_at", "code", "base_rent_vnd", "occupancy_status"],
    writableColumns: ["building_id", "floor_id", "code", "floor_number", "room_type", "area_m2", "max_occupants", "base_rent_vnd", "deposit_vnd", "occupancy_status"],
    quotaMetric: "rooms",
    hasSoftDelete: true,
  },
  beds: {
    table: "beds",
    orgScoped: true,
    allowedWriteRoles: OPS,
    orderByAllowlist: ["code"],
    writableColumns: ["room_id", "code", "monthly_rent_vnd", "status"],
  },
  listings: {
    table: "listings",
    orgScoped: true,
    allowedWriteRoles: OPS,
    searchableColumn: "title",
    orderByAllowlist: ["created_at", "title", "is_published"],
    writableColumns: ["room_id", "slug", "title", "description", "is_verified", "is_published", "location_source", "location_confirmed"],
    hasSoftDelete: true,
  },
  tenants: {
    table: "tenants",
    orgScoped: true,
    allowedWriteRoles: OPS,
    searchableColumn: "full_name",
    orderByAllowlist: ["created_at", "full_name", "status"],
    writableColumns: ["user_id", "full_name", "email", "phone_masked", "status"],
    hasSoftDelete: true,
  },
  contracts: {
    table: "contracts",
    orgScoped: true,
    allowedWriteRoles: [...OPS, "accountant"],
    searchableColumn: "code",
    orderByAllowlist: ["created_at", "start_date", "end_date", "status"],
    writableColumns: ["status", "end_date", "monthly_rent_vnd"],
  },
  master_leases: {
    table: "master_leases",
    orgScoped: true,
    allowedWriteRoles: FIN,
    searchableColumn: "code",
    orderByAllowlist: ["created_at", "end_date"],
    writableColumns: ["owner_user_id", "building_id", "code", "monthly_payable_vnd", "owner_deposit_vnd", "revenue_share_percent", "management_fee_percent", "start_date", "end_date", "status"],
  },
  deposits: {
    table: "deposits",
    orgScoped: true,
    allowedWriteRoles: FIN,
    orderByAllowlist: ["created_at", "status"],
    writableColumns: [],
  },
  invoices: {
    table: "invoices",
    orgScoped: true,
    allowedWriteRoles: FIN,
    searchableColumn: "code",
    orderByAllowlist: ["created_at", "due_date", "status", "total_vnd"],
    writableColumns: ["code", "contract_id", "room_id", "period", "due_date", "total_vnd", "discount_vnd", "status"],
  },
  payments: {
    table: "payments",
    orgScoped: true,
    allowedWriteRoles: FIN,
    orderByAllowlist: ["paid_at", "amount_vnd"],
    writableColumns: [], // Writes must go through TransactionEngineV4 postPaymentAtomic
  },
  utility_meters: {
    table: "utility_meters",
    orgScoped: true,
    allowedWriteRoles: OPS,
    searchableColumn: "serial_number",
    orderByAllowlist: ["serial_number", "meter_type"],
    writableColumns: ["room_id", "meter_type", "serial_number", "last_reading"],
  },
  meter_readings: {
    table: "meter_readings",
    orgScoped: true,
    allowedWriteRoles: [...OPS, "maintenance"],
    orderByAllowlist: ["recorded_at", "period"],
    writableColumns: ["meter_id", "period", "previous_value", "current_value"],
  },
  maintenance_tickets: {
    table: "maintenance_tickets",
    orgScoped: true,
    allowedWriteRoles: [...OPS, "maintenance", "tenant"],
    searchableColumn: "title",
    orderByAllowlist: ["created_at", "priority", "status"],
    writableColumns: ["building_id", "room_id", "title", "description", "priority", "status", "cost_vnd"],
  },
  visitors: {
    table: "visitors",
    orgScoped: true,
    allowedWriteRoles: [...OPS, "tenant"],
    searchableColumn: "visitor_name",
    orderByAllowlist: ["created_at", "visit_date"],
    writableColumns: ["building_id", "tenant_id", "visitor_name", "visit_date", "purpose", "status"],
  },
  broker_leads: {
    table: "broker_leads",
    orgScoped: true,
    allowedWriteRoles: [...OPS, "broker"],
    orderByAllowlist: ["created_at", "status"],
    writableColumns: ["broker_user_id", "contact_hash", "target_room_id", "status", "protected_until"],
  },
  broker_commissions: {
    table: "broker_commissions",
    orgScoped: true,
    allowedWriteRoles: FIN,
    orderByAllowlist: ["created_at", "status"],
    writableColumns: [], // Writes go through postBrokerCommissionAtomic
  },
  owner_settlements: {
    table: "owner_settlements",
    orgScoped: true,
    allowedWriteRoles: FIN,
    orderByAllowlist: ["created_at", "period", "status"],
    writableColumns: [], // Writes go through createOwnerSettlementAtomic
  },
  minimart_products: {
    table: "minimart_products",
    orgScoped: true,
    allowedWriteRoles: [...OPS, "sales_staff"],
    searchableColumn: "name",
    orderByAllowlist: ["name", "sale_price_vnd", "stock_qty"],
    writableColumns: ["sku", "name", "cost_price_vnd", "sale_price_vnd", "stock_qty", "active"],
  },
  minimart_orders: {
    table: "minimart_orders",
    orgScoped: true,
    allowedWriteRoles: [...OPS, "sales_staff", "tenant"],
    orderByAllowlist: ["created_at", "status"],
    writableColumns: [], // Writes go through fulfillMiniMartOrderAtomic
  },
  notification_outbox: {
    table: "notification_outbox",
    orgScoped: true,
    allowedWriteRoles: ADMIN,
    orderByAllowlist: ["created_at", "status"],
    writableColumns: [],
  },
  documents: {
    table: "documents",
    orgScoped: true,
    allowedWriteRoles: OPS,
    orderByAllowlist: ["created_at", "category"],
    writableColumns: [], // Writes go through ObjectStorageEngine
    hasSoftDelete: true,
  },
  ledger_entries: {
    table: "ledger_entries",
    orgScoped: true,
    allowedWriteRoles: [], // Strictly immutable ledger
    orderByAllowlist: ["posted_at", "period"],
    writableColumns: [],
  },
  audit_logs: {
    table: "audit_logs",
    orgScoped: true,
    allowedWriteRoles: [], // Strictly append-only
    orderByAllowlist: ["created_at"],
    writableColumns: [],
  },
  reservations: {
    table: "reservations",
    orgScoped: true,
    allowedWriteRoles: OPS,
    searchableColumn: "prospect_name",
    orderByAllowlist: ["created_at", "expires_at", "status"],
    writableColumns: ["status", "move_in_target_date"], // Creations use TransactionEngineV4 createReservationAtomic
    hasSoftDelete: true,
  },
  contract_signatures: {
    table: "contract_signatures",
    orgScoped: true,
    allowedWriteRoles: [], // Immutable e-signature evidence written via CONTRACT_SIGN command
    orderByAllowlist: ["signed_at"],
    writableColumns: [],
  },
};

export async function listBusinessResource(
  db: DatabaseClient,
  auth: AuthContext,
  resourceName: string,
  params?: { page?: number; pageSize?: number; search?: string; sortBy?: string; sortDir?: "asc" | "desc" }
): Promise<{ status: number; ok: boolean; code?: string; data?: Record<string, unknown>; message?: string }> {
  const spec = BUSINESS_RESOURCE_REGISTRY[resourceName];
  if (!spec) {
    return { status: 404, ok: false, code: "UNKNOWN_RESOURCE", message: `Resource không tồn tại: ${resourceName}` };
  }

  const page = Math.max(1, Number(params?.page) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(params?.pageSize) || 20));
  const offset = (page - 1) * pageSize;

  const sortBy = spec.orderByAllowlist.includes(params?.sortBy || "")
    ? params!.sortBy!
    : spec.orderByAllowlist[0];
  const sortDir = params?.sortDir === "asc" ? "ASC" : "DESC";

  const orgCol = spec.orgColumn || "organization_id";
  const conditions: string[] = [`${orgCol} = $1`];
  const values: unknown[] = [auth.organizationId];

  if (spec.hasSoftDelete) {
    conditions.push("deleted_at IS NULL");
  }
  if (params?.search?.trim() && spec.searchableColumn) {
    values.push(`%${params.search.trim()}%`);
    conditions.push(`${spec.searchableColumn} ILIKE $${values.length}`);
  }

  const where = conditions.join(" AND ");
  const countRes = await db.query<{ cnt: string }>(
    `SELECT COUNT(*)::text AS cnt FROM ${spec.table} WHERE ${where}`,
    values
  );
  const total = Number(countRes.rows[0]?.cnt ?? 0);

  values.push(pageSize, offset);
  const rowsRes = await db.query(
    `SELECT * FROM ${spec.table} WHERE ${where} ORDER BY ${sortBy} ${sortDir} LIMIT $${values.length - 1} OFFSET $${values.length}`,
    values
  );

  return {
    status: 200,
    ok: true,
    data: {
      resource: resourceName,
      items: rowsRes.rows,
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  };
}

export async function createBusinessResource(
  db: DatabaseClient,
  auth: AuthContext,
  resourceName: string,
  payload: Record<string, unknown>,
  requestId?: string
): Promise<{ status: number; ok: boolean; code?: string; data?: Record<string, unknown>; message?: string }> {
  const spec = BUSINESS_RESOURCE_REGISTRY[resourceName];
  if (!spec) {
    return { status: 404, ok: false, code: "UNKNOWN_RESOURCE", message: `Resource không tồn tại: ${resourceName}` };
  }
  if (!spec.writableColumns.length) {
    return {
      status: 405,
      ok: false,
      code: "USE_TRANSACTION_ENDPOINT",
      message: `Resource ${resourceName} phải ghi thông qua Transaction Engine V4 chuyên biệt.`,
    };
  }
  if (!hasServerRole(auth, spec.allowedWriteRoles)) {
    return { status: 403, ok: false, code: "FORBIDDEN", message: "Không có quyền tạo bản ghi này." };
  }

  if (spec.quotaMetric) {
    const quota = await enforceServerOrgQuota(db, auth.organizationId, spec.quotaMetric);
    if (!quota.allowed) {
      return { status: 402, ok: false, code: "QUOTA_EXCEEDED", message: quota.reason || "Đã đạt giới hạn gói SaaS." };
    }
  }

  // Strictly ignore client-supplied organization_id — ALWAYS bind authoritative auth.organizationId
  const cols: string[] = [];
  const placeholders: string[] = [];
  const values: unknown[] = [];

  if (spec.orgColumn !== "id") {
    cols.push("organization_id");
    values.push(auth.organizationId);
    placeholders.push(`$${values.length}`);
  }

  for (const col of spec.writableColumns) {
    if (Object.prototype.hasOwnProperty.call(payload, col) && payload[col] !== undefined) {
      cols.push(col);
      values.push(payload[col]);
      placeholders.push(`$${values.length}`);
    }
  }

  if (cols.length <= (spec.orgColumn !== "id" ? 1 : 0)) {
    return { status: 400, ok: false, code: "EMPTY_PAYLOAD", message: "Không có trường dữ liệu hợp lệ để lưu." };
  }

  const inserted = await db.query(
    `INSERT INTO ${spec.table} (${cols.join(", ")}) VALUES (${placeholders.join(", ")}) RETURNING *`,
    values
  );

  await db.query(
    `INSERT INTO audit_logs (organization_id, actor_user_id, actor_role, action, target, request_id)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [
      auth.organizationId,
      auth.userId,
      auth.role,
      `${resourceName.toUpperCase()}_CREATE`,
      `${resourceName}:${String((inserted.rows[0] as { id?: unknown })?.id || "")}`,
      requestId ?? null,
    ]
  );

  return { status: 201, ok: true, data: inserted.rows[0] };
}

const REVISIONED_TABLES = new Set([
  "organizations",
  "properties",
  "buildings",
  "rooms",
  "listings",
  "contracts",
  "invoices",
]);

export async function getBusinessResourceById(
  db: DatabaseClient,
  auth: AuthContext,
  resourceName: string,
  id: string
): Promise<{ status: number; ok: boolean; code?: string; data?: Record<string, unknown>; message?: string }> {
  const spec = BUSINESS_RESOURCE_REGISTRY[resourceName];
  if (!spec) {
    return { status: 404, ok: false, code: "UNKNOWN_RESOURCE", message: `Resource không tồn tại: ${resourceName}` };
  }
  if (!id || id.length < 2) {
    return { status: 400, ok: false, code: "INVALID_ID", message: "Thiếu mã bản ghi hợp lệ." };
  }
  const orgCol = spec.orgColumn || "organization_id";
  const softDeleteClause = spec.hasSoftDelete ? " AND deleted_at IS NULL" : "";
  const res = await db.query(
    `SELECT * FROM ${spec.table} WHERE id = $1 AND ${orgCol} = $2${softDeleteClause}`,
    [id, auth.organizationId]
  );
  if (res.rowCount === 0) {
    return { status: 404, ok: false, code: "NOT_FOUND", message: "Không tìm thấy bản ghi thuộc tổ chức." };
  }
  return { status: 200, ok: true, data: res.rows[0] };
}

export async function updateBusinessResource(
  db: DatabaseClient,
  auth: AuthContext,
  resourceName: string,
  id: string,
  payload: Record<string, unknown>,
  requestId?: string
): Promise<{ status: number; ok: boolean; code?: string; data?: Record<string, unknown>; message?: string }> {
  const spec = BUSINESS_RESOURCE_REGISTRY[resourceName];
  if (!spec) {
    return { status: 404, ok: false, code: "UNKNOWN_RESOURCE", message: `Resource không tồn tại: ${resourceName}` };
  }
  if (!spec.writableColumns.length) {
    return {
      status: 405,
      ok: false,
      code: "IMMUTABLE_OR_TRANSACTION_RESOURCE",
      message: `Resource ${resourceName} không cho phép sửa trực tiếp — dùng Transaction Engine V4.`,
    };
  }
  if (!hasServerRole(auth, spec.allowedWriteRoles)) {
    return { status: 403, ok: false, code: "FORBIDDEN", message: "Không có quyền cập nhật bản ghi này." };
  }
  if (!id || id.length < 2) {
    return { status: 400, ok: false, code: "INVALID_ID", message: "Thiếu mã bản ghi hợp lệ." };
  }

  const orgCol = spec.orgColumn || "organization_id";
  const softDeleteClause = spec.hasSoftDelete ? " AND deleted_at IS NULL" : "";
  const sets: string[] = [];
  const values: unknown[] = [];

  for (const col of spec.writableColumns) {
    if (Object.prototype.hasOwnProperty.call(payload, col) && payload[col] !== undefined) {
      values.push(payload[col]);
      sets.push(`${col} = $${values.length}`);
    }
  }
  if (sets.length === 0) {
    return { status: 400, ok: false, code: "EMPTY_PAYLOAD", message: "Không có trường dữ liệu hợp lệ để cập nhật." };
  }

  const supportsRevision = REVISIONED_TABLES.has(spec.table);
  if (supportsRevision) {
    sets.push("revision = revision + 1");
    sets.push("updated_at = NOW()");
  }

  const whereParts: string[] = [];
  values.push(id);
  whereParts.push(`id = $${values.length}`);
  values.push(auth.organizationId);
  whereParts.push(`${orgCol} = $${values.length}`);

  const expectedRevisionRaw = payload.expectedRevision;
  const hasExpectedRev = expectedRevisionRaw !== undefined && expectedRevisionRaw !== null;
  if (supportsRevision && hasExpectedRev) {
    const revNum = Number(expectedRevisionRaw);
    if (!Number.isInteger(revNum) || revNum < 1) {
      return { status: 400, ok: false, code: "INVALID_REVISION", message: "expectedRevision không hợp lệ." };
    }
    values.push(revNum);
    whereParts.push(`revision = $${values.length}`);
  }

  const updated = await db.query(
    `UPDATE ${spec.table} SET ${sets.join(", ")} WHERE ${whereParts.join(" AND ")}${softDeleteClause} RETURNING *`,
    values
  );

  if (updated.rowCount === 0) {
    // Distinguish 404 (not found / wrong org) vs 409 (optimistic concurrency conflict)
    if (supportsRevision && hasExpectedRev) {
      const check = await db.query<{ revision: string }>(
        `SELECT revision FROM ${spec.table} WHERE id = $1 AND ${orgCol} = $2${softDeleteClause}`,
        [id, auth.organizationId]
      );
      if (check.rowCount > 0) {
        return {
          status: 409,
          ok: false,
          code: "REVISION_CONFLICT",
          message: `Bản ghi đã thay đổi (revision hiện tại: ${check.rows[0].revision}). Vui lòng tải lại trước khi lưu.`,
        };
      }
    }
    return { status: 404, ok: false, code: "NOT_FOUND", message: "Không tìm thấy bản ghi thuộc tổ chức." };
  }

  await db.query(
    `INSERT INTO audit_logs (organization_id, actor_user_id, actor_role, action, target, request_id)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [auth.organizationId, auth.userId, auth.role, `${resourceName.toUpperCase()}_UPDATE`, `${resourceName}:${id}`, requestId ?? null]
  );

  return { status: 200, ok: true, data: updated.rows[0] };
}

export async function deleteBusinessResource(
  db: DatabaseClient,
  auth: AuthContext,
  resourceName: string,
  id: string,
  requestId?: string
): Promise<{ status: number; ok: boolean; code?: string; data?: Record<string, unknown>; message?: string }> {
  const spec = BUSINESS_RESOURCE_REGISTRY[resourceName];
  if (!spec) {
    return { status: 404, ok: false, code: "UNKNOWN_RESOURCE", message: `Resource không tồn tại: ${resourceName}` };
  }
  if (!spec.hasSoftDelete) {
    return {
      status: 405,
      ok: false,
      code: "DELETE_NOT_ALLOWED",
      message: `Resource ${resourceName} không hỗ trợ xóa — chỉ lưu trữ lịch sử để đảm bảo toàn vẹn kiểm toán.`,
    };
  }
  if (!hasServerRole(auth, spec.allowedWriteRoles)) {
    return { status: 403, ok: false, code: "FORBIDDEN", message: "Không có quyền lưu trữ bản ghi này." };
  }
  if (!id || id.length < 2) {
    return { status: 400, ok: false, code: "INVALID_ID", message: "Thiếu mã bản ghi hợp lệ." };
  }

  const orgCol = spec.orgColumn || "organization_id";
  const archived = await db.query(
    `UPDATE ${spec.table} SET deleted_at = NOW() WHERE id = $1 AND ${orgCol} = $2 AND deleted_at IS NULL RETURNING id, deleted_at`,
    [id, auth.organizationId]
  );
  if (archived.rowCount === 0) {
    return { status: 404, ok: false, code: "NOT_FOUND", message: "Không tìm thấy bản ghi để lưu trữ." };
  }

  await db.query(
    `INSERT INTO audit_logs (organization_id, actor_user_id, actor_role, action, target, request_id)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [auth.organizationId, auth.userId, auth.role, `${resourceName.toUpperCase()}_ARCHIVE`, `${resourceName}:${id}`, requestId ?? null]
  );

  return { status: 200, ok: true, data: { id, archived: true, deleted_at: (archived.rows[0] as { deleted_at?: unknown })?.deleted_at } };
}

