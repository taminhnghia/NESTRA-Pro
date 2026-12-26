import { afterAll, beforeAll, describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { SignJWT } from "jose";
import type { DatabaseClient, DbExecutor, DbQueryResult, QueryResultRow } from "@/shared/db/database";
import { runMigrations } from "@/shared/db/migrator";
import { onboardOrganizationAtomic, resolveServerAuthContext } from "@/shared/auth/jwtAuth";
import {
  createBusinessResource,
  getBusinessResourceById,
  listBusinessResource,
  updateBusinessResource,
  BUSINESS_RESOURCE_REGISTRY,
} from "@/shared/api/businessResourceRouter";
import {
  checkoutResidentAtomic,
  createContractAtomic,
  createReservationAtomic,
  getPaymentHistory,
  issueInvoiceAtomic,
  resolvePeriodVN,
  signContractAtomic,
} from "@/shared/services/TransactionEngineV4";
import { createPayOSPaymentIntent, processPayOSWebhookDurable } from "@/shared/services/PayOSPaymentEngine";
import { computePayOSSignature } from "@/shared/cloudCore";
import { computePortfolioBI } from "@/shared/services/BIReportingEngine";
import { seedSubscriptionPlansIdempotent } from "@/shared/services/SaaSServerEngine";
import { renderEmailTemplate } from "@/shared/services/NotificationProcessorV2";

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
    withTransaction: async (fn) =>
      pglite.transaction(async (tx) => {
        const executor: DbExecutor = {
          query: (text, params) => execOn(tx, text, params),
          exec: async (sql) => {
            await tx.exec(sql);
          },
        };
        return fn(executor);
      }),
    withAuthContext: async (auth, fn) =>
      client.withTransaction(async (tx) => {
        await tx.query("SELECT set_config('request.jwt.claim.sub', $1, true)", [auth.userId]);
        if (auth.role) await tx.query("SELECT set_config('request.jwt.claim.role', $1, true)", [auth.role]);
        return fn(tx);
      }),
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

function countApiFiles(dir: string): number {
  let count = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) count += countApiFiles(full);
    else if (entry.name.endsWith(".ts") || entry.name.endsWith(".js")) count += 1;
  }
  return count;
}

