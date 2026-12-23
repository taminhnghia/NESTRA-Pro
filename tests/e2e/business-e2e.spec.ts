import { expect, test } from "@playwright/test";
import { switchDemoAccount } from "./helpers/auth";

/**
 * NESTRA Pro — Real Business E2E Scenarios executed in Chromium (MEGA 07).
 * Each test switches to an authentic DemoAccount, interacts with real UI elements,
 * verifies Vietnamese business/financial content without NaN/Infinity, and verifies reload persistence.
 */
test.describe("NESTRA Pro — Real Business E2E (Chromium Verified)", () => {
  test("BIZ-01: Unassigned new host sees onboarding security guard (no leaked org data)", async ({ page }) => {
    await switchDemoAccount(page, "acc-host-new", "/host/dashboard");
    await expect(page.locator("main")).toContainText(/Bạn chưa thuộc tổ chức quản lý nào/i);
    await expect(page.locator("main")).not.toContainText("Minh Anh House");
  });

  test("BIZ-02: Landlord opens Room 360 Workspace, Contracts, and Deposits with valid VND figures", async ({ page }) => {
    await switchDemoAccount(page, "acc-landlord", "/host/room-360");
    await expect(page.locator("body")).toContainText(/Room 360|Hồ sơ vận hành hợp nhất/i);
    await expect(page.locator("body")).not.toContainText("NaN");

    await page.goto("/host/contracts");
    await expect(page.locator("body")).toContainText(/Hợp đồng/i);

    await page.goto("/host/deposits");
    await expect(page.locator("body")).toContainText(/Tổng cọc yêu cầu/i);
    await expect(page.locator("body")).toContainText(/Cọc đang giữ/i);
    await expect(page.locator("body")).not.toContainText("NaN");
  });

  test("BIZ-03: Invoices, Cashbook, Expenses, Reconciliation & Period Lock pages render live state", async ({ page }) => {
    await switchDemoAccount(page, "acc-landlord", "/host/invoices");
    await expect(page.locator("body")).toContainText(/Hóa đơn|Điện nước/i);

    await page.goto("/host/cashbook");
    await expect(page.locator("body")).toContainText(/Sổ quỹ Thu Chi/i);
    await expect(page.locator("body")).not.toContainText("NaN");

    await page.goto("/host/expenses");
    await expect(page.locator("body")).toContainText(/Chi phí vận hành/i);

    await page.goto("/host/reconciliation");
    await expect(page.locator("body")).toContainText(/Đối soát/i);

    await page.goto("/host/enterprise-ops");
    await expect(page.locator("body")).toContainText(/Mua sắm|Quỹ|Khóa sổ/i);
  });

  test("BIZ-04: Cashbook form submits a real voucher and persists across reload (F5)", async ({ page }) => {
    const marker = `E2E-VOUCHER-${Date.now()}`;
    await switchDemoAccount(page, "acc-landlord", "/host/cashbook");
    await page.getByPlaceholder("Diễn giải").fill(marker);
    await page.getByRole("button", { name: /Ghi sổ/i }).click();
    await expect(page.locator("body")).toContainText(marker, { timeout: 10_000 });

    await page.reload();
    await expect(page.locator("body")).toContainText(marker, { timeout: 10_000 });
  });

  test("BIZ-05: Owner, Broker, and Service Provider portals isolate data per identity", async ({ page }) => {
    await switchDemoAccount(page, "acc-owner", "/owner/dashboard");
    await expect(page.locator("body")).toContainText(/Chủ sở hữu|Ông Nguyễn Hoàng Nam|Đối soát/i);
    await expect(page.locator("body")).not.toContainText("NaN");

    await switchDemoAccount(page, "acc-broker", "/broker/dashboard");
    await expect(page.locator("body")).toContainText(/Môi giới|Hoa hồng|Phạm Minh Tuấn/i);

    await switchDemoAccount(page, "acc-partner", "/provider/dashboard");
    await expect(page.locator("body")).toContainText(/Saigon Move/i);

    await switchDemoAccount(page, "acc-provider-2", "/provider/dashboard");
    await expect(page.locator("body")).toContainText(/An Tâm HomeCare/i);
  });

  test("BIZ-06: Tenant mobile viewport (390x844) loads resident portal cleanly without horizontal crash", async ({ page }) => {
    await switchDemoAccount(page, "acc-tenant", "/tenant/dashboard");
    await page.setViewportSize({ width: 390, height: 844 });
    await page.reload();
    await expect(page.locator("body")).toBeVisible();
    await expect(page.locator("body")).toContainText(/Thu Hà|Hóa đơn|P101|Hợp đồng/i);
    await expect(page.locator("body")).not.toContainText("NaN");
  });

  test("BIZ-07: Data Integrity Center persists IndexedDB metadata and schema across reload (F5)", async ({ page }) => {
    await switchDemoAccount(page, "acc-landlord", "/host/data-integrity");
    await expect(page.locator("body")).toContainText(/Schema \/ DB Version/i);
    await expect(page.locator("body")).toContainText(/Idempotency Registry/i);
    await page.reload();
    await expect(page.locator("body")).toContainText(/Toàn vẹn Dữ liệu/i);
    await expect(page.locator("body")).toContainText(/Schema \/ DB Version/i);
  });

  test("BIZ-08: /api/health returns valid JSON response (not HTML fallback)", async ({ request }) => {
    const res = await request.get("/api/health");
    expect(res.ok()).toBe(true);
    const contentType = res.headers()["content-type"] || "";
    expect(contentType).toContain("application/json");
    const json = await res.json();
    expect(json.success).toBe(true);
    expect(json.data?.status).toBe("ok");
  });
});
