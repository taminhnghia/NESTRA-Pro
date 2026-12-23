import { expect, type Page } from "@playwright/test";

export async function switchDemoAccount(page: Page, accountId: string, navigateAfter?: string): Promise<void> {
  // Always land on a portal route so the role switcher select is mounted in PortalLayout
  if (!page.url().includes("/host/") && !page.url().includes("/tenant/") && !page.url().includes("/owner/") && !page.url().includes("/broker/") && !page.url().includes("/provider/") && !page.url().includes("/admin/")) {
    await page.goto("/host/dashboard");
  }
  const switcher = page.locator("select").filter({ has: page.locator(`option[value="${accountId}"]`) }).first();
  await expect(switcher).toBeVisible({ timeout: 10_000 });
  await switcher.selectOption(accountId);
  if (navigateAfter) {
    await page.goto(navigateAfter);
  }
  await page.waitForLoadState("domcontentloaded");
}
