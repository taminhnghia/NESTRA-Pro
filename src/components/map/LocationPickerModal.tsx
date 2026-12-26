import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { MapPin, X, Check, AlertTriangle, RefreshCw, Loader2 } from "lucide-react";
import { MapProviderService } from "@/src/services/MapProviderService";
import { useLeafletMap } from "@/src/components/map/useLeafletMap";

export interface LocationPickerSaveOptions {
  syncListings: boolean;
  overwriteConfirmedListings: boolean;
  confirmed: boolean;
  requestId: string;
}

export interface LocationPickerSaveResult {
  ok: boolean;
  updatedListings?: number;
  skippedConfirmedListings?: number;
  error?: string;
}

interface LocationPickerModalProps {
  title: string;
  initialLat: number;
  initialLng: number;
  isCurrentlyConfirmed?: boolean;
  relatedListingCount: number;
  confirmedListingCount?: number;
  onClose: () => void;
  onSave: (
    lat: number,
    lng: number,
    options: LocationPickerSaveOptions
  ) => Promise<LocationPickerSaveResult> | LocationPickerSaveResult;
}

export function LocationPickerModal({
  title,
  initialLat,
  initialLng,
  isCurrentlyConfirmed = false,
  relatedListingCount,
  confirmedListingCount = 0,
  onClose,
  onSave,
}: LocationPickerModalProps) {
  const initialIsValid = MapProviderService.isValidCoordinate(initialLat, initialLng);
  const mapCenterLat = initialIsValid ? initialLat : 10.7769;
  const mapCenterLng = initialIsValid ? initialLng : 106.7009;

  // Never prefill invalid coordinates as fake 0; keep blank if missing/corrupt
  const [latInput, setLatInput] = useState(
    initialIsValid ? String(Number(initialLat.toFixed(6))) : ""
  );
  const [lngInput, setLngInput] = useState(
    initialIsValid ? String(Number(initialLng.toFixed(6))) : ""
  );
  const [hasUserInteracted, setHasUserInteracted] = useState(false);
  const [explicitConfirmChecked, setExplicitConfirmChecked] = useState(isCurrentlyConfirmed);
  const [syncListings, setSyncListings] = useState(false);
  const [overwriteConfirmed, setOverwriteConfirmed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestIdRef = useRef(`loc-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);

  const markerRef = useRef<L.Marker | null>(null);

  const { containerRef, mapRef, mapInstance, engineStatus, activeProvider, retry, invalidateSize } =
    useLeafletMap({
      initialCenter: [mapCenterLat, mapCenterLng],
      initialZoom: 15,
      zoomControlPosition: "topright",
      darkMode: false,
      markerCount: initialIsValid ? 1 : 0,
    });

  // Mount draggable pin & click handler onto shared map instance
  useEffect(() => {
    if (!mapInstance) return;
    const pinIcon = L.divIcon({
      className: "nestra-picker-pin",
      html: `<div style="width:28px;height:28px;border-radius:9999px;background:#00A982;border:3px solid #fff;box-shadow:0 4px 12px rgba(16,42,67,0.4);transform:translate(-50%,-50%);cursor:grab;"></div>`,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });
    const marker = L.marker([mapCenterLat, mapCenterLng], {
      icon: pinIcon,
      draggable: true,
    }).addTo(mapInstance);
    markerRef.current = marker;

    const applyPickedPoint = (lat: number, lng: number) => {
      setLatInput(lat.toFixed(6));
      setLngInput(lng.toFixed(6));
      setHasUserInteracted(true);
      setExplicitConfirmChecked(true);
      setError(null);
      requestIdRef.current = `loc-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    };

    marker.on("dragend", () => {
      const pos = marker.getLatLng();
      applyPickedPoint(pos.lat, pos.lng);
    });
    mapInstance.on("click", (ev: L.LeafletMouseEvent) => {
      marker.setLatLng(ev.latlng);
      applyPickedPoint(ev.latlng.lat, ev.latlng.lng);
    });

    const timer = window.setTimeout(invalidateSize, 150);
    return () => {
      window.clearTimeout(timer);
      marker.remove();
      markerRef.current = null;
      mapInstance.off("click");
    };
  }, [mapInstance, mapCenterLat, mapCenterLng, invalidateSize]);

  const parsedLat = MapProviderService.parseStrictCoordinateInput(latInput);
  const parsedLng = MapProviderService.parseStrictCoordinateInput(lngInput);
  const coordsValid =
    parsedLat !== null &&
    parsedLng !== null &&
    MapProviderService.isValidCoordinate(parsedLat, parsedLng);

  const handleCoordinateChange = (nextLatStr: string, nextLngStr: string) => {
    setLatInput(nextLatStr);
    setLngInput(nextLngStr);
    setHasUserInteracted(true);
    setError(null);
    requestIdRef.current = `loc-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    const la = MapProviderService.parseStrictCoordinateInput(nextLatStr);
    const ln = MapProviderService.parseStrictCoordinateInput(nextLngStr);
    if (la !== null && ln !== null && MapProviderService.isValidCoordinate(la, ln)) {
      markerRef.current?.setLatLng([la, ln]);
      mapRef.current?.panTo([la, ln]);
    }
  };

  const handleConfirm = async () => {
    if (saving) return;
    if (latInput.trim() === "" || lngInput.trim() === "") {
      setError("Vui lòng nhập đầy đủ vĩ độ và kinh độ (không để trống).");
      return;
    }
    if (!coordsValid || parsedLat === null || parsedLng === null) {
      setError("Tọa độ không hợp lệ. Vĩ độ phải trong [-90, 90], kinh độ trong [-180, 180].");
      return;
    }
    if (!isCurrentlyConfirmed && !hasUserInteracted && !explicitConfirmChecked) {
      setError("Tọa độ hiện tại là dữ liệu demo chưa xác nhận. Hãy kéo ghim, chỉnh tọa độ hoặc đánh dấu xác nhận.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const res = await onSave(parsedLat, parsedLng, {
        syncListings,
        overwriteConfirmedListings: syncListings ? overwriteConfirmed : false,
        confirmed: explicitConfirmChecked || hasUserInteracted,
        requestId: requestIdRef.current,
      });
      if (!res.ok) {
        setError(res.error || "Không thể lưu tọa độ xuống dữ liệu bền vững.");
        return;
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi lưu tọa độ không xác định.");
    } finally {
      setSaving(false);
    }
  };

  const providerUnavailable = engineStatus === "ERROR" || engineStatus === "OFFLINE";

  return (
    <div
      className="fixed inset-0 z-[1300] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Chọn vị trí tòa nhà: ${title}`}
    >
      <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E2E8F0] dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <MapPin className="w-4 h-4 text-[#00A982] shrink-0" />
            <h3 className="text-sm font-bold text-[#102A43] dark:text-white truncate">
              Chọn vị trí tòa nhà: {title}
            </h3>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Đóng"
            className="p-1 text-[#64748B] hover:text-[#0F172A] disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 overflow-y-auto">
          <div className="relative h-[300px] rounded-xl overflow-hidden border border-[#E2E8F0] dark:border-slate-700">
            <div
              className="nestra-leaflet-host w-full h-full"
              data-testid="picker-map-host"
              data-map-status={engineStatus}
              data-map-provider={activeProvider.id}
            >
              <div ref={containerRef} className="w-full h-full" />
            </div>

            {providerUnavailable && (
              <div className="absolute top-2.5 left-2.5 right-12 z-[800] flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-50/95 border border-amber-200 text-[11px] text-amber-900 shadow-sm">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {engineStatus === "OFFLINE"
                    ? "Đang ngoại tuyến — vẫn có thể nhập tọa độ thủ công bên dưới."
                    : "Nguồn bản đồ tạm gián đoạn — bạn vẫn có thể nhập tọa độ thủ công."}
                </span>
                <button
                  type="button"
                  onClick={retry}
                  className="ml-auto inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#102A43] text-white text-[10px] font-semibold shrink-0"
                >
                  <RefreshCw className="w-2.5 h-2.5" /> Thử lại
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B]">
            <span>
              Kéo ghim xanh hoặc nhấn lên bản đồ để chọn tọa độ. Nguồn: <strong>{activeProvider.name}</strong>.
            </span>
            <span
              className={`font-semibold ${
                isCurrentlyConfirmed ? "text-[#007F64]" : "text-amber-700"
              }`}
            >
              {isCurrentlyConfirmed ? "Trạng thái: Đã xác nhận" : "Trạng thái: Demo / chưa xác nhận"}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <label className="space-y-1">
              <span className="font-medium text-[#475569] dark:text-slate-300">Vĩ độ (Latitude)</span>
              <input
                type="text"
                inputMode="decimal"
                data-testid="picker-lat-input"
                placeholder="VD: 10.779800"
                value={latInput}
                onChange={(e) => handleCoordinateChange(e.target.value, lngInput)}
                className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-[#475569] dark:text-slate-300">Kinh độ (Longitude)</span>
              <input
                type="text"
                inputMode="decimal"
                data-testid="picker-lng-input"
                placeholder="VD: 106.695300"
                value={lngInput}
                onChange={(e) => handleCoordinateChange(latInput, e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 font-mono"
              />
            </label>
          </div>

          <label className="flex items-start gap-2 text-xs text-[#334155] dark:text-slate-300 bg-[#F8FAFC] dark:bg-slate-800/60 p-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 cursor-pointer">
            <input
              type="checkbox"
              data-testid="picker-confirm-checkbox"
              checked={explicitConfirmChecked}
              onChange={(e) => {
                setExplicitConfirmChecked(e.target.checked);
                setError(null);
              }}
              className="accent-[#00A982] mt-0.5"
            />
            <span>
              Tôi xác nhận tọa độ này là vị trí chính xác của tòa nhà (không công khai thông tin nhạy cảm cư dân).
            </span>
          </label>

          {relatedListingCount > 0 && (
            <div className="space-y-2 bg-[#F8FAFC] dark:bg-slate-800/70 p-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 text-xs text-[#334155] dark:text-slate-300">
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  data-testid="picker-sync-listings"
                  checked={syncListings}
                  onChange={(e) => setSyncListings(e.target.checked)}
                  className="accent-[#00A982] mt-0.5"
                />
                <span>
                  Đồng bộ tọa độ mới sang <strong>{relatedListingCount}</strong> tin đăng cùng tổ chức thuộc tòa nhà này (mặc định tắt).
                </span>
              </label>

              {syncListings && confirmedListingCount > 0 && (
                <label className="flex items-start gap-2 pl-5 cursor-pointer text-[11px] text-amber-800 dark:text-amber-300">
                  <input
                    type="checkbox"
                    checked={overwriteConfirmed}
                    onChange={(e) => setOverwriteConfirmed(e.target.checked)}
                    className="accent-amber-600 mt-0.5"
                  />
                  <span>
                    Ghi đè cả <strong>{confirmedListingCount}</strong> tin đăng đã có tọa độ xác nhận thủ công.
                  </span>
                </label>
              )}
            </div>
          )}

          {error && (
            <p
              role="alert"
              data-testid="picker-error"
              className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2"
            >
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 text-xs font-semibold disabled:opacity-50"
            >
              Hủy
            </button>
            <button
              type="button"
              disabled={saving}
              data-testid="picker-save-button"
              onClick={handleConfirm}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#00A982] text-white text-xs font-semibold hover:bg-[#008f6e] disabled:opacity-60"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
              {saving ? "Đang lưu..." : "Lưu tọa độ"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
