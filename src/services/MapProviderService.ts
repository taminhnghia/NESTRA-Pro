import type { Listing } from "@/src/types/domain";

export type MapEngineStatus =
  | "INITIALIZING"
  | "LOADING"
  | "READY"
  | "DEGRADED"
  | "SWITCHING_PROVIDER"
  | "ERROR"
  | "OFFLINE";

export interface MapProviderConfig {
  id: string;
  name: string;
  url: string;
  attribution: string;
  subdomains?: string | string[];
  maxZoom: number;
  minZoom?: number;
  enabled: boolean;
  priority: number;
  theme: "light" | "dark" | "any";
  termsNote: string;
  /** Policy / terms URL reference for fair-use compliance. */
  usagePolicyUrl?: string;
  /** ISO date when live HTTP response & tile content were last checked. */
  lastVerifiedDate?: string;
  /** Explicit availability classification separate from HTTP 200. */
  availabilityStatus: "AVAILABLE" | "DISABLED_POLICY" | "CUSTOM";
  /** Optional CSS filter applied cleanly on dark mode for light base maps. */
  darkModeFilter?: boolean;
}

/**
 * Verified free tile provider registry (zero API key required for demo).
 * Live HTTP probe results (2026-12-23):
 * - osm-standard:       HTTP 200 image/png  38,354 B (clean real street tiles)
 * - osm-hot:            HTTP 200 image/png  36,115 B (clean Humanitarian OSM tiles)
 * - esri-world-street:  HTTP 200 image/jpeg 36,948 B (clean ArcGIS World Street tiles)
 * - carto-positron:     HTTP 200 image/png   2,049 B ("API KEY REQUIRED" watermark — disabled by default)
 * - carto-dark-matter:  disabled by default for the same reason; enable only with valid commercial/registered key.
 *
 * NOTE: Free public tile servers are subject to fair-use rate limits (never bulk-download or proxy to bypass limits).
 */
export const MAP_PROVIDERS: ReadonlyArray<MapProviderConfig> = [
  {
    id: "osm-standard",
    name: "OpenStreetMap Standard",
    url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
    maxZoom: 19,
    minZoom: 3,
    enabled: true,
    priority: 1,
    theme: "any",
    darkModeFilter: true,
    usagePolicyUrl: "https://operations.osmfoundation.org/policies/tiles/",
    lastVerifiedDate: "2026-12-23",
    availabilityStatus: "AVAILABLE",
    termsNote: "Miễn phí theo chính sách sử dụng hợp lý của OSMF (không tải hàng loạt).",
  },
  {
    id: "osm-hot",
    name: "OpenStreetMap HOT",
    url: "https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png",
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> · Tiles courtesy of Humanitarian OSM Team',
    subdomains: "abc",
    maxZoom: 19,
    minZoom: 3,
    enabled: true,
    priority: 2,
    theme: "any",
    darkModeFilter: true,
    usagePolicyUrl: "https://www.hotosm.org/",
    lastVerifiedDate: "2026-12-23",
    availabilityStatus: "AVAILABLE",
    termsNote: "Dự phòng #1 từ OSM France (dùng công bằng, ghi nhận bản quyền).",
  },
  {
    id: "esri-world-street",
    name: "Esri World Street Map",
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
    attribution:
      "Tiles &copy; Esri &mdash; Source: Esri, TomTom, Garmin, FAO, NOAA, USGS, OSM contributors",
    maxZoom: 18,
    minZoom: 3,
    enabled: true,
    priority: 3,
    theme: "any",
    darkModeFilter: true,
    usagePolicyUrl: "https://www.esri.com/en-us/legal/terms/full-master-agreement",
    lastVerifiedDate: "2026-12-23",
    availabilityStatus: "AVAILABLE",
    termsNote: "Dự phòng #2 ArcGIS World Street Map (miễn phí demo với attribution đầy đủ).",
  },
  {
    id: "carto-positron",
    name: "CARTO Positron (Disabled — watermark)",
    url: "https://basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png",
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/">CARTO</a>',
    maxZoom: 19,
    minZoom: 3,
    enabled: false,
    priority: 90,
    theme: "light",
    darkModeFilter: false,
    usagePolicyUrl: "https://carto.com/legal/",
    lastVerifiedDate: "2026-12-23",
    availabilityStatus: "DISABLED_POLICY",
    termsNote: "Tạm tắt: tile trả về 2KB watermark 'API KEY REQUIRED' nếu không có key đăng ký.",
  },
  {
    id: "carto-dark-matter",
    name: "CARTO Dark Matter (Disabled — watermark)",
    url: "https://basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png",
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/">CARTO</a>',
    maxZoom: 19,
    minZoom: 3,
    enabled: false,
    priority: 91,
    theme: "dark",
    darkModeFilter: false,
    usagePolicyUrl: "https://carto.com/legal/",
    lastVerifiedDate: "2026-12-23",
    availabilityStatus: "DISABLED_POLICY",
    termsNote: "Tạm tắt: yêu cầu API key CARTO để bỏ watermark.",
  },
];

