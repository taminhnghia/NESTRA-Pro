import { useMemo, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { Search, SlidersHorizontal, BookmarkPlus, Sparkles, X, Grid3X3, List } from "lucide-react";
import { useApp } from "@/src/contexts/AppContext";
import { PublicLayout } from "@/src/components/layout/PublicLayout";
import { ListingCard } from "@/src/components/marketplace/ListingCard";
import { PROPERTY_CATEGORIES, AMENITY_LABELS, CITIES_MASTER } from "@/src/data/seed/masterData";
import { hoursSince, normalizeVi, formatVND } from "@/src/utils/format";
import { estimateWithHouseholdProfile } from "@/src/utils/calculator";
import { MarketplaceQueryService } from "@/src/services/MarketplaceQueryService";
import { useHousehold } from "@/src/contexts/HouseholdContext";
import { HouseholdCostCalculator } from "@/src/components/marketplace/HouseholdCostControls";

export function SearchPage() {
  const { state, saveSearch } = useApp();
  const { profile } = useHousehold();
  const [searchParams, setSearchParams] = useSearchParams();

  const [query, setQuery] = useState(searchParams.get("q") || "");
  const [category, setCategory] = useState(searchParams.get("cat") || "");
  const [city, setCity] = useState(searchParams.get("city") || "");
  const [maxCost, setMaxCost] = useState(searchParams.get("max") || "");
  const [costBasis, setCostBasis] = useState<"base" | "total">("base");
  const [verifiedOnly, setVerifiedOnly] = useState(searchParams.get("verified") === "1");
  const [includeUnconfirmed, setIncludeUnconfirmed] = useState(false);
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>([]);
  const [sortBy, setSortBy] = useState(searchParams.get("sort") || "relevant");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [showFiltersMobile, setShowFiltersMobile] = useState(false);

  const toggleAmenity = (key: string) => {
    setSelectedAmenities((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const clearAll = () => {
    setQuery("");
    setCategory("");
    setCity("");
    setMaxCost("");
    setVerifiedOnly(false);
    setIncludeUnconfirmed(false);
    setSelectedAmenities([]);
    setSortBy("relevant");
    setSearchParams({});
  };

  const filteredListings = useMemo(() => {
    const qNorm = normalizeVi(query);
    const maxNum = maxCost ? Number(maxCost) : null;
    const publicListings = MarketplaceQueryService.getPublicListings(state);

    const list = publicListings.filter((item) => {
      if (!includeUnconfirmed && (item.status === "UNCONFIRMED" || item.status === "OCCUPIED" || item.status === "MAINTENANCE" || hoursSince(item.lastConfirmedAt) > 168)) {
        return false;
      }
      if (category && item.category !== category) return false;
      if (city && item.city !== city) return false;
      if (verifiedOnly && !item.isVerified) return false;
      if (selectedAmenities.length > 0 && !selectedAmenities.every((a) => item.amenities.includes(a))) {
        return false;
      }
      if (maxNum) {
        const est = estimateWithHouseholdProfile(item, profile);
        const priceToCheck =
          costBasis === "total"
            ? est.monthlyEstimatedCost
            : item.baseRent;
        if (priceToCheck > maxNum) return false;
      }
      if (qNorm) {
        const haystack = normalizeVi(
          [
            item.title,
            item.publicAddress,
            item.ward,
            item.legacyArea,
            item.city,
            item.description,
            ...item.amenities.map((a) => AMENITY_LABELS[a] || a),
            ...item.nearbyLandmarks.map((l) => l.name),
          ].join(" ")
        );
        if (!qNorm.split(/\s+/).every((tok) => haystack.includes(tok))) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      switch (sortBy) {
        case "price_asc":
          return a.baseRent - b.baseRent;
        case "price_desc":
          return b.baseRent - a.baseRent;
        case "total_asc":
          return (
            estimateWithHouseholdProfile(a, profile).monthlyEstimatedCost -
            estimateWithHouseholdProfile(b, profile).monthlyEstimatedCost
          );
        case "per_person_asc":
          return (
            estimateWithHouseholdProfile(a, profile).monthlyEstimatedCost / Math.max(1, profile.occupants) -
            estimateWithHouseholdProfile(b, profile).monthlyEstimatedCost / Math.max(1, profile.occupants)
          );
        case "move_in_asc":
          return (
            estimateWithHouseholdProfile(a, profile).initialMoveInCost -
            estimateWithHouseholdProfile(b, profile).initialMoveInCost
          );
        case "area_desc":
          return b.area - a.area;
        case "confirmed":
          return new Date(b.lastConfirmedAt).getTime() - new Date(a.lastConfirmedAt).getTime();
        default:
          return Number(b.isVerified) - Number(a.isVerified) || (b.rating || 0) - (a.rating || 0);
      }
    });
  }, [state, profile, query, category, city, maxCost, costBasis, verifiedOnly, includeUnconfirmed, selectedAmenities, sortBy]);

  const filterPanel = (
    <div className="space-y-6">
      <div>
        <label className="text-xs font-semibold text-[#102A43] dark:text-white block mb-2">
          Khu vực / Thành phố
        </label>
        <select
          value={city}
          onChange={(e) => setCity(e.target.value)}
          className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 text-sm"
        >
          <option value="">Tất cả thành phố</option>
          {CITIES_MASTER.map((c) => (
            <option key={c.name} value={c.name}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="text-xs font-semibold text-[#102A43] dark:text-white block mb-2">
          Loại hình
        </label>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 text-sm"
        >
          <option value="">Tất cả loại hình</option>
          {PROPERTY_CATEGORIES.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.nameVi}
            </option>
          ))}
        </select>
      </div>

      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold text-[#102A43] dark:text-white">
            Ngân sách tối đa
          </span>
          <div className="flex items-center gap-1 p-0.5 bg-[#F5F7FA] dark:bg-slate-800 rounded-md text-[11px]">
            <button
              onClick={() => setCostBasis("base")}
              className={`px-2 py-0.5 rounded ${
                costBasis === "base" ? "bg-white dark:bg-slate-700 font-semibold shadow-sm" : "text-[#64748B]"
              }`}
            >
              Giá thuê
            </button>
            <button
              onClick={() => setCostBasis("total")}
              className={`px-2 py-0.5 rounded ${
                costBasis === "total" ? "bg-white dark:bg-slate-700 font-semibold shadow-sm" : "text-[#64748B]"
              }`}
            >
              Tổng phí
            </button>
          </div>
        </div>
        <select
          value={maxCost}
          onChange={(e) => setMaxCost(e.target.value)}
          className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 text-sm"
        >
          <option value="">Không giới hạn</option>
          <option value="3000000">≤ 3.000.000 đ</option>
          <option value="4000000">≤ 4.000.000 đ</option>
          <option value="5000000">≤ 5.000.000 đ</option>
          <option value="7000000">≤ 7.000.000 đ</option>
          <option value="10000000">≤ 10.000.000 đ</option>
        </select>
        {costBasis === "total" && (
          <p className="text-[11px] text-[#64748B] dark:text-slate-400 mt-1.5">
            Lọc theo tổng chi phí tháng ước tính (điện, nước, quản lý, gửi xe).
          </p>
        )}
      </div>

      <div className="space-y-2.5 pt-2 border-t border-[#E2E8F0] dark:border-slate-800">
        <label className="flex items-center gap-2 text-sm cursor-pointer">
          <input
            type="checkbox"
            checked={verifiedOnly}
            onChange={(e) => setVerifiedOnly(e.target.checked)}
            className="rounded accent-[#00A982]"
          />
          <span>Chỉ hiện phòng đã xác thực</span>
        </label>
        <label className="flex items-center gap-2 text-sm cursor-pointer">
          <input
            type="checkbox"
            checked={includeUnconfirmed}
            onChange={(e) => setIncludeUnconfirmed(e.target.checked)}
            className="rounded accent-[#00A982]"
          />
          <span>Hiện cả tin quá 7 ngày chưa xác nhận</span>
        </label>
      </div>

      <div className="pt-2 border-t border-[#E2E8F0] dark:border-slate-800">
        <p className="text-xs font-semibold text-[#102A43] dark:text-white mb-2.5">Tiện nghi</p>
        <div className="grid grid-cols-1 gap-2">
          {["air_conditioner", "balcony", "window", "mezzanine", "kitchen", "pet_allowed", "elevator", "independent_access", "ev_charging"].map((key) => (
            <label key={key} className="flex items-center gap-2 text-sm cursor-pointer text-[#0F172A] dark:text-slate-200">
              <input
                type="checkbox"
                checked={selectedAmenities.includes(key)}
                onChange={() => toggleAmenity(key)}
                className="rounded accent-[#00A982]"
              />
              <span>{AMENITY_LABELS[key]}</span>
            </label>
          ))}
        </div>
      </div>

      <button
        onClick={clearAll}
        className="w-full py-2 text-xs font-semibold text-[#64748B] hover:text-[#102A43] dark:hover:text-white border border-[#E2E8F0] dark:border-slate-700 rounded-xl"
      >
        Xóa tất cả bộ lọc
      </button>
    </div>
  );

  return (
    <PublicLayout>
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8">
        {/* Top search & sort toolbar */}
        <div className="flex flex-col md:flex-row md:items-center gap-3 pb-6 border-b border-[#E2E8F0] dark:border-slate-800">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm không dấu/có dấu: UEH, Thảo Điền, gác lửng, nuôi mèo..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#F5F7FA] dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-[#00A982]"
            />
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => setShowFiltersMobile(true)}
              className="lg:hidden inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 text-sm font-medium"
            >
              <SlidersHorizontal className="w-4 h-4" />
              Bộ lọc
            </button>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sắp xếp kết quả"
              className="px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 text-sm"
            >
              <option value="relevant">Phù hợp nhất</option>
              <option value="confirmed">Xác nhận gần nhất</option>
              <option value="price_asc">Giá thuê thấp → cao</option>
              <option value="total_asc">Tổng chi phí thấp nhất</option>
              <option value="per_person_asc">Chi phí / người thấp nhất</option>
              <option value="move_in_asc">Chi phí dọn vào thấp nhất</option>
              <option value="price_desc">Giá thuê cao → thấp</option>
              <option value="area_desc">Diện tích lớn nhất</option>
            </select>
            <div className="hidden sm:flex items-center gap-1 p-1 bg-[#F5F7FA] dark:bg-slate-800 rounded-xl">
              <button
                onClick={() => setViewMode("grid")}
                aria-label="Xem dạng lưới"
                className={`p-1.5 rounded-lg ${viewMode === "grid" ? "bg-white dark:bg-slate-700 shadow-sm" : "text-[#64748B]"}`}
              >
                <Grid3X3 className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode("list")}
                aria-label="Xem dạng danh sách"
                className={`p-1.5 rounded-lg ${viewMode === "list" ? "bg-white dark:bg-slate-700 shadow-sm" : "text-[#64748B]"}`}
              >
                <List className="w-4 h-4" />
              </button>
            </div>
            <button
              onClick={() =>
                saveSearch(query || city || category || "Tìm kiếm đã lưu", window.location.search)
              }
              className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 text-xs font-semibold hover:border-[#00A982]"
            >
              <BookmarkPlus className="w-4 h-4" />
              Lưu lọc
            </button>
            <Link
              to="/tim-bang-ai"
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#E5F8F2] dark:bg-emerald-950/60 text-[#007F64] dark:text-emerald-400 text-xs font-semibold hover:opacity-90"
            >
              <Sparkles className="w-4 h-4" />
              Tìm bằng AI
            </Link>
          </div>
        </div>

        {/* Main Split Layout */}
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
          <aside className="hidden lg:block lg:col-span-3">{filterPanel}</aside>

          <section className="lg:col-span-9 space-y-5">
            <HouseholdCostCalculator compact />
            <div className="flex items-center justify-between gap-4">
              <p className="text-sm text-[#64748B] dark:text-slate-400 tabular-nums">
                Tìm thấy <strong className="text-[#0F172A] dark:text-white">{filteredListings.length}</strong> phòng phù hợp
                {maxCost && ` · tối đa ${formatVND(Number(maxCost), true)} (${costBasis === "total" ? "tổng phí" : "giá thuê"})`}
              </p>
              <Link to="/ban-do" className="text-xs font-semibold text-[#007F64] dark:text-emerald-400 hover:underline">
                Xem trên bản đồ
              </Link>
            </div>

            {filteredListings.length === 0 ? (
              <div className="py-16 px-6 text-center rounded-2xl border border-dashed border-[#CBD5E1] dark:border-slate-700">
                <h2 className="text-lg font-semibold text-[#102A43] dark:text-white">
                  Không tìm thấy phòng khớp bộ lọc hiện tại
                </h2>
                <p className="text-sm text-[#64748B] dark:text-slate-400 mt-2">
                  Thử nới lỏng ngân sách, bỏ bớt tiện nghi bắt buộc hoặc nhờ NESTRA AI gợi ý khu vực tương đương.
                </p>
                <div className="mt-5 flex justify-center gap-3">
                  <button
                    onClick={clearAll}
                    className="px-4 py-2 rounded-xl bg-[#102A43] text-white text-sm font-semibold"
                  >
                    Đặt lại bộ lọc
                  </button>
                  <Link
                    to="/tim-bang-ai"
                    className="px-4 py-2 rounded-xl border border-[#00A982] text-[#007F64] text-sm font-semibold"
                  >
                    Hỏi NESTRA AI
                  </Link>
                </div>
              </div>
            ) : (
              <div
                className={
                  viewMode === "grid"
                    ? "grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5"
                    : "flex flex-col gap-4"
                }
              >
                {filteredListings.map((l) => (
                  <ListingCard key={l.id} listing={l} />
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {showFiltersMobile && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/40" onClick={() => setShowFiltersMobile(false)} />
          <div className="relative ml-auto w-full max-w-xs bg-white dark:bg-[#0B1622] h-full overflow-y-auto p-5 shadow-xl">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#E2E8F0] dark:border-slate-800">
              <h2 className="font-semibold text-[#102A43] dark:text-white">Bộ lọc tìm kiếm</h2>
              <button onClick={() => setShowFiltersMobile(false)} aria-label="Đóng bộ lọc">
                <X className="w-5 h-5" />
              </button>
            </div>
            {filterPanel}
            <button
              onClick={() => setShowFiltersMobile(false)}
              className="mt-6 w-full py-3 rounded-xl bg-[#102A43] text-white text-sm font-semibold"
            >
              Xem {filteredListings.length} kết quả
            </button>
          </div>
        </div>
      )}
    </PublicLayout>
  );
}
