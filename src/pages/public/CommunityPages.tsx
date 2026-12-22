import React, { useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { Heart, CheckCircle2, ShieldCheck, ArrowRight } from "lucide-react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from "recharts";
import { useApp } from "@/src/contexts/AppContext";
import { PublicLayout } from "@/src/components/layout/PublicLayout";
import { ListingCard } from "@/src/components/marketplace/ListingCard";
import { SafeImage } from "@/src/components/common/SafeImage";
import {
  AMENITY_LABELS,
  CITIES_MASTER,
  PROMOTION_SERVICES,
  PROPERTY_CATEGORIES,
  PROPERTY_IMAGES,
  SUBSCRIPTION_PLANS,
} from "@/src/data/seed/masterData";
import { formatDateVN, formatVND } from "@/src/utils/format";
import { MarketplaceQueryService } from "@/src/services/MarketplaceQueryService";
import {
  localizeAmenity,
  localizeCity,
  localizeGuide,
  localizePlan,
  localizePromoService,
  localizeRoommate,
  localizeService,
} from "@/src/i18n/contentLocalizer";

export function RoommatesPage() {
  const { state, language, toggleRoommateLike } = useApp();
  const isEn = language === "en";
  const [city, setCity] = useState("");
  const filtered = state.roommates.filter((r) => !city || r.city === city);

  return (
    <PublicLayout>
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl font-bold text-[#102A43] dark:text-white">
              {isEn
                ? "Find compatible roommates by lifestyle"
                : "Tìm người ở ghép phù hợp thói quen sống"}
            </h1>
            <p className="text-sm text-[#64748B] dark:text-slate-400 mt-1">
              {isEn
                ? "No sensitive-attribute scoring — matching is based purely on budget, area, and daily routine."
                : "Không chấm điểm bằng thuộc tính nhạy cảm — chỉ kết nối dựa trên ngân sách, khu vực và nhịp sinh hoạt."}
            </p>
          </div>
          <select
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
          >
            <option value="">{isEn ? "All cities" : "Tất cả khu vực"}</option>
            <option value="TP.HCM">{localizeCity("TP.HCM", language)}</option>
            <option value="Hà Nội">{localizeCity("Hà Nội", language)}</option>
          </select>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filtered.map((raw) => {
            const r = localizeRoommate(raw, language);
            return (
              <div key={r.id} className="p-6 rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-bold text-[#102A43] dark:text-white">{r.nickname}</h2>
                      <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                        {r.seekingType === "find_roommate"
                          ? isEn ? "Has a room · seeking roommate" : "Đã có phòng · tìm người ghép"
                          : isEn ? "Seeking a shared room" : "Đang tìm phòng ghép"}{" "}
                        · {r.city}
                      </p>
                    </div>
                    <p className="font-mono text-sm font-bold text-[#007F64] dark:text-emerald-400 tabular-nums">
                      ≤ {formatVND(r.budgetMax, true, language)}
                    </p>
                  </div>
                  <p className="text-sm text-[#334155] dark:text-slate-300 mt-3 leading-relaxed">{r.bio}</p>
                  <div className="mt-4 pt-3 border-t border-[#F1F5F9] dark:border-slate-800 text-xs text-[#64748B] dark:text-slate-400 space-y-1">
                    <p>
                      {isEn ? "Preferred areas:" : "Khu vực:"}{" "}
                      <strong className="text-[#0F172A] dark:text-white">{r.preferredAreas.join(", ")}</strong>
                    </p>
                    <p>
                      {isEn ? "Routine:" : "Nhịp sinh hoạt:"}{" "}
                      <strong className="text-[#0F172A] dark:text-white">
                        {r.schedule} · {r.cleanliness}
                      </strong>
                    </p>
                    <p>
                      {r.cooking ? (isEn ? "Cooks at home" : "Có nấu ăn") : isEn ? "Rarely cooks" : "Ít nấu ăn"} ·{" "}
                      {r.smoking ? (isEn ? "Smoker" : "Có hút thuốc") : isEn ? "Non-smoker" : "Không hút thuốc"} ·{" "}
                      {r.petFriendly ? (isEn ? "Pet friendly" : "Thân thiện thú cưng") : isEn ? "No pets" : "Không thú cưng"}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => toggleRoommateLike(r.id)}
                  className={`w-full py-2.5 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors ${
                    r.matched
                      ? "bg-[#E5F8F2] text-[#007F64] border border-[#00A982]"
                      : "bg-[#102A43] text-white hover:bg-[#007F64]"
                  }`}
                >
                  <Heart className={`w-4 h-4 ${r.matched ? "fill-current" : ""}`} />
                  {r.matched
                    ? isEn ? "Matched (Demo)" : "Đã tương hợp (Thử nghiệm)"
                    : isEn ? "Connect" : "Gửi kết nối"}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </PublicLayout>
  );
}

export function ServicesPage() {
  const { state, language, createServiceOrder, currentAccount } = useApp();
  const isEn = language === "en";
  const [selectedServiceId, setSelectedServiceId] = useState<string | null>(null);
  const [customerName, setCustomerName] = useState(currentAccount.name);
  const [scheduledDate, setScheduledDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 2);
    return d.toISOString().slice(0, 10);
  });

  return (
    <PublicLayout>
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10">
        <h1 className="text-2xl font-bold text-[#102A43] dark:text-white">
          {isEn ? "Resident Living Services" : "Dịch vụ sinh hoạt cho cư dân"}
        </h1>
        <p className="text-sm text-[#64748B] dark:text-slate-400 mt-1 mb-8">
          {isEn
            ? "Moving, AC cleaning, deep cleaning, Wi-Fi setup, and urgent repairs from verified demo partners."
            : "Chuyển nhà, vệ sinh máy lạnh, dọn phòng, lắp internet và sửa chữa điện nước từ đối tác thử nghiệm."}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {state.services.map((raw) => {
            const s = localizeService(raw, language);
            return (
              <div key={s.id} className="p-5 rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between text-xs text-[#64748B] dark:text-slate-400 mb-1.5">
                    <span>{s.category}</span>
                    {s.verified && (
                      <span className="inline-flex items-center gap-1 text-[#007F64] font-medium">
                        <ShieldCheck className="w-3.5 h-3.5" /> {isEn ? "Verified partner" : "Đối tác xác minh"}
                      </span>
                    )}
                  </div>
                  <h2 className="text-base font-bold text-[#102A43] dark:text-white">{s.title}</h2>
                  <p className="text-xs text-[#64748B] dark:text-slate-400 mt-1">
                    {s.providerName} · {s.areas.join(", ")}
                  </p>
                  <p className="text-sm text-[#334155] dark:text-slate-300 mt-2.5">{s.description}</p>
                </div>
                <div className="pt-3 border-t border-[#F1F5F9] dark:border-slate-800 flex items-center justify-between">
                  <p className="font-mono text-sm font-bold text-[#102A43] dark:text-white tabular-nums">
                    {isEn ? "From" : "Từ"} {formatVND(s.priceFrom, false, language)}/{s.priceUnit}
                  </p>
                  <button
                    onClick={() => setSelectedServiceId(s.id)}
                    className="px-3.5 py-2 rounded-xl bg-[#102A43] text-white text-xs font-semibold hover:bg-[#007F64]"
                  >
                    {isEn ? "Book now" : "Đặt dịch vụ"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {selectedServiceId && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
            <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 border border-[#E2E8F0] dark:border-slate-700 space-y-4">
              <h2 className="text-lg font-bold text-[#102A43] dark:text-white">
                {isEn ? "Book living service" : "Đặt dịch vụ sinh hoạt"}
              </h2>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder={isEn ? "Your name" : "Tên người đặt"}
                className="w-full px-3 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
              <input
                type="date"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
              <div className="flex justify-end gap-2">
                <button onClick={() => setSelectedServiceId(null)} className="px-4 py-2 rounded-xl border text-sm">
                  {isEn ? "Cancel" : "Hủy"}
                </button>
                <button
                  onClick={() => {
                    createServiceOrder(selectedServiceId, customerName, scheduledDate);
                    setSelectedServiceId(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-[#00A982] text-white text-sm font-semibold"
                >
                  {isEn ? "Confirm booking" : "Xác nhận đặt"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </PublicLayout>
  );
}

export function MarketInsightsPage() {
  const { state, language } = useApp();
  const isEn = language === "en";
  const publicListings = MarketplaceQueryService.getPublicListings(state);

  const byCategory = PROPERTY_CATEGORIES.map((cat) => {
    const items = publicListings.filter((l) => l.category === cat.slug);
    if (items.length === 0) return null;
    const sorted = items.map((i) => i.baseRent).sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)];
    return { name: isEn ? cat.nameEn : cat.nameVi, median, count: items.length };
  }).filter((x): x is NonNullable<typeof x> => Boolean(x));

  const byCity = CITIES_MASTER.map((c) => {
    const items = publicListings.filter((l) => l.city === c.name);
    if (items.length === 0) return null;
    const avgPerM2 = Math.round(items.reduce((sum, i) => sum + i.baseRent / i.area, 0) / items.length);
    return { city: localizeCity(c.name, language), avgPerM2, count: items.length };
  }).filter((x): x is NonNullable<typeof x> => Boolean(x));

  return (
    <PublicLayout>
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 space-y-8">
        <div>
          <h1 className="text-2xl font-bold text-[#102A43] dark:text-white">
            {isEn ? "Market Rent Insights (Internal Demo Data)" : "Dữ liệu giá thuê thị trường (nội bộ thử nghiệm)"}
          </h1>
          <p className="text-sm text-[#64748B] dark:text-slate-400 mt-1">
            {isEn
              ? `Source: ${publicListings.length} active listings in the demo inventory. Values show median asking rent, separate from final transaction prices.`
              : `Nguồn: ${publicListings.length} tin đăng đang hoạt động trong kho dữ liệu mẫu. Giá hiển thị là giá đăng trung vị, tách biệt khỏi giá giao dịch thực tế.`}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="p-6 rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900">
            <h2 className="text-base font-semibold text-[#102A43] dark:text-white mb-4">
              {isEn ? "Median rent by property type" : "Giá thuê trung vị theo loại hình"}
            </h2>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byCategory}>
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis
                    tickFormatter={(v) => (isEn ? `${(v / 1_000_000).toFixed(1)}M` : `${(v / 1_000_000).toFixed(1)}tr`)}
                    tick={{ fontSize: 11 }}
                  />
                  <Tooltip formatter={(val) => [formatVND(Number(val), false, language), isEn ? "Median" : "Trung vị"]} />
                  <Bar dataKey="median" fill="#00A982" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="p-6 rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900">
            <h2 className="text-base font-semibold text-[#102A43] dark:text-white mb-4">
              {isEn ? "Average rent / sqm by city" : "Đơn giá trung bình / m² theo thành phố"}
            </h2>
            <div className="divide-y divide-[#E2E8F0] dark:divide-slate-800">
              {byCity.map((c) => (
                <div key={c.city} className="py-3.5 flex items-center justify-between text-sm">
                  <div>
                    <p className="font-semibold text-[#102A43] dark:text-white">{c.city}</p>
                    <p className="text-xs text-[#64748B]">
                      {isEn ? `Sample size: ${c.count} listing(s)` : `Kích thước mẫu: ${c.count} tin`}
                    </p>
                  </div>
                  <p className="font-mono font-bold text-[#007F64] dark:text-emerald-400 tabular-nums">
                    {formatVND(c.avgPerM2, false, language)}/{isEn ? "sqm" : "m²"}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}

export function GuidesPage() {
  const { state, language } = useApp();
  const isEn = language === "en";
  const { slug } = useParams();

  if (slug) {
    const raw = state.guides.find((g) => g.slug === slug) || state.guides[0];
    const article = localizeGuide(raw, language);
    return (
      <PublicLayout>
        <article className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-6">
          <Link to="/cam-nang" className="text-xs font-semibold text-[#007F64] hover:underline">
            {isEn ? "← Back to guides" : "← Quay lại cẩm nang"}
          </Link>
          <p className="text-xs text-[#64748B]">
            {article.category} · {formatDateVN(article.publishedAt)} · {article.readMinutes}{" "}
            {isEn ? "min read" : "phút đọc"}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#102A43] dark:text-white leading-tight">
            {article.title}
          </h1>
          <div className="aspect-[16/9] rounded-2xl overflow-hidden bg-[#F5F7FA]">
            <SafeImage src={article.image} alt={article.title} className="w-full h-full object-cover" />
          </div>
          <div className="space-y-4 text-base text-[#334155] dark:text-slate-300 leading-relaxed">
            {article.content.map((p, idx) => (
              <p key={idx}>{p}</p>
            ))}
          </div>
        </article>
      </PublicLayout>
    );
  }

  return (
    <PublicLayout>
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10">
        <h1 className="text-2xl font-bold text-[#102A43] dark:text-white mb-6">
          {isEn ? "Renting & Operations Guides" : "Cẩm nang thuê & vận hành nhà"}
        </h1>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {state.guides.map((raw) => {
            const g = localizeGuide(raw, language);
            return (
              <Link
                key={g.id}
                to={`/cam-nang/${g.slug}`}
                className="rounded-2xl overflow-hidden border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900"
              >
                <div className="aspect-[16/10] overflow-hidden">
                  <SafeImage src={g.image} alt={g.title} className="w-full h-full object-cover" />
                </div>
                <div className="p-4">
                  <p className="text-xs text-[#64748B] mb-1">
                    {g.category} · {g.readMinutes} {isEn ? "min read" : "phút đọc"}
                  </p>
                  <h2 className="font-semibold text-[#102A43] dark:text-white">{g.title}</h2>
                  <p className="text-xs text-[#64748B] mt-2 line-clamp-2">{g.excerpt}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </PublicLayout>
  );
}

export function PricingPage() {
  const { state, language, changeSubscriptionPlan, currentAccount } = useApp();
  const isEn = language === "en";
  const [audience, setAudience] = useState<"host" | "tenant">("host");
  const orgId = currentAccount.organizationId || "";
  const activePlan = (orgId && state.activePlanByOrg[orgId]) || "host-pro";

  const plans = SUBSCRIPTION_PLANS.filter((p) => p.audience === audience).map((p) =>
    localizePlan(p, language)
  );

  return (
    <PublicLayout>
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 space-y-10">
        <div className="text-center max-w-2xl mx-auto">
          <h1 className="text-3xl font-bold text-[#102A43] dark:text-white">
            {isEn ? "Transparent Subscription Pricing" : "Bảng giá phần mềm minh bạch"}
          </h1>
          <p className="text-sm text-[#64748B] dark:text-slate-400 mt-2">
            {isEn
              ? "Downgrading never deletes customer data. Paid promotions stay completely separate from verification scores."
              : "Hạ gói không bao giờ xóa dữ liệu khách hàng. Tin quảng bá trả phí tách biệt hoàn toàn khỏi điểm xác thực."}
          </p>
          <div className="mt-6 inline-flex p-1 bg-[#F5F7FA] dark:bg-slate-800 rounded-xl">
            <button
              onClick={() => setAudience("host")}
              className={`px-5 py-2 text-sm font-semibold rounded-lg ${audience === "host" ? "bg-white dark:bg-slate-700 shadow-sm text-[#102A43] dark:text-white" : "text-[#64748B]"}`}
            >
              {isEn ? "For Hosts" : "Gói Chủ nhà"}
            </button>
            <button
              onClick={() => setAudience("tenant")}
              className={`px-5 py-2 text-sm font-semibold rounded-lg ${audience === "tenant" ? "bg-white dark:bg-slate-700 shadow-sm text-[#102A43] dark:text-white" : "text-[#64748B]"}`}
            >
              {isEn ? "For Tenants" : "Gói Người thuê"}
            </button>
          </div>
        </div>

        <div className={`grid grid-cols-1 md:grid-cols-3 ${audience === "host" ? "lg:grid-cols-5" : ""} gap-4`}>
          {plans.map((p) => {
            const isCurrent = p.id === activePlan;
            return (
              <div
                key={p.id}
                className={`p-5 rounded-2xl border flex flex-col justify-between bg-white dark:bg-slate-900 ${
                  p.highlight ? "border-[#00A982] ring-1 ring-[#00A982]" : "border-[#E2E8F0] dark:border-slate-800"
                }`}
              >
                <div>
                  <h2 className="font-bold text-base text-[#102A43] dark:text-white">{p.name}</h2>
                  <p className="font-mono text-xl font-bold text-[#102A43] dark:text-white mt-3 tabular-nums">
                    {p.monthlyPrice === 0 ? (isEn ? "0 VND" : "0 đ") : formatVND(p.monthlyPrice, false, language)}
                    <span className="font-sans text-xs font-normal text-[#64748B]">
                      {" "}
                      /{isEn ? "mo" : "tháng"}
                    </span>
                  </p>
                  {p.roomLimit !== null && (
                    <p className="text-xs text-[#007F64] font-medium mt-1">
                      {isEn ? `Up to ${p.roomLimit} rooms` : `Tối đa ${p.roomLimit} phòng`}
                    </p>
                  )}
                  <ul className="mt-4 space-y-2 text-xs text-[#334155] dark:text-slate-300">
                    {p.features.map((f) => (
                      <li key={f} className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#00A982] mt-0.5 shrink-0" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <button
                  onClick={() => changeSubscriptionPlan(orgId, p.id)}
                  disabled={isCurrent}
                  className={`mt-6 w-full py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                    isCurrent
                      ? "bg-[#E5F8F2] text-[#007F64] cursor-default"
                      : "bg-[#102A43] text-white hover:bg-[#007F64]"
                  }`}
                >
                  {isCurrent
                    ? isEn ? "Current plan (Demo)" : "Đang sử dụng (Thử nghiệm)"
                    : isEn ? "Choose plan" : "Chọn gói này"}
                </button>
              </div>
            );
          })}
        </div>

        <div className="pt-8 border-t border-[#E2E8F0] dark:border-slate-800">
          <h2 className="text-lg font-bold text-[#102A43] dark:text-white mb-4">
            {isEn ? "Promotion & Content Production Services" : "Dịch vụ quảng bá & sản xuất nội dung"}
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {PROMOTION_SERVICES.map((raw) => {
              const ps = localizePromoService(raw, language);
              return (
                <div key={raw.name} className="p-4 rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900">
                  <p className="text-sm font-semibold text-[#102A43] dark:text-white">{ps.name}</p>
                  <p className="font-mono text-sm font-bold text-[#007F64] mt-1 tabular-nums">
                    {formatVND(ps.price, false, language)} / {ps.unit}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}

export function HostMiniSitePage() {
  const { slug } = useParams();
  const { state, language } = useApp();
  const isEn = language === "en";
  const org = state.organizations.find((o) => o.slug === slug) || state.organizations[0];
  const orgListings = MarketplaceQueryService.getPublicListings(state).filter((l) => l.organizationId === org.id);

  return (
    <PublicLayout>
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 space-y-8">
        <div className="rounded-3xl bg-[#102A43] text-white p-8 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div>
            <p className="text-xs font-semibold text-emerald-300 mb-1">
              {isEn ? `Host mini-site · /chu-nha/${org.slug}` : `Trang riêng chủ nhà · /chu-nha/${org.slug}`}
            </p>
            <h1 className="text-3xl font-bold">{org.name}</h1>
            <p className="text-sm text-white/80 mt-2 max-w-xl">{org.description}</p>
            <p className="text-xs text-white/70 mt-3">
              {localizeCity(org.city, language)} · {org.phonePublic} · {org.emailPublic}
            </p>
          </div>
          {org.verified && (
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/10 text-emerald-200 text-sm font-medium shrink-0">
              <ShieldCheck className="w-5 h-5" />
              {isEn ? "Verified host" : "Đơn vị đã xác thực mẫu"}
            </div>
          )}
        </div>

        <div>
          <h2 className="text-xl font-bold text-[#102A43] dark:text-white mb-5">
            {isEn ? `Available rooms (${orgListings.length})` : `Phòng đang cho thuê (${orgListings.length})`}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {orgListings.map((l) => (
              <ListingCard key={l.id} listing={l} />
            ))}
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}

export function CreateListingPage() {
  const { createListing, language } = useApp();
  const isEn = language === "en";
  const navigate = useNavigate();

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("studio");
  const [city, setCity] = useState("TP.HCM");
  const [ward, setWard] = useState("Phường 25");
  const [legacyArea, setLegacyArea] = useState("Bình Thạnh");
  const [baseRent, setBaseRent] = useState(4500000);
  const [depositAmount, setDepositAmount] = useState(4500000);
  const [area, setArea] = useState(28);
  const [maxOccupants, setMaxOccupants] = useState(2);
  const [elecPrice, setElecPrice] = useState(3800);
  const [waterUnknown, setWaterUnknown] = useState(false);
  const [amenities, setAmenities] = useState<string[]>(["air_conditioner", "window", "wifi", "independent_access"]);
  const [description, setDescription] = useState("");
  const [image, setImage] = useState(PROPERTY_IMAGES.studio);

  const toggleAmenity = (k: string) =>
    setAmenities((prev) => (prev.includes(k) ? prev.filter((x) => x !== k) : [...prev, k]));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const created = createListing({
      title: title.trim(),
      category,
      city,
      ward,
      legacyArea,
      baseRent,
      depositAmount,
      area,
      maxOccupants,
      amenities,
      description: description.trim(),
      image,
      elecPrice,
      waterPrice: waterUnknown ? null : 100000,
    });
    navigate(`/phong/${created.slug}`);
  };

  return (
    <PublicLayout>
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
        <h1 className="text-2xl font-bold text-[#102A43] dark:text-white mb-2">
          {isEn ? "Publish a New Rental Listing" : "Đăng tin cho thuê mới"}
        </h1>
        <p className="text-sm text-[#64748B] dark:text-slate-400 mb-8">
          {isEn
            ? "New listings automatically create a room record, appear on the marketplace, and enter the admin verification queue."
            : "Tin đăng mới sẽ tự động tạo phòng trong kho dữ liệu, hiển thị trên trang tìm thuê và chuyển vào hàng đợi xác thực của quản trị viên."}
        </p>

        <form onSubmit={handleSubmit} className="space-y-6 bg-white dark:bg-slate-900 p-6 sm:p-8 rounded-2xl border border-[#E2E8F0] dark:border-slate-800">
          <div className="space-y-4">
            <label className="block">
              <span className="text-xs font-semibold text-[#102A43] dark:text-white block mb-1">
                {isEn ? "Listing title" : "Tiêu đề tin đăng"}
              </span>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  isEn
                    ? "e.g. Bright window studio near UEH, 24/7 access"
                    : "Vd: Studio cửa sổ sáng gần UEH, giờ giấc tự do"
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block">
                <span className="text-xs font-semibold block mb-1">{isEn ? "Property type" : "Loại hình"}</span>
                <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full px-3 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm">
                  {PROPERTY_CATEGORIES.slice(0, 8).map((c) => (
                    <option key={c.slug} value={c.slug}>{isEn ? c.nameEn : c.nameVi}</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-semibold block mb-1">{isEn ? "City" : "Thành phố"}</span>
                <select value={city} onChange={(e) => setCity(e.target.value)} className="w-full px-3 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm">
                  {CITIES_MASTER.map((c) => (
                    <option key={c.name} value={c.name}>{localizeCity(c.name, language)}</option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block">
                <span className="text-xs font-semibold block mb-1">{isEn ? "Ward" : "Phường / Xã"}</span>
                <input value={ward} onChange={(e) => setWard(e.target.value)} required className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
              </label>
              <label className="block">
                <span className="text-xs font-semibold block mb-1">{isEn ? "District / Neighborhood" : "Khu vực quen thuộc"}</span>
                <input value={legacyArea} onChange={(e) => setLegacyArea(e.target.value)} required className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
              </label>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <label className="block">
                <span className="text-xs font-semibold block mb-1">{isEn ? "Rent (VND)" : "Giá thuê (đ)"}</span>
                <input type="number" min={500000} step={100000} value={baseRent} onChange={(e) => setBaseRent(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-mono tabular-nums" />
              </label>
              <label className="block">
                <span className="text-xs font-semibold block mb-1">{isEn ? "Deposit (VND)" : "Tiền cọc (đ)"}</span>
                <input type="number" min={0} step={100000} value={depositAmount} onChange={(e) => setDepositAmount(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-mono tabular-nums" />
              </label>
              <label className="block">
                <span className="text-xs font-semibold block mb-1">{isEn ? "Area (sqm)" : "Diện tích (m²)"}</span>
                <input type="number" min={8} value={area} onChange={(e) => setArea(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-mono tabular-nums" />
              </label>
              <label className="block">
                <span className="text-xs font-semibold block mb-1">{isEn ? "Max people" : "Số người"}</span>
                <input type="number" min={1} max={8} value={maxOccupants} onChange={(e) => setMaxOccupants(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-mono tabular-nums" />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <label className="block">
                <span className="text-xs font-semibold block mb-1">
                  {isEn ? "Electricity rate (VND/kWh)" : "Đơn giá điện (đ/kWh)"}
                </span>
                <input type="number" min={0} value={elecPrice} onChange={(e) => setElecPrice(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-mono" />
              </label>
              <label className="flex items-center gap-2 text-sm pt-5 cursor-pointer">
                <input type="checkbox" checked={waterUnknown} onChange={(e) => setWaterUnknown(e.target.checked)} className="accent-[#00A982]" />
                <span>
                  {isEn
                    ? "Water rate unconfirmed (flagged in cost calculator)"
                    : "Tiền nước chưa rõ (cảnh báo trong công cụ tính phí)"}
                </span>
              </label>
            </div>

            <div>
              <span className="text-xs font-semibold block mb-2">
                {isEn ? "Select sample cover photo" : "Chọn ảnh đại diện mẫu"}
              </span>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                {Object.values(PROPERTY_IMAGES).slice(0, 5).map((img) => (
                  <button
                    key={img}
                    type="button"
                    onClick={() => setImage(img)}
                    className={`aspect-[4/3] rounded-xl overflow-hidden border-2 ${image === img ? "border-[#00A982]" : "border-transparent opacity-70"}`}
                  >
                    <SafeImage src={img} alt={isEn ? "Sample photo" : "Chọn ảnh mẫu"} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="text-xs font-semibold block mb-2">{isEn ? "Amenities" : "Tiện nghi"}</span>
              <div className="flex flex-wrap gap-2">
                {Object.keys(AMENITY_LABELS).slice(0, 12).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => toggleAmenity(k)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
                      amenities.includes(k)
                        ? "bg-[#E5F8F2] border-[#00A982] text-[#007F64]"
                        : "border-[#E2E8F0] dark:border-slate-700 text-[#64748B]"
                    }`}
                  >
                    {localizeAmenity(k, language)}
                  </button>
                ))}
              </div>
            </div>

            <label className="block">
              <span className="text-xs font-semibold block mb-1">{isEn ? "Detailed description" : "Mô tả chi tiết"}</span>
              <textarea
                required
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={
                  isEn
                    ? "Honestly describe lighting, location, access hours, and ideal tenants..."
                    : "Mô tả trung thực ánh sáng, vị trí, giờ giấc, đối tượng phù hợp..."
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
            </label>
          </div>

          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-[#102A43] hover:bg-[#007F64] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
          >
            {isEn ? "Publish to Marketplace" : "Xuất bản tin lên trang tìm thuê"} <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>
    </PublicLayout>
  );
}
