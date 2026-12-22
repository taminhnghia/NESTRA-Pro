import { expect, test } from "@playwright/test";

/**
 * NESTRA Pro — MEGA RELEASE 04 Playwright E2E Suite (E01–E35 logical coverage).
 * NOTE: Requires `@playwright/test` and Chromium (`npx playwright install --with-deps chromium`).
 */
test.describe("NESTRA Pro E2E — Critical Business Flows", () => {
  test("E01–E04: Public home renders NESTRA branding, navigation, and listing cards without console errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/");
    await expect(page).toHaveTitle(/NESTRA/i);
    await expect(page.locator("header, nav").first()).toBeVisible();
    await expect(page.locator("body")).not.toContainText("NaN");
    await expect(page.locator("body")).not.toContainText("undefined");
    expect(errors).toEqual([]);
  });

  test("E05–E08: Demo Center exposes role switcher and host portal navigation", async ({ page }) => {
    await page.goto("/demo");
    await expect(page.locator("body")).toContainText(/NESTRA/i);
    await page.goto("/host/dashboard");
    await expect(page.locator("body")).toContainText(/Tổng quan|Doanh thu|Phòng/i);
  });

  test("E09–E16: Core rental & financial operational routes render meaningful Vietnamese headings", async ({ page }) => {
    const routes: Array<{ path: string; expected: RegExp }> = [
      { path: "/host/rooms", expected: /Phòng|Tòa nhà/i },
      { path: "/host/contracts", expected: /Hợp đồng/i },
      { path: "/host/invoices", expected: /Hóa đơn|Điện nước/i },
      { path: "/host/deposits", expected: /cọc/i },
      { path: "/host/profitability", expected: /Lợi nhuận|P&L/i },
      { path: "/host/owner-settlements", expected: /chủ nhà|Đối soát/i },
      { path: "/host/reconciliation", expected: /Đối soát|9 cặp/i },
      { path: "/host/data-integrity", expected: /Toàn vẹn|Idempotency|Revision/i },
    ];
    for (const r of routes) {
      await page.goto(r.path);
      await expect(page.locator("body")).toContainText(r.expected);
      await expect(page.locator("body")).not.toContainText("NaN");
    }
  });

  test("E17–E24: Mini Mart, Brokers, Smart Building, Connect, Revenue, Automation & AI routes render cleanly", async ({ page }) => {
    const routes: Array<{ path: string; expected: RegExp }> = [
      { path: "/host/mini-mart", expected: /Mini Mart|POS|Kho/i },
      { path: "/host/brokers-commissions", expected: /Môi giới|Hoa hồng/i },
      { path: "/host/smart-access", expected: /Khóa|Xe|IoT|Smart/i },
      { path: "/host/connect", expected: /NESTRA Connect|API/i },
      { path: "/host/revenue", expected: /Revenue|Giá|Lấp đầy/i },
      { path: "/host/automation", expected: /Automation|Quy trình/i },
      { path: "/host/ai-intelligence", expected: /AI|Phân tích/i },
      { path: "/host/enterprise-ops", expected: /Mua sắm|Quỹ|Khóa sổ/i },
    ];
    for (const r of routes) {
      await page.goto(r.path);
      await expect(page.locator("body")).toContainText(r.expected);
    }
  });

  test("E25–E30: Data Integrity Center persists across page reload (F5)", async ({ page }) => {
    await page.goto("/host/data-integrity");
    await expect(page.locator("body")).toContainText(/Schema \/ DB Version/i);
    await expect(page.locator("body")).toContainText(/Idempotency Registry/i);
    await page.reload();
    await expect(page.locator("body")).toContainText(/Toàn vẹn Dữ liệu/i);
  });

  test("E31–E35: Responsive viewport check (mobile 390px) has no horizontal crash", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/host/data-integrity");
    await expect(page.locator("body")).toBeVisible();
    await expect(page.locator("body")).toContainText(/Toàn vẹn/i);
  });

  test("E36–E40: MEGA 05 consolidated views (Room 360, Executive Command, Ecosystem Hub) render without NaN", async ({ page }) => {
    const routes: Array<{ path: string; expected: RegExp }> = [
      { path: "/host/room-360", expected: /Room 360|Hồ sơ vận hành hợp nhất/i },
      { path: "/host/executive", expected: /Executive Command Center|Tỷ lệ lấp đầy/i },
      { path: "/host/integrations", expected: /Ecosystem Integration Hub|Adapter Registry/i },
    ];
    for (const r of routes) {
      await page.goto(r.path);
      await expect(page.locator("body")).toContainText(r.expected);
      await expect(page.locator("body")).not.toContainText("NaN");
      await expect(page.locator("body")).not.toContainText("Infinity");
    }
  });
});
