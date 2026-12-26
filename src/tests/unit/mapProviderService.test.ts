import { describe, expect, it } from "vitest";
import { MapProviderService } from "@/src/services/MapProviderService";

describe("MapProviderService (Smart Map Engine V2.0)", () => {
  it("validates finite geographic coordinates and rejects corrupt values", () => {
    expect(MapProviderService.isValidCoordinate(10.7769, 106.7009)).toBe(true);
    expect(MapProviderService.isValidCoordinate(-90, -180)).toBe(true);
    expect(MapProviderService.isValidCoordinate(90, 180)).toBe(true);

    expect(MapProviderService.isValidCoordinate(Number.NaN, 106.7)).toBe(false);
    expect(MapProviderService.isValidCoordinate(10.7, Number.POSITIVE_INFINITY)).toBe(false);
    expect(MapProviderService.isValidCoordinate(null, 106.7)).toBe(false);
    expect(MapProviderService.isValidCoordinate(10.7, undefined)).toBe(false);
    expect(MapProviderService.isValidCoordinate("10.7", "106.7")).toBe(false);
    expect(MapProviderService.isValidCoordinate(91, 106.7)).toBe(false);
    expect(MapProviderService.isValidCoordinate(-91, 106.7)).toBe(false);
    expect(MapProviderService.isValidCoordinate(10.7, 181)).toBe(false);
    expect(MapProviderService.isValidCoordinate(10.7, -181)).toBe(false);
  });

  it("normalizes Vietnamese and English city variants deterministically", () => {
    expect(MapProviderService.normalizeCityId("TP.HCM")).toBe("HO_CHI_MINH");
    expect(MapProviderService.normalizeCityId("Ho Chi Minh City")).toBe("HO_CHI_MINH");
    expect(MapProviderService.normalizeCityId("Sài Gòn")).toBe("HO_CHI_MINH");
    expect(MapProviderService.normalizeCityId("Hà Nội")).toBe("HA_NOI");
    expect(MapProviderService.normalizeCityId("Hanoi")).toBe("HA_NOI");
    expect(MapProviderService.normalizeCityId("Đà Nẵng")).toBe("DA_NANG");
    expect(MapProviderService.normalizeCityId("Da Nang")).toBe("DA_NANG");
    expect(MapProviderService.normalizeCityId("")).toBe("UNKNOWN");
    expect(MapProviderService.normalizeCityId("Cần Thơ")).toBe("CẦN THƠ");
  });

  it("isolates listings with invalid coordinates without dropping valid listings", () => {
    const sample = [
      { id: "ok-1", lat: 10.779, lng: 106.695 },
      { id: "bad-nan", lat: Number.NaN, lng: 106.7 },
      { id: "bad-range", lat: 120, lng: 106.7 },
      { id: "bad-inf", lat: 10.8, lng: Number.NEGATIVE_INFINITY },
      { id: "ok-2", lat: 10.801, lng: 106.714 },
    ];
    const result = MapProviderService.validateListingsCoordinates(sample);
    expect(result.valid.map((x) => x.id)).toEqual(["ok-1", "ok-2"]);
    expect(result.invalid.map((x) => x.id)).toEqual(["bad-nan", "bad-range", "bad-inf"]);
  });

  it("cycles through enabled free providers and terminates cleanly with null (no infinite loops)", () => {
    const enabled = MapProviderService.getEnabledProviders();
    expect(enabled.length).toBeGreaterThanOrEqual(3);
    // Disabled CARTO watermark providers must never be active by default
    expect(enabled.some((p) => p.id.startsWith("carto-"))).toBe(false);
    expect(enabled[0].id).toBe("osm-standard");

    const failed = new Set<string>();
    const visited: string[] = [];
    for (let i = 0; i < 10; i++) {
      const next = MapProviderService.getNextProvider(failed);
      if (!next) break;
      visited.push(next.id);
      failed.add(next.id);
    }

    expect(visited).toEqual(enabled.map((p) => p.id));
    expect(MapProviderService.getNextProvider(failed)).toBeNull();
  });

  it("clusters nearby listings when zoomed out and separates them when zoomed in", () => {
    const points = [
      { id: "p1", lat: 10.7798, lng: 106.6953 },
      { id: "p2", lat: 10.7801, lng: 106.6956 },
      { id: "p3", lat: 10.7802, lng: 106.6959 },
      { id: "far", lat: 10.835, lng: 106.76 },
    ];

    const clustered = MapProviderService.clusterListings(points, 12);
    const clusterNodes = clustered.filter((c) => c.type === "cluster");
    expect(clusterNodes.length).toBe(1);
    expect(clusterNodes[0].items.map((x) => x.id).sort()).toEqual(["p1", "p2", "p3"]);
    expect(clustered.find((c) => c.type === "single")?.key).toBe("far");

    const unclustered = MapProviderService.clusterListings(points, 15);
    expect(unclustered.every((c) => c.type === "single")).toBe(true);
    expect(unclustered.length).toBe(4);
  });

  it("strictly rejects empty, whitespace, NaN, Infinity, and malformed coordinate strings without coercing to 0", () => {
    expect(MapProviderService.parseStrictCoordinateInput("")).toBeNull();
    expect(MapProviderService.parseStrictCoordinateInput("   ")).toBeNull();
    expect(MapProviderService.parseStrictCoordinateInput("NaN")).toBeNull();
    expect(MapProviderService.parseStrictCoordinateInput("Infinity")).toBeNull();
    expect(MapProviderService.parseStrictCoordinateInput("10.7abc")).toBeNull();
    expect(MapProviderService.parseStrictCoordinateInput("10.779800")).toBe(10.7798);
    expect(MapProviderService.parseStrictCoordinateInput("-106.6953")).toBe(-106.6953);
    expect(MapProviderService.parseStrictCoordinateInput("0")).toBe(0);
  });
});
