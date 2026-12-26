import pg from "pg";

/**
 * NESTRA CLOUD CORE V2 — Unified PostgreSQL Database Client & Transaction Manager.
 * Works identically with production `pg.Pool` (Supabase / PostgreSQL / Cloud SQL)
 * and isolated test engines (`@electric-sql/pglite` implementing the same interface).
 */

export interface QueryResultRow {
  [column: string]: unknown;
}

export interface DbQueryResult<T extends QueryResultRow = QueryResultRow> {
  rows: T[];
  rowCount: number;
}

export interface DbExecutor {
  query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    params?: readonly unknown[]
  ): Promise<DbQueryResult<T>>;
  exec(sql: string): Promise<void>;
}

export interface DatabaseClient extends DbExecutor {
  readonly engine: "pg-pool" | "pglite";
  withTransaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T>;
  withAuthContext<T>(
    auth: { userId: string; role?: string },
    fn: (tx: DbExecutor) => Promise<T>
  ): Promise<T>;
  healthCheck(): Promise<{ ok: boolean; latencyMs: number; engine: string; error?: string }>;
  close(): Promise<void>;
}

const { Pool } = pg;

let sharedPoolClient: DatabaseClient | null = null;
let sharedPoolUrl: string | null = null;

export class PostgresDatabaseClient implements DatabaseClient {
  readonly engine = "pg-pool" as const;
  private readonly pool: pg.Pool;

  constructor(databaseUrl: string, options?: { max?: number; idleTimeoutMillis?: number }) {
    this.pool = new Pool({
      connectionString: databaseUrl,
      max: options?.max ?? 5, // serverless-friendly pool size
      idleTimeoutMillis: options?.idleTimeoutMillis ?? 10_000,
      connectionTimeoutMillis: 8_000,
      ssl: databaseUrl.includes("localhost") || databaseUrl.includes("127.0.0.1")
        ? undefined
        : { rejectUnauthorized: true },
    });
  }

  async query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    params?: readonly unknown[]
  ): Promise<DbQueryResult<T>> {
    const res = await this.pool.query(text, params ? [...params] : undefined);
    return {
      rows: (res.rows || []) as T[],
      rowCount: res.rowCount ?? res.rows?.length ?? 0,
    };
  }

  async exec(sql: string): Promise<void> {
    await this.pool.query(sql);
  }

  async withTransaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const tx: DbExecutor = {
        async query<R extends QueryResultRow = QueryResultRow>(text: string, params?: readonly unknown[]) {
          const res = await client.query(text, params ? [...params] : undefined);
          return { rows: (res.rows || []) as R[], rowCount: res.rowCount ?? res.rows?.length ?? 0 };
        },
        async exec(sql: string) {
          await client.query(sql);
        },
      };
      const result = await fn(tx);
      await client.query("COMMIT");
      return result;
    } catch (err) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw err;
    } finally {
      client.release();
    }
  }

  async withAuthContext<T>(
    auth: { userId: string; role?: string },
    fn: (tx: DbExecutor) => Promise<T>
  ): Promise<T> {
    return this.withTransaction(async (tx) => {
      await tx.query("SELECT set_config('request.jwt.claim.sub', $1, true)", [auth.userId]);
      if (auth.role) {
        await tx.query("SELECT set_config('request.jwt.claim.role', $1, true)", [auth.role]);
      }
      return fn(tx);
    });
  }

  async healthCheck(): Promise<{ ok: boolean; latencyMs: number; engine: string; error?: string }> {
    const started = Date.now();
    try {
      await this.query("SELECT 1 AS ok");
      return { ok: true, latencyMs: Date.now() - started, engine: this.engine };
    } catch (err) {
      return {
        ok: false,
        latencyMs: Date.now() - started,
        engine: this.engine,
        error: err instanceof Error ? err.message : "DB_HEALTH_CHECK_FAILED",
      };
    }
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}

export function getProductionDatabaseClient(): DatabaseClient | null {
  const url = process.env.DATABASE_URL?.trim() || "";
  if (!url) return null;
  if (sharedPoolClient && sharedPoolUrl === url) return sharedPoolClient;
  sharedPoolUrl = url;
  sharedPoolClient = new PostgresDatabaseClient(url);
  return sharedPoolClient;
}
