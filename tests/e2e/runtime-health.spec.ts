import { expect, test } from "@playwright/test";

test.describe("NESTRA Pro — Production Runtime & Health API (MEGA 09)", () => {
  test("RT-01: GET /api/health returns 200 JSON with strict headers and schema", async ({ request }) => {
    const res = await request.get("/api/health");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"] || "").toContain("application/json");
    expect(res.headers()["cache-control"] || "").toContain("no-store");

    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data?.status).toBe("ok");
    expect(body.data?.mode).toBe("demo");
    expect(body.data?.service).toBe("NESTRA Pro");
    expect(body.data?.version).toBe("3.0.0");
    expect(body.data?.release).toBe("V3.0-RC1");
    expect(body.data?.cloudCoreVersion).toBe("3.0.0");
    expect(body.data?.transactionDomains).toBe(41);
    expect(body.data?.mapEngine).toBe("Smart Map V3.3");
    expect(body.data?.schemaVersion).toBe("3.0.0");
    expect(body.data?.dbVersion).toBe(4);
    expect(Number.isNaN(Date.parse(body.data?.timestamp))).toBe(false);
    expect(res.headers()["x-content-type-options"]).toBe("nosniff");
  });

  test("RT-02: Unknown API route returns HTTP 404 JSON (not HTML fallback)", async ({ request }) => {
    const res = await request.get("/api/non-existent-endpoint");
    expect(res.status()).toBe(404);
    expect(res.headers()["content-type"] || "").toContain("application/json");
    const body = await res.json();
    expect(body.success).toBe(false);
    expect(body.error?.code).toBe("NOT_FOUND");
  });

  test("RT-03: Valid SPA deep-link returns HTTP 200 HTML", async ({ request }) => {
    const res = await request.get("/host/room-transfer");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"] || "").toContain("text/html");
    const html = await res.text();
    expect(html).toContain("<div id=\"root\">");
  });

  test("RT-04: Missing static asset returns HTTP 404 (not index.html)", async ({ request }) => {
    const jsRes = await request.get("/assets/missing-bundle-check.js");
    expect(jsRes.status()).toBe(404);
    expect(jsRes.headers()["content-type"] || "").not.toContain("text/html");

    const cssRes = await request.get("/assets/missing-style-check.css");
    expect(cssRes.status()).toBe(404);
    expect(cssRes.headers()["content-type"] || "").not.toContain("text/html");
  });

  test("RT-05: Map page renders Leaflet interactive map without card overflow", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/ban-do");
    await expect(page.locator(".leaflet-container")).toBeVisible({ timeout: 10_000 });
    await expect(page.locator("body")).toContainText(/Bản đồ tìm phòng thông minh|Smart Room Search Map/i);
    const hasOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(hasOverflow).toBe(false);
  });

  test("RT-06: One-Time Service Setup Center renders all integrations without leaking secrets", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/admin/service-setup");
    await expect(page.locator("body")).toContainText(/Trung tâm thiết lập dịch vụ|One-Time Service Setup Center/i, { timeout: 10_000 });
    await expect(page.locator("body")).toContainText("PAYOS_CHECKSUM_KEY");
    await expect(page.locator("body")).toContainText("SUPABASE_SERVICE_ROLE_KEY");
    await expect(page.locator("body")).toContainText(/DEMO_ONLY|NOT_CONFIGURED|CONFIGURED|VERIFIED|CONNECTED/);
    const text = await page.locator("body").innerText();
    expect(text).not.toMatch(/sk-live-|AIza[A-Za-z0-9_-]{20,}/);
  });

  test("RT-07: Smart Map V3.1 filter drawer exposes area & amenity controls and resets cleanly", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/ban-do");
    await page.getByRole("button", { name: /Bộ lọc|Filters/i }).click();
    await expect(page.getByLabel(/Diện tích tối thiểu|Minimum area/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /Máy lạnh|A\/C/i })).toBeVisible();
    await page.getByRole("button", { name: /Máy lạnh|A\/C/i }).click();
    await page.getByRole("button", { name: /Đặt lại|Reset/i }).click();
  });

  test("RT-08: /api/v1/* Cloud Core endpoints fail closed when unconfigured and enforce upload policy", async ({ request }) => {
    const diagRes = await request.get("/api/v1/diagnostics");
    expect([401, 503]).toContain(diagRes.status());
    expect(diagRes.headers()["content-type"] || "").toContain("application/json");

    const payosRes = await request.post("/api/v1/webhooks/payos", { data: {} });
    expect([400, 503]).toContain(payosRes.status());
    expect(payosRes.headers()["content-type"] || "").toContain("application/json");

    const connectRes = await request.post("/api/v1/connect/events", { data: {} });
    expect([400, 503]).toContain(connectRes.status());
    expect(connectRes.headers()["content-type"] || "").toContain("application/json");

    const validUpload = await request.post("/api/v1/storage/validate-upload", {
      data: {
        organizationId: "org-demo-1",
        category: "property_image",
        fileName: "facade.webp",
        mimeType: "image/webp",
        sizeBytes: 245760,
      },
    });
    expect(validUpload.status()).toBe(200);
    const validBody = await validUpload.json();
    expect(validBody.success).toBe(true);
    expect(validBody.data?.bucketVisibility).toBe("PUBLIC_CDN");

    const badExt = await request.post("/api/v1/storage/validate-upload", {
      data: {
        organizationId: "org-demo-1",
        category: "property_image",
        fileName: "malware.exe",
        mimeType: "application/x-msdownload",
        sizeBytes: 1024,
      },
    });
    expect(badExt.status()).toBe(400);

    const traversal = await request.post("/api/v1/storage/validate-upload", {
      data: {
        organizationId: "org-demo-1",
        category: "contract_document",
        fileName: "../secret.pdf",
        mimeType: "application/pdf",
        sizeBytes: 2048,
      },
    });
    expect(traversal.status()).toBe(400);
  });

  test("RT-09: Cloud Core V2 backend endpoints fail closed (503/401) without DB/JWT/CRON config", async ({ request }) => {
    for (const url of [
      "/api/v1/auth",
      "/api/v1/resource?resource=properties",
      "/api/v1/bi",
      "/api/v1/saas",
    ]) {
      const r = await request.get(url);
      expect([401, 503]).toContain(r.status());
      expect(r.headers()["content-type"] || "").toContain("application/json");
    }

    const intentRes = await request.post("/api/v1/payments/intents", { data: {} });
    expect([401, 503]).toContain(intentRes.status());

    const jobsRes = await request.post("/api/v1/jobs", { data: {} });
    expect([401, 503]).toContain(jobsRes.status());
  });

  test("RT-10: /api/v1/commands fails closed (503/401) and /auth cutover UI loads cleanly", async ({ request, page }) => {
    const cmdRes = await request.post("/api/v1/commands", {
      data: { command: "PERIOD_CLOSE", payload: { period: "2026-12" }, idempotencyKey: "rt10" },
    });
    expect([401, 503]).toContain(cmdRes.status());
    expect(cmdRes.headers()["content-type"] || "").toContain("application/json");

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/auth");
    await expect(page.locator("body")).toContainText(/Production Account & Workspace|Tài khoản & Không gian Production/i, { timeout: 10_000 });
    await expect(page.locator("body")).toContainText(/DEMO|PRODUCTION|STAGING/);
    await expect(page.locator("body")).toContainText("3.0.0");
    const hasOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(hasOverflow).toBe(false);
  });

  test("RT-11: Smart Map V3.3 exposes location search and OpenStreetMap directions link", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/ban-do");
    await expect(page.locator(".leaflet-container")).toBeVisible({ timeout: 10_000 });
    const searchInput = page.getByLabel(/Tìm khu vực, phường, đường|Search area or street/i);
    await expect(searchInput).toBeVisible();
    await expect(page.getByRole("link", { name: /Chỉ đường|Route/i }).first()).toBeVisible();
    await searchInput.fill("zz-no-match-check");
    await expect(page.locator("body")).toContainText(/Không tìm thấy phòng phù hợp|No matching rooms/i);
    await searchInput.fill("");
    await expect(page.getByRole("link", { name: /Xem|View/i }).first()).toBeVisible();
  });
});
