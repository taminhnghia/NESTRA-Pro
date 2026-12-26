# NESTRA GEO ENGINE — SHARED CONTRACT SPECIFICATION

**Schema Version:** `3.0.0`  
**Source File:** `src/services/NestraGeoContract.ts`

## 1. Public Location DTO (`BuildingPublicLocation`)

- Strictly excludes resident personal data, internal contracts, deposit balances, and owner financials.
- Fields: `schemaVersion`, `entityId`, `organizationId`, `latitude`, `longitude`, `cityId`, `administrativeArea`, `streetAddressMasked`, `locationAccuracyMeters?`, `locationSource` (`DEMO | BUILDING_INHERITED | MANUAL_CONFIRMED | GEOCODED`), `confirmed`, `publicVisibility` (`PUBLIC | APPROXIMATE | HIDDEN`), `updatedAt`.

## 2. Future Adapter Status Register

| Adapter Interface | Current Status | Notes |
| --- | --- | --- |
| Free Tile Map (`osm-standard`, `osm-hot`, `esri-world-street`) | `LIVE_VERIFIED` | Verified locally via `MAP-04` live HTTP 200 image smoke. |
| `GeocodingAdapter` | `NOT_CONFIGURED` | No paid geocoding API key required in demo. |
| `ReverseGeocodingAdapter` | `NOT_CONFIGURED` | Future backend integration. |
| `RoutingAdapter` | `NOT_CONFIGURED` | Distances displayed honestly as Haversine straight-line estimates. |
| `DistanceMatrixAdapter` | `NOT_CONFIGURED` | Future backend integration. |
| `POISearchAdapter` | `MOCK` | Uses `DEMO_REFERENCE_POIS` explicitly marked `isDemo: true`. |
