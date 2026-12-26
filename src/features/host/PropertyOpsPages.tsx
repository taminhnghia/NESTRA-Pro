import React, { useMemo, useState } from "react";
import { Building2, Layers, BedDouble, Copy, Plus, CalendarRange, Boxes, MapPin, CheckCircle2, AlertCircle } from "lucide-react";
import { useApp } from "@/src/contexts/AppContext";
import { PropertyService } from "@/src/services/PropertyService";
import { MapProviderService } from "@/src/services/MapProviderService";
import { LocationPickerModal } from "@/src/components/map/LocationPickerModal";
import type { Building } from "@/src/types/domain";
import { formatVND } from "@/src/utils/format";

export function PropertiesPage() {
  const { state, activeOrganization, createProperty, updateBuildingLocation } = useApp();
  const orgId = activeOrganization?.id || state.organizations[0]?.id || "";
  const properties = (state.properties || []).filter((p) => p.organizationId === orgId);
  const buildings = (state.buildings || []).filter((b) => b.organizationId === orgId);

  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [province, setProvince] = useState("TP.HCM");
  const [ward, setWard] = useState("");
  const [addressDisplay, setAddressDisplay] = useState("");
  const [editingBuilding, setEditingBuilding] = useState<Building | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    createProperty({
      code: code.trim() || `BDS-${Date.now().toString().slice(-3)}`,
      name: name.trim(),
      propertyType: "boarding_house",
      organizationId: orgId,
      managementType: "owned_operated",
      province,
      ward: ward.trim() || "Phường Bến Nghé",
      addressDisplay: addressDisplay.trim() || province,
      images: [],
      status: "ACTIVE",
    });
    setName("");
    setCode("");
    setWard("");
    setAddressDisplay("");
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#102A43] dark:text-white flex items-center gap-2">
          <Building2 className="w-5 h-5 text-[#00A982]" /> Quản lý Bất động sản (B01)
        </h2>
        <p className="text-sm text-[#64748B]">Tổ chức danh mục tài sản nhiều tầng trước khi tách tòa nhà, tầng, phòng và giường.</p>
      </div>

      <form onSubmit={handleSubmit} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 grid grid-cols-1 sm:grid-cols-5 gap-3">
        <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Mã BĐS (VD: BDS-003)" className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 text-xs" />
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Tên bất động sản *" required className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 text-xs sm:col-span-2" />
        <input value={addressDisplay} onChange={(e) => setAddressDisplay(e.target.value)} placeholder="Địa chỉ hiển thị" className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 text-xs" />
        <button type="submit" className="px-4 py-2 rounded-xl bg-[#00A982] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5">
          <Plus className="w-3.5 h-3.5" /> Thêm BĐS
        </button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {properties.map((p) => (
          <div key={p.id} className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-semibold text-[#007F64]">{p.code}</span>
              <span className="text-[11px] font-medium text-[#64748B]">{p.status}</span>
            </div>
            <h3 className="font-bold text-[#102A43] dark:text-white">{p.name}</h3>
            <p className="text-xs text-[#64748B]">{p.addressDisplay} · {p.province}</p>
          </div>
        ))}
      </div>

      <section className="space-y-3 pt-2 border-t border-[#E2E8F0] dark:border-slate-800">
        <div>
          <h3 className="text-base font-bold text-[#102A43] dark:text-white flex items-center gap-2">
            <MapPin className="w-4 h-4 text-[#00A982]" /> Vị trí tòa nhà trên bản đồ
          </h3>
          <p className="text-xs text-[#64748B]">
            Xác nhận tọa độ chính xác cho từng tòa nhà để hiển thị đúng trên Bản đồ thông minh. Mặc định không tự ghi đè tin đăng liên quan.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {buildings.map((b) => {
            const hasValidCoord = MapProviderService.isValidCoordinate(b.lat, b.lng);
            const relatedListingsCount = (state.listings || []).filter((l) => l.buildingId === b.id).length;
            return (
              <div
                key={b.id}
                data-testid={`building-location-card-${b.id}`}
                className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="font-bold text-sm text-[#102A43] dark:text-white truncate">{b.name}</h4>
                    {b.locationConfirmed ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#007F64] bg-[#E6F7F2] px-2 py-0.5 rounded-full">
                        <CheckCircle2 className="w-3 h-3" /> Đã xác nhận
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full">
                        <AlertCircle className="w-3 h-3" /> Demo / chưa xác nhận
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#64748B] truncate">{b.streetAddress} · {b.legacyArea}</p>
                  <p className="text-[11px] font-mono text-[#475569] dark:text-slate-300" data-testid={`building-coords-${b.id}`}>
                    {hasValidCoord ? `${b.lat.toFixed(6)}, ${b.lng.toFixed(6)}` : "Chưa có tọa độ hợp lệ"}
                    {" · "}
                    <span className="font-sans text-[#64748B]">{relatedListingsCount} tin đăng liên quan</span>
                  </p>
                </div>
                <button
                  type="button"
                  data-testid={`pick-location-${b.id}`}
                  onClick={() => setEditingBuilding(b)}
                  className="shrink-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#00A982] text-[#007F64] hover:bg-[#E6F7F2] dark:text-emerald-300 dark:hover:bg-emerald-950/40 text-xs font-semibold transition-colors"
                >
                  <MapPin className="w-3.5 h-3.5" /> Chọn vị trí trên bản đồ
                </button>
              </div>
            );
          })}
          {buildings.length === 0 && (
            <p className="text-xs text-[#64748B] col-span-full">Chưa có tòa nhà nào trong tổ chức đang chọn.</p>
          )}
        </div>
      </section>

      {editingBuilding && (() => {
        const relatedListings = (state.listings || []).filter(
          (l) => l.buildingId === editingBuilding.id && l.organizationId === editingBuilding.organizationId
        );
        const confirmedCount = relatedListings.filter(
          (l) => l.locationSource === "MANUAL_CONFIRMED" || Boolean(l.locationConfirmed)
        ).length;
        return (
          <LocationPickerModal
            title={editingBuilding.name}
            initialLat={editingBuilding.lat}
            initialLng={editingBuilding.lng}
            isCurrentlyConfirmed={Boolean(editingBuilding.locationConfirmed)}
            relatedListingCount={relatedListings.length}
            confirmedListingCount={confirmedCount}
            onClose={() => setEditingBuilding(null)}
            onSave={(lat, lng, opts) =>
              updateBuildingLocation(editingBuilding.id, lat, lng, {
                syncListings: opts.syncListings,
                overwriteConfirmedListings: opts.overwriteConfirmedListings,
                confirmed: opts.confirmed,
                requestId: opts.requestId,
              })
            }
          />
        );
      })()}
    </div>
  );
}

export function FloorsPage() {
  const { state, activeOrganization, createFloor, copyFloorStructure } = useApp();
  const orgId = activeOrganization?.id || state.organizations[0]?.id || "";
  const buildings = state.buildings.filter((b) => b.organizationId === orgId);
  const floors = (state.floors || []).filter((f) => buildings.some((b) => b.id === f.buildingId));

  const [buildingId, setBuildingId] = useState(buildings[0]?.id || "");
  const [floorNumber, setFloorNumber] = useState(4);
  const [floorName, setFloorName] = useState("Tầng 4");
  const [copySourceId, setCopySourceId] = useState<string>("");
  const [copyTargetNum, setCopyTargetNum] = useState(5);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!buildingId) return;
    createFloor({
      buildingId,
      organizationId: orgId,
      code: floorNumber === 0 ? "G" : `F${floorNumber}`,
      name: floorName.trim() || `Tầng ${floorNumber}`,
      floorType: floorNumber === 0 ? "ground" : "standard",
      sortOrder: floorNumber,
      status: "ACTIVE",
    });
  };

  const handleCopy = () => {
    if (!copySourceId) return;
    copyFloorStructure(copySourceId, copyTargetNum, `Tầng ${copyTargetNum}`);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#102A43] dark:text-white flex items-center gap-2">
          <Layers className="w-5 h-5 text-[#00A982]" /> Quản lý Tầng & Nhân bản cấu trúc (B03)
        </h2>
        <p className="text-sm text-[#64748B]">Sao chép cấu trúc tầng/phòng mà tuyệt đối không sao chép khách thuê, hợp đồng hay hóa đơn cũ.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <form onSubmit={handleAdd} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-3">
          <p className="text-xs font-bold text-[#102A43] dark:text-white">Thêm tầng mới</p>
          <div className="grid grid-cols-3 gap-2">
            <select value={buildingId} onChange={(e) => setBuildingId(e.target.value)} className="px-2.5 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 text-xs">
              {buildings.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
            <input type="number" value={floorNumber} onChange={(e) => setFloorNumber(Number(e.target.value))} className="px-2.5 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 text-xs" placeholder="Số tầng" />
            <input value={floorName} onChange={(e) => setFloorName(e.target.value)} className="px-2.5 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 text-xs" placeholder="Tên tầng" />
          </div>
          <button type="submit" className="px-4 py-2 rounded-xl bg-[#102A43] text-white text-xs font-semibold">Tạo tầng</button>
        </form>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-3">
          <p className="text-xs font-bold text-[#102A43] dark:text-white flex items-center gap-1.5">
            <Copy className="w-3.5 h-3.5 text-[#00A982]" /> Sao chép cấu trúc tầng
          </p>
          <div className="grid grid-cols-2 gap-2">
            <select value={copySourceId} onChange={(e) => setCopySourceId(e.target.value)} className="px-2.5 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 text-xs">
              <option value="">Chọn tầng nguồn</option>
              {floors.map((f) => {
                const b = buildings.find((x) => x.id === f.buildingId);
                return <option key={f.id} value={f.id}>{b?.name} — {f.name}</option>;
              })}
            </select>
            <input type="number" value={copyTargetNum} onChange={(e) => setCopyTargetNum(Number(e.target.value))} className="px-2.5 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 text-xs" placeholder="Tầng đích" />
          </div>
          <button type="button" onClick={handleCopy} disabled={!copySourceId} className="px-4 py-2 rounded-xl bg-[#00A982] disabled:opacity-50 text-white text-xs font-semibold">
            Sao chép cấu trúc phòng
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {floors.map((f) => {
          const b = buildings.find((x) => x.id === f.buildingId);
          const count = state.rooms.filter((r) => r.buildingId === f.buildingId && r.floor === f.sortOrder).length;
          return (
            <div key={f.id} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
              <p className="text-xs text-[#64748B]">{b?.name}</p>
              <p className="font-bold text-[#102A43] dark:text-white mt-0.5">{f.name} ({f.code})</p>
              <p className="text-xs text-[#007F64] font-semibold mt-1">{count} phòng hiện có</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function RoomTypesPage() {
  const { activeOrganization, state } = useApp();
  const orgId = activeOrganization?.id || state.organizations[0]?.id || "";
  const templates = state.roomTypeTemplates?.length
    ? state.roomTypeTemplates.filter((t) => t.organizationId === orgId)
    : PropertyService.getDefaultRoomTypeTemplates(orgId);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#102A43] dark:text-white">Loại phòng mẫu (B06)</h2>
        <p className="text-sm text-[#64748B]">Áp dụng nhanh cấu hình diện tích, sức chứa, giá thuê và nội thất tiêu chuẩn.</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {templates.map((t) => (
          <div key={t.id} className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold text-[#007F64]">{t.code}</span>
              <span className="text-xs text-[#64748B]">{t.defaultArea} m² · {t.defaultCapacity} người</span>
            </div>
            <h3 className="font-bold text-[#102A43] dark:text-white">{t.name}</h3>
            <p className="font-mono text-sm font-semibold">{formatVND(t.defaultRent)} / tháng</p>
            <p className="text-xs text-[#64748B]">Nội thất: {t.defaultFurniture.join(", ")}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function BedsPage() {
  const { state, activeOrganization, createBedsForRoom } = useApp();
  const orgId = activeOrganization?.id || state.organizations[0]?.id || "";
  const rooms = state.rooms.filter((r) => r.organizationId === orgId);
  const beds = (state.beds || []).filter((b) => b.organizationId === orgId);
  const metrics = PropertyService.computeBedMetrics(beds, state.contracts);

  const [roomId, setRoomId] = useState(rooms[0]?.id || "");
  const [count, setCount] = useState(4);
  const [price, setPrice] = useState(1800000);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#102A43] dark:text-white flex items-center gap-2">
          <BedDouble className="w-5 h-5 text-[#00A982]" /> Quản lý Giường / KTX / Co-living (B05)
        </h2>
        <p className="text-sm text-[#64748B]">Ngăn xung đột thuê nguyên phòng khi có giường đang có khách và ngược lại.</p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
          <p className="text-xs text-[#64748B]">Tổng số giường</p>
          <p className="font-mono text-xl font-bold">{metrics.totalBeds}</p>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
          <p className="text-xs text-[#64748B]">Đang sử dụng</p>
          <p className="font-mono text-xl font-bold text-sky-600">{metrics.occupiedBeds}</p>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
          <p className="text-xs text-[#64748B]">Giường trống</p>
          <p className="font-mono text-xl font-bold text-[#007F64]">{metrics.availableBeds}</p>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
          <p className="text-xs text-[#64748B]">Tỷ lệ lấp đầy</p>
          <p className="font-mono text-xl font-bold">{metrics.occupancyRate}%</p>
        </div>
      </div>

      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 flex flex-wrap items-end gap-3">
        <label className="block text-xs">
          <span className="text-[#64748B] block mb-1">Phòng</span>
          <select value={roomId} onChange={(e) => setRoomId(e.target.value)} className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800">
            {rooms.map((r) => <option key={r.id} value={r.id}>{r.code}</option>)}
          </select>
        </label>
        <label className="block text-xs">
          <span className="text-[#64748B] block mb-1">Số giường</span>
          <input type="number" min={1} max={16} value={count} onChange={(e) => setCount(Number(e.target.value) || 1)} className="w-24 px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 font-mono" />
        </label>
        <label className="block text-xs">
          <span className="text-[#64748B] block mb-1">Giá/giường (đ)</span>
          <input type="number" step={100000} value={price} onChange={(e) => setPrice(Number(e.target.value) || 0)} className="w-36 px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 font-mono" />
        </label>
        <button onClick={() => roomId && createBedsForRoom(roomId, count, price)} className="px-4 py-2 rounded-xl bg-[#00A982] text-white text-xs font-semibold">
          Tạo danh sách giường
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
        {beds.map((b) => (
          <div key={b.id} className={`p-3 rounded-xl border text-xs ${b.occupancyState === "OCCUPIED" ? "bg-sky-50 border-sky-200 dark:bg-sky-950/30" : "bg-[#E5F8F2] border-[#00A982]/40 dark:bg-emerald-950/30"}`}>
            <p className="font-mono font-bold">{b.code}</p>
            <p className="text-[11px] text-[#64748B] mt-0.5">{formatVND(b.monthlyRent)}/tháng</p>
            <p className="text-[10px] font-semibold mt-1">{b.occupancyState === "OCCUPIED" ? "Đang ở" : b.occupancyState === "RESERVED" ? "Giữ chỗ" : "Trống"}</p>
          </div>
        ))}
        {beds.length === 0 && <p className="col-span-full text-sm text-[#64748B]">Chưa có giường nào. Chọn phòng ở trên để khởi tạo nhanh.</p>}
      </div>
    </div>
  );
}

export function BulkRoomsPage() {
  const { state, activeOrganization, bulkCreateRooms } = useApp();
  const orgId = activeOrganization?.id || state.organizations[0]?.id || "";
  const buildings = state.buildings.filter((b) => b.organizationId === orgId);

  const [buildingId, setBuildingId] = useState(buildings[0]?.id || "");
  const [floorStart, setFloorStart] = useState(3);
  const [floorEnd, setFloorEnd] = useState(4);
  const [roomsPerFloor, setRoomsPerFloor] = useState(4);
  const [prefix, setPrefix] = useState("P");
  const [baseRent, setBaseRent] = useState(4200000);
  const [area, setArea] = useState(25);

  const existingRooms = useMemo(() => state.rooms.filter((r) => r.organizationId === orgId), [state.rooms, orgId]);

  const preview = useMemo(() => {
    if (!buildingId) return { toCreate: [], duplicates: [], skippedExcluded: [] };
    const floors: number[] = [];
    for (let f = Math.min(floorStart, floorEnd); f <= Math.max(floorStart, floorEnd); f++) floors.push(f);
    return PropertyService.previewBulkRooms(
      {
        organizationId: orgId,
        buildingId,
        floors,
        roomsPerFloor,
        prefix,
        defaultRent: baseRent,
        defaultDeposit: baseRent,
        defaultArea: area,
        defaultMaxOccupants: 2,
      },
      existingRooms
    );
  }, [orgId, buildingId, floorStart, floorEnd, roomsPerFloor, prefix, baseRent, area, existingRooms]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#102A43] dark:text-white flex items-center gap-2">
          <Boxes className="w-5 h-5 text-[#00A982]" /> Tạo phòng hàng loạt (B09)
        </h2>
        <p className="text-sm text-[#64748B]">Xem trước danh sách mã phòng và tự động bỏ qua mã trùng trước khi tạo.</p>
      </div>

      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <label><span className="text-[#64748B] block mb-1">Tòa nhà</span><select value={buildingId} onChange={(e) => setBuildingId(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800">{buildings.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
        <label><span className="text-[#64748B] block mb-1">Từ tầng</span><input type="number" value={floorStart} onChange={(e) => setFloorStart(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 font-mono" /></label>
        <label><span className="text-[#64748B] block mb-1">Đến tầng</span><input type="number" value={floorEnd} onChange={(e) => setFloorEnd(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 font-mono" /></label>
        <label><span className="text-[#64748B] block mb-1">Phòng / tầng</span><input type="number" min={1} max={30} value={roomsPerFloor} onChange={(e) => setRoomsPerFloor(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 font-mono" /></label>
        <label><span className="text-[#64748B] block mb-1">Tiền tố mã</span><input value={prefix} onChange={(e) => setPrefix(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 font-mono" /></label>
        <label><span className="text-[#64748B] block mb-1">Giá thuê (đ)</span><input type="number" step={100000} value={baseRent} onChange={(e) => setBaseRent(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 font-mono" /></label>
        <label><span className="text-[#64748B] block mb-1">Diện tích (m²)</span><input type="number" value={area} onChange={(e) => setArea(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 font-mono" /></label>
        <div className="flex items-end">
          <button onClick={() => preview.toCreate.length > 0 && bulkCreateRooms(preview.toCreate)} disabled={preview.toCreate.length === 0} className="w-full py-2 rounded-xl bg-[#00A982] disabled:opacity-50 text-white font-semibold">
            Tạo {preview.toCreate.length} phòng
          </button>
        </div>
      </div>

      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-2">
        <p className="text-xs font-bold">Xem trước: {preview.toCreate.length} phòng mới · {preview.duplicates.length} bỏ qua do trùng mã</p>
        <div className="flex flex-wrap gap-1.5">
          {preview.toCreate.map((r) => (
            <span key={r.id} className="px-2 py-1 rounded bg-[#E5F8F2] text-[#007F64] font-mono text-[11px] font-semibold">{r.code}</span>
          ))}
          {preview.duplicates.map((code) => (
            <span key={code} className="px-2 py-1 rounded bg-amber-100 text-amber-800 font-mono text-[11px] line-through">{code}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

export function OccupancyTimelinePage() {
  const { state, activeOrganization } = useApp();
  const orgId = activeOrganization?.id || state.organizations[0]?.id || "";
  const rooms = state.rooms.filter((r) => r.organizationId === orgId);

  const months = useMemo(() => {
    const out: string[] = [];
    const now = new Date();
    for (let i = -2; i <= 9; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
      out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
    }
    return out;
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#102A43] dark:text-white flex items-center gap-2">
          <CalendarRange className="w-5 h-5 text-[#00A982]" /> Biểu đồ Lấp đầy theo thời gian (B08)
        </h2>
        <p className="text-sm text-[#64748B]">Theo dõi hợp đồng hiệu lực, sắp hết hạn và khoảng trống phòng trong 12 tháng.</p>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900">
        <table className="w-full min-w-[820px] text-xs">
          <thead className="bg-[#F5F7FA] dark:bg-slate-800/70">
            <tr>
              <th className="p-2.5 text-left font-semibold sticky left-0 bg-[#F5F7FA] dark:bg-slate-800">Phòng</th>
              {months.map((m) => (
                <th key={m} className="p-2 text-center font-mono text-[11px]">{m.slice(5)}/{m.slice(2, 4)}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0] dark:divide-slate-800">
            {rooms.map((r) => {
              const roomContracts = state.contracts.filter(
                (c) => c.roomId === r.id && ["ACTIVE", "EXPIRING_SOON", "SIGNED", "SCHEDULED"].includes(c.status)
              );
              return (
                <tr key={r.id}>
                  <td className="p-2.5 font-mono font-bold sticky left-0 bg-white dark:bg-slate-900 border-r border-[#E2E8F0] dark:border-slate-800">{r.code}</td>
                  {months.map((m) => {
                    const start = `${m}-01`;
                    const end = `${m}-28`;
                    const hit = roomContracts.find((c) => c.startDate <= end && c.endDate >= start);
                    return (
                      <td key={m} className="p-1.5">
                        <div
                          title={hit ? `HĐ ${hit.code}: ${hit.startDate} → ${hit.endDate}` : "Trống"}
                          className={`h-6 rounded-md ${
                            hit
                              ? hit.status === "EXPIRING_SOON"
                                ? "bg-amber-400/80"
                                : "bg-[#00A982]"
                              : r.operationalStatus === "MAINTENANCE"
                              ? "bg-rose-200 dark:bg-rose-900/50"
                              : "bg-slate-100 dark:bg-slate-800"
                          }`}
                        />
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
