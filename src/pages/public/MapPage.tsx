import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  MapPin,
  Layers,
  ShieldCheck,
  ArrowUpRight,
  LocateFixed,
  Maximize2,
  Minimize2,
  RefreshCw,
  SlidersHorizontal,
  X,
  AlertTriangle,
  WifiOff,
  List as ListIcon,
  Map as MapIcon,
  Crosshair,
  Sun,
  Moon,
  Activity,
  Search,
} from "lucide-react";
import { useApp } from "@/src/contexts/AppContext";
import { PublicLayout } from "@/src/components/layout/PublicLayout";
import { formatVND, haversineKm } from "@/src/utils/format";
import { SafeImage } from "@/src/components/common/SafeImage";
import { MarketplaceQueryService } from "@/src/services/MarketplaceQueryService";
import {
  CITY_PRESETS,
  DEMO_REFERENCE_POIS,
  MapProviderService,
  type CanonicalCityId,
  type MapDiagnosticsSnapshot,
  type MapEngineStatus,
  type MapProviderConfig,
} from "@/src/services/MapProviderService";
import { localizeAddress, localizeListingTitle } from "@/src/i18n/contentLocalizer";
import { APP_VERSION } from "@/shared/appMeta";

const ROOM_CATEGORY_OPTIONS = [
  { value: "ALL", labelVi: "Tất cả loại", labelEn: "All types" },
  { value: "phong-tro", labelVi: "Phòng trọ", labelEn: "Boarding room" },
  { value: "studio", labelVi: "Studio", labelEn: "Studio" },
  { value: "duplex", labelVi: "Duplex", labelEn: "Duplex" },
  { value: "can-ho", labelVi: "Căn hộ", labelEn: "Apartment" },
  { value: "co-living", labelVi: "Co-living", labelEn: "Co-living" },
];

const RADIUS_OPTIONS = [1, 3, 5, 10, 20];
const TILE_WATCHDOG_MS = 5500;
const MAX_ERRORS_BEFORE_FALLBACK = 3;

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getPoiIcon(category: string): string {
  switch (category) {
    case "university":
      return "🎓";
    case "metro":
      return "🚇";
    case "hospital":
      return "🏥";
    case "industrial":
      return "🏭";
    case "mall":
      return "🛍";
    default:
      return "🏢";
  }
}

