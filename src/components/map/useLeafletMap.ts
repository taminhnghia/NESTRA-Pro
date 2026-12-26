import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  MapProviderService,
  type MapDiagnosticsSnapshot,
  type MapEngineStatus,
  type MapProviderConfig,
} from "@/src/services/MapProviderService";
import { APP_VERSION } from "@/shared/appMeta";

const DEFAULT_WATCHDOG_MS = 5500;
const DEFAULT_MAX_ERRORS_BEFORE_FALLBACK = 3;

export interface UseLeafletMapOptions {
  initialCenter: [number, number];
  initialZoom: number;
  zoomControlPosition?: L.ControlPosition | false;
  darkMode?: boolean;
  watchdogMs?: number;
  customProvider?: Partial<MapProviderConfig> | null;
  markerCount?: number;
  invalidCoordinateCount?: number;
  onMoveEnd?: (bounds: { south: number; west: number; north: number; east: number }, zoom: number) => void;
  onMapReady?: (map: L.Map) => void;
}

export interface UseLeafletMapReturn {
  containerRef: React.RefObject<HTMLDivElement | null>;
  mapRef: React.RefObject<L.Map | null>;
  mapInstance: L.Map | null;
  engineStatus: MapEngineStatus;
  activeProvider: MapProviderConfig;
  diagnostics: MapDiagnosticsSnapshot;
  retry: () => void;
  invalidateSize: () => void;
}

/**
 * Shared Smart Map Engine V3.0 hook.
 * Reused by both MapPage and LocationPickerModal to eliminate duplicate Leaflet lifecycle,
 * ResizeObserver, offline/online, dark-mode filter, diagnostics, and zero-loop provider failover logic.
 */
