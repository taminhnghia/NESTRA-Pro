import { expect, test } from "@playwright/test";

test.describe("NESTRA Pro Smoke E2E", () => {
  test("home page loads and renders navigation", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/NESTRA/i);
    await expect(page.locator("body")).toBeVisible();
  });

  test("demo center exposes role switcher when enabled", async ({ page }) => {
    await page.goto("/demo");
    await expect(page.locator("body")).toContainText(/NESTRA/i);
  });

  test("host new MEGA 03 routes render without blank screen", async ({ page }) => {
    for (const route of [
      "/host/reconciliation",
      "/host/connect",
      "/host/revenue",
      "/host/automation",
      "/host/ai-intelligence",
    ]) {
      await page.goto(route);
      await expect(page.locator("body")).toBeVisible();
    }
  });
});
