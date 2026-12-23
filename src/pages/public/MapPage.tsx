import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { MapPin, Layers, ShieldCheck, ArrowUpRight, LocateFixed } from "lucide-react";
import { useApp } from "@/src/contexts/AppContext";
import { PublicLayout } from "@/src/components/layout/PublicLayout";
import { formatVND, haversineKm } from "@/src/utils/format";
import { SafeImage } from "@/src/components/common/SafeImage";
import { MarketplaceQueryService } from "@/src/services/MarketplaceQueryService";
import { localizeAddress, localizeCity, localizeListingTitle } from "@/src/i18n/contentLocalizer";

const LANDMARKS = [
  { id: "lm-ueh", name: "UEH Cơ sở A", nameEn: "UEH Campus A", type: "uni", lat: 10.7798, lng: 106.6953 },
  { id: "lm-hutech", name: "HUTECH Điện Biên Phủ", nameEn: "HUTECH Dien Bien Phu", type: "uni", lat: 10.8017, lng: 106.7144 },
  { id: "lm-metro-bt", name: "Ga Metro Bến Thành", nameEn: "Ben Thanh Metro", type: "metro", lat: 10.7712, lng: 106.6981 },
  { id: "lm-metro-td", name: "Ga Metro Thảo Điền", nameEn: "Thao Dien Metro", type: "metro", lat: 10.8019, lng: 106.7336 },
  { id: "lm-vlu", name: "ĐH Văn Lang CS3", nameEn: "Van Lang Univ. C3", type: "uni", lat: 10.8275, lng: 106.6997 },
];

