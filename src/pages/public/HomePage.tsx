import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Search,
  MapPin,
  Sparkles,
  ArrowRight,
  ChevronDown,
  Play,
  ShieldCheck,
  Building2,
  Calculator,
  CheckCircle2,
} from "lucide-react";
import { useApp } from "@/src/contexts/AppContext";
import { PublicLayout } from "@/src/components/layout/PublicLayout";
import { ListingCard } from "@/src/components/marketplace/ListingCard";
import { SafeImage } from "@/src/components/common/SafeImage";
import { PROPERTY_CATEGORIES, PROPERTY_IMAGES, FAQS, CITIES_MASTER } from "@/src/data/seed/masterData";
import { hoursSince, formatVND } from "@/src/utils/format";
import { TRANSLATIONS } from "@/src/i18n/translations";
import { MarketplaceQueryService } from "@/src/services/MarketplaceQueryService";
import { FAQS_EN, localizeCity, localizeGuide, localizeUnit } from "@/src/i18n/contentLocalizer";

export function HomePage() {
  const { state, language } = useApp();
  const t = TRANSLATIONS[language];
  const navigate = useNavigate();

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [maxBudget, setMaxBudget] = useState("");
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  // Unified Marketplace Query Service (A02): exclude occupied/maintenance/inactive/unconfirmed
  const activeConfirmed = MarketplaceQueryService.getAvailableListings(state);
  const availableSoon = MarketplaceQueryService.getAvailableSoonListings(state);
  const publicVerifiedCount = MarketplaceQueryService.getVerifiedListings(state).length;

  const recentlyConfirmed = [...activeConfirmed, ...availableSoon]
    .filter((l) => hoursSince(l.lastConfirmedAt) <= 168)
    .sort((a, b) => new Date(b.lastConfirmedAt).getTime() - new Date(a.lastConfirmedAt).getTime())
    .slice(0, 6);

  const verifiedListings = activeConfirmed.filter((l) => l.isVerified).slice(0, 3);
  const totalRoomsCount = state.rooms.length;
  const availableRoomsCount = activeConfirmed.length;

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (category) params.set("cat", category);
    if (maxBudget) params.set("max", maxBudget);
    navigate(`/tim-kiem?${params.toString()}`);
  };

  const quickSuggestions =
    language === "en"
      ? [
          { label: "Near UEH under 4M", q: "UEH", max: "4000000" },
          { label: "Studio with balcony", q: "ban công", cat: "studio" },
          { label: "Pet friendly", q: "thú cưng" },
          { label: "Near Metro line", q: "Metro" },
          { label: "Mezzanine room", q: "gác lửng" },
        ]
      : [
          { label: "Phòng gần UEH dưới 4 triệu", q: "UEH", max: "4000000" },
          { label: "Studio có ban công", q: "ban công", cat: "studio" },
          { label: "Cho nuôi thú cưng", q: "thú cưng" },
          { label: "Gần tuyến Metro", q: "Metro" },
          { label: "Phòng có gác lửng", q: "gác lửng" },
        ];

  return (
    <PublicLayout>
      {/* 01. Hero Section — Single dominant sunlit architectural visual + unified search */}
      <section className="relative bg-white dark:bg-[#0B1622] pt-8 pb-14 lg:pt-12 lg:pb-20 border-b border-[#E2E8F0] dark:border-slate-800">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-semibold text-[#007F64] dark:text-emerald-400 mb-3">
                {language === "en" ? state.brandConfig.brandTaglineEn : state.brandConfig.brandTaglineVi} · {t.hero.eyebrowSuffix}
              </p>
              <h1 className="headline-balance text-[clamp(2.15rem,4vw,3.5rem)] font-bold tracking-tight text-[#102A43] dark:text-white leading-[1.12] mb-4">
                {t.hero.headline}
              </h1>
              <p className="text-base sm:text-lg text-[#64748B] dark:text-slate-400 leading-relaxed max-w-xl mb-7">
                {t.hero.subheadline}
              </p>

              {/* Unified Search Form */}
              <form
                onSubmit={handleSearch}
                className="bg-[#F5F7FA] dark:bg-slate-900 p-2 rounded-2xl border border-[#E2E8F0] dark:border-slate-700"
              >
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <div className="sm:col-span-5 relative">
                    <MapPin className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder={t.hero.locationPlaceholder}
                      className="w-full pl-9 pr-3 py-3 rounded-xl bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00A982]"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      aria-label={t.hero.categoryAria}
                      className="w-full px-3 py-3 rounded-xl bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00A982]"
                    >
                      <option value="">{t.hero.allCategories}</option>
                      {PROPERTY_CATEGORIES.slice(0, 8).map((c) => (
                        <option key={c.slug} value={c.slug}>
                          {language === "en" ? c.nameEn : c.nameVi}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-3">
                    <select
                      value={maxBudget}
                      onChange={(e) => setMaxBudget(e.target.value)}
                      aria-label={t.hero.maxBudgetAria}
                      className="w-full px-3 py-3 rounded-xl bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00A982]"
                    >
                      <option value="">{t.hero.anyBudget}</option>
                      <option value="3000000">{t.hero.upTo3m}</option>
                      <option value="4500000">{t.hero.upTo45m}</option>
                      <option value="6000000">{t.hero.upTo6m}</option>
                      <option value="10000000">{t.hero.upTo10m}</option>
                    </select>
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <button
                    type="submit"
                    className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#102A43] hover:bg-[#007F64] dark:bg-[#00A982] dark:text-[#0B1622] text-white text-sm font-semibold transition-colors whitespace-nowrap"
                  >
                    <Search className="w-4 h-4" />
                    {t.hero.searchBtn}
                  </button>
                  <Link
                    to="/tim-bang-ai"
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-sm font-medium text-[#007F64] dark:text-emerald-400 hover:border-[#00A982] transition-colors whitespace-nowrap"
                  >
                    <Sparkles className="w-4 h-4" />
                    {t.hero.aiSearchBtn}
                  </Link>
                  <Link
                    to="/ban-do"
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-medium text-[#64748B] dark:text-slate-300 hover:text-[#102A43] dark:hover:text-white transition-colors whitespace-nowrap"
                  >
                    {t.hero.mapSearchBtn}
                  </Link>
                </div>
              </form>

              {/* Quick Suggestion Buttons */}
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
                <span className="text-[#64748B] dark:text-slate-400">{t.hero.quickSuggest}</span>
                {quickSuggestions.map((s) => (
                  <button
                    key={s.label}
                    onClick={() => {
                      const p = new URLSearchParams();
                      if (s.q) p.set("q", s.q);
                      if (s.max) p.set("max", s.max);
                      if (s.cat) p.set("cat", s.cat);
                      navigate(`/tim-kiem?${p.toString()}`);
                    }}
                    className="text-[#102A43] dark:text-slate-300 hover:text-[#007F64] dark:hover:text-emerald-400 underline underline-offset-4 decoration-[#CBD5E1] hover:decoration-[#00A982] transition-colors"
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Right Dominant Architectural Photo */}
            <div className="lg:col-span-6 relative rounded-2xl overflow-hidden min-h-[280px] sm:min-h-[380px] bg-[#F5F7FA] dark:bg-slate-800">
              <SafeImage
                src={PROPERTY_IMAGES.hero}
                alt={t.hero.photoAlt}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 p-5 bg-gradient-to-t from-black/75 via-black/35 to-transparent text-white">
                <p className="text-xs font-medium text-white/85">{t.hero.photoEyebrow}</p>
                <p className="text-sm sm:text-base font-semibold mt-0.5 tabular-nums">
                  {language === "en"
                    ? `${availableRoomsCount} / ${totalRoomsCount} confirmed available rooms · ${state.buildings.length} sample buildings`
                    : `${availableRoomsCount} / ${totalRoomsCount} phòng đang trống đã xác nhận · ${state.buildings.length} tòa nhà mẫu`}
                </p>
              </div>
            </div>
          </div>

          {/* Grounded Proof Strip directly beneath Hero */}
          <div className="mt-10 pt-8 border-t border-[#E2E8F0] dark:border-slate-800 grid grid-cols-2 md:grid-cols-4 gap-6">
            <div>
              <p className="font-mono text-2xl font-bold text-[#102A43] dark:text-white tabular-nums">
                {activeConfirmed.length}
              </p>
              <p className="text-xs text-[#64748B] dark:text-slate-400 mt-1">
                {t.hero.proofConfirmed}
              </p>
            </div>
            <div>
              <p className="font-mono text-2xl font-bold text-[#007F64] dark:text-emerald-400 tabular-nums">
                {publicVerifiedCount}
              </p>
              <p className="text-xs text-[#64748B] dark:text-slate-400 mt-1">
                {t.hero.proofVerified}
              </p>
            </div>
            <div>
              <p className="font-mono text-2xl font-bold text-[#102A43] dark:text-white tabular-nums">
                {CITIES_MASTER.length}
              </p>
              <p className="text-xs text-[#64748B] dark:text-slate-400 mt-1">
                {t.hero.proofCities}
              </p>
            </div>
            <div>
              <p className="font-mono text-2xl font-bold text-[#102A43] dark:text-white tabular-nums">
                {language === "en" ? "0 VND" : "0 đ"}
              </p>
              <p className="text-xs text-[#64748B] dark:text-slate-400 mt-1">
                {t.hero.proofFreeViewing}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 02. Property Categories Strip */}
      <section className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-14">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-[#102A43] dark:text-white">
              {t.home.categoriesTitle}
            </h2>
            <p className="text-sm text-[#64748B] dark:text-slate-400 mt-1">
              {t.home.categoriesSubtitle}
            </p>
          </div>
          <Link to="/tim-kiem" className="text-sm font-semibold text-[#007F64] dark:text-emerald-400 hover:underline inline-flex items-center gap-1 whitespace-nowrap">
            {t.home.viewAll} <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {PROPERTY_CATEGORIES.slice(0, 10).map((cat) => (
            <Link
              key={cat.slug}
              to={`/tim-kiem?cat=${cat.slug}`}
              className="p-4 rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-[#00A982] transition-colors flex flex-col justify-between"
            >
              <span className="text-sm font-semibold text-[#102A43] dark:text-white">
                {language === "en" ? cat.nameEn : cat.nameVi}
              </span>
              <span className="text-xs text-[#64748B] dark:text-slate-400 mt-2">
                {localizeUnit(cat.rentUnit, language)}
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* 03. Recently Confirmed Available Rooms */}
      <section className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-16">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-[#102A43] dark:text-white">
              {t.home.recentTitle}
            </h2>
            <p className="text-sm text-[#64748B] dark:text-slate-400 mt-1">
              {t.home.recentSubtitle}
            </p>
          </div>
          <Link to="/tim-kiem?sort=confirmed" className="text-sm font-semibold text-[#007F64] dark:text-emerald-400 hover:underline inline-flex items-center gap-1 whitespace-nowrap">
            {t.home.openFilters} <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {recentlyConfirmed.map((listing) => (
            <ListingCard key={listing.id} listing={listing} />
          ))}
        </div>
      </section>

      {/* 04. Value Pillars & True Cost Callout (Asymmetric Split) */}
      <section className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-16">
        <div className="bg-[#F5F7FA] dark:bg-slate-900 rounded-3xl border border-[#E2E8F0] dark:border-slate-800 p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5">
            <p className="text-xs font-semibold text-[#007F64] dark:text-emerald-400 mb-2">
              {t.home.transparencyEyebrow}
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#102A43] dark:text-white leading-tight headline-balance">
              {t.home.transparencyTitle}
            </h2>
            <p className="text-sm sm:text-base text-[#64748B] dark:text-slate-400 mt-3 leading-relaxed">
              {t.home.transparencyDesc}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                to="/so-sanh"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#102A43] text-white dark:bg-[#00A982] dark:text-[#0B1622] text-sm font-semibold hover:bg-[#007F64] transition-colors"
              >
                <Calculator className="w-4 h-4" />
                {t.home.compareCostBtn} ({state.compareIds.length}/5)
              </Link>
              <Link
                to="/bang-gia-thue"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#CBD5E1] dark:border-slate-700 text-sm font-medium text-[#102A43] dark:text-slate-200 hover:border-[#00A982]"
              >
                {t.home.viewInsightsBtn}
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[
              { icon: ShieldCheck, title: t.home.pillar1Title, desc: t.home.pillar1Desc },
              { icon: CheckCircle2, title: t.home.pillar2Title, desc: t.home.pillar2Desc },
              { icon: Play, title: t.home.pillar3Title, desc: t.home.pillar3Desc },
            ].map((item) => (
              <div
                key={item.title}
                className="bg-white dark:bg-slate-800/70 rounded-2xl p-5 border border-[#E2E8F0] dark:border-slate-700"
              >
                <item.icon className="w-5 h-5 text-[#00A982] mb-3" />
                <h3 className="text-sm font-semibold text-[#102A43] dark:text-white mb-1.5">
                  {item.title}
                </h3>
                <p className="text-xs text-[#64748B] dark:text-slate-400 leading-relaxed">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 05. Landlord SaaS Introduction */}
      <section className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 aspect-[4/3] rounded-2xl overflow-hidden border border-[#E2E8F0] dark:border-slate-800">
            <SafeImage
              src={PROPERTY_IMAGES.building}
              alt={t.home.hostImgAlt}
              className="w-full h-full object-cover"
            />
          </div>
          <div className="lg:col-span-6 lg:pl-4">
            <p className="text-xs font-semibold text-[#007F64] dark:text-emerald-400 mb-2">
              {t.home.hostEyebrow}
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#102A43] dark:text-white leading-tight headline-balance">
              {t.home.hostTitle}
            </h2>
            <p className="text-sm sm:text-base text-[#64748B] dark:text-slate-400 mt-3 leading-relaxed">
              {t.home.hostDesc}
            </p>
            <ul className="mt-5 space-y-2.5 text-sm text-[#0F172A] dark:text-slate-200">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#00A982] mt-0.5 shrink-0" />
                <span>{t.home.hostBullet1}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#00A982] mt-0.5 shrink-0" />
                <span>{t.home.hostBullet2}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#00A982] mt-0.5 shrink-0" />
                <span>{t.home.hostBullet3}</span>
              </li>
            </ul>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                to="/host/dashboard"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#102A43] text-white dark:bg-[#00A982] dark:text-[#0B1622] text-sm font-semibold hover:bg-[#007F64] transition-colors"
              >
                <Building2 className="w-4 h-4" />
                {t.home.hostCta}
              </Link>
              <Link
                to="/bang-gia"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 text-sm font-medium text-[#102A43] dark:text-slate-200 hover:border-[#00A982]"
              >
                {t.home.hostPricingCta}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 06. Verified Spotlight & Featured Cities */}
      <section className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-16">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-[#102A43] dark:text-white">
              {t.home.verifiedTitle}
            </h2>
            <p className="text-sm text-[#64748B] dark:text-slate-400 mt-1">
              {t.home.verifiedSubtitle}
            </p>
          </div>
          <Link to="/tim-kiem?verified=1" className="text-sm font-semibold text-[#007F64] dark:text-emerald-400 hover:underline whitespace-nowrap">
            {t.home.viewVerified}
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {verifiedListings.map((listing) => (
            <ListingCard key={listing.id} listing={listing} />
          ))}
        </div>

        {/* Featured Cities */}
        <div className="mt-14 pt-10 border-t border-[#E2E8F0] dark:border-slate-800 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {CITIES_MASTER.map((city) => {
            const count = activeConfirmed.filter((l) => l.city === city.name).length;
            const minPrice = MarketplaceQueryService.getEffectiveListingPrice(state, { city: city.name });
            return (
              <Link
                key={city.name}
                to={`/tim-kiem?city=${encodeURIComponent(city.name)}`}
                className="p-4 rounded-xl border border-[#E2E8F0] dark:border-slate-800 hover:border-[#00A982] transition-colors bg-white dark:bg-slate-900"
              >
                <p className="font-semibold text-[#102A43] dark:text-white">{localizeCity(city.name, language)}</p>
                <p className="text-xs text-[#64748B] dark:text-slate-400 mt-1 tabular-nums">
                  {count > 0
                    ? `${count} ${t.home.cityListingsPrefix} · ${t.home.cityFromPrefix} ${formatVND(minPrice, true, language)}`
                    : t.home.cityReady}
                </p>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 07. Guides & FAQ */}
      <section className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-16">
        <div className="flex items-end justify-between gap-4 mb-6">
          <h2 className="text-xl sm:text-2xl font-bold text-[#102A43] dark:text-white">
            {t.home.guidesTitle}
          </h2>
          <Link to="/cam-nang" className="text-sm font-semibold text-[#007F64] dark:text-emerald-400 hover:underline whitespace-nowrap">
            {t.home.allArticles}
          </Link>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {state.guides.map((rawGuide) => {
            const g = localizeGuide(rawGuide, language);
            return (
              <Link
                key={g.id}
                to={`/cam-nang/${g.slug}`}
                className="group rounded-2xl overflow-hidden border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col"
              >
                <div className="aspect-[16/10] overflow-hidden bg-[#F5F7FA] dark:bg-slate-800">
                  <SafeImage src={g.image} alt={g.title} className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300" />
                </div>
                <div className="p-4 flex flex-col flex-1">
                  <p className="text-xs text-[#64748B] dark:text-slate-400 mb-1.5">
                    {g.category} · {g.readMinutes} {t.home.readMinutes}
                  </p>
                  <h3 className="text-base font-semibold text-[#0F172A] dark:text-white leading-snug group-hover:text-[#007F64]">
                    {g.title}
                  </h3>
                  <p className="text-xs text-[#64748B] dark:text-slate-400 mt-2 line-clamp-2">
                    {g.excerpt}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>

        {/* FAQ Accordion */}
        <div className="mt-16 max-w-3xl">
          <h2 className="text-xl sm:text-2xl font-bold text-[#102A43] dark:text-white mb-6">
            {t.home.faqTitle}
          </h2>
          <div className="divide-y divide-[#E2E8F0] dark:divide-slate-800 border-y border-[#E2E8F0] dark:border-slate-800">
            {(language === "en" ? FAQS_EN : FAQS).map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q}>
                  <button
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full py-4 flex items-center justify-between gap-4 text-left"
                  >
                    <span className="text-sm sm:text-base font-semibold text-[#0F172A] dark:text-white">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#64748B] shrink-0 transition-transform ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="pb-4 text-sm text-[#64748B] dark:text-slate-400 leading-relaxed">
                      {item.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
