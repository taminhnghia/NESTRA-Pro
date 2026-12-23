import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { MapPin, X, Check } from "lucide-react";
import { MapProviderService } from "@/src/services/MapProviderService";

interface LocationPickerModalProps {
  title: string;
  initialLat: number;
  initialLng: number;
  relatedListingCount: number;
  onClose: () => void;
  onSave: (lat: number, lng: number, syncListings: boolean) => { ok: boolean; error?: string };
}

export function LocationPickerModal({
  title,
  initialLat,
  initialLng,
  relatedListingCount,
  onClose,
  onSave,
}: LocationPickerModalProps) {
  const safeLat = MapProviderService.isValidCoordinate(initialLat, initialLng) ? initialLat : 10.7769;
  const safeLng = MapProviderService.isValidCoordinate(initialLat, initialLng) ? initialLng : 106.7009;

  const [latInput, setLatInput] = useState(String(Number(safeLat.toFixed(6))));
  const [lngInput, setLngInput] = useState(String(Number(safeLng.toFixed(6))));
  const [syncListings, setSyncListings] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const provider = MapProviderService.getEnabledProviders()[0];
    const map = L.map(el, { center: [safeLat, safeLng], zoom: 15 });
    L.tileLayer(provider.url, {
      attribution: provider.attribution,
      maxZoom: provider.maxZoom,
      className: "nestra-tiles-light",
    }).addTo(map);

    const pinIcon = L.divIcon({
      className: "nestra-picker-pin",
      html: `<div style="width:28px;height:28px;border-radius:9999px;background:#00A982;border:3px solid #fff;box-shadow:0 4px 12px rgba(16,42,67,0.4);transform:translate(-50%,-50%);cursor:grab;"></div>`,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });
    const marker = L.marker([safeLat, safeLng], { icon: pinIcon, draggable: true }).addTo(map);

    marker.on("dragend", () => {
      const pos = marker.getLatLng();
      setLatInput(pos.lat.toFixed(6));
      setLngInput(pos.lng.toFixed(6));
      setError(null);
    });
    map.on("click", (ev: L.LeafletMouseEvent) => {
      marker.setLatLng(ev.latlng);
      setLatInput(ev.latlng.lat.toFixed(6));
      setLngInput(ev.latlng.lng.toFixed(6));
      setError(null);
    });

    mapRef.current = map;
    markerRef.current = marker;

    const timer = window.setTimeout(() => map.invalidateSize({ animate: false }), 150);
    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, [safeLat, safeLng]);

  const handleCoordinateChange = (nextLatStr: string, nextLngStr: string) => {
    setLatInput(nextLatStr);
    setLngInput(nextLngStr);
    const la = Number(nextLatStr);
    const ln = Number(nextLngStr);
    if (MapProviderService.isValidCoordinate(la, ln) && markerRef.current && mapRef.current) {
      markerRef.current.setLatLng([la, ln]);
      mapRef.current.panTo([la, ln]);
      setError(null);
    }
  };

  const handleConfirm = () => {
    const la = Number(latInput);
    const ln = Number(lngInput);
    if (!MapProviderService.isValidCoordinate(la, ln)) {
      setError("Tọa độ không hợp lệ. Vĩ độ phải trong [-90, 90], kinh độ trong [-180, 180].");
      return;
    }
    const res = onSave(la, ln, syncListings);
    if (!res.ok) {
      setError(res.error || "Không thể lưu tọa độ.");
      return;
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[1300] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E2E8F0] dark:border-slate-800">
          <div className="flex items-center gap-2 min-w-0">
            <MapPin className="w-4 h-4 text-[#00A982] shrink-0" />
            <h3 className="text-sm font-bold text-[#102A43] dark:text-white truncate">
              Chọn vị trí tòa nhà: {title}
            </h3>
          </div>
          <button type="button" onClick={onClose} aria-label="Đóng" className="p-1 text-[#64748B] hover:text-[#0F172A]">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <div className="h-[320px] rounded-xl overflow-hidden border border-[#E2E8F0] dark:border-slate-700 nestra-leaflet-host">
            <div ref={containerRef} className="w-full h-full" />
          </div>
          <p className="text-[11px] text-[#64748B]">
            Kéo ghim xanh hoặc nhấn trực tiếp lên bản đồ để điều chỉnh tọa độ chính xác. Không công khai vị trí nhạy cảm của cư dân.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <label className="space-y-1">
              <span className="font-medium text-[#475569] dark:text-slate-300">Vĩ độ (Latitude)</span>
              <input
                type="number"
                step="0.000001"
                value={latInput}
                onChange={(e) => handleCoordinateChange(e.target.value, lngInput)}
                className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-[#475569] dark:text-slate-300">Kinh độ (Longitude)</span>
              <input
                type="number"
                step="0.000001"
                value={lngInput}
                onChange={(e) => handleCoordinateChange(latInput, e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 font-mono"
              />
            </label>
          </div>

          {relatedListingCount > 0 && (
            <label className="flex items-start gap-2 text-xs text-[#334155] dark:text-slate-300 bg-[#F8FAFC] dark:bg-slate-800/70 p-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={syncListings}
                onChange={(e) => setSyncListings(e.target.checked)}
                className="accent-[#00A982] mt-0.5"
              />
              <span>
                Đồng bộ tọa độ mới sang <strong>{relatedListingCount}</strong> tin đăng thuộc tòa nhà này (mặc định tắt để không ghi đè tọa độ đã xác nhận).
              </span>
            </label>
          )}

          {error && <p className="text-xs font-medium text-rose-600">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 text-xs font-semibold"
            >
              Hủy
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#00A982] text-white text-xs font-semibold hover:bg-[#008f6e]"
            >
              <Check className="w-3.5 h-3.5" />
              Lưu tọa độ
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
