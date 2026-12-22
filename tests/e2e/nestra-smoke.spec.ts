import { expect, test } from "@playwright/test";

/**
 * NESTRA Pro — Focused Smoke Checks (fast CI gate).
 * Full 40-case E2E specs live in:
 *  - rental-lifecycle.spec.ts (E01–E10)
 *  - financial-flows.spec.ts (E11–E20)
 *  - business-flows.spec.ts (E21–E28)
 *  - commerce-flows.spec.ts (E29–E34)
 *  - reliability-responsive.spec.ts (E35–E40)
 */
test.describe("NESTRA Pro Smoke Checks", () => {
  test("SMOKE-01: Public home renders NESTRA branding cleanly", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/");
    await expect(page).toHaveTitle(/NESTRA/i);
    await expect(page.locator("body")).not.toContainText("NaN");
    expect(errors).toEqual([]);
  });

  test("SMOKE-02: Host dashboard and Data Integrity Center load without crash", async ({ page }) => {
    await page.goto("/host/dashboard");
    await expect(page.locator("body")).toContainText(/Tổng quan|Doanh thu|Phòng/i);
    await page.goto("/host/data-integrity");
    await expect(page.locator("body")).toContainText(/Schema \/ DB Version/i);
  });

  test("SMOKE-03: Consolidated MEGA 05 routes load cleanly", async ({ page }) => {
    for (const path of ["/host/room-360", "/host/executive", "/host/integrations"]) {
      await page.goto(path);
      await expect(page.locator("body")).not.toContainText("NaN");
      await expect(page.locator("body")).not.toContainText("Infinity");
    }
  });
});
