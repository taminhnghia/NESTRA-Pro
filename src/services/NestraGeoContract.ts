/**
 * NESTRA GEO Engine — Shared Geographic DTO & Future Adapter Contracts (SMP 11 / Smart Map V3.1).
 *
 * Prepared for future interoperability with NESTRA Marketplace and optional commercial routing/geocoding APIs.
 * ZERO paid external calls are made in the Functional Demo.
 */

export type GeoAdapterStatus =
  | "MOCK"
  | "NOT_CONFIGURED"
  | "IMPLEMENTED_NOT_TESTED"
  | "LIVE_VERIFIED"
  | "PRODUCTION_PENDING";

export type GeoLocationSource = "DEMO" | "BUILDING_INHERITED" | "MANUAL_CONFIRMED" | "GEOCODED";

export interface BuildingPublicLocation {
  schemaVersion: "3.0.0";
  entityId: string;
  organizationId: string;
  latitude: number;
  longitude: number;
  cityId: string;
  administrativeArea: string;
  streetAddressMasked: string;
  locationAccuracyMeters?: number;
  locationSource: GeoLocationSource;
  confirmed: boolean;
  publicVisibility: "PUBLIC" | "APPROXIMATE" | "HIDDEN";
  updatedAt: string;
}

export interface GeocodingResult {
  latitude: number;
  longitude: number;
  formattedAddress: string;
  confidence: number;
  source: GeoLocationSource;
}

export interface GeocodingAdapter {
  readonly status: GeoAdapterStatus;
  geocode(query: string, cityHint?: string): Promise<GeocodingResult | null>;
}

export interface ReverseGeocodingAdapter {
  readonly status: GeoAdapterStatus;
  reverseGeocode(lat: number, lng: number): Promise<string | null>;
}

export interface RoutingAdapter {
  readonly status: GeoAdapterStatus;
  estimateRoute(
    from: { lat: number; lng: number },
    to: { lat: number; lng: number },
    mode: "MOTORBIKE" | "CAR" | "WALK" | "TRANSIT"
  ): Promise<{ distanceKm: number; durationMinutes: number; isStraightLineEstimate: boolean } | null>;
}

export interface DistanceMatrixAdapter {
  readonly status: GeoAdapterStatus;
  computeMatrix(
    origins: Array<{ lat: number; lng: number }>,
    destinations: Array<{ lat: number; lng: number }>
  ): Promise<number[][] | null>;
}

export interface POISearchAdapter {
  readonly status: GeoAdapterStatus;
  searchNearby(
    center: { lat: number; lng: number },
    radiusKm: number,
    category?: string
  ): Promise<Array<{ id: string; name: string; lat: number; lng: number; category: string; isDemo: boolean }>>;
}

export const NESTRA_GEO_ADAPTER_REGISTRY_STATUS: Readonly<Record<string, GeoAdapterStatus>> = {
  tileMapFree: "LIVE_VERIFIED",
  geocoding: "NOT_CONFIGURED",
  reverseGeocoding: "NOT_CONFIGURED",
  routing: "NOT_CONFIGURED",
  distanceMatrix: "NOT_CONFIGURED",
  poiSearchDemo: "MOCK",
};
