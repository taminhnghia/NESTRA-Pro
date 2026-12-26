import fs from "node:fs";
import path from "node:path";
import type { DatabaseClient } from "./database.ts";

export const MIGRATION_FILES = [
  "001_core_multi_tenant.sql",
  "002_financial_and_rental_engine.sql",
  "003_operations_iot_minimart_connect.sql",
  "004_rls_and_security_policies.sql",
  "005_cloud_core_v2_durable_runtime.sql",
  "006_smp14_recovery_and_commands.sql",
  "007_v30_commercial_readiness.sql",
] as const;

export interface MigrationRunResult {
  applied: string[];
  skipped: string[];
  totalKnown: number;
}

/**
 * Executes ordered PostgreSQL migrations cleanly and idempotently.
 * Safe for both production `pg.Pool` and isolated `@electric-sql/pglite` verification.
 */
export async function runMigrations(
  db: DatabaseClient,
  options?: { migrationsDir?: string; installSupabaseAuthShim?: boolean }
): Promise<MigrationRunResult> {
  const dir = options?.migrationsDir ?? path.resolve(process.cwd(), "database/migrations");

  // Only used in isolated non-Supabase PostgreSQL test environments (never in prod)
  if (options?.installSupabaseAuthShim) {
    await db.exec(`
      CREATE SCHEMA IF NOT EXISTS auth;
      CREATE OR REPLACE FUNCTION auth.uid() RETURNS UUID AS $$
        SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::UUID;
      $$ LANGUAGE SQL STABLE;
      CREATE OR REPLACE FUNCTION auth.role() RETURNS TEXT AS $$
        SELECT COALESCE(NULLIF(current_setting('request.jwt.claim.role', true), ''), 'authenticated');
      $$ LANGUAGE SQL STABLE;
    `);
  }

  let appliedVersions = new Set<string>();
  try {
    const existing = await db.query<{ version: string }>("SELECT version FROM schema_migrations");
    appliedVersions = new Set(existing.rows.map((r) => r.version));
  } catch {
    // Table does not exist yet on empty database
  }

  const applied: string[] = [];
  const skipped: string[] = [];

  for (const fileName of MIGRATION_FILES) {
    const version = fileName.replace(/\.sql$/, "");
    if (appliedVersions.has(version)) {
      skipped.push(version);
      continue;
    }

    let sql = fs.readFileSync(path.join(dir, fileName), "utf8");
    // PGlite ships gen_random_uuid() natively in PG16+; skip pgcrypto extension if shim enabled
    if (options?.installSupabaseAuthShim) {
      sql = sql.replace(/CREATE\s+EXTENSION\s+IF\s+NOT\s+EXISTS\s+"?pgcrypto"?;/gi, "-- pgcrypto skipped in isolated test DB");
    }

    await db.withTransaction(async (tx) => {
      await tx.exec(sql);
      await tx.query(
        "INSERT INTO schema_migrations (version) VALUES ($1) ON CONFLICT (version) DO NOTHING",
        [version]
      );
    });
    applied.push(version);
  }

  return { applied, skipped, totalKnown: MIGRATION_FILES.length };
}
