import { afterAll, beforeAll, describe, expect, it } from "vitest";
import crypto from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { SignJWT } from "jose";
import type { DatabaseClient, DbExecutor, DbQueryResult, QueryResultRow } from "@/shared/db/database";
import { runMigrations } from "@/shared/db/migrator";
import {
  checkDurableRateLimit,
  consumeReplayNonce,
  resolveServerAuthContext,
  verifySupabaseJwt,
} from "@/shared/auth/jwtAuth";
import {
  checkoutResidentAtomic,
  closeAccountingPeriodAtomic,
  createContractAtomic,
  createOwnerSettlementAtomic,
  fulfillMiniMartOrderAtomic,
  postBrokerCommissionAtomic,
  postPaymentAtomic,
  resolvePeriodVN,
  reversePaymentAtomic,
} from "@/shared/services/TransactionEngineV4";
import { createPayOSPaymentIntent, processPayOSWebhookDurable } from "@/shared/services/PayOSPaymentEngine";
import { ingestConnectEventDurable, recordConnectDeliveryFailure } from "@/shared/services/ConnectV3Engine";
import { computePayOSSignature, signServicePayload } from "@/shared/cloudCore";
import { createBusinessResource, listBusinessResource } from "@/shared/api/businessResourceRouter";
import { computePortfolioBI } from "@/shared/services/BIReportingEngine";
import { enforceServerOrgQuota, seedSubscriptionPlansIdempotent } from "@/shared/services/SaaSServerEngine";
import { enqueueNotificationDurable, processNotificationBatch } from "@/shared/services/NotificationProcessorV2";
import { issueSignedUploadRecord, verifyFileMagicBytes } from "@/shared/services/ObjectStorageEngine";
import { calculateRoadRouteServer, geocodeAddressServer } from "@/shared/services/GeoProviderAdapter";
import {
  ProductionRuntimeError,
  SupabaseProductionAdapter,
  selectActiveRepository,
} from "@/src/repositories/production/ProductionRepository";

/**
 * Wraps real @electric-sql/pglite (PostgreSQL WASM) in Cloud Core V2's DatabaseClient interface.
 */
function createPGliteClient(pglite: PGlite): DatabaseClient {
  const execOn = async <T extends QueryResultRow = QueryResultRow>(
    target: { query: (sql: string, params?: unknown[]) => Promise<{ rows: unknown[]; affectedRows?: number }> },
    text: string,
    params?: readonly unknown[]
  ): Promise<DbQueryResult<T>> => {
    const res = await target.query(text, params ? [...params] : undefined);
    const rows = (res.rows || []) as T[];
    return { rows, rowCount: res.affectedRows && res.affectedRows > 0 ? res.affectedRows : rows.length };
  };

  const client: DatabaseClient = {
    engine: "pglite",
    query: (text, params) => execOn(pglite, text, params),
    exec: async (sql) => {
      await pglite.exec(sql);
    },
    withTransaction: async (fn) => {
      return pglite.transaction(async (tx) => {
        const executor: DbExecutor = {
          query: (text, params) => execOn(tx, text, params),
          exec: async (sql) => {
            await tx.exec(sql);
          },
        };
        return fn(executor);
      });
    },
    withAuthContext: async (auth, fn) => {
      return client.withTransaction(async (tx) => {
        await tx.query("SELECT set_config('request.jwt.claim.sub', $1, true)", [auth.userId]);
        if (auth.role) {
          await tx.query("SELECT set_config('request.jwt.claim.role', $1, true)", [auth.role]);
        }
        return fn(tx);
      });
    },
    healthCheck: async () => {
      const start = Date.now();
      await pglite.query("SELECT 1");
      return { ok: true, latencyMs: Date.now() - start, engine: "pglite" };
    },
    close: async () => {
      await pglite.close();
    },
  };
  return client;
}

