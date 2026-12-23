import { expect, test } from "@playwright/test";
import { switchDemoAccount } from "./helpers/auth";

/**
 * NESTRA Pro — Focused Smoke Checks (fast CI gate).
 * Runs against real Chromium browser and switches to Host role before checking portal pages.
 */
test.describe("NESTRA Pro Smoke Checks", () => {
  test("SMOKE-01: Public home renders NESTRA branding cleanly without console errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/");
    await expect(page).toHaveTitle(/NESTRA/i);
    await expect(page.locator("body")).not.toContainText("NaN");
    expect(errors).toEqual([]);
  });

  test("SMOKE-02: Host dashboard and Data Integrity Center load cleanly after Host role switch", async ({ page }) => {
    await switchDemoAccount(page, "acc-landlord", "/host/dashboard");
    await expect(page.locator("body")).toContainText(/Tổng quan|Doanh thu|Phòng/i);
    await page.goto("/host/data-integrity");
    await expect(page.locator("body")).toContainText(/Schema \/ DB Version/i);
    await expect(page.locator("body")).toContainText(/Idempotency Registry/i);
  });

  test("SMOKE-03: Consolidated MEGA 05 routes load cleanly under Host role", async ({ page }) => {
    await switchDemoAccount(page, "acc-landlord");
    for (const path of ["/host/room-360", "/host/executive", "/host/integrations"]) {
      await page.goto(path);
      await expect(page.locator("body")).not.toContainText("NaN");
      await expect(page.locator("body")).not.toContainText("Infinity");
    }
  });
});
