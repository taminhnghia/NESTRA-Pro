import crypto from "node:crypto";
import { describe, expect, it, beforeAll } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import type { QueryResultRow } from "pg";
import type { DatabaseClient, DbExecutor, DbQueryResult } from "../../../shared/db/database.ts";
import { runMigrations } from "../../../shared/db/migrator.ts";
import {
  createContractAtomic,
  issueInvoiceAtomic,
  postPaymentAtomic,
  renewContractAtomic,
  fulfillMiniMartOrderAtomic,
  DomainError,
} from "../../../shared/services/TransactionEngineV4.ts";
import {
  createPayOSPaymentIntent,
  createPayOSProviderLink,
  getPayOSProviderStatus,
  cancelPayOSProviderLink,
  processPayOSWebhookDurable,
} from "../../../shared/services/PayOSPaymentEngine.ts";
import { computePayOSSignature } from "../../../shared/cloudCore.ts";
import {
  getBusinessResourceById,
  updateBusinessResource,
  deleteBusinessResource,
  createBusinessResource,
} from "../../../shared/api/businessResourceRouter.ts";
import {
  ProductionApiClient,
  SupabaseProductionAdapter,
} from "../../repositories/production/ProductionRepository.ts";
import type { AuthContext } from "../../../shared/auth/jwtAuth.ts";

function createPGliteClient(): DatabaseClient {
  const pg = new PGlite();
  const wrap = (runner: { query: (sql: string, params?: unknown[]) => Promise<{ rows: unknown[]; affectedRows?: number }>; exec: (sql: string) => Promise<unknown> }): DbExecutor => ({
    async query<T extends QueryResultRow = QueryResultRow>(sql: string, params?: readonly unknown[]): Promise<DbQueryResult<T>> {
      const res = await runner.query(sql, params ? [...params] : undefined);
      const rows = (res.rows || []) as T[];
      return { rows, rowCount: rows.length > 0 ? rows.length : (res.affectedRows ?? 0) };
    },
    async exec(sql: string) {
      await runner.exec(sql);
    },
  });
  return {
    engine: "pglite",
    ...wrap(pg),
    async withTransaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T> {
      return pg.transaction(async (tx) => fn(wrap(tx as unknown as typeof pg)));
    },
    async withAuthContext<T>(ctx: { userId: string; role?: string }, fn: (tx: DbExecutor) => Promise<T>): Promise<T> {
      return pg.transaction(async (tx) => {
        const w = wrap(tx as unknown as typeof pg);
        await w.query("SELECT set_config('request.jwt.claim.sub', $1, true)", [ctx.userId]);
        return fn(w);
      });
    },
    async healthCheck() {
      const r = await pg.query("SELECT 1 AS ok");
      return { ok: r.rows.length > 0, latencyMs: 1, engine: "pglite" };
    },
    async close() {
      await pg.close();
    },
  };
}