export function useLeafletMap(options: UseLeafletMapOptions): UseLeafletMapReturn {
  const {
    initialCenter,
    initialZoom,
    zoomControlPosition = "topright",
    darkMode = false,
    watchdogMs = DEFAULT_WATCHDOG_MS,
    customProvider = null,
    markerCount = 0,
    invalidCoordinateCount = 0,
    onMoveEnd,
    onMapReady,
  } = options;

  const enabledProviders = useMemo(
    () => MapProviderService.getEnabledProviders(customProvider),
    [customProvider]
  );

  const [engineStatus, setEngineStatus] = useState<MapEngineStatus>(
    typeof navigator !== "undefined" && !navigator.onLine ? "OFFLINE" : "INITIALIZING"
  );
  const [activeProvider, setActiveProvider] = useState<MapProviderConfig>(enabledProviders[0]);
  const [retryNonce, setRetryNonce] = useState(0);
  const [mapInstance, setMapInstance] = useState<L.Map | null>(null);
  const [diagnostics, setDiagnostics] = useState<MapDiagnosticsSnapshot>({
    status: typeof navigator !== "undefined" && !navigator.onLine ? "OFFLINE" : "INITIALIZING",
    activeProviderId: enabledProviders[0].id,
    activeProviderName: enabledProviders[0].name,
    attemptedProviders: [enabledProviders[0].id],
    containerWidth: 0,
    containerHeight: 0,
    tileRequests: 0,
    loadedTiles: 0,
    failedTiles: 0,
    lastTileError: null,
    markerCount,
    invalidCoordinateCount,
    zoom: initialZoom,
    centerLat: initialCenter[0],
    centerLng: initialCenter[1],
    online: typeof navigator !== "undefined" ? navigator.onLine : true,
    appVersion: APP_VERSION,
  });

  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const failedProvidersRef = useRef<Set<string>>(new Set());
  const watchdogRef = useRef<number | null>(null);
  const resizeTimerRef = useRef<number | null>(null);
  const tileStatsRef = useRef({ requests: 0, loaded: 0, failed: 0, lastError: null as string | null });

  const initialCenterRef = useRef(initialCenter);
  const initialZoomRef = useRef(initialZoom);
  const darkModeRef = useRef(darkMode);
  darkModeRef.current = darkMode;
  const onMoveEndRef = useRef(onMoveEnd);
  onMoveEndRef.current = onMoveEnd;
  const onMapReadyRef = useRef(onMapReady);
  onMapReadyRef.current = onMapReady;
  const markerStatsRef = useRef({ markerCount, invalidCoordinateCount });
  markerStatsRef.current = { markerCount, invalidCoordinateCount };

  const syncDiagnostics = useCallback((patch?: Partial<MapDiagnosticsSnapshot>) => {
    const el = containerRef.current;
    const map = mapRef.current;
    const center = map ? map.getCenter() : null;
    setDiagnostics((prev) => ({
      ...prev,
      containerWidth: el ? Math.round(el.clientWidth) : prev.containerWidth,
      containerHeight: el ? Math.round(el.clientHeight) : prev.containerHeight,
      tileRequests: tileStatsRef.current.requests,
      loadedTiles: tileStatsRef.current.loaded,
      failedTiles: tileStatsRef.current.failed,
      lastTileError: tileStatsRef.current.lastError,
      markerCount: markerStatsRef.current.markerCount,
      invalidCoordinateCount: markerStatsRef.current.invalidCoordinateCount,
      zoom: map ? map.getZoom() : prev.zoom,
      centerLat: center ? Number(center.lat.toFixed(5)) : prev.centerLat,
      centerLng: center ? Number(center.lng.toFixed(5)) : prev.centerLng,
      online: typeof navigator !== "undefined" ? navigator.onLine : true,
      ...patch,
    }));
  }, []);

  const invalidateSize = useCallback(() => {
    const map = mapRef.current;
    const el = containerRef.current;
    if (map && el && el.clientWidth > 0 && el.clientHeight > 0) {
      map.invalidateSize({ animate: false });
      syncDiagnostics();
    }
  }, [syncDiagnostics]);

  // Keep marker counts updated in diagnostics snapshot without re-creating tile layers
  useEffect(() => {
    setDiagnostics((prev) => ({
      ...prev,
      markerCount,
      invalidCoordinateCount,
    }));
  }, [markerCount, invalidCoordinateCount]);

  // Online / Offline listeners
  useEffect(() => {
    const handleOnline = () => {
      syncDiagnostics({ online: true });
      setEngineStatus((curr) => {
        if (curr === "OFFLINE" || curr === "ERROR") {
          failedProvidersRef.current.clear();
          setActiveProvider(enabledProviders[0]);
          setRetryNonce((n) => n + 1);
          return "LOADING";
        }
        return curr;
      });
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
  }, [enabledProviders, syncDiagnostics]);

  // StrictMode-safe Leaflet lifecycle + ResizeObserver
  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;

    const map = L.map(container, {
      center: initialCenterRef.current,
      zoom: initialZoomRef.current,
      zoomControl: false,
      attributionControl: true,
      preferCanvas: false,
    });
    if (zoomControlPosition) {
      L.control.zoom({ position: zoomControlPosition }).addTo(map);
    }
    mapRef.current = map;
    setMapInstance(map);
    onMapReadyRef.current?.(map);

    const handleMoveEnd = () => {
      const b = map.getBounds();
      onMoveEndRef.current?.(
        { south: b.getSouth(), west: b.getWest(), north: b.getNorth(), east: b.getEast() },
        map.getZoom()
      );
      syncDiagnostics();
    };
    map.on("moveend zoomend", handleMoveEnd);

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
      setMapInstance(null);
    };
  }, [zoomControlPosition, syncDiagnostics]);

  // Attach tile layer with watchdog + zero-loop failover (preserves map center/zoom/overlays)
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

    const nextInitial: MapEngineStatus =
      failedProvidersRef.current.size > 0 ? "SWITCHING_PROVIDER" : "LOADING";
    setEngineStatus(nextInitial);
    setDiagnostics((prev) => ({
      ...prev,
      status: nextInitial,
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

      const next = MapProviderService.getNextProvider(failedProvidersRef.current, customProvider);
      if (next) {
        setActiveProvider(next);
        setEngineStatus("SWITCHING_PROVIDER");
        syncDiagnostics({ status: "SWITCHING_PROVIDER", lastTileError: reason });
      } else {
        setEngineStatus("ERROR");
        syncDiagnostics({ status: "ERROR", lastTileError: reason });
      }
    };

    const layer = L.tileLayer(provider.url, {
      attribution: provider.attribution,
      subdomains: provider.subdomains ?? "abc",
      maxZoom: provider.maxZoom,
      minZoom: provider.minZoom ?? 3,
      className:
        darkModeRef.current && provider.darkModeFilter ? "nestra-tiles-dark" : "nestra-tiles-light",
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
      syncDiagnostics({ status: nextStatus });
    });
    layer.on("tileerror", (ev: L.TileErrorEvent) => {
      failedForLayer += 1;
      tileStatsRef.current.failed += 1;
      const errUrl = ev?.tile?.src || provider.name;
      tileStatsRef.current.lastError = `Tile error (${provider.id}): ${errUrl}`;
      syncDiagnostics({ lastTileError: tileStatsRef.current.lastError });

      if (loadedForLayer === 0 && failedForLayer >= DEFAULT_MAX_ERRORS_BEFORE_FALLBACK) {
        triggerFailover(`Provider ${provider.id} failed ${failedForLayer} tiles`);
      } else if (loadedForLayer > 0 && failedForLayer >= 2) {
        setEngineStatus("DEGRADED");
        syncDiagnostics({ status: "DEGRADED" });
      }
    });

    layer.addTo(map);
    tileLayerRef.current = layer;

    watchdogRef.current = window.setTimeout(() => {
      if (loadedForLayer === 0) {
        triggerFailover(`Timeout after ${watchdogMs}ms waiting for ${provider.id}`);
      }
    }, watchdogMs);

    return () => {
      if (watchdogRef.current !== null) {
        window.clearTimeout(watchdogRef.current);
        watchdogRef.current = null;
      }
    };
  }, [mapInstance, activeProvider, retryNonce, watchdogMs, customProvider, syncDiagnostics]);

  // Apply light/dark tile filter in place without destroying or reloading tiles
  useEffect(() => {
    const el = tileLayerRef.current?.getContainer();
    if (!el) return;
    const useDark = darkMode && Boolean(activeProvider.darkModeFilter);
    el.classList.toggle("nestra-tiles-dark", useDark);
    el.classList.toggle("nestra-tiles-light", !useDark);
  }, [darkMode, activeProvider, retryNonce, mapInstance]);

  const retry = useCallback(() => {
    failedProvidersRef.current.clear();
    tileStatsRef.current = { requests: 0, loaded: 0, failed: 0, lastError: null };
    setActiveProvider(enabledProviders[0]);
    setRetryNonce((n) => n + 1);
  }, [enabledProviders]);

  return {
    containerRef,
    mapRef,
    mapInstance,
    engineStatus,
    activeProvider,
    diagnostics,
    retry,
    invalidateSize,
  };
}