describe("SMP 13 — Real PostgreSQL (PGlite), JWT Auth, ACID Tx V4, PayOS & Connect V3", () => {
  let pg: PGlite;
  let db: DatabaseClient;

  const JWT_SECRET = "smp13-super-secret-hs256-signing-key-minimum-32-chars";
  const ISSUER = "https://smp13-test.supabase.co/auth/v1";
  const AUDIENCE = "authenticated";
  const PAYOS_KEY = "smp13-payos-checksum-key-real-hmac";
  const CONNECT_SECRET = "smp13-connect-v3-webhook-secret-real";

  let orgA = "";
  let orgB = "";
  let userOwnerA = "11111111-1111-4111-8111-111111111111";
  let userOwnerB = "22222222-2222-4222-8222-222222222222";
  let userBrokerA = "33333333-3333-4333-8333-333333333333";
  let buildingA = "";
  let roomA1 = "";
  let tenantA1 = "";
  let invoiceA1 = "";
  let contractA1 = "";
  let productA1 = "";
  let periodNow = resolvePeriodVN();

  const mintJwt = async (sub: string, opts?: { expSec?: number; aud?: string; iss?: string }) => {
    const now = Math.floor(Date.now() / 1000);
    return new SignJWT({ email: "user@nestra.test", role: "authenticated" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(sub)
      .setIssuer(opts?.iss ?? ISSUER)
      .setAudience(opts?.aud ?? AUDIENCE)
      .setIssuedAt(now)
      .setExpirationTime(now + (opts?.expSec ?? 3600))
      .sign(new TextEncoder().encode(JWT_SECRET));
  };

  beforeAll(async () => {
    pg = new PGlite();
    db = createPGliteClient(pg);
    const mig = await runMigrations(db, { installSupabaseAuthShim: true });
    expect(mig.applied.length).toBe(6);
    await seedSubscriptionPlansIdempotent(db);

    // Seed two isolated test organizations in isolated in-memory Postgres
    const oA = await db.query<{ id: string }>(
      `INSERT INTO organizations (name, slug, org_type, city) VALUES ('Org Alpha', 'org-alpha', 'building_operator', 'Ho Chi Minh') RETURNING id`
    );
    const oB = await db.query<{ id: string }>(
      `INSERT INTO organizations (name, slug, org_type, city) VALUES ('Org Beta', 'org-beta', 'landlord', 'Ha Noi') RETURNING id`
    );
    orgA = String(oA.rows[0].id);
    orgB = String(oB.rows[0].id);

    await db.query(
      `INSERT INTO user_profiles (id, email, full_name) VALUES
         ($1, 'ownerA@test.vn', 'Owner Alpha'),
         ($2, 'ownerB@test.vn', 'Owner Beta'),
         ($3, 'brokerA@test.vn', 'Broker Alpha')`,
      [userOwnerA, userOwnerB, userBrokerA]
    );
    await db.query(
      `INSERT INTO organization_memberships (organization_id, user_id, role, status) VALUES
         ($1, $3, 'org_owner', 'ACTIVE'),
         ($2, $4, 'org_owner', 'ACTIVE'),
         ($1, $5, 'broker', 'ACTIVE')`,
      [orgA, orgB, userOwnerA, userOwnerB, userBrokerA]
    );

    const bA = await db.query<{ id: string }>(
      `INSERT INTO buildings (organization_id, name, slug, city, ward, lat, lng, location_confirmed)
       VALUES ($1, 'Nestra Tower A', 'nestra-tower-a', 'Ho Chi Minh', 'Ben Nghe', 10.7769, 106.7009, TRUE) RETURNING id`,
      [orgA]
    );
    buildingA = String(bA.rows[0].id);

    const rA1 = await db.query<{ id: string }>(
      `INSERT INTO rooms (organization_id, building_id, code, floor_number, room_type, area_m2, base_rent_vnd, deposit_vnd)
       VALUES ($1, $2, 'A101', 1, 'studio', 28.5, 5000000, 5000000) RETURNING id`,
      [orgA, buildingA]
    );
    roomA1 = String(rA1.rows[0].id);

    const tA1 = await db.query<{ id: string }>(
      `INSERT INTO tenants (organization_id, full_name, email, status)
       VALUES ($1, 'Nguyen Van A', 'tenantA@test.vn', 'ACTIVE') RETURNING id`,
      [orgA]
    );
    tenantA1 = String(tA1.rows[0].id);

    const pA1 = await db.query<{ id: string }>(
      `INSERT INTO minimart_products (organization_id, sku, name, cost_price_vnd, sale_price_vnd, stock_qty)
       VALUES ($1, 'WATER-20L', 'Nuoc khoang 20L', 30000, 55000, 5) RETURNING id`,
      [orgA]
    );
    productA1 = String(pA1.rows[0].id);
  });

  afterAll(async () => {
    await db.close();
  });

  it("SMP13-01: executes migrations 001–006 idempotently from empty PostgreSQL and tracks schema_migrations", async () => {
    const rerun = await runMigrations(db, { installSupabaseAuthShim: true });
    expect(rerun.applied.length).toBe(0);
    expect(rerun.skipped.length).toBe(6);
    const migRows = await db.query<{ version: string }>("SELECT version FROM schema_migrations ORDER BY version");
    expect(migRows.rowCount).toBe(6);
  });

  it("SMP13-02: enforces real PostgreSQL safety CHECK constraints (non-negative stock, no CAMERA_META in ROOM)", async () => {
    await expect(
      db.query(
        `INSERT INTO smart_devices (organization_id, building_id, device_code, category, zone)
         VALUES ($1, $2, 'CAM-BAD-1', 'CAMERA_META', 'ROOM')`,
        [orgA, buildingA]
      )
    ).rejects.toThrow();

    await expect(
      db.query(
        `UPDATE minimart_products SET stock_qty = -1 WHERE id = $1`,
        [productA1]
      )
    ).rejects.toThrow();
  });

  it("SMP13-03: verifies real HS256 JWTs with jose and rejects expired, wrong-aud, wrong-iss, and tampered tokens", async () => {
    const valid = await mintJwt(userOwnerA);
    const okRes = await verifySupabaseJwt(valid, { jwtSecret: JWT_SECRET, issuer: ISSUER, audience: AUDIENCE });
    expect(okRes.ok).toBe(true);
    if (okRes.ok) expect(okRes.identity.userId).toBe(userOwnerA);

    const expired = await mintJwt(userOwnerA, { expSec: -60 });
    expect((await verifySupabaseJwt(expired, { jwtSecret: JWT_SECRET, issuer: ISSUER, audience: AUDIENCE })).ok).toBe(false);

    const wrongAud = await mintJwt(userOwnerA, { aud: "wrong-aud" });
    expect((await verifySupabaseJwt(wrongAud, { jwtSecret: JWT_SECRET, issuer: ISSUER, audience: AUDIENCE })).ok).toBe(false);

    const wrongIss = await mintJwt(userOwnerA, { iss: "https://evil.example" });
    expect((await verifySupabaseJwt(wrongIss, { jwtSecret: JWT_SECRET, issuer: ISSUER, audience: AUDIENCE })).ok).toBe(false);

    const tampered = valid.slice(0, -4) + "AAAA";
    expect((await verifySupabaseJwt(tampered, { jwtSecret: JWT_SECRET, issuer: ISSUER, audience: AUDIENCE })).ok).toBe(false);
  });

  it("SMP13-04: enforces strict cross-organization tenant isolation and logs unauthorized access to security_events", async () => {
    const tokenA = await mintJwt(userOwnerA);
    const allowed = await resolveServerAuthContext({
      db,
      authHeader: `Bearer ${tokenA}`,
      requestedOrgId: orgA,
      jwtConfig: { jwtSecret: JWT_SECRET, issuer: ISSUER, audience: AUDIENCE },
    });
    expect(allowed.ok).toBe(true);

    const denied = await resolveServerAuthContext({
      db,
      authHeader: `Bearer ${tokenA}`,
      requestedOrgId: orgB,
      jwtConfig: { jwtSecret: JWT_SECRET, issuer: ISSUER, audience: AUDIENCE },
    });
    expect(denied.ok).toBe(false);
    if (!denied.ok) expect(denied.status).toBe(403);

    const secEvts = await db.query("SELECT event_type FROM security_events WHERE event_type = 'CROSS_ORG_ACCESS_DENIED'");
    expect(secEvts.rowCount).toBeGreaterThanOrEqual(1);

    // Real PostgreSQL Business CRUD API refuses client-supplied orgId spoofing
    if (allowed.ok) {
      const created = await createBusinessResource(db, allowed.ctx, "properties", {
        organization_id: orgB, // spoofed! must be ignored
        name: "Alpha Property",
        property_mode: "DIRECT_OWNED",
        city: "Ho Chi Minh",
        ward: "Ben Nghe",
      });
      expect(created.status).toBe(201);
      expect(created.data?.organization_id).toBe(orgA);

      const listA = await listBusinessResource(db, allowed.ctx, "properties", { page: 1, pageSize: 10 });
      expect(listA.data?.total).toBe(1);
    }
  });

  it("SMP13-05: runs Transaction Engine V4 (move-in, deposit liability isolation, duplicate occupancy block, commission, settlement, minimart stock)", async () => {
    const c1 = await createContractAtomic(db, {
      organizationId: orgA,
      actorUserId: userOwnerA,
      actorRole: "org_owner",
      code: "HD-A101-01",
      roomId: roomA1,
      tenantId: tenantA1,
      monthlyRentVnd: 5_000_000,
      depositVnd: 5_000_000,
      startDate: "2026-12-01",
      endDate: "2027-12-01",
      idempotencyKey: "movein:hd-a101-01",
    });
    contractA1 = c1.contractId;
    expect(c1.duplicate).toBe(false);
    expect(c1.depositId).toBeTruthy();

    // Idempotent retry returns duplicate: true
    const c1Dup = await createContractAtomic(db, {
      organizationId: orgA,
      actorUserId: userOwnerA,
      actorRole: "org_owner",
      code: "HD-A101-01",
      roomId: roomA1,
      tenantId: tenantA1,
      monthlyRentVnd: 5_000_000,
      depositVnd: 5_000_000,
      startDate: "2026-12-01",
      endDate: "2027-12-01",
      idempotencyKey: "movein:hd-a101-01",
    });
    expect(c1Dup.duplicate).toBe(true);

    // Duplicate active occupancy on same room with NEW key must fail via PostgreSQL unique partial index!
    await expect(
      createContractAtomic(db, {
        organizationId: orgA,
        actorUserId: userOwnerA,
        actorRole: "org_owner",
        code: "HD-A101-CONFLICT",
        roomId: roomA1,
        tenantId: tenantA1,
        monthlyRentVnd: 5_000_000,
        depositVnd: 0,
        startDate: "2026-12-05",
        endDate: "2027-12-05",
        idempotencyKey: "movein:hd-a101-conflict",
      })
    ).rejects.toThrow();

    // Broker commission unique per (contract, broker)
    const comm1 = await postBrokerCommissionAtomic(db, {
      organizationId: orgA,
      actorUserId: userOwnerA,
      actorRole: "org_owner",
      contractId: contractA1,
      brokerUserId: userBrokerA,
      amountVnd: 2_500_000,
      policyRef: "POL-HALF-MONTH",
      idempotencyKey: "comm:hd-a101:brokerA",
    });
    expect(comm1.duplicate).toBe(false);
    await expect(
      postBrokerCommissionAtomic(db, {
        organizationId: orgA,
        actorUserId: userOwnerA,
        actorRole: "org_owner",
        contractId: contractA1,
        brokerUserId: userBrokerA,
        amountVnd: 2_500_000,
        policyRef: "POL-DUP",
        idempotencyKey: "comm:hd-a101:brokerA:dup",
      })
    ).rejects.toThrow();

    // Owner settlement math (gross 5,000,000 - expense 500,000 - fee 10% (500,000) = 4,000,000)
    const settle = await createOwnerSettlementAtomic(db, {
      organizationId: orgA,
      actorUserId: userOwnerA,
      actorRole: "org_owner",
      ownerUserId: userOwnerA,
      buildingId: buildingA,
      period: periodNow,
      grossRentCollectedVnd: 5_000_000,
      operatingExpenseVnd: 500_000,
      managementFeePercent: 10,
      idempotencyKey: "settle:a:1",
    });
    expect(settle.managementFeeVnd).toBe(500_000);
    expect(settle.netPayableVnd).toBe(4_000_000);

    // Mini Mart atomic order fulfillment (stock 5 -> buy 3 -> ok, buy 3 more -> rejected!)
    const mmOk = await fulfillMiniMartOrderAtomic(db, {
      organizationId: orgA,
      actorUserId: userOwnerA,
      actorRole: "org_owner",
      orderCode: "MM-001",
      items: [{ productId: productA1, qty: 3 }],
      idempotencyKey: "mm:001",
    });
    expect(mmOk.totalVnd).toBe(165_000);

    await expect(
      fulfillMiniMartOrderAtomic(db, {
        organizationId: orgA,
        actorUserId: userOwnerA,
        actorRole: "org_owner",
        orderCode: "MM-002",
        items: [{ productId: productA1, qty: 3 }],
        idempotencyKey: "mm:002",
      })
    ).rejects.toThrow(/không đủ tồn kho/i);
  });

  it("SMP13-06: runs durable PayOS payment intent + webhook reconciliation + cross-restart idempotency + reversal", async () => {
    const inv = await db.query<{ id: string }>(
      `INSERT INTO invoices (organization_id, code, contract_id, room_id, period, due_date, total_vnd, status)
       VALUES ($1, 'INV-A101-DEC', $2, $3, $4, CURRENT_DATE + 5, 5000000, 'ISSUED') RETURNING id`,
      [orgA, contractA1, roomA1, periodNow]
    );
    invoiceA1 = String(inv.rows[0].id);

    const intent = await createPayOSPaymentIntent(db, {
      organizationId: orgA,
      invoiceId: invoiceA1,
      idempotencyKey: "intent:inv-a101-dec",
    });
    expect(intent.ok).toBe(true);
    if (!intent.ok) return;

    // Invalid signature -> 401 + logged in security_events
    const badData = { orderCode: intent.orderCode, amount: 5_000_000, reference: "PAYOS_BAD_SIG", currency: "VND" };
    const badRes = await processPayOSWebhookDurable(db, {
      body: { code: "00", success: true, data: badData, signature: "deadbeef" },
      checksumKey: PAYOS_KEY,
    });
    expect(badRes.status).toBe(401);

    // Amount mismatch -> 409
    const mismatchData = { orderCode: intent.orderCode, amount: 4_000_000, reference: "PAYOS_MISMATCH", currency: "VND" };
    const mismatchRes = await processPayOSWebhookDurable(db, {
      body: {
        code: "00",
        success: true,
        data: mismatchData,
        signature: computePayOSSignature(mismatchData, PAYOS_KEY),
      },
      checksumKey: PAYOS_KEY,
    });
    expect(mismatchRes.status).toBe(409);

    // Valid PayOS webhook -> 200 RECONCILED (updates invoice to PAID + posts ledger + inbox!)
    const goodData = { orderCode: intent.orderCode, amount: 5_000_000, reference: "PAYOS_REF_OK_01", currency: "VND" };
    const goodEnvelope = {
      code: "00",
      success: true,
      data: goodData,
      signature: computePayOSSignature(goodData, PAYOS_KEY),
    };
    const okRes = await processPayOSWebhookDurable(db, { body: goodEnvelope, checksumKey: PAYOS_KEY });
    expect(okRes.status).toBe(200);
    expect(okRes.data?.reconciled).toBe(true);
    expect(okRes.data?.invoiceStatus).toBe("PAID");

    // Retry delivery (simulates restart — ZERO in-memory Set involved!)
    const dupRes = await processPayOSWebhookDurable(db, { body: goodEnvelope, checksumKey: PAYOS_KEY });
    expect(dupRes.status).toBe(200);
    expect(dupRes.data?.duplicate).toBe(true);

    const payCount = await db.query<{ cnt: string }>("SELECT COUNT(*)::text AS cnt FROM payments WHERE invoice_id = $1", [invoiceA1]);
    expect(Number(payCount.rows[0].cnt)).toBe(1);

    // Reconcile real SQL BI report against ledger & deposit liability isolation
    const bi = await computePortfolioBI(db, orgA, periodNow);
    expect(bi.cashCollectionsVnd).toBe(5_000_000);
    expect(bi.recognizedRentRevenueVnd).toBe(5_000_000); // deposit excluded!
    expect(bi.depositLiabilityHeldVnd).toBe(5_000_000);
    expect(bi.miniMartSalesVnd).toBe(165_000);
    expect(bi.brokerCommissionLiabilitiesVnd).toBe(2_500_000);
    expect(bi.ownerLiabilitiesVnd).toBe(4_000_000);

    // Reverse payment + verify period lock blocks subsequent posting
    const paymentId = String(okRes.data?.paymentId);
    const rev = await reversePaymentAtomic(db, {
      organizationId: orgA,
      actorUserId: userOwnerA,
      actorRole: "org_owner",
      paymentId,
      reason: "Customer transferred twice",
      idempotencyKey: "rev:payos:01",
    });
    expect(rev.duplicate).toBe(false);

    await closeAccountingPeriodAtomic(db, {
      organizationId: orgA,
      actorUserId: userOwnerA,
      actorRole: "org_owner",
      period: periodNow,
    });
    await expect(
      postPaymentAtomic(db, {
        organizationId: orgA,
        actorUserId: userOwnerA,
        actorRole: "org_owner",
        invoiceId: invoiceA1,
        amountVnd: 1_000_000,
        provider: "CASH",
        idempotencyKey: "pay:after-lock",
      })
    ).rejects.toThrow(/đã khóa/i);

    // Reopen period and verify checkout completes cleanly
    await db.query("UPDATE accounting_periods SET status = 'OPEN' WHERE organization_id = $1 AND period = $2", [orgA, periodNow]);
    const out = await checkoutResidentAtomic(db, {
      organizationId: orgA,
      actorUserId: userOwnerA,
      actorRole: "org_owner",
      contractId: contractA1,
      refundVnd: 5_000_000,
      forfeitVnd: 0,
      checkoutDate: new Date().toISOString().slice(0, 10),
      idempotencyKey: "checkout:a101",
    });
    expect(out.ok).toBe(true);
  });

  it("SMP13-07: runs durable NESTRA Connect V3 ingestion with DB replay nonce blocking, sync logs, and DLQ", async () => {
    const evt = {
      schemaVersion: "3.0.0",
      eventId: "evt_connect_v3_001",
      idempotencyKey: "connect:001",
      eventType: "LEAD_CREATED",
      organizationId: orgA,
      entityId: "lead-001",
      occurredAt: new Date().toISOString(),
      payload: { name: "Demo Lead" },
    };
    const rawBody = JSON.stringify(evt);
    const nowSec = Math.floor(Date.now() / 1000);
    const sig = signServicePayload(rawBody, nowSec, CONNECT_SECRET);

    const first = await ingestConnectEventDurable(db, {
      rawBody,
      body: evt,
      signatureHeader: sig,
      timestampHeader: String(nowSec),
      webhookSecret: CONNECT_SECRET,
      nowSeconds: nowSec,
    });
    expect(first.status).toBe(202);

    // Replay same timestamp + signature -> blocked by durable PostgreSQL replay_nonces!
    const replay = await ingestConnectEventDurable(db, {
      rawBody,
      body: evt,
      signatureHeader: sig,
      timestampHeader: String(nowSec),
      webhookSecret: CONNECT_SECRET,
      nowSeconds: nowSec,
    });
    expect(replay.status).toBe(409);
    expect(replay.code).toBe("REPLAY_DETECTED");

    // Exhausted outbox delivery routes to dead_letter_events
    await db.query(
      `INSERT INTO outbox_events (event_id, idempotency_key, organization_id, aggregate_type, aggregate_id, event_type, payload, status, attempts)
       VALUES ('out_dlq_1', 'out_dlq_key_1', $1, 'room', $2, 'ROOM_AVAILABILITY_UPDATED', '{}'::jsonb, 'PENDING', 2)`,
      [orgA, roomA1]
    );
    const failed = await recordConnectDeliveryFailure(db, {
      eventId: "out_dlq_1",
      organizationId: orgA,
      errorMessage: "HTTP 503",
      maxAttempts: 3,
    });
    expect(failed.status).toBe("DLQ");
  });

  it("SMP13-08: verifies durable DB rate limiter, Storage magic bytes + logs, Notifications DLQ, SaaS quotas, Geo no-fabrication, and fail-closed ProductionRepository", async () => {
    // Durable rate limit
    expect((await checkDurableRateLimit(db, { bucketKey: "ip:test", maxRequests: 2, windowSeconds: 60 })).allowed).toBe(true);
    expect((await checkDurableRateLimit(db, { bucketKey: "ip:test", maxRequests: 2, windowSeconds: 60 })).allowed).toBe(true);
    expect((await checkDurableRateLimit(db, { bucketKey: "ip:test", maxRequests: 2, windowSeconds: 60 })).allowed).toBe(false);

    // Replay nonce direct check
    expect(await consumeReplayNonce(db, { provider: "TEST", signature: "abc", timestampSeconds: 1000 })).toBe(true);
    expect(await consumeReplayNonce(db, { provider: "TEST", signature: "abc", timestampSeconds: 1000 })).toBe(false);

    // Storage magic bytes (PNG valid vs fake PNG rejected)
    expect(verifyFileMagicBytes("image/png", new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe(true);
    expect(verifyFileMagicBytes("image/png", new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00]))).toBe(false);

    const doc = await issueSignedUploadRecord(db, {
      organizationId: orgA,
      actorUserId: userOwnerA,
      category: "identity_document",
      fileName: "cccd.pdf",
      mimeType: "application/pdf",
      sizeBytes: 120_000,
      headerBytes: new Uint8Array([0x25, 0x50, 0x44, 0x46]),
    });
    expect(doc.ok).toBe(true);
    if (doc.ok) expect(doc.bucketVisibility).toBe("PRIVATE_SIGNED");

    // Notification outbox + preference opt-out + DLQ
    const n1 = await enqueueNotificationDurable(db, {
      organizationId: orgA,
      recipientUserId: userOwnerA,
      channel: "EMAIL",
      templateCode: "RENT_REMINDER",
      recipientAddress: "owner@example.com",
      payload: { month: periodNow },
      idempotencyKey: "notif:email:001",
    });
    expect(n1.queued).toBe(true);
    const batch = await processNotificationBatch(db, {
      maxAttempts: 1,
      sender: async () => ({ ok: false, error: "SMTP_DOWN" }),
    });
    expect(batch.dlq).toBeGreaterThanOrEqual(1);

    // SaaS DB quota check
    const q = await enforceServerOrgQuota(db, orgA, "buildings");
    expect(q.allowed).toBe(true);
    expect(q.limit).toBe(2);

    // Geo adapter never fabricates road routes when unconfigured
    expect((await geocodeAddressServer("Ben Nghe, Q1")).mode).toBe("NOT_CONFIGURED");
    expect((await calculateRoadRouteServer({ lat: 10.77, lng: 106.7 }, { lat: 10.78, lng: 106.71 })).mode).toBe("NOT_CONFIGURED");

    // ProductionRepository strictly refuses demo fallback
    const prodRepo = new SupabaseProductionAdapter("https://example.supabase.co");
    expect(() =>
      selectActiveRepository({
        runtimeEnv: "PRODUCTION",
        demoRepo: { mode: "indexeddb", load: async () => null, save: async () => true },
        productionRepo: { mode: "indexeddb", load: async () => null, save: async () => true },
      })
    ).toThrow(ProductionRuntimeError);

    await expect(prodRepo.load()).rejects.toThrow(/AUTH_REQUIRED/);
    expect(crypto.randomUUID()).toBeTruthy();
  });
});
