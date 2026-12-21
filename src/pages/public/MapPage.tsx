import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { MapPin, Layers, Navigation, ShieldCheck } from "lucide-react";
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

export function MapPage() {
  const { state, language } = useApp();
  const isEn = language === "en";
  const [city, setCity] = useState("TP.HCM");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [anchorLandmarkId, setAnchorLandmarkId] = useState("lm-ueh");
  const [maxRadiusKm, setMaxRadiusKm] = useState(10);
  const [showLandmarks, setShowLandmarks] = useState(true);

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

  const bounds = useMemo(() => {
    const pts = cityListings.map((l) => ({ lat: l.lat, lng: l.lng }));
    if (city === "TP.HCM") {
      LANDMARKS.forEach((lm) => pts.push({ lat: lm.lat, lng: lm.lng }));
    }
    if (pts.length === 0) return { minLat: 10.75, maxLat: 10.85, minLng: 106.66, maxLng: 106.76 };
    const lats = pts.map((p) => p.lat);
    const lngs = pts.map((p) => p.lng);
    const padLat = Math.max(0.015, (Math.max(...lats) - Math.min(...lats)) * 0.2);
    const padLng = Math.max(0.015, (Math.max(...lngs) - Math.min(...lngs)) * 0.2);
    return {
      minLat: Math.min(...lats) - padLat,
      maxLat: Math.max(...lats) + padLat,
      minLng: Math.min(...lngs) - padLng,
      maxLng: Math.max(...lngs) + padLng,
    };
  }, [cityListings, city]);

  const project = (lat: number, lng: number) => {
    const x = ((lng - bounds.minLng) / (bounds.maxLng - bounds.minLng)) * 100;
    const y = ((bounds.maxLat - lat) / (bounds.maxLat - bounds.minLat)) * 100;
    return { x: Math.max(6, Math.min(94, x)), y: Math.max(8, Math.min(92, y)) };
  };

  const selected = cityListings.find((l) => l.id === selectedId) || cityListings[0];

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
                ? "Offline coordinate map · Distances shown as straight-line estimates (Haversine)"
                : "Chế độ bản đồ ngoại tuyến · Khoảng cách hiển thị theo đường chim bay (Haversine)"}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 font-medium"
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
                  className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900"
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
                  className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option value={3}>{isEn ? "3 km radius" : "Bán kính 3 km"}</option>
                  <option value={5}>{isEn ? "5 km radius" : "Bán kính 5 km"}</option>
                  <option value={10}>{isEn ? "10 km radius" : "Bán kính 10 km"}</option>
                </select>
                <button
                  onClick={() => setShowLandmarks((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border ${
                    showLandmarks
                      ? "border-[#00A982] text-[#007F64] bg-[#E5F8F2]"
                      : "border-[#E2E8F0] dark:border-slate-700"
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  {isEn ? "Landmarks" : "Lớp tiện ích"}
                </button>
              </>
            )}
          </div>
        </div>

        {/* Split List + Interactive Coordinate Map */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-5 space-y-3 max-h-[620px] overflow-y-auto pr-1">
            {cityListings.map((l) => {
              const active = selected?.id === l.id || hoveredId === l.id;
              const title = localizeListingTitle(l, language);
              return (
                <button
                  key={l.id}
                  onClick={() => setSelectedId(l.id)}
                  onMouseEnter={() => setHoveredId(l.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  className={`w-full text-left flex gap-3 p-3 rounded-2xl border transition-colors ${
                    active
                      ? "border-[#00A982] bg-[#E5F8F2]/40 dark:bg-emerald-950/20"
                      : "border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300"
                  }`}
                >
                  <SafeImage src={l.images[0]} alt={title} className="w-24 h-20 rounded-xl object-cover shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-[#64748B] dark:text-slate-400 flex items-center gap-1.5">
                      <span>{localizeAddress(l.legacyArea, language)}</span>
                      {l.distanceKm !== null && (
                        <>
                          <span>·</span>
                          <span className="font-mono text-[#007F64] dark:text-emerald-400">{l.distanceKm} km</span>
                        </>
                      )}
                      {l.isVerified && <ShieldCheck className="w-3.5 h-3.5 text-[#00A982]" />}
                    </p>
                    <p className="text-sm font-semibold text-[#0F172A] dark:text-white line-clamp-1 mt-0.5">{title}</p>
                    <p className="font-mono text-sm font-bold text-[#102A43] dark:text-white mt-2 tabular-nums">
                      {formatVND(l.baseRent, false, language)}/{isEn ? "mo" : "tháng"}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Interactive SVG Architectural Map Surface */}
          <div className="lg:col-span-7 relative min-h-[460px] lg:min-h-[620px] rounded-2xl overflow-hidden border border-[#E2E8F0] dark:border-slate-800 bg-[#EEF3F7] dark:bg-[#0F1D2B]">
            <svg className="absolute inset-0 w-full h-full opacity-60 dark:opacity-25 pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="none">
              <defs>
                <pattern id="mapgrid" width="10" height="10" patternUnits="userSpaceOnUse">
                  <path d="M 10 0 L 0 0 0 10" fill="none" stroke="#CBD5E1" strokeWidth="0.25" />
                </pattern>
              </defs>
              <rect width="100" height="100" fill="url(#mapgrid)" />
              <path d="M 0 68 Q 30 58 55 40 T 100 22" fill="none" stroke="#93C5FD" strokeWidth="3.2" opacity="0.55" />
              <path d="M 12 0 L 42 100" fill="none" stroke="#FFFFFF" strokeWidth="1.2" />
              <path d="M 0 38 L 100 52" fill="none" stroke="#FFFFFF" strokeWidth="1.4" />
              <path d="M 62 0 L 78 100" fill="none" stroke="#FFFFFF" strokeWidth="0.9" />
            </svg>

            {city === "TP.HCM" &&
              showLandmarks &&
              LANDMARKS.map((lm) => {
                const pos = project(lm.lat, lm.lng);
                const isAnchor = lm.id === anchorLandmarkId;
                return (
                  <button
                    key={lm.id}
                    onClick={() => setAnchorLandmarkId(lm.id)}
                    style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 z-10 inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-semibold shadow-sm transition-transform ${
                      isAnchor
                        ? "bg-[#FF6846] text-white scale-110"
                        : "bg-[#102A43]/85 text-white hover:scale-105"
                    }`}
                  >
                    <Navigation className="w-2.5 h-2.5" />
                    <span className="whitespace-nowrap">{isEn ? lm.nameEn : lm.name}</span>
                  </button>
                );
              })}

            {cityListings.map((l) => {
              const pos = project(l.lat, l.lng);
              const active = selected?.id === l.id || hoveredId === l.id;
              return (
                <button
                  key={l.id}
                  onClick={() => setSelectedId(l.id)}
                  onMouseEnter={() => setHoveredId(l.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 font-mono text-xs font-bold px-2.5 py-1 rounded-full shadow-md border transition-transform tabular-nums ${
                    active
                      ? "bg-[#00A982] text-white border-white scale-110 z-20"
                      : "bg-white text-[#102A43] border-[#CBD5E1] hover:bg-[#102A43] hover:text-white z-10"
                  }`}
                >
                  {formatVND(l.baseRent, true, language)}
                </button>
              );
            })}

            {selected && (
              <div className="absolute bottom-4 left-4 right-4 sm:right-auto sm:w-80 bg-white dark:bg-slate-900 rounded-2xl border border-[#E2E8F0] dark:border-slate-700 p-3 shadow-lg z-30 flex gap-3">
                <SafeImage
                  src={selected.images[0]}
                  alt={localizeListingTitle(selected, language)}
                  className="w-20 h-20 rounded-xl object-cover shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-[#007F64] font-semibold inline-flex items-center gap-1">
                    <MapPin className="w-3 h-3" /> {localizeAddress(selected.legacyArea, language)}
                  </p>
                  <p className="text-xs font-semibold text-[#0F172A] dark:text-white line-clamp-2 mt-0.5">
                    {localizeListingTitle(selected, language)}
                  </p>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-[#102A43] dark:text-white tabular-nums">
                      {formatVND(selected.baseRent, false, language)}
                    </span>
                    <Link to={`/phong/${selected.slug}`} className="text-xs font-semibold text-[#007F64] hover:underline">
                      {isEn ? "View" : "Xem"}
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
