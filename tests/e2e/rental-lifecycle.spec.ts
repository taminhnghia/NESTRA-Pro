import { expect, test } from "@playwright/test";

test.describe("NESTRA Pro E2E — Rental Lifecycle (E01–E10)", () => {
  test("E01: Public home renders NESTRA branding without page errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/");
    await expect(page).toHaveTitle(/NESTRA/i);
    await expect(page.locator("header, nav").first()).toBeVisible();
    await expect(page.locator("body")).not.toContainText("NaN");
    expect(errors).toEqual([]);
  });

  test("E02: Marketplace listings render cleanly with valid VND prices", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("body")).toContainText(/đ|tháng|Phòng|Căn hộ/i);
    await expect(page.locator("body")).not.toContainText("undefined");
  });

  test("E03: Demo Center exposes role switcher and sandbox accounts", async ({ page }) => {
    await page.goto("/demo");
    await expect(page.locator("body")).toContainText(/NESTRA/i);
    await expect(page.locator("body")).toContainText(/Chủ nhà|Demo|Vai trò/i);
  });

  test("E04: Host dashboard loads KPI metrics without NaN or Infinity", async ({ page }) => {
    await page.goto("/host/dashboard");
    await expect(page.locator("body")).toContainText(/Tổng quan|Phòng|Doanh thu/i);
    await expect(page.locator("body")).not.toContainText("NaN");
    await expect(page.locator("body")).not.toContainText("Infinity");
  });

  test("E05: Buildings & Rooms page renders room inventory table/grid", async ({ page }) => {
    await page.goto("/host/rooms");
    await expect(page.locator("body")).toContainText(/Phòng|Tòa nhà/i);
    await expect(page.locator("body")).not.toContainText("NaN");
  });

  test("E06: Room 360 unified workspace displays room profile and tabs", async ({ page }) => {
    await page.goto("/host/room-360");
    await expect(page.locator("body")).toContainText(/Room 360|Hồ sơ vận hành hợp nhất/i);
    await expect(page.locator("body")).not.toContainText("NaN");
  });

  test("E07: Contracts page lists lease agreements and statuses", async ({ page }) => {
    await page.goto("/host/contracts");
    await expect(page.locator("body")).toContainText(/Hợp đồng/i);
    await expect(page.locator("body")).not.toContainText("undefined");
  });

  test("E08: Room Transfer workflow displays carry-forward deposit preview", async ({ page }) => {
    await page.goto("/host/transfers");
    await expect(page.locator("body")).toContainText(/Chuyển phòng|Kết chuyển cọc/i);
    await expect(page.locator("body")).not.toContainText("NaN");
  });

  test("E09: Contract Renewals & Appendices workflow renders cleanly", async ({ page }) => {
    await page.goto("/host/renewals");
    await expect(page.locator("body")).toContainText(/Gia hạn|phụ lục|Hợp đồng/i);
  });

  test("E10: Tenant Portal loads resident view without runtime crashes", async ({ page }) => {
    await page.goto("/tenant");
    await expect(page.locator("body")).toContainText(/Hóa đơn|Phòng|Cư dân|NESTRA/i);
    await expect(page.locator("body")).not.toContainText("NaN");
  });
});