export type CanonicalCityId = "HO_CHI_MINH" | "HA_NOI" | "DA_NANG";

export interface CityPreset {
  id: CanonicalCityId;
  labelVi: string;
  labelEn: string;
  center: { lat: number; lng: number };
  zoom: number;
}

export const CITY_PRESETS: ReadonlyArray<CityPreset> = [
  { id: "HO_CHI_MINH", labelVi: "TP.HCM", labelEn: "Ho Chi Minh City", center: { lat: 10.79, lng: 106.705 }, zoom: 13 },
  { id: "HA_NOI", labelVi: "Hà Nội", labelEn: "Hanoi", center: { lat: 21.0285, lng: 105.8542 }, zoom: 13 },
  { id: "DA_NANG", labelVi: "Đà Nẵng", labelEn: "Da Nang", center: { lat: 16.0544, lng: 108.2022 }, zoom: 13 },
];

export interface MapPoi {
  id: string;
  cityId: CanonicalCityId;
  name: string;
  nameEn: string;
  category: "university" | "metro" | "hospital" | "mall" | "office" | "industrial";
  lat: number;
  lng: number;
  isDemo: boolean;
}

export const DEMO_REFERENCE_POIS: ReadonlyArray<MapPoi> = [
  { id: "lm-ueh", cityId: "HO_CHI_MINH", name: "UEH Cơ sở A", nameEn: "UEH Campus A", category: "university", lat: 10.7798, lng: 106.6953, isDemo: true },
  { id: "lm-hutech", cityId: "HO_CHI_MINH", name: "HUTECH Điện Biên Phủ", nameEn: "HUTECH Dien Bien Phu", category: "university", lat: 10.8017, lng: 106.7144, isDemo: true },
  { id: "lm-metro-bt", cityId: "HO_CHI_MINH", name: "Ga Metro Bến Thành", nameEn: "Ben Thanh Metro", category: "metro", lat: 10.7712, lng: 106.6981, isDemo: true },
  { id: "lm-metro-td", cityId: "HO_CHI_MINH", name: "Ga Metro Thảo Điền", nameEn: "Thao Dien Metro", category: "metro", lat: 10.8019, lng: 106.7336, isDemo: true },
  { id: "lm-vlu", cityId: "HO_CHI_MINH", name: "ĐH Văn Lang CS3", nameEn: "Van Lang Univ. C3", category: "university", lat: 10.8275, lng: 106.6997, isDemo: true },
  { id: "lm-bv-cr", cityId: "HO_CHI_MINH", name: "BV Chợ Rẫy", nameEn: "Cho Ray Hospital", category: "hospital", lat: 10.7575, lng: 106.6596, isDemo: true },
  { id: "lm-kcn-tb", cityId: "HO_CHI_MINH", name: "KCN Tân Bình", nameEn: "Tan Binh Industrial Park", category: "industrial", lat: 10.8165, lng: 106.6285, isDemo: true },
  { id: "lm-lm81", cityId: "HO_CHI_MINH", name: "Landmark 81 / TTTM", nameEn: "Landmark 81 Mall", category: "mall", lat: 10.7950, lng: 106.7218, isDemo: true },
  { id: "lm-hn-hk", cityId: "HA_NOI", name: "ĐH Bách Khoa Hà Nội", nameEn: "HUST Hanoi", category: "university", lat: 21.0056, lng: 105.8433, isDemo: true },
  { id: "lm-hn-cg", cityId: "HA_NOI", name: "Cụm văn phòng Cầu Giấy", nameEn: "Cau Giay Office Hub", category: "office", lat: 21.0338, lng: 105.7875, isDemo: true },
  { id: "lm-dn-cr", cityId: "DA_NANG", name: "Cầu Rồng / Hải Châu", nameEn: "Dragon Bridge", category: "office", lat: 16.0611, lng: 108.2275, isDemo: true },
];

export interface MapClusterItem<T extends { id: string; lat: number; lng: number }> {
  type: "single" | "cluster";
  key: string;
  lat: number;
  lng: number;
  items: T[];
}

export interface MapDiagnosticsSnapshot {
  status: MapEngineStatus;
  activeProviderId: string;
  activeProviderName: string;
  attemptedProviders: string[];
  containerWidth: number;
  containerHeight: number;
  tileRequests: number;
  loadedTiles: number;
  failedTiles: number;
  lastTileError: string | null;
  markerCount: number;
  invalidCoordinateCount: number;
  zoom: number;
  centerLat: number;
  centerLng: number;
  online: boolean;
  appVersion: string;
}

