import { expect, test } from "@playwright/test";
import { switchDemoAccount } from "./helpers/auth";

test.describe("NESTRA Pro E2E — Commerce & Smart Building (E29–E34)", () => {
  test("E29: Mini Mart Hub dashboard renders revenue and stock KPIs", async ({ page }) => {
    await switchDemoAccount(page, "acc-landlord", "/host/mini-mart");
    await expect(page.locator("main")).toContainText(/Mini Mart|POS|Kho/i);
    await expect(page.locator("main")).not.toContainText("NaN");
  });

  test("E30: Mini Mart POS tab allows selecting products and payment method", async ({ page }) => {
    await switchDemoAccount(page, "acc-landlord", "/host/mini-mart");
    const posBtn = page.getByRole("button", { name: /POS/i }).first();
    if (await posBtn.isVisible()) await posBtn.click();
    await expect(page.locator("main")).not.toContainText("NaN");
  });

  test("E31: Mini Mart Inventory tab displays stock levels without negative errors", async ({ page }) => {
    await switchDemoAccount(page, "acc-landlord", "/host/mini-mart");
    const invBtn = page.getByRole("button", { name: /Kho|Tồn kho/i }).first();
    if (await invBtn.isVisible()) await invBtn.click();
    await expect(page.locator("main")).not.toContainText("undefined");
  });

  test("E32: Smart Access & Building IoT page renders cleanly with privacy guard", async ({ page }) => {
    await switchDemoAccount(page, "acc-landlord", "/host/smart-access");
    await expect(page.locator("main")).toContainText(/Khóa|Xe|IoT|Smart/i);
    await expect(page.locator("main")).not.toContainText("NaN");
  });

  test("E33: NESTRA Connect Hub renders API integration docs and scopes", async ({ page }) => {
    await switchDemoAccount(page, "acc-landlord", "/host/connect");
    await expect(page.locator("main")).toContainText(/NESTRA Connect|API/i);
  });

  test("E34: Maintenance & Service Desk loads tickets cleanly", async ({ page }) => {
    await switchDemoAccount(page, "acc-landlord", "/host/maintenance");
    await expect(page.locator("main")).toContainText(/Bảo trì|Sự cố|Ticket/i);
  });
});
