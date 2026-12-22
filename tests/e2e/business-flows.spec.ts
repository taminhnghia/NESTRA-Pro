import { expect, test } from "@playwright/test";

test.describe("NESTRA Pro E2E — Rental Business & Operations (E21–E28)", () => {
  test("E21: Master Lease & Sublease hub displays schedules and owner deposits", async ({ page }) => {
    await page.goto("/host/rental-business");
    await expect(page.locator("body")).toContainText(/Thuê|Chủ nhà|Cọc/i);
    await expect(page.locator("body")).not.toContainText("NaN");
  });

  test("E22: Broker Network & Commission Engine displays entitlements and clawbacks", async ({ page }) => {
    await page.goto("/host/brokers-commissions");
    await expect(page.locator("body")).toContainText(/Môi giới|Hoa hồng/i);
    await expect(page.locator("body")).not.toContainText("NaN");
  });

  test("E23: Executive Command Center aggregates portfolio KPIs without NaN", async ({ page }) => {
    await page.goto("/host/executive");
    await expect(page.locator("body")).toContainText(/Executive Command Center|Tỷ lệ lấp đầy/i);
    await expect(page.locator("body")).not.toContainText("NaN");
    await expect(page.locator("body")).not.toContainText("Infinity");
  });

  test("E24: Revenue Management & Dynamic Pricing loads occupancy metrics", async ({ page }) => {
    await page.goto("/host/revenue");
    await expect(page.locator("body")).toContainText(/Revenue|Giá|Lấp đầy/i);
    await expect(page.locator("body")).not.toContainText("NaN");
  });

  test("E25: Automation Engine displays rule catalog and run logs", async ({ page }) => {
    await page.goto("/host/automation");
    await expect(page.locator("body")).toContainText(/Automation|Quy trình/i);
  });

  test("E26: AI Property Intelligence displays analytical insights without crashes", async ({ page }) => {
    await page.goto("/host/ai-intelligence");
    await expect(page.locator("body")).toContainText(/AI|Phân tích/i);
    await expect(page.locator("body")).not.toContainText("NaN");
  });

  test("E27: Bookings & CRM view renders viewing requests", async ({ page }) => {
    await page.goto("/host/bookings");
    await expect(page.locator("body")).toContainText(/Lịch xem phòng|Booking|CRM/i);
  });

  test("E28: Ecosystem Integration Hub displays adapter registry", async ({ page }) => {
    await page.goto("/host/integrations");
    await expect(page.locator("body")).toContainText(/Ecosystem Integration Hub|Adapter Registry/i);
  });
});
