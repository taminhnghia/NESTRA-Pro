import { Link } from "react-router-dom";
import { Trash2, ShieldCheck } from "lucide-react";
import { useApp } from "@/src/contexts/AppContext";
import { PublicLayout } from "@/src/components/layout/PublicLayout";
import { ListingCard } from "@/src/components/marketplace/ListingCard";
import { SafeImage } from "@/src/components/common/SafeImage";
import { formatVND, getStatusLabelVi } from "@/src/utils/format";
import { estimateWithHouseholdProfile } from "@/src/utils/calculator";
import { MarketplaceQueryService } from "@/src/services/MarketplaceQueryService";
import { useHousehold } from "@/src/contexts/HouseholdContext";
import { localizeListingTitle } from "@/src/i18n/contentLocalizer";

export function ComparePage() {
  const { state, language, toggleCompare } = useApp();
  const isEn = language === "en";
  const { profile } = useHousehold();
  const items = MarketplaceQueryService.getComparableListings(state, state.compareIds);

  return (
    <PublicLayout>
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-10">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold text-[#102A43] dark:text-white">
              {isEn ? `Compare properties (${items.length}/5)` : `So sánh bất động sản (${items.length}/5)`}
            </h1>
            <p className="text-sm text-[#64748B] dark:text-slate-400 mt-1">
              {isEn
                ? "Compare base rent, estimated true monthly cost, area, price per sqm, and lease terms."
                : "Đối chiếu giá thuê, tổng chi phí thực tế, diện tích, đơn giá m² và điều kiện thuê."}
            </p>
          </div>
          <Link
            to="/tim-kiem"
            className="px-4 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 text-sm font-medium hover:border-[#00A982]"
          >
            {isEn ? "Add rooms to compare" : "Thêm phòng để so sánh"}
          </Link>
        </div>

        {items.length === 0 ? (
          <div className="py-16 text-center rounded-2xl border border-dashed border-[#CBD5E1] dark:border-slate-700">
            <p className="text-[#64748B] dark:text-slate-400 mb-4">
              {isEn ? "No rooms selected for comparison yet." : "Bạn chưa chọn phòng nào vào bảng so sánh."}
            </p>
            <Link to="/tim-kiem" className="px-5 py-2.5 rounded-xl bg-[#102A43] text-white text-sm font-semibold">
              {isEn ? "Explore rooms" : "Khám phá phòng ngay"}
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900">
            <table className="w-full min-w-[680px] text-sm">
              <thead>
                <tr className="border-b border-[#E2E8F0] dark:border-slate-800">
                  <th className="text-left p-4 w-44 text-xs font-semibold text-[#64748B]">
                    {isEn ? "Criteria" : "Tiêu chí"}
                  </th>
                  {items.map((l) => {
                    const title = localizeListingTitle(l, language);
                    return (
                      <th key={l.id} className="p-4 text-left align-top">
                        <div className="aspect-[16/10] rounded-xl overflow-hidden mb-2 bg-[#F5F7FA]">
                          <SafeImage src={l.images[0]} alt={title} className="w-full h-full object-cover" />
                        </div>
                        <Link to={`/phong/${l.slug}`} className="font-semibold text-[#102A43] dark:text-white line-clamp-2 hover:text-[#007F64]">
                          {title}
                        </Link>
                        <button
                          onClick={() => toggleCompare(l.id)}
                          className="mt-2 inline-flex items-center gap-1 text-xs text-rose-600 hover:underline"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> {isEn ? "Remove" : "Gỡ bỏ"}
                        </button>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-slate-800">
                <tr>
                  <td className="p-4 font-medium text-[#64748B]">{isEn ? "Base rent" : "Giá thuê cơ bản"}</td>
                  {items.map((l) => (
                    <td key={l.id} className="p-4 font-mono font-bold text-[#102A43] dark:text-white tabular-nums">
                      {formatVND(l.baseRent, false, language)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-4 font-medium text-[#64748B]">
                    {isEn ? "Est. monthly total" : "Tổng chi phí dự kiến / tháng"}
                  </td>
                  {items.map((l) => {
                    const est = estimateWithHouseholdProfile(l, profile);
                    return (
                      <td key={l.id} className="p-4 font-mono font-semibold text-[#007F64] dark:text-emerald-400 tabular-nums">
                        {formatVND(est.monthlyEstimatedCost, false, language)}
                        {est.unknownItems.length > 0 && (
                          <span className="block font-sans text-[11px] text-amber-600">
                            {isEn ? "Contains unknown fees" : "Có phí chưa rõ"}
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <td className="p-4 font-medium text-[#64748B]">{isEn ? "Deposit" : "Tiền cọc"}</td>
                  {items.map((l) => (
                    <td key={l.id} className="p-4 font-mono tabular-nums">
                      {formatVND(l.depositAmount, false, language)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-4 font-medium text-[#64748B]">
                    {isEn ? "Area / Price per sqm" : "Diện tích / Đơn giá m²"}
                  </td>
                  {items.map((l) => (
                    <td key={l.id} className="p-4 font-mono tabular-nums">
                      {l.area} {isEn ? "sqm" : "m²"} ({formatVND(Math.round(l.baseRent / l.area), false, language)}/{isEn ? "sqm" : "m²"})
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-4 font-medium text-[#64748B]">
                    {isEn ? "Status & verification" : "Trạng thái & xác thực"}
                  </td>
                  {items.map((l) => (
                    <td key={l.id} className="p-4 text-xs">
                      <span className="font-semibold block">{getStatusLabelVi(l.status, language)}</span>
                      {l.isVerified ? (
                        <span className="inline-flex items-center gap-1 text-[#007F64] mt-1">
                          <ShieldCheck className="w-3.5 h-3.5" /> {isEn ? "Verified" : "Đã xác thực"}
                        </span>
                      ) : (
                        <span className="text-[#64748B] mt-1 block">{isEn ? "Not verified" : "Chưa xác thực"}</span>
                      )}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-4 font-medium text-[#64748B]">{isEn ? "Pet friendly" : "Cho nuôi thú cưng"}</td>
                  {items.map((l) => (
                    <td key={l.id} className="p-4">
                      {l.amenities.includes("pet_allowed")
                        ? isEn ? "Yes" : "Có"
                        : isEn ? "Not specified" : "Không nêu"}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>
    </PublicLayout>
  );
}

export function FavoritesPage() {
  const { state, language } = useApp();
  const isEn = language === "en";
  const favListings = MarketplaceQueryService.getComparableListings(state, state.favorites);

  return (
    <PublicLayout>
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-10 space-y-10">
        <div>
          <h1 className="text-2xl font-bold text-[#102A43] dark:text-white">
            {isEn ? `Saved rooms (${favListings.length})` : `Danh sách đã lưu (${favListings.length})`}
          </h1>
          <p className="text-sm text-[#64748B] dark:text-slate-400 mt-1">
            {isEn
              ? "Track rent changes and live room availability right on your device."
              : "Theo dõi thay đổi giá thuê và trạng thái phòng trống ngay trên thiết bị của bạn."}
          </p>
        </div>

        {favListings.length === 0 ? (
          <div className="py-14 text-center rounded-2xl border border-dashed border-[#CBD5E1] dark:border-slate-700">
            <p className="text-[#64748B] mb-4">{isEn ? "No saved rooms yet." : "Chưa có phòng nào được lưu."}</p>
            <Link to="/tim-kiem" className="px-5 py-2.5 rounded-xl bg-[#102A43] text-white text-sm font-semibold">
              {isEn ? "Find rooms" : "Tìm phòng phù hợp"}
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {favListings.map((l) => (
              <ListingCard key={l.id} listing={l} />
            ))}
          </div>
        )}

        {state.savedSearches.length > 0 && (
          <div className="pt-8 border-t border-[#E2E8F0] dark:border-slate-800">
            <h2 className="text-lg font-bold text-[#102A43] dark:text-white mb-4">
              {isEn ? "Saved search filters" : "Bộ lọc tìm kiếm đã lưu"}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {state.savedSearches.map((ss) => (
                <Link
                  key={ss.id}
                  to={`/tim-kiem${ss.query.startsWith("?") ? ss.query : `?q=${encodeURIComponent(ss.query)}`}`}
                  className="p-4 rounded-xl border border-[#E2E8F0] dark:border-slate-800 hover:border-[#00A982]"
                >
                  <p className="font-semibold text-sm text-[#102A43] dark:text-white">{ss.label}</p>
                  <p className="text-xs text-[#64748B] mt-1">{ss.createdAt}</p>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </PublicLayout>
  );
}
