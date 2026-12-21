import { useEffect, useMemo, useState } from "react";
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
import { TRANSLATIONS } from "@/src/i18n/translations";
import { localizeAmenity, localizeCity } from "@/src/i18n/contentLocalizer";

export function SearchPage() {
  const { state, language, saveSearch } = useApp();
  const t = TRANSLATIONS[language];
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
  const PAGE_SIZE = 9;
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [query, category, city, maxCost, costBasis, verifiedOnly, includeUnconfirmed, selectedAmenities, sortBy]);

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
          {language === "en" ? "City / Area" : "Khu vực / Thành phố"}
        </label>
        <select
          value={city}
          onChange={(e) => setCity(e.target.value)}
          className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 text-sm"
        >
          <option value="">{t.search.allCities}</option>
          {CITIES_MASTER.map((c) => (
            <option key={c.name} value={c.name}>
              {localizeCity(c.name, language)}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="text-xs font-semibold text-[#102A43] dark:text-white block mb-2">
          {language === "en" ? "Property type" : "Loại hình"}
        </label>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 text-sm"
        >
          <option value="">{t.search.allTypes}</option>
          {PROPERTY_CATEGORIES.map((c) => (
            <option key={c.slug} value={c.slug}>
              {language === "en" ? c.nameEn : c.nameVi}
            </option>
          ))}
        </select>
      </div>

      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold text-[#102A43] dark:text-white">
            {t.hero.maxBudgetAria}
          </span>
          <div className="flex items-center gap-1 p-0.5 bg-[#F5F7FA] dark:bg-slate-800 rounded-md text-[11px]">
            <button
              onClick={() => setCostBasis("base")}
              className={`px-2 py-0.5 rounded ${
                costBasis === "base" ? "bg-white dark:bg-slate-700 font-semibold shadow-sm" : "text-[#64748B]"
              }`}
            >
              {language === "en" ? "Rent" : "Giá thuê"}
            </button>
            <button
              onClick={() => setCostBasis("total")}
              className={`px-2 py-0.5 rounded ${
                costBasis === "total" ? "bg-white dark:bg-slate-700 font-semibold shadow-sm" : "text-[#64748B]"
              }`}
            >
              {language === "en" ? "Total" : "Tổng phí"}
            </button>
          </div>
        </div>
        <select
          value={maxCost}
          onChange={(e) => setMaxCost(e.target.value)}
          className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 text-sm"
        >
          <option value="">{language === "en" ? "No limit" : "Không giới hạn"}</option>
          <option value="3000000">{language === "en" ? "≤ 3,000,000 VND" : "≤ 3.000.000 đ"}</option>
          <option value="4000000">{language === "en" ? "≤ 4,000,000 VND" : "≤ 4.000.000 đ"}</option>
          <option value="5000000">{language === "en" ? "≤ 5,000,000 VND" : "≤ 5.000.000 đ"}</option>
          <option value="7000000">{language === "en" ? "≤ 7,000,000 VND" : "≤ 7.000.000 đ"}</option>
          <option value="10000000">{language === "en" ? "≤ 10,000,000 VND" : "≤ 10.000.000 đ"}</option>
        </select>
        {costBasis === "total" && (
          <p className="text-[11px] text-[#64748B] dark:text-slate-400 mt-1.5">
            {language === "en"
              ? "Filters by estimated monthly total (power, water, management, parking)."
              : "Lọc theo tổng chi phí tháng ước tính (điện, nước, quản lý, gửi xe)."}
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
          <span>{t.search.verifiedOnly}</span>
        </label>
        <label className="flex items-center gap-2 text-sm cursor-pointer">
          <input
            type="checkbox"
            checked={includeUnconfirmed}
            onChange={(e) => setIncludeUnconfirmed(e.target.checked)}
            className="rounded accent-[#00A982]"
          />
          <span>
            {language === "en"
              ? "Include unconfirmed (>7 days)"
              : "Hiện cả tin quá 7 ngày chưa xác nhận"}
          </span>
        </label>
      </div>

      <div className="pt-2 border-t border-[#E2E8F0] dark:border-slate-800">
        <p className="text-xs font-semibold text-[#102A43] dark:text-white mb-2.5">
          {language === "en" ? "Amenities" : "Tiện nghi"}
        </p>
        <div className="grid grid-cols-1 gap-2">
          {["air_conditioner", "balcony", "window", "mezzanine", "kitchen", "pet_allowed", "elevator", "independent_access", "ev_charging"].map((key) => (
            <label key={key} className="flex items-center gap-2 text-sm cursor-pointer text-[#0F172A] dark:text-slate-200">
              <input
                type="checkbox"
                checked={selectedAmenities.includes(key)}
                onChange={() => toggleAmenity(key)}
                className="rounded accent-[#00A982]"
              />
              <span>{localizeAmenity(key, language)}</span>
            </label>
          ))}
        </div>
      </div>

      <button
        onClick={clearAll}
        className="w-full py-2 text-xs font-semibold text-[#64748B] hover:text-[#102A43] dark:hover:text-white border border-[#E2E8F0] dark:border-slate-700 rounded-xl"
      >
        {t.search.clearFilters}
      </button>
    </div>
  );

  return (
    <PublicLayout>
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8 lg:py-10">
        {/* Elevated Search & Sort Toolbar */}
        <div className="nestra-search-shadow bg-white dark:bg-[#0F1B2A] rounded-2xl border border-[#E2E8F0] dark:border-slate-800 p-3 flex flex-col lg:flex-row lg:items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#00A982] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.search.placeholder}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800/70 border border-[#E2E8F0] dark:border-slate-700 text-sm text-[#0F172A] dark:text-white placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#00A982]"
            />
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setShowFiltersMobile(true)}
              className="lg:hidden inline-flex items-center gap-1.5 px-3.5 min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium hover:border-[#00A982]"
            >
              <SlidersHorizontal className="w-4 h-4 text-[#00A982]" />
              {language === "en" ? "Filters" : "Bộ lọc"}
            </button>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label={t.search.sortLabel}
              className="px-3.5 min-h-[42px] rounded-xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00A982]"
            >
              <option value="relevant">{t.search.sortDefault}</option>
              <option value="confirmed">{t.search.sortConfirmed}</option>
              <option value="price_asc">{t.search.sortPriceAsc}</option>
              <option value="total_asc">{t.search.sortTotalAsc}</option>
              <option value="per_person_asc">{t.search.sortPerPersonAsc}</option>
              <option value="move_in_asc">{t.search.sortMoveInAsc}</option>
              <option value="price_desc">{t.search.sortPriceDesc}</option>
              <option value="area_desc">{language === "en" ? "Largest area" : "Diện tích lớn nhất"}</option>
            </select>
            <div className="hidden sm:flex items-center gap-1 p-1 bg-[#F1F5F9] dark:bg-slate-800 rounded-xl">
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                aria-label={language === "en" ? "Grid view" : "Xem dạng lưới"}
                className={`p-2 rounded-lg transition-all ${viewMode === "grid" ? "bg-white dark:bg-slate-700 text-[#102A43] dark:text-white shadow-sm" : "text-[#64748B] hover:text-[#102A43] dark:hover:text-white"}`}
              >
                <Grid3X3 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("list")}
                aria-label={language === "en" ? "List view" : "Xem dạng danh sách"}
                className={`p-2 rounded-lg transition-all ${viewMode === "list" ? "bg-white dark:bg-slate-700 text-[#102A43] dark:text-white shadow-sm" : "text-[#64748B] hover:text-[#102A43] dark:hover:text-white"}`}
              >
                <List className="w-4 h-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={() =>
                saveSearch(query || city || category || (language === "en" ? "Saved search" : "Tìm kiếm đã lưu"), window.location.search)
              }
              className="inline-flex items-center gap-1.5 px-3.5 min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-slate-700 text-xs font-semibold hover:border-[#00A982] transition-colors"
            >
              <BookmarkPlus className="w-4 h-4" />
              {language === "en" ? "Save search" : "Lưu lọc"}
            </button>
            <Link
              to="/tim-bang-ai"
              className="inline-flex items-center gap-1.5 px-4 min-h-[42px] rounded-xl bg-[#102A43] dark:bg-[#00A982] text-white dark:text-[#0B1622] text-xs font-semibold hover:bg-[#007F64] transition-colors"
            >
              <Sparkles className="w-4 h-4" />
              {t.search.openAI}
            </Link>
          </div>
        </div>

        {/* Main Split Layout */}
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <aside className="hidden lg:block lg:col-span-3 lg:sticky lg:top-20 p-5 rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-[#0F1B2A]">
            {filterPanel}
          </aside>

          <section className="lg:col-span-9 space-y-5">
            <HouseholdCostCalculator compact />
            <div className="flex items-center justify-between gap-4">
              <p className="text-sm text-[#64748B] dark:text-slate-400 tabular-nums">
                <strong className="text-[#102A43] dark:text-white font-mono">{filteredListings.length}</strong> {t.search.resultsSuffix}
                {maxCost && ` · ${language === "en" ? "max" : "tối đa"} ${formatVND(Number(maxCost), true, language)} (${costBasis === "total" ? (language === "en" ? "total" : "tổng phí") : (language === "en" ? "rent" : "giá thuê")})`}
              </p>
              <Link to="/ban-do" className="text-xs font-semibold text-[#007F64] dark:text-[#00A982] hover:underline">
                {t.search.openMap}
              </Link>
            </div>

            {filteredListings.length === 0 ? (
              <div className="py-20 px-6 text-center rounded-3xl border border-dashed border-[#CBD5E1] dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#0F1B2A]/50">
                <h2 className="text-lg font-semibold text-[#102A43] dark:text-white">
                  {t.search.emptyTitle}
                </h2>
                <p className="text-sm text-[#64748B] dark:text-slate-400 mt-2 max-w-md mx-auto">
                  {t.search.emptyDesc}
                </p>
                <div className="mt-6 flex justify-center gap-3">
                  <button
                    type="button"
                    onClick={clearAll}
                    className="px-5 py-2.5 rounded-xl bg-[#102A43] dark:bg-[#00A982] text-white dark:text-[#0B1622] text-sm font-semibold"
                  >
                    {t.search.clearFilters}
                  </button>
                  <Link
                    to="/tim-bang-ai"
                    className="px-5 py-2.5 rounded-xl border border-[#00A982] text-[#007F64] dark:text-[#00A982] text-sm font-semibold"
                  >
                    NESTRA AI
                  </Link>
                </div>
              </div>
            ) : (
              <>
                <div
                  className={
                    viewMode === "grid"
                      ? "grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5 animate-fade-in"
                      : "flex flex-col gap-4 animate-fade-in"
                  }
                >
                  {filteredListings.slice(0, visibleCount).map((l) => (
                    <ListingCard key={l.id} listing={l} variant={viewMode} />
                  ))}
                </div>
                {visibleCount < filteredListings.length && (
                  <div className="pt-4 flex flex-col items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                      className="px-6 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-[#0F1B2A] text-sm font-semibold text-[#102A43] dark:text-white hover:border-[#00A982] transition-all active:scale-[0.98]"
                    >
                      {language === "en"
                        ? `Show more (${Math.min(PAGE_SIZE, filteredListings.length - visibleCount)} remaining)`
                        : `Xem thêm (${filteredListings.length - visibleCount} phòng còn lại)`}
                    </button>
                    <p className="text-xs text-[#64748B] dark:text-slate-400 tabular-nums">
                      {language === "en"
                        ? `Showing ${Math.min(visibleCount, filteredListings.length)} / ${filteredListings.length}`
                        : `Đang hiển thị ${Math.min(visibleCount, filteredListings.length)} / ${filteredListings.length}`}
                    </p>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      </div>

      {/* Mobile Bottom Sheet Filter Drawer */}
      {showFiltersMobile && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex flex-col justify-end"
          role="dialog"
          aria-modal="true"
          aria-label={language === "en" ? "Search filters" : "Bộ lọc tìm kiếm"}
        >
          <div className="fixed inset-0 bg-black/50 backdrop-blur-[2px] animate-fade-in" onClick={() => setShowFiltersMobile(false)} />
          <div className="relative w-full max-h-[86dvh] rounded-t-3xl bg-white dark:bg-[#0F1B2A] border-t border-[#E2E8F0] dark:border-slate-800 flex flex-col overflow-hidden shadow-2xl animate-sheet-up">
            <div className="shrink-0 pt-2.5 pb-3 px-5 border-b border-[#E2E8F0] dark:border-slate-800">
              <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto mb-3" />
              <div className="flex items-center justify-between">
                <h2 className="font-semibold text-[#102A43] dark:text-white">
                  {language === "en" ? "Search filters" : "Bộ lọc tìm kiếm"}
                </h2>
                <button
                  type="button"
                  onClick={() => setShowFiltersMobile(false)}
                  aria-label={t.common.close}
                  className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-full text-[#64748B] hover:bg-[#F5F7FA] dark:hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-5">{filterPanel}</div>
            <div className="shrink-0 p-4 border-t border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-[#0F1B2A] pb-[calc(1rem+env(safe-area-inset-bottom))]">
              <button
                type="button"
                onClick={() => setShowFiltersMobile(false)}
                className="w-full min-h-[48px] rounded-xl bg-[#102A43] dark:bg-[#00A982] text-white dark:text-[#0B1622] text-sm font-semibold active:scale-[0.98] transition-transform"
              >
                {language === "en" ? `View ${filteredListings.length} results` : `Xem ${filteredListings.length} kết quả`}
              </button>
            </div>
          </div>
        </div>
      )}
    </PublicLayout>
  );
}

