import { expect, test } from "@playwright/test";
import { switchDemoAccount } from "./helpers/auth";

test.describe("NESTRA Pro E2E — Rental Business & Operations (E21–E28)", () => {
  test("E21: Master Lease & Sublease hub displays schedules and owner deposits", async ({ page }) => {
    await switchDemoAccount(page, "acc-landlord", "/host/rental-business");
    await expect(page.locator("main")).toContainText(/Thuê|Chủ nhà|Cọc/i);
    await expect(page.locator("main")).not.toContainText("NaN");
  });

  test("E22: Broker Network & Commission Engine displays entitlements and clawbacks", async ({ page }) => {
    await switchDemoAccount(page, "acc-landlord", "/host/brokers-commissions");
    await expect(page.locator("main")).toContainText(/Môi giới|Hoa hồng/i);
    await expect(page.locator("main")).not.toContainText("NaN");
  });

  test("E23: Executive Command Center aggregates portfolio KPIs without NaN", async ({ page }) => {
    await switchDemoAccount(page, "acc-landlord", "/host/executive");
    await expect(page.locator("main")).toContainText(/Executive Command Center|Tỷ lệ lấp đầy/i, { timeout: 10_000 });
    const rawText = (await page.locator("main").innerText())
      .replace(/không phát sinh NaN \/ Infinity/gi, "")
      .replace(/bảo vệ chia cho 0/gi, "");
    expect(rawText).not.toContain("NaN");
    expect(rawText).not.toContain("Infinity");
    expect(rawText).toMatch(/\d+(?:\.\d+)?%/);
  });

  test("E24: Revenue Management & Dynamic Pricing loads occupancy metrics", async ({ page }) => {
    await switchDemoAccount(page, "acc-landlord", "/host/revenue");
    await expect(page.locator("main")).toContainText(/Revenue|Giá|Lấp đầy/i);
    await expect(page.locator("main")).not.toContainText("NaN");
  });

  test("E25: Automation Engine displays rule catalog and run logs", async ({ page }) => {
    await switchDemoAccount(page, "acc-landlord", "/host/automation");
    await expect(page.locator("main")).toContainText(/Automation|Quy trình/i);
  });

  test("E26: AI Property Intelligence displays analytical insights without crashes", async ({ page }) => {
    await switchDemoAccount(page, "acc-landlord", "/host/ai-intelligence");
    await expect(page.locator("main")).toContainText(/AI|Phân tích/i);
    await expect(page.locator("main")).not.toContainText("NaN");
  });

  test("E27: Bookings & CRM view renders viewing requests", async ({ page }) => {
    await switchDemoAccount(page, "acc-landlord", "/host/bookings");
    await expect(page.locator("main")).toContainText(/Lịch xem phòng|Booking|CRM/i);
  });

  test("E28: Ecosystem Integration Hub displays adapter registry", async ({ page }) => {
    await switchDemoAccount(page, "acc-landlord", "/host/integrations");
    await expect(page.locator("main")).toContainText(/Ecosystem Integration Hub|Adapter Registry/i);
  });
});