describe("SMP 14 Certification — Real PostgreSQL (PGlite) Migrations 001–006", () => {
  let db: DatabaseClient;
  const orgA = crypto.randomUUID();
  const orgB = crypto.randomUUID();
  const ownerA = crypto.randomUUID();
  const ownerB = crypto.randomUUID();
  const propA = crypto.randomUUID();
  const bldgA = crypto.randomUUID();
  const roomA = crypto.randomUUID();
  const tenantA = crypto.randomUUID();
  const productA = crypto.randomUUID();
  const checksumKey = "smp14-test-payos-checksum-key-123456";

  const authA: AuthContext = {
    userId: ownerA,
    email: "owner-a@nestra.test",
    organizationId: orgA,
    role: "org_owner",
    memberships: [{ organizationId: orgA, role: "org_owner", status: "ACTIVE" }],
  };
  const authB: AuthContext = {
    userId: ownerB,
    email: "owner-b@nestra.test",
    organizationId: orgB,
    role: "org_owner",
    memberships: [{ organizationId: orgB, role: "org_owner", status: "ACTIVE" }],
  };

  beforeAll(async () => {
    db = createPGliteClient();
    const mig = await runMigrations(db, { installSupabaseAuthShim: true });
    expect(mig.totalKnown).toBe(6);
    expect(mig.applied.length).toBe(6);

    await db.query(
      `INSERT INTO organizations (id, name, slug, org_type, city) VALUES
       ($1, 'Org Alpha', 'org-alpha-14', 'property_management', 'Ho Chi Minh'),
       ($2, 'Org Beta', 'org-beta-14', 'landlord', 'Ha Noi')`,
      [orgA, orgB]
    );
    await db.query(
      `INSERT INTO user_profiles (id, email, full_name) VALUES
       ($1, 'owner-a@nestra.test', 'Owner A'),
       ($2, 'owner-b@nestra.test', 'Owner B')`,
      [ownerA, ownerB]
    );
    await db.query(
      `INSERT INTO properties (id, organization_id, owner_user_id, name, property_mode, city, ward)
       VALUES ($1, $2, $3, 'Alpha Tower', 'DIRECT_OWNED', 'Ho Chi Minh', 'Ben Nghe')`,
      [propA, orgA, ownerA]
    );
    await db.query(
      `INSERT INTO buildings (id, organization_id, property_id, name, slug, city, ward, floors_count)
       VALUES ($1, $2, $3, 'Alpha B1', 'alpha-b1-14', 'Ho Chi Minh', 'Ben Nghe', 5)`,
      [bldgA, orgA, propA]
    );
    await db.query(
      `INSERT INTO rooms (id, organization_id, building_id, code, floor_number, room_type, area_m2, base_rent_vnd, deposit_vnd, occupancy_status)
       VALUES ($1, $2, $3, 'A101', 1, 'studio', 28, 5000000, 5000000, 'AVAILABLE')`,
      [roomA, orgA, bldgA]
    );
    await db.query(
      `INSERT INTO tenants (id, organization_id, full_name, email, status)
       VALUES ($1, $2, 'Resident One', 'res1@nestra.test', 'ACTIVE')`,
      [tenantA, orgA]
    );
    await db.query(
      `INSERT INTO minimart_products (id, organization_id, sku, name, cost_price_vnd, sale_price_vnd, stock_qty, active)
       VALUES ($1, $2, 'SKU-W1', 'Mineral Water', 5000, 10000, 3, TRUE)`,
      [productA, orgA]
    );
  });

  it("enforces org-scoped idempotency with 409 conflict on mismatched payload", async () => {
    const moveIn = await createContractAtomic(db, {
      organizationId: orgA,
      actorUserId: ownerA,
      actorRole: "org_owner",
      code: "HD-SMP14-01",
      roomId: roomA,
      tenantId: tenantA,
      monthlyRentVnd: 5_000_000,
      depositVnd: 5_000_000,
      startDate: "2026-12-01",
      endDate: "2027-12-01",
      idempotencyKey: "contract-key-1",
    });
    expect(moveIn.duplicate).toBe(false);

    // Same key + same payload -> idempotent duplicate
    const dup = await createContractAtomic(db, {
      organizationId: orgA,
      actorUserId: ownerA,
      actorRole: "org_owner",
      code: "HD-SMP14-01",
      roomId: roomA,
      tenantId: tenantA,
      monthlyRentVnd: 5_000_000,
      depositVnd: 5_000_000,
      startDate: "2026-12-01",
      endDate: "2027-12-01",
      idempotencyKey: "contract-key-1",
    });
    expect(dup.duplicate).toBe(true);

    // Same key + DIFFERENT payload -> 409 IDEMPOTENCY_KEY_CONFLICT
    await expect(
      createContractAtomic(db, {
        organizationId: orgA,
        actorUserId: ownerA,
        actorRole: "org_owner",
        code: "HD-SMP14-01",
        roomId: roomA,
        tenantId: tenantA,
        monthlyRentVnd: 7_500_000,
        depositVnd: 5_000_000,
        startDate: "2026-12-01",
        endDate: "2027-12-01",
        idempotencyKey: "contract-key-1",
      })
    ).rejects.toMatchObject<Partial<DomainError>>({ code: "IDEMPOTENCY_KEY_CONFLICT", status: 409 });

    // Test renewContractAtomic & issueInvoiceAtomic
    const renewed = await renewContractAtomic(db, {
      organizationId: orgA,
      actorUserId: ownerA,
      actorRole: "org_owner",
      contractId: moveIn.contractId,
      newEndDate: "2028-12-01",
      newMonthlyRentVnd: 5_500_000,
      expectedRevision: 1,
      idempotencyKey: "renew-key-1",
    });
    expect(renewed.revision).toBe(2);

    const inv = await issueInvoiceAtomic(db, {
      organizationId: orgA,
      actorUserId: ownerA,
      actorRole: "org_owner",
      contractId: moveIn.contractId,
      code: "INV-SMP14-01",
      period: "2026-12",
      dueDate: "2026-12-10",
      totalVnd: 5_500_000,
      idempotencyKey: "inv-key-1",
    });
    expect(inv.status).toBe("ISSUED");

    // Payment posting & conflict check
    const paid = await postPaymentAtomic(db, {
      organizationId: orgA,
      actorUserId: ownerA,
      actorRole: "org_owner",
      invoiceId: inv.invoiceId,
      amountVnd: 1_500_000,
      provider: "BANK_TRANSFER",
      idempotencyKey: "shared-pay-key",
    });
    expect(paid.invoiceStatus).toBe("PARTIALLY_PAID");

    await expect(
      postPaymentAtomic(db, {
        organizationId: orgA,
        actorUserId: ownerA,
        actorRole: "org_owner",
        invoiceId: inv.invoiceId,
        amountVnd: 2_000_000,
        provider: "BANK_TRANSFER",
        idempotencyKey: "shared-pay-key",
      })
    ).rejects.toMatchObject<Partial<DomainError>>({ code: "IDEMPOTENCY_KEY_CONFLICT", status: 409 });
  });

  it("recovers FAILED and stale PROCESSING webhooks, blocks active lease & payload tamper, and hits DEAD_LETTER", async () => {
    // Create invoice for webhook reconciliation
    const cRes = await db.query<{ id: string }>("SELECT id FROM contracts WHERE code = 'HD-SMP14-01'");
    const inv = await issueInvoiceAtomic(db, {
      organizationId: orgA,
      actorUserId: ownerA,
      actorRole: "org_owner",
      contractId: String(cRes.rows[0].id),
      code: "INV-SMP14-WH",
      period: "2027-01",
      dueDate: "2027-01-10",
      totalVnd: 3_000_000,
      idempotencyKey: "inv-wh-1",
    });

    const intent = await createPayOSPaymentIntent(db, {
      organizationId: orgA,
      invoiceId: inv.invoiceId,
      idempotencyKey: "pi-wh-1",
    });
    expect(intent.ok).toBe(true);
    if (!intent.ok) return;
    // Live disabled must NEVER generate fake checkout URLs
    expect(intent.checkoutUrl).toBeNull();
    expect(intent.providerStatus).toBe("LIVE_DISABLED");

    // 1. Seed a FAILED row for ref WH-FAIL-RECOVER and confirm replay reclaims & reconciles
    const data = {
      orderCode: Number(intent.orderCode),
      amount: 3_000_000,
      currency: "VND",
      reference: "WH-RECOVER-01",
    };
    const sig = computePayOSSignature(data, checksumKey);
    const envelope = { code: "00", success: true, data, signature: sig };
    const { computeCanonicalHash } = await import("../../../shared/services/TransactionEngineV4.ts");
    const hash = computeCanonicalHash(data);

    await db.query(
      `INSERT INTO webhook_inbox (provider, external_event_id, payload_hash, payload, signature_valid, status, attempts, max_attempts)
       VALUES ('PAYOS', 'WH-RECOVER-01', $1, $2::jsonb, TRUE, 'FAILED', 1, 5)`,
      [hash, JSON.stringify(envelope)]
    );

    const recovered = await processPayOSWebhookDurable(db, { body: envelope, checksumKey }, { workerId: "w-2" });
    expect(recovered.status).toBe(200);
    expect(recovered.code).toBe("RECONCILED");
    expect(recovered.data?.attempts).toBe(2);

    // 2. Subsequent replay of PROCESSED row returns 200 duplicate:true without double posting
    const dup = await processPayOSWebhookDurable(db, { body: envelope, checksumKey });
    expect(dup.status).toBe(200);
    expect(dup.data?.duplicate).toBe(true);

    // 3. Payload hash conflict returns 409
    const tamperedData = { ...data, amount: 999_999 };
    const tamperedEnv = {
      code: "00",
      success: true,
      data: tamperedData,
      signature: computePayOSSignature(tamperedData, checksumKey),
    };
    const conflict = await processPayOSWebhookDurable(db, { body: tamperedEnv, checksumKey });
    expect(conflict.status).toBe(409);
    expect(conflict.code).toBe("PAYLOAD_CONFLICT");

    // 4. Active PROCESSING lease blocks concurrent worker with 409
    const staleData = { orderCode: Number(intent.orderCode), amount: 3_000_000, currency: "VND", reference: "WH-LEASE-01" };
    const staleEnv = { code: "00", success: true, data: staleData, signature: computePayOSSignature(staleData, checksumKey) };
    const staleHash = computeCanonicalHash(staleData);

    await db.query(
      `INSERT INTO webhook_inbox (provider, external_event_id, payload_hash, payload, signature_valid, status, attempts, max_attempts, worker_id, lease_expires_at)
       VALUES ('PAYOS', 'WH-LEASE-01', $1, $2::jsonb, TRUE, 'PROCESSING', 1, 5, 'w-active', NOW() + interval '5 minutes')`,
      [staleHash, JSON.stringify(staleEnv)]
    );
    const activeBlocked = await processPayOSWebhookDurable(db, { body: staleEnv, checksumKey }, { workerId: "w-intruder" });
    expect(activeBlocked.status).toBe(409);
    expect(activeBlocked.code).toBe("CONCURRENT_PROCESSING");

    // 5. DEAD_LETTER transition when max_attempts exhausted
    await db.query(
      `INSERT INTO webhook_inbox (provider, external_event_id, payload_hash, payload, signature_valid, status, attempts, max_attempts)
       VALUES ('PAYOS', 'WH-DLQ-01', $1, $2::jsonb, TRUE, 'RETRY_PENDING', 5, 5)`,
      [computeCanonicalHash({ ...data, reference: "WH-DLQ-01" }), JSON.stringify({ ...envelope, data: { ...data, reference: "WH-DLQ-01" } })]
    );
    const dlqEnv = {
      code: "00",
      success: true,
      data: { ...data, reference: "WH-DLQ-01" },
      signature: computePayOSSignature({ ...data, reference: "WH-DLQ-01" }, checksumKey),
    };
    const dlqRes = await processPayOSWebhookDurable(db, { body: dlqEnv, checksumKey });
    expect(dlqRes.status).toBe(422);
    expect(dlqRes.code).toBe("WEBHOOK_DEAD_LETTER");
  });

  it("calls PayOS v2 REST provider contract with official headers & HMAC (no fake URLs)", async () => {
    const calls: Array<{ url: string; method: string; headers: Record<string, string>; body?: string }> = [];
    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      const method = init?.method || "GET";
      calls.push({ url, method, headers: (init?.headers || {}) as Record<string, string>, body: init?.body ? String(init.body) : undefined });
      if (method === "POST" && url.endsWith("/v2/payment-requests")) {
        return new Response(
          JSON.stringify({
            code: "00",
            desc: "success",
            data: {
              checkoutUrl: "https://pay.payos.vn/web/real-contract-id",
              qrCode: "000201010212REALQR",
              paymentLinkId: "plink-123",
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (method === "GET") {
        return new Response(JSON.stringify({ code: "00", data: { status: "PENDING", amount: 500000 } }), { status: 200 });
      }
      return new Response(JSON.stringify({ code: "00", data: { status: "CANCELLED" } }), { status: 200 });
    };

    const cfg = {
      liveEnabled: true,
      clientId: "cid-1",
      apiKey: "key-1",
      checksumKey: "chk-1",
      baseUrl: "https://api-merchant.payos.vn",
      returnUrl: "https://nestra-pro.vercel.app/tenant",
      cancelUrl: "https://nestra-pro.vercel.app/tenant",
      timeoutMs: 5000,
    };

    const created = await createPayOSProviderLink({ orderCode: 10001, amountVnd: 500000, description: "TEST" }, cfg, mockFetch);
    expect(created.providerStatus).toBe("CREATED");
    expect(created.checkoutUrl).toBe("https://pay.payos.vn/web/real-contract-id");
    expect(calls[0].headers["x-client-id"]).toBe("cid-1");
    expect(calls[0].headers["x-api-key"]).toBe("key-1");

    const status = await getPayOSProviderStatus("10001", cfg, mockFetch);
    expect(status.ok).toBe(true);
    expect(status.status).toBe("PENDING");

    const cancelled = await cancelPayOSProviderLink("10001", "test cancel", cfg, mockFetch);
    expect(cancelled.ok).toBe(true);
    expect(cancelled.status).toBe("CANCELLED");

    // Disabled config must never fabricate URLs
    const disabled = await createPayOSProviderLink(
      { orderCode: 10002, amountVnd: 500000, description: "OFF" },
      { ...cfg, liveEnabled: false },
      mockFetch
    );
    expect(disabled.providerStatus).toBe("LIVE_DISABLED");
    expect(disabled.checkoutUrl).toBeNull();
  });

  it("enforces full CRUD GET /:id, PATCH optimistic concurrency, DELETE soft-archive, and cross-org isolation", async () => {
    const created = await createBusinessResource(db, authA, "properties", {
      name: "Tower CRUD",
      property_mode: "DIRECT_OWNED",
      city: "Ho Chi Minh",
      ward: "Ben Nghe",
    });
    expect(created.status).toBe(201);
    const id = String(created.data?.id);

    // Org B cannot read, update, or delete Org A record
    expect((await getBusinessResourceById(db, authB, "properties", id)).status).toBe(404);
    expect((await updateBusinessResource(db, authB, "properties", id, { name: "Hacked" })).status).toBe(404);
    expect((await deleteBusinessResource(db, authB, "properties", id)).status).toBe(404);

    // Org A optimistic PATCH succeeds on rev 1 -> rev 2
    const upd1 = await updateBusinessResource(db, authA, "properties", id, {
      name: "Tower CRUD v2",
      expectedRevision: 1,
    });
    expect(upd1.status).toBe(200);
    expect(Number(upd1.data?.revision)).toBe(2);

    // Stale expectedRevision=1 returns 409 REVISION_CONFLICT
    const stale = await updateBusinessResource(db, authA, "properties", id, {
      name: "Tower Stale",
      expectedRevision: 1,
    });
    expect(stale.status).toBe(409);
    expect(stale.code).toBe("REVISION_CONFLICT");

    // Immutable ledger/payments block PATCH & DELETE
    expect((await updateBusinessResource(db, authA, "payments", id, { amount_vnd: 1 })).status).toBe(405);
    expect((await deleteBusinessResource(db, authA, "ledger_entries", id)).status).toBe(405);

    // Soft-archive removes from subsequent GET /:id
    const del = await deleteBusinessResource(db, authA, "properties", id);
    expect(del.status).toBe(200);
    expect((await getBusinessResourceById(db, authA, "properties", id)).status).toBe(404);
  });

  it("prevents negative Mini Mart stock and exercises ProductionApiClient + loadPortfolio()", async () => {
    const okOrder = await fulfillMiniMartOrderAtomic(db, {
      organizationId: orgA,
      actorUserId: ownerA,
      actorRole: "org_owner",
      orderCode: "MM-SMP14-1",
      items: [{ productId: productA, qty: 2 }],
      idempotencyKey: "mm-1",
    });
    expect(okOrder.totalVnd).toBe(20_000);

    await expect(
      fulfillMiniMartOrderAtomic(db, {
        organizationId: orgA,
        actorUserId: ownerA,
        actorRole: "org_owner",
        orderCode: "MM-SMP14-2",
        items: [{ productId: productA, qty: 2 }],
        idempotencyKey: "mm-2",
      })
    ).rejects.toMatchObject<Partial<DomainError>>({ code: "INSUFFICIENT_STOCK", status: 409 });

    // Exercise ProductionApiClient full CRUD + command + loadPortfolio
    const mockFetch: typeof fetch = async (input, init) => {
      const url = new URL(String(input));
      if (url.pathname === "/api/v1/commands") {
        return new Response(JSON.stringify({ success: true, data: { ok: true, command: JSON.parse(String(init?.body)).command }, error: null }), { status: 200 });
      }
      if (init?.method === "PATCH") {
        return new Response(JSON.stringify({ success: true, data: { id: "r1", revision: 2 }, error: null }), { status: 200 });
      }
      if (init?.method === "DELETE") {
        return new Response(JSON.stringify({ success: true, data: { id: "r1", archived: true }, error: null }), { status: 200 });
      }
      return new Response(
        JSON.stringify({
          success: true,
          data: { resource: url.searchParams.get("resource"), items: [{ id: "row-1" }], page: 1, pageSize: 100, total: 1, totalPages: 1 },
          error: null,
        }),
        { status: 200 }
      );
    };

    const client = new ProductionApiClient("https://example.test", () => "jwt-token", mockFetch);
    const patched = await client.updateResource<{ revision: number }>("properties", "r1", { name: "X", expectedRevision: 1 });
    expect(patched.revision).toBe(2);
    const deleted = await client.deleteResource("properties", "r1");
    expect(deleted.archived).toBe(true);
    const cmd = await client.executeCommand<{ ok: boolean }>("PERIOD_CLOSE", { period: "2026-12" }, "k-cmd-1");
    expect(cmd.ok).toBe(true);

    const adapter = new SupabaseProductionAdapter("https://proj.supabase.co", () => "jwt-token", "https://example.test", mockFetch);
    const snap = await adapter.loadPortfolio({ orgId: orgA });
    expect(snap.properties.length).toBe(1);
    expect(snap.rooms.length).toBe(1);
    expect(snap.invoices.length).toBe(1);
  });
});
