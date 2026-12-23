import { expect, test } from "@playwright/test";
import { switchDemoAccount } from "./helpers/auth";

test.describe("NESTRA Pro E2E — Reliability, Recovery & Responsive (E35–E40)", () => {
  test("E35: Data Integrity Center reports Schema/DB Version and Idempotency Registry", async ({ page }) => {
    await switchDemoAccount(page, "acc-landlord", "/host/data-integrity");
    await expect(page.locator("main")).toContainText(/Schema \/ DB Version/i);
    await expect(page.locator("main")).toContainText(/Idempotency Registry/i);
  });

  test("E36: Data Integrity Center persists IndexedDB state across reload (F5)", async ({ page }) => {
    await switchDemoAccount(page, "acc-landlord", "/host/data-integrity");
    await expect(page.locator("main")).toContainText(/Toàn vẹn Dữ liệu/i);
    await page.reload();
    await expect(page.locator("main")).toContainText(/Toàn vẹn Dữ liệu/i);
    await expect(page.locator("main")).not.toContainText("NaN");
  });

  test("E37: Mobile 390x844 viewport renders home cleanly without crash", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await expect(page.locator("body")).toBeVisible();
    await expect(page.locator("body")).toContainText(/NESTRA/i);
    const hasOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(hasOverflow).toBe(false);
  });

  test("E38: Mobile 390x844 viewport renders Data Integrity Center cleanly", async ({ page }) => {
    // Switch account on desktop viewport first so sidebar role selector is visible
    await switchDemoAccount(page, "acc-landlord");
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/host/data-integrity");
    await expect(page.locator("main")).toBeVisible();
    await expect(page.locator("main")).toContainText(/Toàn vẹn/i);
  });

  test("E39: Tablet 768x1024 viewport renders Executive Command Center cleanly", async ({ page }) => {
    await switchDemoAccount(page, "acc-landlord");
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto("/host/executive");
    await expect(page.locator("main")).toBeVisible();
    await expect(page.locator("main")).toContainText(/Executive Command Center|Tỷ lệ lấp đầy/i);
  });

  test("E40: Unknown deep-link route handles fallback gracefully without blank crash", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/non-existent-route-check");
    await expect(page.locator("body")).toBeVisible();
    expect(errors).toEqual([]);
  });
});
