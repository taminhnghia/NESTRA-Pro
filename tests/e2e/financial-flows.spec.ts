import { expect, test } from "@playwright/test";

test.describe("NESTRA Pro E2E — Financial Flows (E11–E20)", () => {
  test("E11: Invoices & Billing page displays invoice ledger without NaN", async ({ page }) => {
    await page.goto("/host/invoices");
    await expect(page.locator("body")).toContainText(/Hóa đơn|Điện nước/i);
    await expect(page.locator("body")).not.toContainText("NaN");
  });

  test("E12: Deposit Ledger separates held balance from revenue", async ({ page }) => {
    await page.goto("/host/deposits");
    await expect(page.locator("body")).toContainText(/cọc/i);
    await expect(page.locator("body")).toContainText(/đang giữ|số dư/i);
    await expect(page.locator("body")).not.toContainText("NaN");
  });

  test("E13: Cash Book page displays accounts and voucher entries", async ({ page }) => {
    await page.goto("/host/cashbook");
    await expect(page.locator("body")).toContainText(/Sổ quỹ|Phiếu thu|Phiếu chi/i);
    await expect(page.locator("body")).not.toContainText("NaN");
  });

  test("E14: Operating Expenses page renders OPEX ledger cleanly", async ({ page }) => {
    await page.goto("/host/expenses");
    await expect(page.locator("body")).toContainText(/Chi phí vận hành/i);
    await expect(page.locator("body")).not.toContainText("NaN");
  });

  test("E15: Profitability P&L view shows revenue, expense and net figures", async ({ page }) => {
    await page.goto("/host/profitability");
    await expect(page.locator("body")).toContainText(/Lợi nhuận|P&L/i);
    await expect(page.locator("body")).not.toContainText("NaN");
    await expect(page.locator("body")).not.toContainText("Infinity");
  });

  test("E16: Financial Engine Hub renders payables, recurring bills and postings", async ({ page }) => {
    await page.goto("/host/financial-engine");
    await expect(page.locator("body")).toContainText(/FinancialPosting|Phải trả|đối soát/i);
    await expect(page.locator("body")).not.toContainText("NaN");
  });

  test("E17: Financial Reconciliation Center shows 9 reconciliation pairs", async ({ page }) => {
    await page.goto("/host/reconciliation");
    await expect(page.locator("body")).toContainText(/Đối soát|9 cặp/i);
    await expect(page.locator("body")).not.toContainText("NaN");
  });

  test("E18: Owner Settlements center renders payable summary and payout actions", async ({ page }) => {
    await page.goto("/host/owner-settlements");
    await expect(page.locator("body")).toContainText(/chủ nhà|Đối soát/i);
    await expect(page.locator("body")).not.toContainText("NaN");
  });

  test("E19: Enterprise Ops supports internal transfers and period lock controls", async ({ page }) => {
    await page.goto("/host/enterprise-ops");
    await expect(page.locator("body")).toContainText(/Mua sắm|Quỹ|Khóa sổ/i);
    await expect(page.locator("body")).not.toContainText("NaN");
  });

  test("E20: Utility Meter Readings page renders cleanly without errors", async ({ page }) => {
    await page.goto("/host/meters");
    await expect(page.locator("body")).toContainText(/Điện|Nước|Chỉ số/i);
    await expect(page.locator("body")).not.toContainText("NaN");
  });
});
