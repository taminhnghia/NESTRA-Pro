import type { DatabaseClient } from "../db/database.ts";
import { SAAS_PLAN_TEMPLATES, type SaaSPlanCode } from "../../src/services/SaaSSubscriptionService.ts";

/**
 * NESTRA SAAS SERVER ENGINE (SMP 13 — Phase 13).
 * Enforces plan quotas, entitlements, trial lifecycle, and usage metering against real PostgreSQL counts.
 * Commercial prices (`monthly_price_vnd`) remain NULL until approved by TIM.
 */

export async function seedSubscriptionPlansIdempotent(db: DatabaseClient): Promise<void> {
  for (const plan of Object.values(SAAS_PLAN_TEMPLATES)) {
    await db.query(
      `INSERT INTO subscription_plans (code, display_name, monthly_price_vnd, max_buildings, max_rooms, max_staff, max_storage_mb, entitlements, active)
       VALUES ($1, $2, NULL, $3, $4, $5, $6, $7::jsonb, TRUE)
       ON CONFLICT (code) DO UPDATE SET
         display_name = EXCLUDED.display_name,
         max_buildings = EXCLUDED.max_buildings,
         max_rooms = EXCLUDED.max_rooms,
         max_staff = EXCLUDED.max_staff,
         max_storage_mb = EXCLUDED.max_storage_mb,
         entitlements = EXCLUDED.entitlements`,
      [
        plan.code,
        plan.displayNameEn,
        plan.quotas.maxBuildings,
        plan.quotas.maxRooms,
        plan.quotas.maxStaff,
        plan.quotas.maxStorageMb,
        JSON.stringify(plan.entitlements),
      ]
    );
  }
}

export async function ensureOrgSubscription(
  db: DatabaseClient,
  organizationId: string,
  planCode: SaaSPlanCode = "starter"
): Promise<{ planCode: string; status: string; trialEndsAt: string | null }> {
  const existing = await db.query<{ plan_code: string; status: string; trial_ends_at: string | null }>(
    `SELECT plan_code, status, trial_ends_at FROM org_subscriptions WHERE organization_id = $1`,
    [organizationId]
  );
  if (existing.rowCount > 0) {
    return {
      planCode: existing.rows[0].plan_code,
      status: existing.rows[0].status,
      trialEndsAt: existing.rows[0].trial_ends_at,
    };
  }

  const trialDays = SAAS_PLAN_TEMPLATES[planCode].trialDays;
  const trialEndsAt = new Date(Date.now() + trialDays * 24 * 3600 * 1000).toISOString();
  await db.query(
    `INSERT INTO org_subscriptions (organization_id, plan_code, status, trial_ends_at, current_period_end)
     VALUES ($1, $2, 'TRIALING', $3::timestamptz, $3::timestamptz)`,
    [organizationId, planCode, trialEndsAt]
  );
  return { planCode, status: "TRIALING", trialEndsAt };
}

export async function enforceServerOrgQuota(
  db: DatabaseClient,
  organizationId: string,
  metric: "buildings" | "rooms" | "staff"
): Promise<{ allowed: boolean; current: number; limit: number | null; planCode: string; reason?: string }> {
  const sub = await ensureOrgSubscription(db, organizationId);
  const planRes = await db.query<{
    max_buildings: number | null;
    max_rooms: number | null;
    max_staff: number | null;
  }>(
    `SELECT max_buildings, max_rooms, max_staff FROM subscription_plans WHERE code = $1`,
    [sub.planCode]
  );
  const plan = planRes.rows[0];
  const limit =
    metric === "buildings"
      ? plan?.max_buildings ?? null
      : metric === "rooms"
        ? plan?.max_rooms ?? null
        : plan?.max_staff ?? null;

  let current = 0;
  if (metric === "buildings") {
    const r = await db.query<{ cnt: string }>(
      "SELECT COUNT(*)::text AS cnt FROM buildings WHERE organization_id = $1 AND deleted_at IS NULL",
      [organizationId]
    );
    current = Number(r.rows[0]?.cnt ?? 0);
  } else if (metric === "rooms") {
    const r = await db.query<{ cnt: string }>(
      "SELECT COUNT(*)::text AS cnt FROM rooms WHERE organization_id = $1 AND deleted_at IS NULL",
      [organizationId]
    );
    current = Number(r.rows[0]?.cnt ?? 0);
  } else {
    const r = await db.query<{ cnt: string }>(
      "SELECT COUNT(*)::text AS cnt FROM organization_memberships WHERE organization_id = $1 AND status = 'ACTIVE'",
      [organizationId]
    );
    current = Number(r.rows[0]?.cnt ?? 0);
  }

  if (limit !== null && current >= limit) {
    return {
      allowed: false,
      current,
      limit,
      planCode: sub.planCode,
      reason: `Vượt hạn mức gói ${sub.planCode} (${current}/${limit} cho ${metric}).`,
    };
  }
  return { allowed: true, current, limit, planCode: sub.planCode };
}

export async function recordOrgUsageSnapshot(
  db: DatabaseClient,
  organizationId: string,
  period: string
): Promise<{ buildings: number; rooms: number; staff: number }> {
  const b = await db.query<{ cnt: string }>("SELECT COUNT(*)::text AS cnt FROM buildings WHERE organization_id = $1 AND deleted_at IS NULL", [organizationId]);
  const r = await db.query<{ cnt: string }>("SELECT COUNT(*)::text AS cnt FROM rooms WHERE organization_id = $1 AND deleted_at IS NULL", [organizationId]);
  const s = await db.query<{ cnt: string }>("SELECT COUNT(*)::text AS cnt FROM organization_memberships WHERE organization_id = $1 AND status = 'ACTIVE'", [organizationId]);

  const counts = {
    buildings: Number(b.rows[0]?.cnt ?? 0),
    rooms: Number(r.rows[0]?.cnt ?? 0),
    staff: Number(s.rows[0]?.cnt ?? 0),
  };

  for (const [metricKey, qty] of Object.entries(counts)) {
    await db.query(
      `INSERT INTO usage_records (organization_id, metric_key, quantity, period, recorded_at)
       VALUES ($1, $2, $3, $4, NOW())
       ON CONFLICT (organization_id, metric_key, period) DO UPDATE SET
         quantity = EXCLUDED.quantity, recorded_at = NOW()`,
      [organizationId, metricKey, qty, period]
    );
  }
  return counts;
}
