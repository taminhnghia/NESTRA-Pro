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
    expect(body.data?.version).toBe("2.1.0");
    expect(body.data?.release).toBe("V2.1-RC1");
    expect(body.data?.transactionDomains).toBe(41);
    expect(body.data?.mapEngine).toBe("Smart Map V3.1");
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
    await expect(page.locator("body")).toContainText(/DEMO_ONLY|NOT_CONFIGURED|LIVE_VERIFIED|CONNECTED/);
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
});