describe("NESTRA PRO V3.0 — Customer Zero End-to-End Certification (Real PGlite)", () => {
  let pg: PGlite;
  let db: DatabaseClient;

  const JWT_SECRET = "v30-customer-zero-hs256-signing-secret-32chars";
  const ISSUER = "https://v30-test.supabase.co/auth/v1";
  const AUDIENCE = "authenticated";
  const PAYOS_KEY = "v30-payos-checksum-key-real-hmac";

  const userA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const userB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

  const mintJwt = async (sub: string, email: string) => {
    const now = Math.floor(Date.now() / 1000);
    return new SignJWT({ email, role: "authenticated" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(sub)
      .setIssuer(ISSUER)
      .setAudience(AUDIENCE)
      .setIssuedAt(now)
      .setExpirationTime(now + 3600)
      .sign(new TextEncoder().encode(JWT_SECRET));
  };

  beforeAll(async () => {
    pg = new PGlite();
    db = createPGliteClient(pg);
    const mig = await runMigrations(db, { installSupabaseAuthShim: true });
    expect(mig.totalKnown).toBe(7);
    expect(mig.applied.length).toBe(7);

    // Verify idempotent re-run applies 0 migrations
    const rerun = await runMigrations(db, { installSupabaseAuthShim: true });
    expect(rerun.applied.length).toBe(0);
    expect(rerun.skipped.length).toBe(7);

    await seedSubscriptionPlansIdempotent(db);
  });

  afterAll(async () => {
    await db.close();
  });

  it("V30-01: enforces Vercel Hobby 12-function cap and exposes 29 registered business resources", () => {
    const fnCount = countApiFiles(path.resolve("api"));
    expect(fnCount).toBeLessThanOrEqual(12);
    expect(fnCount).toBe(12);
    expect(Object.keys(BUSINESS_RESOURCE_REGISTRY).length).toBe(29);
    expect(BUSINESS_RESOURCE_REGISTRY.reservations).toBeDefined();
    expect(BUSINESS_RESOURCE_REGISTRY.contract_signatures).toBeDefined();
  });

  it("V30-02: completes full Customer Zero lifecycle with persistence, reconciliation, and cross-tenant isolation", async () => {
    const tokenA = await mintJwt(userA, "owner-a@nestra.vn");
    const tokenB = await mintJwt(userB, "owner-b@nestra.vn");

    // 1. Fail-closed unauthenticated onboarding check
    const noTok = await onboardOrganizationAtomic({
      db,
      authHeader: null,
      name: "Should Fail",
      orgType: "landlord",
      city: "TP.HCM",
      jwtConfig: { jwtSecret: JWT_SECRET, issuer: ISSUER, audience: AUDIENCE },
    });
    expect(noTok.ok).toBe(false);
    if (!noTok.ok) expect(noTok.status).toBe(401);

    // 2. Customer Zero A & B onboard their own isolated organizations
    const obA = await onboardOrganizationAtomic({
      db,
      authHeader: `Bearer ${tokenA}`,
      name: "NESTRA Customer Zero A",
      orgType: "building_operator",
      city: "TP.HCM",
      fullName: "Nguyen Van A",
      jwtConfig: { jwtSecret: JWT_SECRET, issuer: ISSUER, audience: AUDIENCE },
    });
    expect(obA.ok).toBe(true);
    if (!obA.ok) return;
    expect(obA.data.membership.role).toBe("org_owner");
    const orgA = obA.data.organization.id;

    const obB = await onboardOrganizationAtomic({
      db,
      authHeader: `Bearer ${tokenB}`,
      name: "Other Tenant B",
      orgType: "landlord",
      city: "Ha Noi",
      jwtConfig: { jwtSecret: JWT_SECRET, issuer: ISSUER, audience: AUDIENCE },
    });
    expect(obB.ok).toBe(true);
    if (!obB.ok) return;
    const orgB = obB.data.organization.id;

    const authA = await resolveServerAuthContext({
      db,
      authHeader: `Bearer ${tokenA}`,
      requestedOrgId: orgA,
      jwtConfig: { jwtSecret: JWT_SECRET, issuer: ISSUER, audience: AUDIENCE },
    });
    const authB = await resolveServerAuthContext({
      db,
      authHeader: `Bearer ${tokenB}`,
      requestedOrgId: orgB,
      jwtConfig: { jwtSecret: JWT_SECRET, issuer: ISSUER, audience: AUDIENCE },
    });
    expect(authA.ok && authB.ok).toBe(true);
    if (!authA.ok || !authB.ok) return;

    // 3. Cross-org session header attack is strictly denied
    const crossSession = await resolveServerAuthContext({
      db,
      authHeader: `Bearer ${tokenB}`,
      requestedOrgId: orgA,
      jwtConfig: { jwtSecret: JWT_SECRET, issuer: ISSUER, audience: AUDIENCE },
    });
    expect(crossSession.ok).toBe(false);
    if (!crossSession.ok) expect(crossSession.status).toBe(403);

    // 4. Create Property -> Building -> Room -> Listing -> Tenant
    const prop = await createBusinessResource(db, authA.ctx, "properties", {
      name: "Can Ho Saigon Center",
      property_mode: "DIRECT_OWNED",
      city: "TP.HCM",
      ward: "Ben Nghe",
    });
    expect(prop.ok).toBe(true);
    const propertyId = String(prop.data!.id);

    const bld = await createBusinessResource(db, authA.ctx, "buildings", {
      property_id: propertyId,
      name: "Saigon Tower A",
      slug: `saigon-tower-a-${Date.now()}`,
      city: "TP.HCM",
      ward: "Ben Nghe",
      lat: 10.7769,
      lng: 106.7009,
      location_confirmed: true,
      floors_count: 5,
    });
    expect(bld.ok).toBe(true);
    const buildingId = String(bld.data!.id);

    const room = await createBusinessResource(db, authA.ctx, "rooms", {
      building_id: buildingId,
      code: "P-101",
      floor_number: 1,
      room_type: "studio",
      area_m2: 28,
      base_rent_vnd: 6_500_000,
      deposit_vnd: 6_500_000,
    });
    expect(room.ok).toBe(true);
    const roomId = String(room.data!.id);

    const listing = await createBusinessResource(db, authA.ctx, "listings", {
      room_id: roomId,
      slug: `studio-p101-${Date.now()}`,
      title: "Studio Q1 full noi that",
      description: "Gan UEH & Metro",
      is_published: true,
      location_confirmed: true,
    });
    expect(listing.ok).toBe(true);

    const tenant = await createBusinessResource(db, authA.ctx, "tenants", {
      full_name: "Tran Thi C",
      email: "tenant-c@nestra.vn",
      phone_masked: "090***4567",
      status: "ACTIVE",
    });
    expect(tenant.ok).toBe(true);
    const tenantId = String(tenant.data!.id);

    // 5. Reservation hold + duplicate idempotency check
    const rsv = await createReservationAtomic(db, {
      organizationId: orgA,
      actorUserId: userA,
      actorRole: "org_owner",
      roomId,
      tenantId,
      prospectName: "Tran Thi C",
      holdDepositVnd: 1_000_000,
      idempotencyKey: "cz-rsv-1",
    });
    expect(rsv.duplicate).toBe(false);
    const rsvDup = await createReservationAtomic(db, {
      organizationId: orgA,
      actorUserId: userA,
      actorRole: "org_owner",
      roomId,
      tenantId,
      prospectName: "Tran Thi C",
      holdDepositVnd: 1_000_000,
      idempotencyKey: "cz-rsv-1",
    });
    expect(rsvDup.duplicate).toBe(true);
    expect(rsvDup.reservationId).toBe(rsv.reservationId);

    // 6. Contract creation (move-in) + immutable e-signature
    const contract = await createContractAtomic(db, {
      organizationId: orgA,
      actorUserId: userA,
      actorRole: "org_owner",
      code: "HD-CZ-001",
      roomId,
      tenantId,
      monthlyRentVnd: 6_500_000,
      depositVnd: 6_500_000,
      startDate: "2026-12-01",
      endDate: "2027-12-01",
      idempotencyKey: "cz-contract-1",
    });
    expect(contract.duplicate).toBe(false);

    const sig1 = await signContractAtomic(db, {
      organizationId: orgA,
      actorUserId: userA,
      actorRole: "org_owner",
      contractId: contract.contractId,
      signerName: "Nguyen Van A",
      signerRole: "org_owner",
      signerEmail: "owner-a@nestra.vn",
      sourceIp: "203.0.113.10",
    });
    expect(sig1.duplicate).toBe(false);
    expect(sig1.documentSha256).toHaveLength(64);
    const sigDup = await signContractAtomic(db, {
      organizationId: orgA,
      actorUserId: userA,
      actorRole: "org_owner",
      contractId: contract.contractId,
      signerName: "Nguyen Van A",
      signerRole: "org_owner",
      signerEmail: "owner-a@nestra.vn",
    });
    expect(sigDup.duplicate).toBe(true);

    // 7. Utility meter + Invoice issuance + PayOS intent + Webhook reconciliation
    const meter = await createBusinessResource(db, authA.ctx, "utility_meters", {
      room_id: roomId,
      meter_type: "ELECTRICITY",
      serial_number: `EL-${Date.now()}`,
      last_reading: 100,
    });
    expect(meter.ok).toBe(true);

    const period = resolvePeriodVN();
    const inv = await issueInvoiceAtomic(db, {
      organizationId: orgA,
      actorUserId: userA,
      actorRole: "org_owner",
      contractId: contract.contractId,
      code: "INV-CZ-001",
      period,
      dueDate: "2027-01-05",
      totalVnd: 6_800_000,
      idempotencyKey: "cz-inv-1",
    });
    expect(inv.invoiceId).toBeTruthy();

    const intent = await createPayOSPaymentIntent(db, {
      organizationId: orgA,
      invoiceId: inv.invoiceId,
      idempotencyKey: "cz-payos-1",
    });
    expect(intent.ok).toBe(true);
    if (!intent.ok) return;

    const webhookData = {
      orderCode: Number(intent.orderCode),
      amount: 6_800_000,
      reference: "PAYOS-CZ-REF-001",
      currency: "VND",
      description: "Thanh toan INV-CZ-001",
    };
    const webhookRes = await processPayOSWebhookDurable(db, {
      body: { code: "00", success: true, data: webhookData, signature: computePayOSSignature(webhookData, PAYOS_KEY) },
      checksumKey: PAYOS_KEY,
    });
    expect(webhookRes.ok).toBe(true);
    expect(webhookRes.status).toBe(200);

    // Duplicate webhook replay must NOT double-post
    const webhookDup = await processPayOSWebhookDurable(db, {
      body: { code: "00", success: true, data: webhookData, signature: computePayOSSignature(webhookData, PAYOS_KEY) },
      checksumKey: PAYOS_KEY,
    });
    expect(webhookDup.ok).toBe(true);
    expect(webhookDup.code).toBe("DUPLICATE_REFERENCE");

    const history = await getPaymentHistory(db, { organizationId: orgA, invoiceId: inv.invoiceId });
    expect(history.payments.length).toBe(1);
    expect(history.intents.length).toBe(1);

    // 8. Maintenance ticket create & update
    const ticket = await createBusinessResource(db, authA.ctx, "maintenance_tickets", {
      building_id: buildingId,
      room_id: roomId,
      title: "Bao tri may lanh",
      description: "Ve sinh loc gio va kiem tra gas dinh ky.",
      priority: "MEDIUM",
      status: "OPEN",
      cost_vnd: 250_000,
    });
    expect(ticket.ok).toBe(true);
    const ticketUpd = await updateBusinessResource(db, authA.ctx, "maintenance_tickets", String(ticket.data!.id), {
      status: "RESOLVED",
    });
    expect(ticketUpd.ok).toBe(true);

    // 9. Checkout resident & isolate deposit liability
    const out = await checkoutResidentAtomic(db, {
      organizationId: orgA,
      actorUserId: userA,
      actorRole: "org_owner",
      contractId: contract.contractId,
      refundVnd: 6_000_000,
      forfeitVnd: 500_000,
      checkoutDate: "2026-12-26",
      idempotencyKey: "cz-checkout-1",
    });
    expect(out.ok).toBe(true);

    // 10. BI financial report reconciliation (rent collected excludes security deposit!)
    const bi = await computePortfolioBI(db, orgA, period);
    expect(bi.totalRooms).toBe(1);
    expect(bi.cashCollectionsVnd).toBe(6_800_000);
    expect(bi.receivablesVnd).toBe(0);
    expect(bi.depositLiabilityHeldVnd).toBe(0);

    // 11. Strict cross-tenant denial on Org A data from Org B
    const orgBReadProp = await getBusinessResourceById(db, authB.ctx, "properties", propertyId);
    expect(orgBReadProp.ok).toBe(false);
    expect(orgBReadProp.status).toBe(404);

    const orgBListRooms = await listBusinessResource(db, authB.ctx, "rooms");
    expect(orgBListRooms.ok).toBe(true);
    expect(orgBListRooms.data?.total).toBe(0);

    const orgBHistory = await getPaymentHistory(db, { organizationId: orgB, invoiceId: inv.invoiceId });
    expect(orgBHistory.payments.length).toBe(0);
    expect(orgBHistory.intents.length).toBe(0);
  });

  it("V30-03: renders bilingual email templates with strict HTML escaping and blocks javascript: URLs", () => {
    const vi = renderEmailTemplate("INVOICE_ISSUED", "vi", {
      name: "<script>alert(1)</script>",
      reference: "INV-99",
      amount: "5.000.000 đ",
      actionUrl: "javascript:alert(1)",
    });
    expect(vi.html).not.toContain("<script>");
    expect(vi.html).toContain("&lt;script&gt;");
    expect(vi.html).toContain('href="#"');
    expect(vi.subject).toContain("INV-99");

    const en = renderEmailTemplate("PAYMENT_CONFIRMED", "en", {
      name: "Alice",
      reference: "INV-99",
      amount: "5,000,000 VND",
      actionUrl: "https://nestra-pro.vercel.app/tenant/payments",
    });
    expect(en.html).toContain("https://nestra-pro.vercel.app/tenant/payments");
    expect(en.subject).toContain("Payment confirmed");
    expect(en.smtpConfigured).toBe(false);
  });
});