export function MapPage() {
  const { state, language, darkMode, currentAccount } = useApp();
  const isEn = language === "en";
  const [searchParams] = useSearchParams();

  // Map-local theme toggle initialized from app theme (never mutates global preference unless desired)
  const [mapDark, setMapDark] = useState(darkMode);
  useEffect(() => setMapDark(darkMode), [darkMode]);

  const [cityId, setCityId] = useState<CanonicalCityId>("HO_CHI_MINH");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [anchorPoiId, setAnchorPoiId] = useState("lm-ueh");
  const [maxRadiusKm, setMaxRadiusKm] = useState(10);
  const [showPois, setShowPois] = useState(true);
  const [showFilters, setShowFilters] = useState(false);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [availableOnly, setAvailableOnly] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [maxPriceMillion, setMaxPriceMillion] = useState(20);
  const [searchInBounds, setSearchInBounds] = useState(false);
  const [boundsBox, setBoundsBox] = useState<{
    south: number;
    west: number;
    north: number;
    east: number;
  } | null>(null);
  const [mobileMode, setMobileMode] = useState<"map" | "list">("map");
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [mapZoom, setMapZoom] = useState(13);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [geoError, setGeoError] = useState<string | null>(null);

  // Diagnostics strictly for admin / super_admin demo accounts OR explicit ?mapDebug=1 query
  const canViewDiagnostics =
    currentAccount.role === "admin" ||
    currentAccount.role === "super_admin" ||
    searchParams.get("mapDebug") === "1";
  const [showDiagnostics, setShowDiagnostics] = useState(searchParams.get("mapDebug") === "1");

  // Map Engine V2.0 state machine & provider recovery
  const enabledProviders = useMemo(() => MapProviderService.getEnabledProviders(), []);
  const [engineStatus, setEngineStatus] = useState<MapEngineStatus>(
    typeof navigator !== "undefined" && !navigator.onLine ? "OFFLINE" : "INITIALIZING"
  );
  const [activeProvider, setActiveProvider] = useState<MapProviderConfig>(enabledProviders[0]);
  const [providerRetryNonce, setProviderRetryNonce] = useState(0);
  const [diag, setDiag] = useState<MapDiagnosticsSnapshot>({
    status: "INITIALIZING",
    activeProviderId: enabledProviders[0].id,
    activeProviderName: enabledProviders[0].name,
    attemptedProviders: [enabledProviders[0].id],
    containerWidth: 0,
    containerHeight: 0,
    tileRequests: 0,
    loadedTiles: 0,
    failedTiles: 0,
    lastTileError: null,
    markerCount: 0,
    invalidCoordinateCount: 0,
    zoom: 13,
    centerLat: CITY_PRESETS[0].center.lat,
    centerLng: CITY_PRESETS[0].center.lng,
    online: typeof navigator !== "undefined" ? navigator.onLine : true,
    appVersion: APP_VERSION,
  });

  // Refs for strict Leaflet StrictMode lifecycle safety
  const mapCardRef = useRef<HTMLDivElement>(null);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const radiusLayerRef = useRef<L.Circle | null>(null);
  const userMarkerRef = useRef<L.CircleMarker | null>(null);
  const failedProvidersRef = useRef<Set<string>>(new Set());
  const watchdogRef = useRef<number | null>(null);
  const resizeTimerRef = useRef<number | null>(null);
  const lastCityFittedRef = useRef<string>("");
  const tileStatsRef = useRef({ requests: 0, loaded: 0, failed: 0, lastError: null as string | null });
  const syncDiagnosticsRef = useRef<(patch?: Partial<MapDiagnosticsSnapshot>) => void>(() => {});
  const mapDarkRef = useRef(mapDark);
  mapDarkRef.current = mapDark;

  const cityPois = useMemo(
    () => DEMO_REFERENCE_POIS.filter((p) => p.cityId === cityId),
    [cityId]
  );

  const anchorPoi = useMemo(
    () => cityPois.find((p) => p.id === anchorPoiId) || cityPois[0] || null,
    [cityPois, anchorPoiId]
  );

  // Filter & strictly validate coordinates so ONE corrupt listing never crashes Leaflet
  const { allCityListings, validMapListings, invalidCoordCount } = useMemo(() => {
    const raw = MarketplaceQueryService.getMapListings(state).filter(
      (l) => MapProviderService.normalizeCityId(l.city) === cityId && l.status !== "UNCONFIRMED"
    );

    const enriched = raw
      .map((l) => {
        const hasValidCoord = MapProviderService.isValidCoordinate(l.lat, l.lng);
        const dist =
          hasValidCoord && anchorPoi
            ? haversineKm(anchorPoi.lat, anchorPoi.lng, l.lat, l.lng)
            : null;
        return { ...l, hasValidCoord, distanceKm: dist };
      })
      .filter((l) => {
        if (verifiedOnly && !l.isVerified) return false;
        if (availableOnly && l.status !== "AVAILABLE") return false;
        if (categoryFilter !== "ALL" && l.category !== categoryFilter) return false;
        if (l.baseRent > maxPriceMillion * 1_000_000) return false;
        if (l.hasValidCoord && l.distanceKm !== null && l.distanceKm > maxRadiusKm) return false;
        if (
          searchInBounds &&
          boundsBox &&
          l.hasValidCoord &&
          (l.lat < boundsBox.south ||
            l.lat > boundsBox.north ||
            l.lng < boundsBox.west ||
            l.lng > boundsBox.east)
        ) {
          return false;
        }
        return true;
      });

    const { valid, invalid } = MapProviderService.validateListingsCoordinates(enriched);
    return {
      allCityListings: enriched,
      validMapListings: valid,
      invalidCoordCount: invalid.length,
    };
  }, [
    state,
    cityId,
    anchorPoi,
    verifiedOnly,
    availableOnly,
    categoryFilter,
    maxPriceMillion,
    maxRadiusKm,
    searchInBounds,
    boundsBox,
  ]);

  const selected = useMemo(
    () => allCityListings.find((l) => l.id === selectedId) || allCityListings[0] || null,
    [allCityListings, selectedId]
  );

  const syncDiagnostics = useCallback(
    (patch?: Partial<MapDiagnosticsSnapshot>) => {
      const container = mapContainerRef.current;
      const map = mapRef.current;
      const center = map ? map.getCenter() : null;
      setDiag((prev) => ({
        ...prev,
        containerWidth: container ? Math.round(container.clientWidth) : prev.containerWidth,
        containerHeight: container ? Math.round(container.clientHeight) : prev.containerHeight,
        tileRequests: tileStatsRef.current.requests,
        loadedTiles: tileStatsRef.current.loaded,
        failedTiles: tileStatsRef.current.failed,
        lastTileError: tileStatsRef.current.lastError,
        markerCount: validMapListings.length,
        invalidCoordinateCount: invalidCoordCount,
        zoom: map ? map.getZoom() : prev.zoom,
        centerLat: center ? Number(center.lat.toFixed(5)) : prev.centerLat,
        centerLng: center ? Number(center.lng.toFixed(5)) : prev.centerLng,
        online: typeof navigator !== "undefined" ? navigator.onLine : true,
        ...patch,
      }));
    },
    [validMapListings.length, invalidCoordCount]
  );
  syncDiagnosticsRef.current = syncDiagnostics;

  // Listen to online/offline transitions
  useEffect(() => {
    const handleOnline = () => {
      syncDiagnostics({ online: true });
      if (engineStatus === "OFFLINE" || engineStatus === "ERROR") {
        failedProvidersRef.current.clear();
        setActiveProvider(enabledProviders[0]);
        setProviderRetryNonce((n) => n + 1);
      }
    };
    const handleOffline = () => {
      setEngineStatus("OFFLINE");
      syncDiagnostics({ status: "OFFLINE", online: false });
    };
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [engineStatus, enabledProviders, syncDiagnostics]);

  // StrictMode-safe Leaflet map lifecycle + ResizeObserver
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container) return;
    if (mapRef.current) return;

    const preset = MapProviderService.getCityPreset(cityId);
    const map = L.map(container, {
      center: [preset.center.lat, preset.center.lng],
      zoom: preset.zoom,
      zoomControl: false,
      attributionControl: true,
      preferCanvas: false,
    });
    L.control.zoom({ position: "topright" }).addTo(map);
    markersLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const handleMoveEnd = () => {
      const b = map.getBounds();
      setBoundsBox({
        south: b.getSouth(),
        west: b.getWest(),
        north: b.getNorth(),
        east: b.getEast(),
      });
      setMapZoom(map.getZoom());
      syncDiagnostics();
    };
    map.on("moveend zoomend", handleMoveEnd);

    // Debounced ResizeObserver guarantees invalidateSize() on route/sidebar/mobile/fullscreen changes
    const scheduleInvalidate = () => {
      if (resizeTimerRef.current !== null) window.clearTimeout(resizeTimerRef.current);
      resizeTimerRef.current = window.setTimeout(() => {
        const current = mapRef.current;
        if (!current) return;
        if (container.clientWidth > 0 && container.clientHeight > 0) {
          current.invalidateSize({ animate: false });
          syncDiagnostics();
        }
      }, 120);
    };

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(scheduleInvalidate);
      ro.observe(container);
    }
    window.addEventListener("resize", scheduleInvalidate);
    scheduleInvalidate();

    return () => {
      if (watchdogRef.current !== null) {
        window.clearTimeout(watchdogRef.current);
        watchdogRef.current = null;
      }
      if (resizeTimerRef.current !== null) {
        window.clearTimeout(resizeTimerRef.current);
        resizeTimerRef.current = null;
      }
      window.removeEventListener("resize", scheduleInvalidate);
      if (ro) ro.disconnect();
      map.off("moveend zoomend", handleMoveEnd);
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      markersLayerRef.current = null;
      radiusLayerRef.current = null;
      userMarkerRef.current = null;
    };
  }, []);

  // Re-run invalidateSize whenever mobile tab or fullscreen toggles
  useEffect(() => {
    const t = window.setTimeout(() => {
      const map = mapRef.current;
      const el = mapContainerRef.current;
      if (map && el && el.clientWidth > 0 && el.clientHeight > 0) {
        map.invalidateSize({ animate: false });
        syncDiagnostics();
      }
    }, 150);
    return () => window.clearTimeout(t);
  }, [mobileMode, isFullscreen, syncDiagnostics]);

  // Attach tile layer with automatic watchdog + zero-loop failover
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setEngineStatus("OFFLINE");
      syncDiagnostics({ status: "OFFLINE", online: false });
      return;
    }

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
      tileLayerRef.current = null;
    }
    if (watchdogRef.current !== null) {
      window.clearTimeout(watchdogRef.current);
      watchdogRef.current = null;
    }

    const provider = activeProvider;
    let loadedForLayer = 0;
    let failedForLayer = 0;
    let switched = false;

    setEngineStatus(failedProvidersRef.current.size > 0 ? "SWITCHING_PROVIDER" : "LOADING");
    setDiag((prev) => ({
      ...prev,
      status: failedProvidersRef.current.size > 0 ? "SWITCHING_PROVIDER" : "LOADING",
      activeProviderId: provider.id,
      activeProviderName: provider.name,
      attemptedProviders: Array.from(new Set([...prev.attemptedProviders, provider.id])),
    }));

    const triggerFailover = (reason: string) => {
      if (switched) return;
      switched = true;
      if (watchdogRef.current !== null) {
        window.clearTimeout(watchdogRef.current);
        watchdogRef.current = null;
      }
      tileStatsRef.current.lastError = reason;
      failedProvidersRef.current.add(provider.id);

      const next = MapProviderService.getNextProvider(failedProvidersRef.current);
      if (next) {
        setActiveProvider(next);
        setEngineStatus("SWITCHING_PROVIDER");
        syncDiagnosticsRef.current({
          status: "SWITCHING_PROVIDER",
          lastTileError: reason,
        });
      } else {
        setEngineStatus("ERROR");
        syncDiagnosticsRef.current({
          status: "ERROR",
          lastTileError: reason,
        });
      }
    };

    const layer = L.tileLayer(provider.url, {
      attribution: provider.attribution,
      subdomains: provider.subdomains ?? "abc",
      maxZoom: provider.maxZoom,
      minZoom: provider.minZoom ?? 3,
      className: mapDarkRef.current && provider.darkModeFilter ? "nestra-tiles-dark" : "nestra-tiles-light",
    });

    layer.on("tileloadstart", () => {
      tileStatsRef.current.requests += 1;
    });
    layer.on("tileload", () => {
      loadedForLayer += 1;
      tileStatsRef.current.loaded += 1;
      if (watchdogRef.current !== null) {
        window.clearTimeout(watchdogRef.current);
        watchdogRef.current = null;
      }
      const nextStatus: MapEngineStatus = failedForLayer >= 2 ? "DEGRADED" : "READY";
      setEngineStatus(nextStatus);
      syncDiagnosticsRef.current({ status: nextStatus });
    });
    layer.on("tileerror", (ev: L.TileErrorEvent) => {
      failedForLayer += 1;
      tileStatsRef.current.failed += 1;
      const errUrl = ev?.tile?.src || provider.name;
      tileStatsRef.current.lastError = `Tile error (${provider.id}): ${errUrl}`;
      syncDiagnosticsRef.current({ lastTileError: tileStatsRef.current.lastError });

      if (loadedForLayer === 0 && failedForLayer >= MAX_ERRORS_BEFORE_FALLBACK) {
        triggerFailover(`Provider ${provider.id} failed ${failedForLayer} tiles`);
      } else if (loadedForLayer > 0 && failedForLayer >= 2) {
        setEngineStatus("DEGRADED");
        syncDiagnosticsRef.current({ status: "DEGRADED" });
      }
    });

    layer.addTo(map);
    tileLayerRef.current = layer;

    watchdogRef.current = window.setTimeout(() => {
      if (loadedForLayer === 0) {
        triggerFailover(`Timeout after ${TILE_WATCHDOG_MS}ms waiting for ${provider.id}`);
      }
    }, TILE_WATCHDOG_MS);

    return () => {
      if (watchdogRef.current !== null) {
        window.clearTimeout(watchdogRef.current);
        watchdogRef.current = null;
      }
    };
  }, [activeProvider, providerRetryNonce]);

  // Apply light/dark tile filter in place without destroying & reloading tile layer
  useEffect(() => {
    const container = tileLayerRef.current?.getContainer();
    if (!container) return;
    const useDarkFilter = mapDark && activeProvider.darkModeFilter;
    container.classList.toggle("nestra-tiles-dark", Boolean(useDarkFilter));
    container.classList.toggle("nestra-tiles-light", !useDarkFilter);
  }, [mapDark, activeProvider, providerRetryNonce]);

  // Fit bounds when city changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (lastCityFittedRef.current === cityId) return;
    lastCityFittedRef.current = cityId;

    const pts: Array<[number, number]> = validMapListings.map((l) => [l.lat, l.lng]);
    if (showPois) cityPois.forEach((p) => pts.push([p.lat, p.lng]));

    if (pts.length > 0) {
      map.fitBounds(L.latLngBounds(pts), { padding: [48, 48], maxZoom: 14 });
    } else {
      const preset = MapProviderService.getCityPreset(cityId);
      map.setView([preset.center.lat, preset.center.lng], preset.zoom);
    }
    setMapZoom(map.getZoom());
    syncDiagnostics();
  }, [cityId, validMapListings, cityPois, showPois, syncDiagnostics]);

  // Render search radius ring around active POI
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (radiusLayerRef.current) {
      map.removeLayer(radiusLayerRef.current);
      radiusLayerRef.current = null;
    }
    if (anchorPoi) {
      radiusLayerRef.current = L.circle([anchorPoi.lat, anchorPoi.lng], {
        radius: maxRadiusKm * 1000,
        color: "#00A982",
        weight: 1.5,
        opacity: 0.45,
        fillColor: "#00A982",
        fillOpacity: 0.05,
        dashArray: "6 6",
        interactive: false,
      }).addTo(map);
    }
  }, [anchorPoi, maxRadiusKm]);

  // Render user location marker (permission-gated only)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (userMarkerRef.current) {
      map.removeLayer(userMarkerRef.current);
      userMarkerRef.current = null;
    }
    if (userLocation) {
      userMarkerRef.current = L.circleMarker([userLocation.lat, userLocation.lng], {
        radius: 8,
        color: "#FFFFFF",
        weight: 2.5,
        fillColor: "#2563EB",
        fillOpacity: 0.95,
      })
        .bindTooltip(isEn ? "Your location" : "Vị trí của bạn")
        .addTo(map);
    }
  }, [userLocation, isEn]);

  // Render clustered price markers & POI markers
  useEffect(() => {
    const group = markersLayerRef.current;
    const map = mapRef.current;
    if (!group || !map) return;
    group.clearLayers();

    if (showPois) {
      for (const poi of cityPois) {
        const isAnchor = poi.id === anchorPoi?.id;
        const label = escapeHtml(isEn ? poi.nameEn : poi.name);
        const bg = isAnchor ? "#FF6846" : "#102A43";
        const shadow = isAnchor
          ? "0 4px 12px rgba(255,104,70,0.42)"
          : "0 2px 8px rgba(16,42,67,0.28)";
        const icon = L.divIcon({
          className: "nestra-landmark-icon",
          html: `<div style="display:inline-flex;align-items:center;gap:3px;white-space:nowrap;padding:2px 6px;border-radius:6px;background:${bg};color:#fff;font-size:10px;font-weight:600;border:1.5px solid rgba(255,255,255,0.92);transform:translate(-50%,22px);cursor:pointer;box-shadow:${shadow};"><span>${getPoiIcon(poi.category)}</span><span>${label}</span></div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });
        const m = L.marker([poi.lat, poi.lng], {
          icon,
          zIndexOffset: isAnchor ? 300 : 120,
        });
        m.on("click", () => {
          setAnchorPoiId(poi.id);
          map.flyTo([poi.lat, poi.lng], Math.max(map.getZoom(), 13), { duration: 0.4 });
        });
        m.addTo(group);
      }
    }

    const clusters = MapProviderService.clusterListings(validMapListings, mapZoom);
    for (const node of clusters) {
      if (node.type === "cluster") {
        const count = node.items.length;
        const icon = L.divIcon({
          className: "nestra-cluster-icon",
          html: `<div style="display:inline-flex;align-items:center;justify-content:center;min-width:34px;height:34px;padding:0 9px;border-radius:9999px;background:#102A43;color:#fff;border:2px solid #00A982;font-family:ui-monospace,monospace;font-size:12px;font-weight:700;transform:translate(-50%,-50%);box-shadow:0 4px 14px rgba(16,42,67,0.35);cursor:pointer;">${count}</div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });
        const m = L.marker([node.lat, node.lng], { icon, zIndexOffset: 750 });
        m.on("click", () => {
          map.fitBounds(
            L.latLngBounds(node.items.map((it) => [it.lat, it.lng] as [number, number])),
            { padding: [60, 60], maxZoom: 15 }
          );
        });
        m.addTo(group);
      } else {
        const l = node.items[0];
        const active = selected?.id === l.id || hoveredId === l.id;
        const priceText = escapeHtml(formatVND(l.baseRent, true, language));
        const bg = active ? "#00A982" : "#FFFFFF";
        const fg = active ? "#FFFFFF" : "#102A43";
        const border = active ? "#FFFFFF" : "#CBD5E1";
        const scale = active ? "scale(1.12)" : "scale(1)";
        const shadow = active
          ? "0 6px 18px rgba(0,169,130,0.42)"
          : "0 2px 10px rgba(16,42,67,0.18)";
        const icon = L.divIcon({
          className: "nestra-price-icon",
          html: `<div data-listing-id="${escapeHtml(l.id)}" style="display:inline-flex;align-items:center;justify-content:center;white-space:nowrap;padding:4px 10px;border-radius:9999px;background:${bg};color:${fg};border:1.5px solid ${border};font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11px;font-weight:700;font-variant-numeric:tabular-nums;transform:translate(-50%,-50%) ${scale};transition:transform 120ms ease;box-shadow:${shadow};cursor:pointer;">${priceText}</div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });
        const m = L.marker([l.lat, l.lng], {
          icon,
          zIndexOffset: active ? 950 : 500,
        });
        m.on("click", () => {
          setSelectedId(l.id);
          map.panTo([l.lat, l.lng], { animate: true, duration: 0.35 });
        });
        m.on("mouseover", () => setHoveredId(l.id));
        m.on("mouseout", () => setHoveredId((prev) => (prev === l.id ? null : prev)));
        m.addTo(group);
      }
    }
    syncDiagnostics({ markerCount: validMapListings.length, invalidCoordinateCount: invalidCoordCount });
  }, [
    validMapListings,
    cityPois,
    anchorPoi,
    showPois,
    mapZoom,
    selected,
    hoveredId,
    isEn,
    language,
    invalidCoordCount,
    syncDiagnostics,
  ]);

  const handleSelectCard = (id: string, lat: number, lng: number, hasValidCoord: boolean) => {
    setSelectedId(id);
    if (hasValidCoord && mapRef.current) {
      mapRef.current.flyTo([lat, lng], Math.max(mapRef.current.getZoom(), 14), { duration: 0.4 });
      if (window.innerWidth < 1024) setMobileMode("map");
    }
  };

  const handleFitView = () => {
    const map = mapRef.current;
    if (!map) return;
    const pts: Array<[number, number]> = validMapListings.map((l) => [l.lat, l.lng]);
    if (showPois) cityPois.forEach((p) => pts.push([p.lat, p.lng]));
    if (pts.length > 0) {
      map.fitBounds(L.latLngBounds(pts), { padding: [48, 48], maxZoom: 14 });
    } else {
      const preset = MapProviderService.getCityPreset(cityId);
      map.setView([preset.center.lat, preset.center.lng], preset.zoom);
    }
  };

  const handleRetryMap = () => {
    failedProvidersRef.current.clear();
    tileStatsRef.current = { requests: 0, loaded: 0, failed: 0, lastError: null };
    setActiveProvider(enabledProviders[0]);
    setProviderRetryNonce((n) => n + 1);
  };

  const handleLocateMe = () => {
    setGeoError(null);
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeoError(isEn ? "Geolocation not supported." : "Trình duyệt không hỗ trợ định vị.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        if (MapProviderService.isValidCoordinate(coords.lat, coords.lng)) {
          setUserLocation(coords);
          mapRef.current?.flyTo([coords.lat, coords.lng], 14, { duration: 0.45 });
        }
      },
      () => {
        setGeoError(isEn ? "Location permission denied." : "Chưa được cấp quyền vị trí.");
      },
      { timeout: 6000 }
    );
  };

  const statusBanner = (() => {
    if (engineStatus === "OFFLINE") {
      return {
        tone: "bg-slate-900/92 text-white border-slate-700",
        icon: <WifiOff className="w-3.5 h-3.5 shrink-0" />,
        text: isEn
          ? "Offline mode — room list remains available."
          : "Đang ngoại tuyến — danh sách phòng vẫn sử dụng bình thường.",
      };
    }
    if (engineStatus === "SWITCHING_PROVIDER") {
      return {
        tone: "bg-sky-50/95 text-sky-900 border-sky-200",
        icon: <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />,
        text: isEn
          ? `Switching backup map (${activeProvider.name})...`
          : `Đang chuyển nguồn bản đồ dự phòng (${activeProvider.name})...`,
      };
    }
    if (engineStatus === "DEGRADED") {
      return {
        tone: "bg-amber-50/95 text-amber-900 border-amber-200",
        icon: <AlertTriangle className="w-3.5 h-3.5 shrink-0" />,
        text: isEn
          ? "Some map tiles failed to load."
          : "Một số ô bản đồ chưa tải được.",
      };
    }
    if (engineStatus === "ERROR") {
      return {
        tone: "bg-rose-50/95 text-rose-900 border-rose-200",
        icon: <AlertTriangle className="w-3.5 h-3.5 shrink-0" />,
        text: isEn
          ? "All map tile providers are unavailable. Room list remains usable."
          : "Không thể kết nối các nguồn bản đồ miễn phí lúc này. Danh sách phòng vẫn hoạt động bình thường.",
      };
    }
    return null;
  })();

  return (
    <PublicLayout>
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5">
        {/* Top Toolbar */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 mb-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#102A43] dark:text-white">
              {isEn ? "Smart Room Search Map" : "Bản đồ tìm phòng thông minh"}
            </h1>
            <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
              {isEn
                ? `${allCityListings.length} matching rooms · ${activeProvider.name} · Straight-line estimate (Haversine, demo POI)`
                : `${allCityListings.length} phòng phù hợp · ${activeProvider.name} · Khoảng cách đường chim bay (Haversine, POI demo)`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              aria-label={isEn ? "City" : "Thành phố"}
              value={cityId}
              onChange={(e) => {
                const nextCity = e.target.value as CanonicalCityId;
                setCityId(nextCity);
                setSelectedId(null);
                setSearchInBounds(false);
                const firstPoi = DEMO_REFERENCE_POIS.find((p) => p.cityId === nextCity);
                if (firstPoi) setAnchorPoiId(firstPoi.id);
              }}
              className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 font-medium text-[#0F172A] dark:text-white"
            >
              {CITY_PRESETS.map((c) => (
                <option key={c.id} value={c.id}>
                  {isEn ? c.labelEn : c.labelVi}
                </option>
              ))}
            </select>

            {cityPois.length > 0 && (
              <select
                aria-label={isEn ? "Reference landmark" : "Mốc tham chiếu"}
                value={anchorPoi?.id || ""}
                onChange={(e) => setAnchorPoiId(e.target.value)}
                className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#0F172A] dark:text-white max-w-[190px]"
              >
                {cityPois.map((p) => (
                  <option key={p.id} value={p.id}>
                    {isEn ? `Near ${p.nameEn}` : `Gần ${p.name}`}
                  </option>
                ))}
              </select>
            )}

            <select
              aria-label={isEn ? "Radius" : "Bán kính"}
              value={maxRadiusKm}
              onChange={(e) => setMaxRadiusKm(Number(e.target.value))}
              className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#0F172A] dark:text-white"
            >
              {RADIUS_OPTIONS.map((r) => (
                <option key={r} value={r}>
                  {isEn ? `${r} km` : `Bán kính ${r} km`}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setShowPois((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border font-medium transition-colors ${
                showPois
                  ? "border-[#00A982] text-[#007F64] bg-[#E5F8F2] dark:bg-emerald-950/40 dark:text-emerald-300"
                  : "border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#475569] dark:text-slate-300"
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              {isEn ? "POIs" : "Lớp tiện ích"}
            </button>

            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border font-medium transition-colors ${
                showFilters || verifiedOnly || availableOnly || categoryFilter !== "ALL"
                  ? "border-[#102A43] text-[#102A43] bg-slate-100 dark:border-emerald-500 dark:text-white dark:bg-slate-800"
                  : "border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#475569] dark:text-slate-300"
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              {isEn ? "Filters" : "Bộ lọc"}
            </button>

            {canViewDiagnostics && (
              <button
                type="button"
                onClick={() => setShowDiagnostics((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-amber-300 bg-amber-50 text-amber-800 font-medium"
              >
                <Activity className="w-3.5 h-3.5" />
                {isEn ? "Diagnostics" : "Chẩn đoán"}
              </button>
            )}
          </div>
        </div>

        {/* Collapsible Filter Drawer */}
        {showFilters && (
          <div className="mb-4 p-4 rounded-2xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 flex flex-wrap items-center gap-4 text-xs shadow-sm">
            <label className="flex items-center gap-2">
              <span className="text-[#64748B]">{isEn ? "Type:" : "Loại phòng:"}</span>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800"
              >
                {ROOM_CATEGORY_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {isEn ? o.labelEn : o.labelVi}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex items-center gap-2">
              <span className="text-[#64748B]">
                {isEn ? `Max price: ${maxPriceMillion}M` : `Giá tối đa: ${maxPriceMillion} tr`}
              </span>
              <input
                type="range"
                min={2}
                max={20}
                step={1}
                value={maxPriceMillion}
                onChange={(e) => setMaxPriceMillion(Number(e.target.value))}
                className="accent-[#00A982]"
              />
            </label>

            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={verifiedOnly}
                onChange={(e) => setVerifiedOnly(e.target.checked)}
                className="accent-[#00A982]"
              />
              <span>{isEn ? "Verified only" : "Đã xác minh"}</span>
            </label>

            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={availableOnly}
                onChange={(e) => setAvailableOnly(e.target.checked)}
                className="accent-[#00A982]"
              />
              <span>{isEn ? "Available now" : "Còn trống ngay"}</span>
            </label>

            <button
              type="button"
              onClick={() => {
                setCategoryFilter("ALL");
                setMaxPriceMillion(20);
                setVerifiedOnly(false);
                setAvailableOnly(false);
                setMaxRadiusKm(10);
                setSearchInBounds(false);
              }}
              className="ml-auto inline-flex items-center gap-1 text-[#007F64] font-semibold hover:underline"
            >
              <X className="w-3.5 h-3.5" />
              {isEn ? "Reset" : "Đặt lại"}
            </button>
          </div>
        )}

        {/* Mobile List / Map Switcher */}
        <div className="flex lg:hidden items-center gap-2 mb-3">
          <button
            type="button"
            onClick={() => setMobileMode("list")}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-semibold border transition-colors ${
              mobileMode === "list"
                ? "bg-[#102A43] text-white border-[#102A43]"
                : "bg-white dark:bg-slate-900 text-[#475569] border-[#E2E8F0] dark:border-slate-700"
            }`}
          >
            <ListIcon className="w-4 h-4" />
            {isEn ? `List (${allCityListings.length})` : `Danh sách (${allCityListings.length})`}
          </button>
          <button
            type="button"
            onClick={() => setMobileMode("map")}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-semibold border transition-colors ${
              mobileMode === "map"
                ? "bg-[#00A982] text-white border-[#00A982]"
                : "bg-white dark:bg-slate-900 text-[#475569] border-[#E2E8F0] dark:border-slate-700"
            }`}
          >
            <MapIcon className="w-4 h-4" />
            {isEn ? "Map" : "Bản đồ"}
          </button>
        </div>

        {/* Split Layout: ~40% List (5/12) + ~60% Sticky Interactive Map (7/12) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Room List */}
          <div
            className={`lg:col-span-5 space-y-3 lg:max-h-[640px] lg:overflow-y-auto overflow-x-hidden pr-1 ${
              mobileMode === "list" ? "block" : "hidden lg:block"
            }`}
          >
            {allCityListings.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-900 p-8 text-center">
                <MapPin className="w-7 h-7 mx-auto text-[#94A3B8] mb-2" />
                <p className="text-sm font-semibold text-[#102A43] dark:text-white">
                  {isEn ? "No matching rooms" : "Không tìm thấy phòng phù hợp"}
                </p>
                <p className="text-xs text-[#64748B] dark:text-slate-400 mt-1">
                  {isEn ? "Expand radius or adjust filters." : "Hãy thử mở rộng bán kính hoặc thay đổi bộ lọc."}
                </p>
              </div>
            ) : (
              allCityListings.map((l) => {
                const active = selected?.id === l.id || hoveredId === l.id;
                const title = localizeListingTitle(l, language);
                return (
                  <button
                    type="button"
                    key={l.id}
                    onClick={() => handleSelectCard(l.id, l.lat, l.lng, l.hasValidCoord)}
                    onMouseEnter={() => setHoveredId(l.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    className={`w-full max-w-full text-left flex items-center gap-3 p-3 rounded-2xl border overflow-hidden transition-colors ${
                      active
                        ? "border-[#00A982] bg-[#E5F8F2]/50 dark:bg-emerald-950/25 shadow-sm"
                        : "border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-[#94A3B8]"
                    }`}
                  >
                    <div className="w-24 h-20 rounded-xl overflow-hidden shrink-0 bg-[#F1F5F9] dark:bg-slate-800">
                      <SafeImage src={l.images[0]} alt={title} className="w-full h-full object-cover" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-[11px] text-[#64748B] dark:text-slate-400 flex items-center gap-1 min-w-0">
                        <span className="truncate">{localizeAddress(l.legacyArea, language)}</span>
                        {l.hasValidCoord && l.distanceKm !== null ? (
                          <>
                            <span className="shrink-0">·</span>
                            <span className="font-mono text-[#007F64] dark:text-emerald-400 shrink-0 tabular-nums">
                              {l.distanceKm} km
                            </span>
                          </>
                        ) : (
                          <span className="shrink-0 text-amber-600">
                            · {isEn ? "No pin" : "Chưa định vị"}
                          </span>
                        )}
                        {l.isVerified && <ShieldCheck className="w-3.5 h-3.5 text-[#00A982] shrink-0" />}
                      </div>
                      <p className="text-sm font-semibold text-[#0F172A] dark:text-white line-clamp-1 mt-0.5">
                        {title}
                      </p>
                      <p className="font-mono text-sm font-bold text-[#102A43] dark:text-white mt-2 tabular-nums">
                        {formatVND(l.baseRent, false, language)}
                        <span className="font-sans text-[11px] font-normal text-[#64748B] dark:text-slate-400">
                          /{isEn ? "mo" : "tháng"}
                        </span>
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Right Map Container */}
          <div
            ref={mapCardRef}
            className={`${
              isFullscreen
                ? "fixed inset-0 z-[1200] rounded-none border-0 h-screen"
                : "lg:col-span-7 relative h-[420px] sm:h-[520px] lg:h-[640px] lg:sticky lg:top-20 rounded-2xl border border-[#E2E8F0] dark:border-slate-800"
            } overflow-hidden bg-[#EEF3F7] dark:bg-[#0F1D2B] ${
              mobileMode === "map" ? "block" : "hidden lg:block"
            }`}
          >
            <div
              className="nestra-leaflet-host w-full h-full"
              data-testid="map-engine-host"
              data-map-status={engineStatus}
              data-map-provider={activeProvider.id}
            >
              <div ref={mapContainerRef} className="w-full h-full" />
            </div>

            {/* Top-left Map Controls */}
            <div className="absolute top-3 left-3 z-[800] flex flex-wrap items-center gap-1.5 max-w-[72%]">
              <button
                type="button"
                onClick={handleFitView}
                title={isEn ? "Fit all listings" : "Xem toàn bộ phòng"}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/95 dark:bg-slate-900/95 border border-[#E2E8F0] dark:border-slate-700 text-[11px] font-semibold text-[#102A43] dark:text-white shadow-sm hover:border-[#00A982]"
              >
                <LocateFixed className="w-3.5 h-3.5 text-[#00A982]" />
                {isEn ? "Fit" : "Toàn cảnh"}
              </button>

              <button
                type="button"
                onClick={() => setSearchInBounds((v) => !v)}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold shadow-sm transition-colors ${
                  searchInBounds
                    ? "bg-[#00A982] text-white border-[#00A982]"
                    : "bg-white/95 dark:bg-slate-900/95 text-[#102A43] dark:text-white border-[#E2E8F0] dark:border-slate-700"
                }`}
              >
                <Search className="w-3 h-3" />
                {isEn ? "This area" : "Trong vùng này"}
              </button>

              <button
                type="button"
                onClick={handleLocateMe}
                title={isEn ? "My location" : "Vị trí của tôi"}
                className="p-1.5 rounded-xl bg-white/95 dark:bg-slate-900/95 border border-[#E2E8F0] dark:border-slate-700 text-[#102A43] dark:text-white shadow-sm hover:border-[#00A982]"
              >
                <Crosshair className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setMapDark((v) => !v)}
                title={isEn ? "Toggle map theme" : "Chuyển nền sáng / tối"}
                className="p-1.5 rounded-xl bg-white/95 dark:bg-slate-900/95 border border-[#E2E8F0] dark:border-slate-700 text-[#102A43] dark:text-white shadow-sm hover:border-[#00A982]"
              >
                {mapDark ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5" />}
              </button>

              <button
                type="button"
                onClick={() => setIsFullscreen((v) => !v)}
                title={isEn ? "Fullscreen" : "Toàn màn hình"}
                className="p-1.5 rounded-xl bg-white/95 dark:bg-slate-900/95 border border-[#E2E8F0] dark:border-slate-700 text-[#102A43] dark:text-white shadow-sm hover:border-[#00A982]"
              >
                {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              </button>
            </div>

            {/* Status / Recovery / Retry Banner */}
            {(statusBanner || geoError) && (
              <div className="absolute top-14 left-3 right-14 z-[800] flex flex-col gap-1.5 pointer-events-auto">
                {statusBanner && (
                  <div
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-[11px] font-medium shadow-sm w-fit max-w-full ${statusBanner.tone}`}
                  >
                    {statusBanner.icon}
                    <span className="truncate">{statusBanner.text}</span>
                    {(engineStatus === "ERROR" || engineStatus === "DEGRADED" || engineStatus === "OFFLINE") && (
                      <button
                        type="button"
                        onClick={handleRetryMap}
                        className="inline-flex items-center gap-1 ml-1 px-2 py-0.5 rounded-md bg-[#102A43] text-white text-[10px] font-semibold shrink-0"
                      >
                        <RefreshCw className="w-2.5 h-2.5" />
                        {isEn ? "Retry" : "Thử lại"}
                      </button>
                    )}
                  </div>
                )}
                {geoError && (
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50/95 border border-amber-200 text-[11px] text-amber-800 w-fit">
                    <span>{geoError}</span>
                    <button type="button" onClick={() => setGeoError(null)} aria-label="Close">
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Admin / Developer Diagnostics Overlay */}
            {canViewDiagnostics && showDiagnostics && (
              <div className="absolute top-24 right-3 z-[850] w-64 rounded-xl bg-slate-950/92 text-slate-100 border border-slate-700 p-3 text-[10px] font-mono shadow-xl space-y-1">
                <div className="flex items-center justify-between font-bold text-emerald-400 border-b border-slate-800 pb-1">
                  <span>MAP DIAGNOSTICS</span>
                  <button type="button" onClick={() => setShowDiagnostics(false)}>
                    <X className="w-3 h-3" />
                  </button>
                </div>
                <div>status: <span className="text-white">{engineStatus}</span></div>
                <div>provider: <span className="text-white">{diag.activeProviderId}</span></div>
                <div>size: <span className="text-white">{diag.containerWidth}x{diag.containerHeight}px</span></div>
                <div>tiles: req={diag.tileRequests} ok={diag.loadedTiles} fail={diag.failedTiles}</div>
                <div>markers: {diag.markerCount} (invalid: {diag.invalidCoordinateCount})</div>
                <div>zoom/ctr: z{diag.zoom} ({diag.centerLat}, {diag.centerLng})</div>
                <div>online: {String(diag.online)} · v{diag.appVersion}</div>
                {diag.lastTileError && (
                  <div className="text-amber-300 break-all pt-1 border-t border-slate-800">
                    err: {diag.lastTileError}
                  </div>
                )}
              </div>
            )}

            {/* Floating Selected Preview Card / Mobile Bottom Sheet */}
            {selected && (
              <div className="absolute bottom-4 left-4 right-4 sm:right-auto sm:w-[360px] bg-white/95 dark:bg-slate-900/95 backdrop-blur rounded-2xl border border-[#E2E8F0] dark:border-slate-700 p-3 shadow-xl z-[800] flex items-center gap-3 overflow-hidden">
                <div className="w-20 h-20 rounded-xl overflow-hidden shrink-0 bg-[#F1F5F9] dark:bg-slate-800">
                  <SafeImage
                    src={selected.images[0]}
                    alt={localizeListingTitle(selected, language)}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] text-[#007F64] dark:text-emerald-400 font-semibold flex items-center gap-1 min-w-0">
                    <MapPin className="w-3 h-3 shrink-0" />
                    <span className="truncate">{localizeAddress(selected.legacyArea, language)}</span>
                  </p>
                  <p className="text-xs font-semibold text-[#0F172A] dark:text-white line-clamp-2 mt-0.5 leading-snug">
                    {localizeListingTitle(selected, language)}
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-[#102A43] dark:text-white tabular-nums truncate">
                      {formatVND(selected.baseRent, false, language)}
                      <span className="font-sans text-[10px] font-normal text-[#64748B]">
                        /{isEn ? "mo" : "tháng"}
                      </span>
                    </span>
                    <Link
                      to={`/phong/${selected.slug}`}
                      className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#007F64] dark:text-emerald-400 hover:underline shrink-0"
                    >
                      {isEn ? "View" : "Xem"}
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
