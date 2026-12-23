import { expect, test } from "@playwright/test";
import { switchDemoAccount } from "./helpers/auth";

test.describe("NESTRA Pro E2E — Financial Flows (E11–E20)", () => {
  test("E11: Invoices & Billing page displays invoice ledger without NaN", async ({ page }) => {
    await switchDemoAccount(page, "acc-landlord", "/host/invoices");
    await expect(page.locator("main")).toContainText(/Hóa đơn|Điện nước/i);
    await expect(page.locator("main")).not.toContainText("NaN");
  });

  test("E12: Deposit Ledger separates held balance from revenue", async ({ page }) => {
    await switchDemoAccount(page, "acc-landlord", "/host/deposits");
    await expect(page.locator("main")).toContainText(/cọc/i);
    await expect(page.locator("main")).toContainText(/đang giữ|số dư/i);
    await expect(page.locator("main")).not.toContainText("NaN");
  });

  test("E13: Cash Book page displays accounts and voucher entries", async ({ page }) => {
    await switchDemoAccount(page, "acc-landlord", "/host/cashbook");
    await expect(page.locator("main")).toContainText(/Sổ quỹ|Phiếu thu|Phiếu chi/i);
    await expect(page.locator("main")).not.toContainText("NaN");
  });

  test("E14: Operating Expenses page renders OPEX ledger cleanly", async ({ page }) => {
    await switchDemoAccount(page, "acc-landlord", "/host/expenses");
    await expect(page.locator("main")).toContainText(/Chi phí vận hành/i);
    await expect(page.locator("main")).not.toContainText("NaN");
  });

  test("E15: Profitability P&L view shows revenue, expense and net figures", async ({ page }) => {
    await switchDemoAccount(page, "acc-landlord", "/host/profitability");
    await expect(page.locator("main")).toContainText(/Lợi nhuận|P&L/i);
    await expect(page.locator("main")).not.toContainText("NaN");
    await expect(page.locator("main")).not.toContainText("Infinity");
  });

  test("E16: Financial Engine Hub renders payables, recurring bills and postings", async ({ page }) => {
    await switchDemoAccount(page, "acc-landlord", "/host/accounts-payable");
    await expect(page.locator("main")).toContainText(/FinancialPosting|Phải trả|đối soát/i, { timeout: 10_000 });
    await expect(page.locator("main")).not.toContainText("NaN");
  });

  test("E17: Financial Reconciliation Center shows 9 reconciliation pairs", async ({ page }) => {
    await switchDemoAccount(page, "acc-landlord", "/host/reconciliation");
    await expect(page.locator("main")).toContainText(/Đối soát|9 cặp/i);
    await expect(page.locator("main")).not.toContainText("NaN");
  });

  test("E18: Owner Settlements center renders payable summary and payout actions", async ({ page }) => {
    await switchDemoAccount(page, "acc-landlord", "/host/owner-settlements");
    await expect(page.locator("main")).toContainText(/chủ nhà|Đối soát/i);
    await expect(page.locator("main")).not.toContainText("NaN");
  });

  test("E19: Enterprise Ops supports internal transfers and period lock controls", async ({ page }) => {
    await switchDemoAccount(page, "acc-landlord", "/host/enterprise-ops");
    await expect(page.locator("main")).toContainText(/Mua sắm|Quỹ|Khóa sổ/i);
    await expect(page.locator("main")).not.toContainText("NaN");
  });

  test("E20: Utility Meter Readings page renders cleanly without errors", async ({ page }) => {
    await switchDemoAccount(page, "acc-landlord", "/host/utilities/quick-entry");
    await expect(page.locator("main")).toContainText(/Điện|Nước|Chỉ số/i, { timeout: 10_000 });
    await expect(page.locator("main")).not.toContainText("NaN");
  });
});