const CITY_CENTERS: Record<string, { lat: number; lng: number; zoom: number }> = {
  "TP.HCM": { lat: 10.79, lng: 106.705, zoom: 13 },
  "Hà Nội": { lat: 21.0285, lng: 105.8542, zoom: 13 },
  "Đà Nẵng": { lat: 16.0544, lng: 108.2022, zoom: 13 },
};

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function MapPage() {
  const { state, language, darkMode } = useApp();
  const isEn = language === "en";
  const [city, setCity] = useState("TP.HCM");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [anchorLandmarkId, setAnchorLandmarkId] = useState("lm-ueh");
  const [maxRadiusKm, setMaxRadiusKm] = useState(10);
  const [showLandmarks, setShowLandmarks] = useState(true);
  const [tileError, setTileError] = useState(false);

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const radiusLayerRef = useRef<L.Circle | null>(null);
  const lastCityRef = useRef<string>("");

  const anchor = LANDMARKS.find((l) => l.id === anchorLandmarkId) || LANDMARKS[0];

  const cityListings = useMemo(() => {
    return MarketplaceQueryService.getMapListings(state)
      .filter((l) => l.city === city && l.status !== "UNCONFIRMED")
      .map((l) => ({
        ...l,
        distanceKm: city === "TP.HCM" ? haversineKm(anchor.lat, anchor.lng, l.lat, l.lng) : null,
      }))
      .filter((l) => (l.distanceKm === null ? true : l.distanceKm <= maxRadiusKm));
  }, [state, city, anchor, maxRadiusKm]);

  const selected = useMemo(
    () => cityListings.find((l) => l.id === selectedId) || cityListings[0] || null,
    [cityListings, selectedId]
  );

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    const center = CITY_CENTERS[city] || CITY_CENTERS["TP.HCM"];
    const map = L.map(mapContainerRef.current, {
      center: [center.lat, center.lng],
      zoom: center.zoom,
      zoomControl: false,
      attributionControl: true,
    });
    L.control.zoom({ position: "topright" }).addTo(map);
    markersLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      markersLayerRef.current = null;
      radiusLayerRef.current = null;
    };
  }, []);

  // Use 100% free OpenStreetMap street tiles (zero API key required, no watermark)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
      tileLayerRef.current = null;
    }
    setTileError(false);

    let errCount = 0;
    const layer = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
      className: darkMode
        ? "brightness-90 invert contrast-95 hue-rotate-180 saturate-50"
        : "saturate-[0.88] brightness-[1.02]",
    });
    layer.on("tileerror", () => {
      errCount += 1;
      if (errCount >= 4) setTileError(true);
    });
    layer.addTo(map);
    tileLayerRef.current = layer;
  }, [darkMode]);

  // Fit bounds when city changes or listings first load
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (lastCityRef.current === city) return;
    lastCityRef.current = city;

    const pts: Array<[number, number]> = cityListings.map((l) => [l.lat, l.lng]);
    if (city === "TP.HCM" && showLandmarks) {
      LANDMARKS.forEach((lm) => pts.push([lm.lat, lm.lng]));
    }
    if (pts.length > 0) {
      map.fitBounds(L.latLngBounds(pts), { padding: [48, 48], maxZoom: 14 });
    } else {
      const fallback = CITY_CENTERS[city] || CITY_CENTERS["TP.HCM"];
      map.setView([fallback.lat, fallback.lng], fallback.zoom);
    }
  }, [city, cityListings, showLandmarks]);

  // Render search radius ring around anchor landmark (TP.HCM)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (radiusLayerRef.current) {
      map.removeLayer(radiusLayerRef.current);
      radiusLayerRef.current = null;
    }
    if (city === "TP.HCM") {
      radiusLayerRef.current = L.circle([anchor.lat, anchor.lng], {
        radius: maxRadiusKm * 1000,
        color: "#00A982",
        weight: 1.5,
        opacity: 0.45,
        fillColor: "#00A982",
        fillOpacity: 0.05,
        dashArray: "5 5",
        interactive: false,
      }).addTo(map);
    }
  }, [city, anchor, maxRadiusKm]);

  // Render price markers & landmark markers
  useEffect(() => {
    const group = markersLayerRef.current;
    const map = mapRef.current;
    if (!group || !map) return;
    group.clearLayers();

    if (city === "TP.HCM" && showLandmarks) {
      for (const lm of LANDMARKS) {
        const isAnchor = lm.id === anchorLandmarkId;
        const label = escapeHtml(isEn ? lm.nameEn : lm.name);
        const bg = isAnchor ? "#FF6846" : "#102A43";
        const ring = isAnchor ? "box-shadow:0 4px 12px rgba(255,104,70,0.45);" : "box-shadow:0 2px 8px rgba(16,42,67,0.28);";
        const icon = L.divIcon({
          className: "nestra-landmark-icon",
          html: `<div style="display:inline-flex;align-items:center;gap:3px;white-space:nowrap;padding:3px 7px;border-radius:6px;background:${bg};color:#fff;font-size:10px;font-weight:600;border:1.5px solid rgba(255,255,255,0.92);transform:translate(-50%,14px);cursor:pointer;${ring}"><span>${isAnchor ? "★" : "●"}</span><span>${label}</span></div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });
        const marker = L.marker([lm.lat, lm.lng], {
          icon,
          zIndexOffset: isAnchor ? 300 : 100,
        });
        marker.on("click", () => {
          setAnchorLandmarkId(lm.id);
          map.flyTo([lm.lat, lm.lng], Math.max(map.getZoom(), 13), { duration: 0.45 });
        });
        marker.addTo(group);
      }
    }

    for (const l of cityListings) {
      const active = selected?.id === l.id || hoveredId === l.id;
      const priceText = escapeHtml(formatVND(l.baseRent, true, language));
      const bg = active ? "#00A982" : "#FFFFFF";
      const fg = active ? "#FFFFFF" : "#102A43";
      const border = active ? "#FFFFFF" : "#CBD5E1";
      const scale = active ? "scale(1.12)" : "scale(1)";
      const shadow = active
        ? "0 6px 18px rgba(0,169,130,0.42)"
        : "0 2px 10px rgba(16,42,67,0.16)";
      const icon = L.divIcon({
        className: "nestra-price-icon",
        html: `<div style="display:inline-flex;align-items:center;justify-content:center;white-space:nowrap;padding:4px 10px;border-radius:9999px;background:${bg};color:${fg};border:1.5px solid ${border};font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11px;font-weight:700;font-variant-numeric:tabular-nums;transform:translate(-50%,-50%) ${scale};transition:transform 120ms ease;box-shadow:${shadow};cursor:pointer;">${priceText}</div>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });
      const marker = L.marker([l.lat, l.lng], {
        icon,
        zIndexOffset: active ? 900 : 500,
      });
      marker.on("click", () => {
        setSelectedId(l.id);
        map.panTo([l.lat, l.lng], { animate: true, duration: 0.35 });
      });
      marker.on("mouseover", () => setHoveredId(l.id));
      marker.on("mouseout", () => setHoveredId((prev) => (prev === l.id ? null : prev)));
      marker.addTo(group);
    }
  }, [city, cityListings, selected, hoveredId, showLandmarks, anchorLandmarkId, isEn, language]);

  const handleSelectCard = (id: string, lat: number, lng: number) => {
    setSelectedId(id);
    const map = mapRef.current;
    if (map) {
      map.flyTo([lat, lng], Math.max(map.getZoom(), 14), { duration: 0.4 });
    }
  };

  const handleResetView = () => {
    const map = mapRef.current;
    if (!map) return;
    const pts: Array<[number, number]> = cityListings.map((l) => [l.lat, l.lng]);
    if (city === "TP.HCM" && showLandmarks) {
      LANDMARKS.forEach((lm) => pts.push([lm.lat, lm.lng]));
    }
    if (pts.length > 0) {
      map.fitBounds(L.latLngBounds(pts), { padding: [48, 48], maxZoom: 14 });
    }
  };

  return (
    <PublicLayout>
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-5">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#102A43] dark:text-white">
              {isEn ? "Smart Room Search Map" : "Bản đồ tìm phòng thông minh"}
            </h1>
            <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
              {isEn
                ? `${cityListings.length} rooms available · OpenStreetMap live layer · Straight-line distance (Haversine)`
                : `${cityListings.length} phòng phù hợp · Bản đồ OpenStreetMap miễn phí · Khoảng cách đường chim bay (Haversine)`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={city}
              onChange={(e) => {
                setCity(e.target.value);
                setSelectedId(null);
              }}
              className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 font-medium text-[#0F172A] dark:text-white"
            >
              <option value="TP.HCM">{localizeCity("TP.HCM", language)}</option>
              <option value="Hà Nội">{localizeCity("Hà Nội", language)}</option>
              <option value="Đà Nẵng">{localizeCity("Đà Nẵng", language)}</option>
            </select>
            {city === "TP.HCM" && (
              <>
                <select
                  value={anchorLandmarkId}
                  onChange={(e) => setAnchorLandmarkId(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#0F172A] dark:text-white"
                >
                  {LANDMARKS.map((lm) => (
                    <option key={lm.id} value={lm.id}>
                      {isEn ? `Near ${lm.nameEn}` : `Gần ${lm.name}`}
                    </option>
                  ))}
                </select>
                <select
                  value={maxRadiusKm}
                  onChange={(e) => setMaxRadiusKm(Number(e.target.value))}
                  className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#0F172A] dark:text-white"
                >
                  <option value={3}>{isEn ? "3 km radius" : "Bán kính 3 km"}</option>
                  <option value={5}>{isEn ? "5 km radius" : "Bán kính 5 km"}</option>
                  <option value={10}>{isEn ? "10 km radius" : "Bán kính 10 km"}</option>
                </select>
                <button
                  type="button"
                  onClick={() => setShowLandmarks((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border font-medium transition-colors ${
                    showLandmarks
                      ? "border-[#00A982] text-[#007F64] bg-[#E5F8F2] dark:bg-emerald-950/40 dark:text-emerald-300"
                      : "border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#475569] dark:text-slate-300"
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  {isEn ? "Landmarks" : "Lớp tiện ích"}
                </button>
              </>
            )}
          </div>
        </div>

        {/* Split List + Real Interactive Leaflet Map */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-5 space-y-3 max-h-[640px] overflow-y-auto overflow-x-hidden pr-1">
            {cityListings.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-900 p-8 text-center">
                <MapPin className="w-7 h-7 mx-auto text-[#94A3B8] mb-2" />
                <p className="text-sm font-semibold text-[#102A43] dark:text-white">
                  {isEn ? "No rooms within this radius" : "Không có phòng trong bán kính đã chọn"}
                </p>
                <p className="text-xs text-[#64748B] dark:text-slate-400 mt-1">
                  {isEn ? "Try increasing the radius or switching landmark." : "Hãy thử mở rộng bán kính hoặc chọn mốc khác."}
                </p>
              </div>
            ) : (
              cityListings.map((l) => {
                const active = selected?.id === l.id || hoveredId === l.id;
                const title = localizeListingTitle(l, language);
                return (
                  <button
                    type="button"
                    key={l.id}
                    onClick={() => handleSelectCard(l.id, l.lat, l.lng)}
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
                        {l.distanceKm !== null && (
                          <>
                            <span className="shrink-0">·</span>
                            <span className="font-mono text-[#007F64] dark:text-emerald-400 shrink-0 tabular-nums">
                              {l.distanceKm} km
                            </span>
                          </>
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

          {/* Interactive Leaflet Map Surface */}
          <div className="lg:col-span-7 relative h-[480px] lg:h-[640px] rounded-2xl overflow-hidden border border-[#E2E8F0] dark:border-slate-800 bg-[#EEF3F7] dark:bg-[#0F1D2B]">
            <div ref={mapContainerRef} className="w-full h-full z-0" />

            {/* Reset Fit Bounds button */}
            <button
              type="button"
              onClick={handleResetView}
              title={isEn ? "Fit all listings" : "Xem toàn bộ phòng"}
              className="absolute top-3 left-3 z-[400] inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/95 dark:bg-slate-900/95 border border-[#E2E8F0] dark:border-slate-700 text-xs font-medium text-[#102A43] dark:text-white shadow-sm hover:border-[#00A982] transition-colors"
            >
              <LocateFixed className="w-3.5 h-3.5 text-[#00A982]" />
              {isEn ? "Fit view" : "Toàn cảnh"}
            </button>

            {tileError && (
              <div className="absolute top-12 left-3 z-[400] px-2.5 py-1.5 rounded-lg bg-amber-50/95 border border-amber-200 text-[11px] text-amber-800 shadow-sm">
                {isEn
                  ? "Map tiles unavailable offline — coordinates remain active."
                  : "Không tải được nền bản đồ trực tuyến — tọa độ vẫn hoạt động."}
              </div>
            )}

            {/* Floating Selected Preview Card — guaranteed non-overflowing flex layout */}
            {selected && (
              <div className="absolute bottom-4 left-4 right-4 sm:right-auto sm:w-[360px] bg-white/95 dark:bg-slate-900/95 backdrop-blur rounded-2xl border border-[#E2E8F0] dark:border-slate-700 p-3 shadow-xl z-[400] flex items-center gap-3 overflow-hidden">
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
