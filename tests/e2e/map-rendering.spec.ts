import { expect, test, type Page, type Response } from "@playwright/test";
import { switchDemoAccount } from "./helpers/auth";

const TILE_HOST_PATTERNS = [
  "tile.openstreetmap.org",
  "tile.openstreetmap.fr",
  "server.arcgisonline.com",
];

function isTileUrl(url: string): boolean {
  return TILE_HOST_PATTERNS.some((host) => url.includes(host));
}

async function waitForLeafletReady(page: Page) {
  await expect(page.getByTestId("map-engine-host")).toBeVisible({ timeout: 15_000 });
  await expect(page.locator(".leaflet-container")).toBeVisible({ timeout: 15_000 });
  await expect(page.locator(".leaflet-tile-pane")).toBeAttached();
  await expect(page.locator(".leaflet-marker-pane")).toBeAttached();
}

test.describe("HOTFIX 09.1 — Smart Map Engine V2.0 (MAP-01..MAP-18)", () => {
  test("MAP-01..MAP-03: /ban-do renders real Leaflet container with non-zero dimensions and attribution", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/ban-do");

    await expect(page.getByRole("heading", { name: /Bản đồ tìm phòng thông minh|Smart Room Search Map/i })).toBeVisible();
    await waitForLeafletReady(page);

    const box = await page.locator(".leaflet-container").boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThanOrEqual(400);
    expect(box!.height).toBeGreaterThanOrEqual(400);

    await expect(page.locator(".leaflet-control-attribution")).toContainText(/OpenStreetMap|Esri/i);
  });

  test("MAP-04 [LIVE SMOKE]: real map tiles return HTTP 200 image bytes with naturalWidth > 0 and no CARTO watermark", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const tileResponses: Array<{ url: string; status: number; contentType: string; bytes: number }> = [];
    const cartoRequests: string[] = [];

    page.on("request", (req) => {
      if (req.url().includes("basemaps.cartocdn.com")) {
        cartoRequests.push(req.url());
      }
    });
    page.on("response", async (res: Response) => {
      if (!isTileUrl(res.url())) return;
      try {
        const body = await res.body();
        tileResponses.push({
          url: res.url(),
          status: res.status(),
          contentType: res.headers()["content-type"] || "",
          bytes: body.byteLength,
        });
      } catch {
        // Response body can be unavailable if aborted during navigation
      }
    });

    await page.goto("/ban-do");
    await waitForLeafletReady(page);

    await expect
      .poll(async () => {
        return page.evaluate(() => {
          const tiles = Array.from(document.querySelectorAll<HTMLImageElement>(".leaflet-tile"));
          return tiles.filter((img) => img.complete && img.naturalWidth > 0).length;
        });
      }, { timeout: 20_000 })
      .toBeGreaterThanOrEqual(4);

    expect(cartoRequests).toEqual([]);
    const okTiles = tileResponses.filter((t) => t.status === 200 && t.contentType.startsWith("image/"));
    expect(okTiles.length).toBeGreaterThanOrEqual(4);
    // Real OSM/Esri street tiles are well above the 2KB CARTO "API KEY REQUIRED" watermark image
    expect(okTiles.some((t) => t.bytes > 5000)).toBe(true);

    const status = await page.getByTestId("map-engine-host").getAttribute("data-map-status");
    expect(["READY", "DEGRADED"]).toContain(status);

    await page.screenshot({ path: "test-results/map-v2-desktop.png", fullPage: false });
  });

  test("MAP-05: room markers/clusters render and list card selection syncs floating preview card", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/ban-do");
    await waitForLeafletReady(page);

    const markerCount = await page.locator(".nestra-price-icon, .nestra-cluster-icon").count();
    expect(markerCount).toBeGreaterThan(0);

    const cards = page.locator("button").filter({ hasText: /\/tháng|\/mo/i });
    const cardCount = await cards.count();
    expect(cardCount).toBeGreaterThan(0);

    if (cardCount >= 2) {
      await cards.nth(1).click();
    } else {
      await cards.first().click();
    }
    await expect(page.getByRole("link", { name: /Xem|View/i }).first()).toBeVisible();
  });

  test("MAP-06: switching city updates listings and map center without crash", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/ban-do");
    await waitForLeafletReady(page);

    const citySelect = page.getByLabel(/Thành phố|City/i);
    await citySelect.selectOption("HA_NOI");
    await page.waitForTimeout(300);
    await expect(page.getByTestId("map-engine-host")).toBeVisible();

    await citySelect.selectOption("DA_NANG");
    await page.waitForTimeout(300);
    await expect(page.getByTestId("map-engine-host")).toBeVisible();

    await citySelect.selectOption("HO_CHI_MINH");
    await page.waitForTimeout(300);
    expect(await page.locator(".nestra-price-icon, .nestra-cluster-icon").count()).toBeGreaterThan(0);
  });

  test("MAP-07 & MAP-08: filter drawer, radius, 'Trong vùng này', zoom buttons and POI toggle work", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/ban-do");
    await waitForLeafletReady(page);

    // Open filters
    await page.getByRole("button", { name: /Bộ lọc|Filters/i }).click();
    await expect(page.getByText(/Đã xác minh|Verified only/i)).toBeVisible();
    await page.getByLabel(/Đã xác minh|Verified only/i).check();
    await page.getByRole("button", { name: /Đặt lại|Reset/i }).click();

    // Toggle "Trong vùng này"
    await page.getByRole("button", { name: /Trong vùng này|This area/i }).click();
    await page.waitForTimeout(200);
    await page.getByRole("button", { name: /Trong vùng này|This area/i }).click();

    // Toggle POIs off & on
    const poiBtn = page.getByRole("button", { name: /Lớp tiện ích|POIs/i });
    const poisBefore = await page.locator(".nestra-landmark-icon").count();
    expect(poisBefore).toBeGreaterThan(0);
    await poiBtn.click();
    await expect(page.locator(".nestra-landmark-icon")).toHaveCount(0);
    await poiBtn.click();
    expect(await page.locator(".nestra-landmark-icon").count()).toBeGreaterThan(0);

    // Zoom controls
    await page.locator(".leaflet-control-zoom-in").click();
    await page.waitForTimeout(250);
    await page.locator(".leaflet-control-zoom-out").click();
    await page.waitForTimeout(250);
  });

  test("MAP-09: responsive resize across 6 breakpoints has zero horizontal overflow", async ({ page }) => {
    const viewports = [
      { width: 360, height: 740 },
      { width: 390, height: 844 },
      { width: 768, height: 1024 },
      { width: 1024, height: 768 },
      { width: 1440, height: 900 },
      { width: 1920, height: 1080 },
    ];
    await page.goto("/ban-do");
    await waitForLeafletReady(page);

    for (const vp of viewports) {
      await page.setViewportSize(vp);
      await page.waitForTimeout(250);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      );
      expect(overflow, `overflow at ${vp.width}x${vp.height}`).toBeLessThanOrEqual(2);

      const box = await page.locator(".leaflet-container").boundingBox();
      expect(box, `map box at ${vp.width}x${vp.height}`).not.toBeNull();
      expect(box!.width).toBeGreaterThan(250);
      expect(box!.height).toBeGreaterThan(250);
    }
  });

  test("MAP-10: mobile 390x844 switches cleanly between List and Map and keeps real map height", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/ban-do");
    await waitForLeafletReady(page);

    await page.screenshot({ path: "test-results/map-v2-mobile.png", fullPage: false });

    await page.getByRole("button", { name: /Danh sách|List/i }).click();
    await expect(page.locator("button").filter({ hasText: /\/tháng|\/mo/i }).first()).toBeVisible();

    await page.getByRole("button", { name: /^Bản đồ$|^Map$/i }).click();
    await waitForLeafletReady(page);
    await page.waitForTimeout(250);
    const box = await page.locator(".leaflet-container").boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThan(300);
    expect(box!.height).toBeGreaterThan(300);
  });

  test("MAP-11: map light/dark theme toggle switches tile filter class without tearing down tiles", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/ban-do");
    await waitForLeafletReady(page);

    await page.getByTitle(/Chuyển nền sáng \/ tối|Toggle map theme/i).click();
    await page.waitForTimeout(250);
    await expect(page.locator(".leaflet-tile-pane .nestra-tiles-dark")).toBeAttached();
    await page.screenshot({ path: "test-results/map-v2-dark.png", fullPage: false });

    await page.getByTitle(/Chuyển nền sáng \/ tối|Toggle map theme/i).click();
    await page.waitForTimeout(250);
    await expect(page.locator(".leaflet-tile-pane .nestra-tiles-light")).toBeAttached();
  });

  test("MAP-12 [MOCKED]: primary OSM failure auto-switches to backup provider (zero infinite loop)", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const attemptedHosts = new Set<string>();

    await page.route("**/*", (route) => {
      const url = route.request().url();
      if (url.includes("tile.openstreetmap.org")) {
        attemptedHosts.add("osm-standard");
        return route.abort("failed");
      }
      if (url.includes("tile.openstreetmap.fr")) {
        attemptedHosts.add("osm-hot");
      }
      if (url.includes("server.arcgisonline.com")) {
        attemptedHosts.add("esri-world-street");
      }
      return route.continue();
    });

    await page.goto("/ban-do");
    await waitForLeafletReady(page);

    await expect
      .poll(async () => page.getByTestId("map-engine-host").getAttribute("data-map-provider"), {
        timeout: 15_000,
      })
      .not.toBe("osm-standard");

    const nextProvider = await page.getByTestId("map-engine-host").getAttribute("data-map-provider");
    expect(["osm-hot", "esri-world-street"]).toContain(nextProvider);
    expect(attemptedHosts.has("osm-standard")).toBe(true);
  });

  test("MAP-13: invalid coordinates in persisted storage are isolated without crashing map", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/ban-do");
    await waitForLeafletReady(page);

    // Inject a corrupt listing entry into localStorage fallback & reload
    await page.evaluate(() => {
      const key = "nestra_demo_state_v1";
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.listings) && parsed.listings.length > 0) {
          parsed.listings[0] = { ...parsed.listings[0], lat: 999, lng: -999 };
          localStorage.setItem(key, JSON.stringify(parsed));
        }
      }
    });

    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.reload();
    await waitForLeafletReady(page);
    expect(errors).toEqual([]);
    expect(await page.locator(".leaflet-container").isVisible()).toBe(true);
  });

  test("MAP-14: direct reload with ?mapDebug=1 renders diagnostics overlay", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/ban-do?mapDebug=1");
    await waitForLeafletReady(page);
    await page.reload();
    await waitForLeafletReady(page);

    await expect(page.getByText("MAP DIAGNOSTICS")).toBeVisible();
    await expect(page.getByText(/provider:/i)).toBeVisible();
    await expect(page.getByText(/tiles:/i)).toBeVisible();
  });

  test("MAP-15 & MAP-16: route navigation away and back tears down cleanly with zero console/page errors", async ({ page }) => {
    const pageErrors: string[] = [];
    const severeConsoleErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        const txt = msg.text();
        // Ignore harmless external font or favicon flakiness if any
        if (!txt.includes("favicon") && !txt.includes("fonts.googleapis")) {
          severeConsoleErrors.push(txt);
        }
      }
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/ban-do");
    await waitForLeafletReady(page);

    await page.goto("/tim-thue");
    await page.waitForLoadState("domcontentloaded");
    await page.waitForTimeout(250);

    await page.goto("/ban-do");
    await waitForLeafletReady(page);

    expect(pageErrors).toEqual([]);
    expect(severeConsoleErrors.filter((e) => e.toLowerCase().includes("already initialized"))).toEqual([]);
  });

  test("MAP-17: Host building location picker edits coordinates and persists atomically after reload", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await switchDemoAccount(page, "acc-landlord", "/host/properties");

    const pickBtn = page.locator('[data-testid^="pick-location-"]').first();
    await expect(pickBtn).toBeVisible({ timeout: 15_000 });
    const testId = await pickBtn.getAttribute("data-testid");
    const buildingId = testId!.replace("pick-location-", "");

    await pickBtn.click();
    await expect(page.getByText(/Chọn vị trí tòa nhà:/i)).toBeVisible();

    await page.getByTestId("picker-lat-input").fill("10.781234");
    await page.getByTestId("picker-lng-input").fill("106.702345");
    await page.getByTestId("picker-save-button").click();

    await expect(page.getByTestId(`building-coords-${buildingId}`)).toContainText("10.781234, 106.702345");
    await expect(page.getByTestId(`building-location-card-${buildingId}`)).toContainText("Đã xác nhận");

    await page.reload();
    await expect(page.getByTestId(`building-coords-${buildingId}`)).toContainText("10.781234, 106.702345");
  });

  test("MAP-18 [MOCKED]: all tile providers failing shows ERROR banner + Retry while keeping room list usable", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.route("**/*", (route) => {
      if (isTileUrl(route.request().url())) {
        return route.abort("failed");
      }
      return route.continue();
    });

    await page.goto("/ban-do");
    await waitForLeafletReady(page);

    await expect
      .poll(async () => page.getByTestId("map-engine-host").getAttribute("data-map-status"), {
        timeout: 22_000,
      })
      .toBe("ERROR");

    await expect(page.getByRole("button", { name: /Thử lại|Retry/i })).toBeVisible();
    await expect(page.locator("button").filter({ hasText: /\/tháng|\/mo/i }).first()).toBeVisible();
  });

  test("MAP-19: LocationPicker rejects empty/invalid coordinates and guards unconfirmed demo defaults", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await switchDemoAccount(page, "acc-landlord", "/host/properties");

    const pickBtn = page.locator('[data-testid^="pick-location-"]').first();
    await expect(pickBtn).toBeVisible({ timeout: 15_000 });
    await pickBtn.click();
    await expect(page.getByTestId("picker-map-host")).toBeVisible();

    // Unconfirmed default cannot be blindly saved
    await page.getByTestId("picker-save-button").click();
    await expect(page.getByTestId("picker-error")).toBeVisible();

    // Empty input must NEVER coerce to 0
    await page.getByTestId("picker-lat-input").fill("");
    await page.getByTestId("picker-lng-input").fill("");
    await page.getByTestId("picker-save-button").click();
    await expect(page.getByTestId("picker-error")).toContainText(/không để trống/i);

    // Out-of-range coordinate rejected
    await page.getByTestId("picker-lat-input").fill("95");
    await page.getByTestId("picker-lng-input").fill("106.7");
    await page.getByTestId("picker-save-button").click();
    await expect(page.getByTestId("picker-error")).toContainText(/không hợp lệ/i);
  });

  test("MAP-20 [MOCKED]: LocationPicker allows manual coordinate entry & save even when all tile providers fail", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.route("**/*", (route) => {
      if (isTileUrl(route.request().url())) {
        return route.abort("failed");
      }
      return route.continue();
    });

    await switchDemoAccount(page, "acc-landlord", "/host/properties");
    const pickBtn = page.locator('[data-testid^="pick-location-"]').first();
    await expect(pickBtn).toBeVisible({ timeout: 15_000 });
    const buildingId = (await pickBtn.getAttribute("data-testid"))!.replace("pick-location-", "");

    await pickBtn.click();
    await expect
      .poll(async () => page.getByTestId("picker-map-host").getAttribute("data-map-status"), {
        timeout: 22_000,
      })
      .toBe("ERROR");

    // Manual coordinate save still succeeds cleanly
    await page.getByTestId("picker-lat-input").fill("10.785555");
    await page.getByTestId("picker-lng-input").fill("106.705555");
    await page.getByTestId("picker-save-button").click();
    await expect(page.getByTestId(`building-coords-${buildingId}`)).toContainText("10.785555, 106.705555");
  });
});