export const MapProviderService = {
  getEnabledProviders(customProvider?: Partial<MapProviderConfig> | null): MapProviderConfig[] {
    const base = MAP_PROVIDERS.filter((p) => p.enabled).sort((a, b) => a.priority - b.priority);
    if (customProvider?.url && customProvider.url.trim()) {
      const custom: MapProviderConfig = {
        id: customProvider.id || "custom-provider",
        name: customProvider.name || "Custom Tile Provider",
        url: customProvider.url.trim(),
        attribution: customProvider.attribution || "&copy; Custom Map Provider",
        maxZoom: customProvider.maxZoom ?? 19,
        minZoom: customProvider.minZoom ?? 3,
        enabled: true,
        priority: 0,
        theme: customProvider.theme || "any",
        availabilityStatus: "CUSTOM",
        termsNote: customProvider.termsNote || "Custom configured provider.",
        darkModeFilter: customProvider.darkModeFilter ?? true,
      };
      return [custom, ...base];
    }
    return base;
  },

  getProviderById(id: string): MapProviderConfig | undefined {
    return MAP_PROVIDERS.find((p) => p.id === id);
  },

  /** Returns the next enabled provider not yet in failedIds — guarantees zero infinite loops. */
  getNextProvider(
    failedIds: ReadonlySet<string>,
    customProvider?: Partial<MapProviderConfig> | null
  ): MapProviderConfig | null {
    const candidates = this.getEnabledProviders(customProvider);
    return candidates.find((p) => !failedIds.has(p.id)) ?? null;
  },

  /**
   * Strict coordinate string parser: rejects empty/whitespace strings (never coerces "" to 0),
   * rejects NaN, Infinity, and malformed numbers.
   */
  parseStrictCoordinateInput(raw: string | null | undefined): number | null {
    if (typeof raw !== "string") return null;
    const trimmed = raw.trim();
    if (!trimmed) return null;
    if (!/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(trimmed)) return null;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : null;
  },

  isValidCoordinate(lat: unknown, lng: unknown): lat is number {
    if (typeof lat !== "number" || typeof lng !== "number") return false;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
    return lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
  },

  normalizeCityId(rawCity: string | undefined | null): CanonicalCityId | string {
    if (!rawCity) return "UNKNOWN";
    const normalized = rawCity
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/[^a-z0-9]/g, "");
    if (
      normalized.includes("hcm") ||
      normalized.includes("hochiminh") ||
      normalized.includes("saigon") ||
      normalized.includes("tphcm")
    ) {
      return "HO_CHI_MINH";
    }
    if (normalized.includes("hanoi")) return "HA_NOI";
    if (normalized.includes("danang")) return "DA_NANG";
    return rawCity.trim().toUpperCase();
  },

  getCityPreset(cityId: CanonicalCityId | string): CityPreset {
    const canonical = this.normalizeCityId(cityId);
    return CITY_PRESETS.find((c) => c.id === canonical) || CITY_PRESETS[0];
  },

  validateListingsCoordinates<T extends Pick<Listing, "id" | "lat" | "lng">>(
    listings: ReadonlyArray<T>
  ): { valid: T[]; invalid: T[] } {
    const valid: T[] = [];
    const invalid: T[] = [];
    for (const item of listings) {
      if (this.isValidCoordinate(item.lat, item.lng)) {
        valid.push(item);
      } else {
        invalid.push(item);
      }
    }
    return { valid, invalid };
  },

  /**
   * Lightweight deterministic proximity clustering (zero external library dependency).
   * Clusters nearby listings when zoomed out (zoom <= 13) without splitting across arbitrary grid lines.
   */
  clusterListings<T extends { id: string; lat: number; lng: number }>(
    items: ReadonlyArray<T>,
    zoom: number
  ): MapClusterItem<T>[] {
    if (items.length <= 1 || zoom >= 14) {
      return items.map((item) => ({
        type: "single",
        key: item.id,
        lat: item.lat,
        lng: item.lng,
        items: [item],
      }));
    }

    const radiusDeg = zoom <= 11 ? 0.032 : zoom === 12 ? 0.016 : 0.006;
    const radiusSq = radiusDeg * radiusDeg;
    const groups: T[][] = [];

    for (const item of items) {
      let matched: T[] | null = null;
      for (const g of groups) {
        const anchor = g[0];
        const dLat = item.lat - anchor.lat;
        const dLng = item.lng - anchor.lng;
        if (dLat * dLat + dLng * dLng <= radiusSq) {
          matched = g;
          break;
        }
      }
      if (matched) matched.push(item);
      else groups.push([item]);
    }

    return groups.map((group) => {
      if (group.length === 1) {
        return {
          type: "single" as const,
          key: group[0].id,
          lat: group[0].lat,
          lng: group[0].lng,
          items: group,
        };
      }
      const avgLat = group.reduce((s, i) => s + i.lat, 0) / group.length;
      const avgLng = group.reduce((s, i) => s + i.lng, 0) / group.length;
      const key = `cluster-${group.map((g) => g.id).sort().join("-")}`;
      return {
        type: "cluster" as const,
        key,
        lat: avgLat,
        lng: avgLng,
        items: group,
      };
    });
  },
};
