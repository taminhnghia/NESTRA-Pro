import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Search,
  MapPin,
  Sparkles,
  ArrowRight,
  ArrowUpRight,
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
import { Reveal } from "@/src/components/common/Motion";
import { PROPERTY_CATEGORIES, PROPERTY_IMAGES, FAQS, CITIES_MASTER } from "@/src/data/seed/masterData";
import { hoursSince, formatVND } from "@/src/utils/format";
import { TRANSLATIONS } from "@/src/i18n/translations";
import { MarketplaceQueryService } from "@/src/services/MarketplaceQueryService";
import { FAQS_EN, localizeCity, localizeGuide, localizeUnit } from "@/src/i18n/contentLocalizer";

export function HomePage() {
  const { state, language } = useApp();
  const t = TRANSLATIONS[language];
  const isEn = language === "en";
  const navigate = useNavigate();

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [maxBudget, setMaxBudget] = useState("");
  const [openFaq, setOpenFaq] = useState<number | null>(0);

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

  const quickSuggestions = isEn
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

  const hostFeatures = [
    { index: "01", text: t.home.hostBullet1 },
    { index: "02", text: t.home.hostBullet2 },
    { index: "03", text: t.home.hostBullet3 },
  ];

  return (
    <PublicLayout>
      {/* 01. Flagship Architectural Hero */}
      <section className="relative overflow-hidden bg-white dark:bg-[#0B1622] border-b border-[#E2E8F0] dark:border-slate-800/90">
        {/* Subtle blueprint grid canvas masked gently toward edges */}
        <div
          aria-hidden="true"
          className="absolute inset-0 nestra-grid-canvas [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)] pointer-events-none"
        />

        <div className="relative max-w-[1360px] mx-auto px-4 sm:px-6 pt-10 pb-14 lg:pt-16 lg:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            {/* Left Editorial Proposition & Search Console */}
            <div className="lg:col-span-6 flex flex-col justify-center animate-fade-up">
              <p className="text-xs font-semibold tracking-wide text-[#007F64] dark:text-[#00A982] mb-4">
                {isEn ? state.brandConfig.brandTaglineEn : state.brandConfig.brandTaglineVi}
                <span className="mx-2 text-[#CBD5E1] dark:text-slate-600" aria-hidden="true">·</span>
                <span className="text-[#64748B] dark:text-slate-400 font-medium">{t.hero.eyebrowSuffix}</span>
              </p>

              <h1 className="headline-balance text-[clamp(2.3rem,4.3vw,3.75rem)] font-bold tracking-[-0.03em] text-[#102A43] dark:text-white leading-[1.08] mb-5">
                {t.hero.headline}
              </h1>

              <p className="text-base sm:text-[17px] text-[#475569] dark:text-slate-400 leading-relaxed max-w-[54ch] mb-8">
                {t.hero.subheadline}
              </p>

              {/* Floating Unified Search Console */}
              <form
                onSubmit={handleSearch}
                className="nestra-search-shadow bg-white dark:bg-[#0F1B2A] p-2.5 rounded-2xl border border-[#E2E8F0] dark:border-slate-700/80"
              >
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5 sm:gap-0 sm:divide-x divide-[#E2E8F0] dark:divide-slate-800">
                  <div className="sm:col-span-5 relative">
                    <MapPin className="w-4 h-4 text-[#00A982] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder={t.hero.locationPlaceholder}
                      className="w-full pl-10 pr-3 py-3 rounded-xl sm:rounded-r-none bg-[#F8FAFC] sm:bg-transparent dark:bg-slate-800/50 sm:dark:bg-transparent text-sm text-[#0F172A] dark:text-white placeholder:text-[#94A3B8] focus:outline-none focus:bg-[#F8FAFC] dark:focus:bg-slate-800/60 transition-colors"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      aria-label={t.hero.categoryAria}
                      className="w-full px-3.5 py-3 rounded-xl sm:rounded-none bg-[#F8FAFC] sm:bg-transparent dark:bg-slate-800/50 sm:dark:bg-transparent text-sm text-[#0F172A] dark:text-white focus:outline-none focus:bg-[#F8FAFC] dark:focus:bg-slate-800/60 transition-colors"
                    >
                      <option value="">{t.hero.allCategories}</option>
                      {PROPERTY_CATEGORIES.slice(0, 8).map((c) => (
                        <option key={c.slug} value={c.slug}>
                          {isEn ? c.nameEn : c.nameVi}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-3">
                    <select
                      value={maxBudget}
                      onChange={(e) => setMaxBudget(e.target.value)}
                      aria-label={t.hero.maxBudgetAria}
                      className="w-full px-3.5 py-3 rounded-xl sm:rounded-l-none bg-[#F8FAFC] sm:bg-transparent dark:bg-slate-800/50 sm:dark:bg-transparent text-sm text-[#0F172A] dark:text-white focus:outline-none focus:bg-[#F8FAFC] dark:focus:bg-slate-800/60 transition-colors"
                    >
                      <option value="">{t.hero.anyBudget}</option>
                      <option value="3000000">{t.hero.upTo3m}</option>
                      <option value="4500000">{t.hero.upTo45m}</option>
                      <option value="6000000">{t.hero.upTo6m}</option>
                      <option value="10000000">{t.hero.upTo10m}</option>
                    </select>
                  </div>
                </div>

                <div className="mt-2.5 pt-2.5 border-t border-[#F1F5F9] dark:border-slate-800 flex flex-wrap items-center gap-2">
                  <button
                    type="submit"
                    className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-[#102A43] hover:bg-[#007F64] dark:bg-[#00A982] dark:text-[#0B1622] dark:hover:bg-emerald-400 text-white text-sm font-semibold transition-all duration-150 active:scale-[0.98] whitespace-nowrap min-h-[44px]"
                  >
                    <Search className="w-4 h-4" />
                    {t.hero.searchBtn}
                  </button>
                  <Link
                    to="/tim-bang-ai"
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#E5F8F2]/80 dark:bg-emerald-950/50 text-sm font-semibold text-[#007F64] dark:text-[#00A982] hover:bg-[#E5F8F2] dark:hover:bg-emerald-950/80 transition-colors whitespace-nowrap min-h-[44px]"
                  >
                    <Sparkles className="w-4 h-4" />
                    {t.hero.aiSearchBtn}
                  </Link>
                  <Link
                    to="/ban-do"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-sm font-medium text-[#64748B] dark:text-slate-300 hover:text-[#102A43] dark:hover:text-white transition-colors whitespace-nowrap min-h-[44px]"
                  >
                    {t.hero.mapSearchBtn}
                  </Link>
                </div>
              </form>

              {/* Editorial Quick Search Suggestions */}
              <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
                <span className="text-[#64748B] dark:text-slate-400 font-medium">{t.hero.quickSuggest}</span>
                {quickSuggestions.map((s) => (
                  <button
                    key={s.label}
                    type="button"
                    onClick={() => {
                      const p = new URLSearchParams();
                      if (s.q) p.set("q", s.q);
                      if (s.max) p.set("max", s.max);
                      if (s.cat) p.set("cat", s.cat);
                      navigate(`/tim-kiem?${p.toString()}`);
                    }}
                    className="text-[#102A43] dark:text-slate-300 hover:text-[#007F64] dark:hover:text-[#00A982] underline underline-offset-4 decoration-[#CBD5E1] dark:decoration-slate-700 hover:decoration-[#00A982] transition-colors"
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Right Framed Architectural Showcase Plate */}
            <div className="lg:col-span-6 relative rounded-[28px] overflow-hidden min-h-[300px] sm:min-h-[420px] bg-[#F1F5F9] dark:bg-slate-800 ring-1 ring-inset ring-black/5 dark:ring-white/10 group">
              <SafeImage
                src={PROPERTY_IMAGES.hero}
                alt={t.hero.photoAlt}
                priority
                className="w-full h-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#102A43]/85 via-[#102A43]/20 to-transparent pointer-events-none" />
              <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8 text-white flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-emerald-300 mb-1">{t.hero.photoEyebrow}</p>
                  <p className="text-base sm:text-lg font-semibold leading-snug tabular-nums">
                    {isEn
                      ? `${availableRoomsCount} / ${totalRoomsCount} confirmed available rooms`
                      : `${availableRoomsCount} / ${totalRoomsCount} phòng trống đã xác nhận`}
                  </p>
                  <p className="text-xs text-white/75 mt-1 tabular-nums">
                    {isEn
                      ? `${state.buildings.length} curated sample buildings across ${CITIES_MASTER.length} cities`
                      : `${state.buildings.length} tòa nhà mẫu tại ${CITIES_MASTER.length} thành phố`}
                  </p>
                </div>
                <Link
                  to="/tim-kiem?sort=confirmed"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white text-[#102A43] text-xs font-semibold hover:bg-[#E5F8F2] transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
                >
                  {isEn ? "Explore now" : "Khám phá ngay"}
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>

          {/* Grounded Editorial Proof Strip */}
          <div className="mt-12 pt-9 border-t border-[#E2E8F0] dark:border-slate-800 grid grid-cols-2 md:grid-cols-4 gap-y-6 md:gap-y-0 md:divide-x divide-[#E2E8F0] dark:divide-slate-800">
            <div className="md:pr-8">
              <p className="font-mono text-3xl font-bold text-[#102A43] dark:text-white tabular-nums tracking-tight">
                {activeConfirmed.length}
              </p>
              <p className="text-xs text-[#64748B] dark:text-slate-400 mt-1.5 leading-relaxed">
                {t.hero.proofConfirmed}
              </p>
            </div>
            <div className="md:px-8">
              <p className="font-mono text-3xl font-bold text-[#007F64] dark:text-[#00A982] tabular-nums tracking-tight">
                {publicVerifiedCount}
              </p>
              <p className="text-xs text-[#64748B] dark:text-slate-400 mt-1.5 leading-relaxed">
                {t.hero.proofVerified}
              </p>
            </div>
            <div className="md:px-8">
              <p className="font-mono text-3xl font-bold text-[#102A43] dark:text-white tabular-nums tracking-tight">
                {CITIES_MASTER.length}
              </p>
              <p className="text-xs text-[#64748B] dark:text-slate-400 mt-1.5 leading-relaxed">
                {t.hero.proofCities}
              </p>
            </div>
            <div className="md:pl-8">
              <p className="font-mono text-3xl font-bold text-[#102A43] dark:text-white tabular-nums tracking-tight">
                {isEn ? "0 VND" : "0 đ"}
              </p>
              <p className="text-xs text-[#64748B] dark:text-slate-400 mt-1.5 leading-relaxed">
                {t.hero.proofFreeViewing}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 02. Numbered Property Categories Gallery */}
      <Reveal>
      <section className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-16 lg:pt-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-semibold text-[#007F64] dark:text-[#00A982] mb-1.5">
              {isEn ? "Curated Spaces" : "Không gian chọn lọc"}
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#102A43] dark:text-white headline-balance">
              {t.home.categoriesTitle}
            </h2>
            <p className="text-sm text-[#64748B] dark:text-slate-400 mt-1.5">
              {t.home.categoriesSubtitle}
            </p>
          </div>
          <Link
            to="/tim-kiem"
            className="text-sm font-semibold text-[#102A43] dark:text-slate-200 hover:text-[#007F64] dark:hover:text-[#00A982] inline-flex items-center gap-1.5 whitespace-nowrap group transition-colors"
          >
            {t.home.viewAll}
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
          {PROPERTY_CATEGORIES.slice(0, 10).map((cat, idx) => (
            <Link
              key={cat.slug}
              to={`/tim-kiem?cat=${cat.slug}`}
              className="group nestra-card-lift p-5 rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-[#0F1B2A] hover:border-[#00A982]/60 flex flex-col justify-between min-h-[112px]"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="font-mono text-[11px] font-medium text-[#94A3B8] tabular-nums">
                  {String(idx + 1).padStart(2, "0")}
                </span>
                <ArrowUpRight className="w-4 h-4 text-[#CBD5E1] dark:text-slate-600 group-hover:text-[#00A982] transition-all duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </div>
              <div className="mt-4">
                <p className="text-sm font-semibold text-[#102A43] dark:text-white group-hover:text-[#007F64] dark:group-hover:text-[#00A982] transition-colors">
                  {isEn ? cat.nameEn : cat.nameVi}
                </p>
                <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                  {localizeUnit(cat.rentUnit, language)}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>
      </Reveal>

      {/* 03. Recently Confirmed Available Rooms */}
      <Reveal delayMs={40}>
      <section className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-16 lg:pt-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-semibold text-[#007F64] dark:text-[#00A982] mb-1.5">
              {isEn ? "Fresh Availability" : "Cập nhật gần đây"}
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#102A43] dark:text-white headline-balance">
              {t.home.recentTitle}
            </h2>
            <p className="text-sm text-[#64748B] dark:text-slate-400 mt-1.5">
              {t.home.recentSubtitle}
            </p>
          </div>
          <Link
            to="/tim-kiem?sort=confirmed"
            className="text-sm font-semibold text-[#102A43] dark:text-slate-200 hover:text-[#007F64] dark:hover:text-[#00A982] inline-flex items-center gap-1.5 whitespace-nowrap group transition-colors"
          >
            {t.home.openFilters}
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {recentlyConfirmed.map((listing) => (
            <ListingCard key={listing.id} listing={listing} />
          ))}
        </div>
      </section>
      </Reveal>

      {/* 04. Signature Deep Navy Architectural Band — True Cost Transparency */}
      <Reveal>
      <section className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-16 lg:pt-24">
        <div className="relative overflow-hidden bg-[#102A43] dark:bg-[#0F1B2A] rounded-[32px] border border-[#1E3A5F] dark:border-slate-800 p-7 sm:p-10 lg:p-14 text-white">
          <div
            aria-hidden="true"
            className="absolute inset-0 opacity-[0.06] bg-[linear-gradient(to_right,#fff_1px,transparent_1px),linear-gradient(to_bottom,#fff_1px,transparent_1px)] bg-[size:48px_48px] pointer-events-none"
          />
          <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-5">
              <p className="text-xs font-semibold text-emerald-300 mb-3 tracking-wide">
                {t.home.transparencyEyebrow}
              </p>
              <h2 className="text-2xl sm:text-4xl font-bold tracking-[-0.025em] leading-[1.14] headline-balance">
                {t.home.transparencyTitle}
              </h2>
              <p className="text-sm sm:text-base text-slate-300 mt-4 leading-relaxed max-w-[46ch]">
                {t.home.transparencyDesc}
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link
                  to="/so-sanh"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#00A982] hover:bg-emerald-400 text-[#0B1622] text-sm font-semibold transition-all active:scale-[0.98]"
                >
                  <Calculator className="w-4 h-4" />
                  {t.home.compareCostBtn} ({state.compareIds.length}/5)
                </Link>
                <Link
                  to="/bang-gia-thue"
                  className="inline-flex items-center gap-1.5 px-5 py-3 rounded-xl border border-white/20 text-sm font-medium text-white hover:bg-white/10 transition-colors"
                >
                  {t.home.viewInsightsBtn}
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[
                { icon: ShieldCheck, num: "01", title: t.home.pillar1Title, desc: t.home.pillar1Desc },
                { icon: CheckCircle2, num: "02", title: t.home.pillar2Title, desc: t.home.pillar2Desc },
                { icon: Play, num: "03", title: t.home.pillar3Title, desc: t.home.pillar3Desc },
              ].map((item) => (
                <div
                  key={item.title}
                  className="rounded-2xl p-6 bg-white/[0.06] border border-white/10 hover:border-[#00A982]/60 transition-colors flex flex-col"
                >
                  <div className="flex items-center justify-between mb-5">
                    <item.icon className="w-5 h-5 text-[#00A982]" />
                    <span className="font-mono text-[11px] text-white/45 tabular-nums">{item.num}</span>
                  </div>
                  <h3 className="text-[15px] font-semibold text-white mb-2 leading-snug">
                    {item.title}
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
      </Reveal>

      {/* 05. Landlord SaaS Operating System Showcase */}
      <Reveal>
      <section className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-16 lg:pt-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          <div className="lg:col-span-6 aspect-[4/3] rounded-[28px] overflow-hidden border border-[#E2E8F0] dark:border-slate-800 bg-[#F1F5F9] dark:bg-slate-800 group">
            <SafeImage
              src={PROPERTY_IMAGES.building}
              alt={t.home.hostImgAlt}
              className="w-full h-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]"
            />
          </div>

          <div className="lg:col-span-6">
            <p className="text-xs font-semibold text-[#007F64] dark:text-[#00A982] mb-2.5 tracking-wide">
              {t.home.hostEyebrow}
            </p>
            <h2 className="text-2xl sm:text-4xl font-bold tracking-[-0.025em] text-[#102A43] dark:text-white leading-[1.15] headline-balance">
              {t.home.hostTitle}
            </h2>
            <p className="text-sm sm:text-base text-[#475569] dark:text-slate-400 mt-4 leading-relaxed max-w-[52ch]">
              {t.home.hostDesc}
            </p>

            <div className="mt-7 divide-y divide-[#E2E8F0] dark:divide-slate-800 border-y border-[#E2E8F0] dark:border-slate-800">
              {hostFeatures.map((feat) => (
                <div key={feat.index} className="py-4 flex items-start gap-4">
                  <span className="font-mono text-xs font-semibold text-[#007F64] dark:text-[#00A982] tabular-nums pt-0.5 shrink-0">
                    {feat.index}.
                  </span>
                  <p className="text-sm text-[#0F172A] dark:text-slate-200 leading-relaxed">
                    {feat.text}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                to="/host/dashboard"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#102A43] hover:bg-[#007F64] dark:bg-[#00A982] dark:text-[#0B1622] dark:hover:bg-emerald-400 text-white text-sm font-semibold transition-all active:scale-[0.98]"
              >
                <Building2 className="w-4 h-4" />
                {t.home.hostCta}
              </Link>
              <Link
                to="/bang-gia"
                className="inline-flex items-center gap-1.5 px-5 py-3 rounded-xl border border-[#E2E8F0] dark:border-slate-700 text-sm font-medium text-[#102A43] dark:text-slate-200 hover:border-[#00A982] transition-colors"
              >
                {t.home.hostPricingCta}
              </Link>
            </div>
          </div>
        </div>
      </section>
      </Reveal>

      {/* 06. Verified Spotlight & City Directory */}
      <Reveal>
      <section className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-16 lg:pt-24">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-semibold text-[#007F64] dark:text-[#00A982] mb-1.5">
              {isEn ? "Verified Collection" : "Danh sách đã xác thực"}
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#102A43] dark:text-white headline-balance">
              {t.home.verifiedTitle}
            </h2>
            <p className="text-sm text-[#64748B] dark:text-slate-400 mt-1.5">
              {t.home.verifiedSubtitle}
            </p>
          </div>
          <Link
            to="/tim-kiem?verified=1"
            className="text-sm font-semibold text-[#102A43] dark:text-slate-200 hover:text-[#007F64] dark:hover:text-[#00A982] inline-flex items-center gap-1.5 whitespace-nowrap group transition-colors"
          >
            {t.home.viewVerified}
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {verifiedListings.map((listing) => (
            <ListingCard key={listing.id} listing={listing} />
          ))}
        </div>

        {/* City Directory */}
        <div className="mt-14 pt-12 border-t border-[#E2E8F0] dark:border-slate-800 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
          {CITIES_MASTER.map((city) => {
            const count = activeConfirmed.filter((l) => l.city === city.name).length;
            const minPrice = MarketplaceQueryService.getEffectiveListingPrice(state, { city: city.name });
            return (
              <Link
                key={city.name}
                to={`/tim-kiem?city=${encodeURIComponent(city.name)}`}
                className="group nestra-card-lift p-5 rounded-2xl border border-[#E2E8F0] dark:border-slate-800 hover:border-[#00A982]/60 bg-white dark:bg-[#0F1B2A] flex flex-col justify-between"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-[#102A43] dark:text-white group-hover:text-[#007F64] dark:group-hover:text-[#00A982] transition-colors">
                    {localizeCity(city.name, language)}
                  </p>
                  <ArrowUpRight className="w-4 h-4 text-[#CBD5E1] dark:text-slate-600 group-hover:text-[#00A982] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </div>
                <p className="text-xs text-[#64748B] dark:text-slate-400 mt-2 tabular-nums">
                  {count > 0
                    ? `${count} ${t.home.cityListingsPrefix} · ${t.home.cityFromPrefix} ${formatVND(minPrice, true, language)}`
                    : t.home.cityReady}
                </p>
              </Link>
            );
          })}
        </div>
      </section>
      </Reveal>

      {/* 07. Editorial Guides & FAQ */}
      <Reveal>
      <section className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-16 lg:pt-24">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-semibold text-[#007F64] dark:text-[#00A982] mb-1.5">
              {isEn ? "Knowledge Base" : "Kiến thức thuê nhà"}
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#102A43] dark:text-white">
              {t.home.guidesTitle}
            </h2>
          </div>
          <Link
            to="/cam-nang"
            className="text-sm font-semibold text-[#102A43] dark:text-slate-200 hover:text-[#007F64] dark:hover:text-[#00A982] inline-flex items-center gap-1.5 whitespace-nowrap group transition-colors"
          >
            {t.home.allArticles}
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {state.guides.map((rawGuide) => {
            const g = localizeGuide(rawGuide, language);
            return (
              <Link
                key={g.id}
                to={`/cam-nang/${g.slug}`}
                className="group nestra-card-lift rounded-2xl overflow-hidden border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-[#0F1B2A] flex flex-col"
              >
                <div className="aspect-[16/10] overflow-hidden bg-[#F1F5F9] dark:bg-slate-800">
                  <SafeImage
                    src={g.image}
                    alt={g.title}
                    className="w-full h-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04]"
                  />
                </div>
                <div className="p-5 flex flex-col flex-1">
                  <p className="text-xs text-[#64748B] dark:text-slate-400 mb-2">
                    {g.category} · {g.readMinutes} {t.home.readMinutes}
                  </p>
                  <h3 className="text-base font-semibold text-[#0F172A] dark:text-white leading-snug tracking-[-0.01em] group-hover:text-[#007F64] dark:group-hover:text-[#00A982] transition-colors">
                    {g.title}
                  </h3>
                  <p className="text-xs text-[#64748B] dark:text-slate-400 mt-2.5 leading-relaxed line-clamp-2">
                    {g.excerpt}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>

        {/* Clean Split FAQ Section */}
        <div className="mt-20 pt-14 border-t border-[#E2E8F0] dark:border-slate-800 grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-4">
            <p className="text-xs font-semibold text-[#007F64] dark:text-[#00A982] mb-2">
              {isEn ? "Support" : "Hỗ trợ"}
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#102A43] dark:text-white headline-balance">
              {t.home.faqTitle}
            </h2>
            <p className="text-sm text-[#64748B] dark:text-slate-400 mt-3 leading-relaxed">
              {isEn
                ? "Clear answers on verified listings, total monthly living costs, and landlord tools."
                : "Giải đáp rõ ràng về tin xác thực, cách tính tổng chi phí thực tế và công cụ quản lý cho chủ nhà."}
            </p>
          </div>
          <div className="lg:col-span-8 divide-y divide-[#E2E8F0] dark:divide-slate-800 border-y border-[#E2E8F0] dark:border-slate-800">
            {(isEn ? FAQS_EN : FAQS).map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="w-full py-5 flex items-center justify-between gap-4 text-left group"
                  >
                    <span className="text-sm sm:text-base font-semibold text-[#0F172A] dark:text-white group-hover:text-[#007F64] dark:group-hover:text-[#00A982] transition-colors">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#64748B] shrink-0 transition-transform duration-200 ${
                        isOpen ? "rotate-180 text-[#00A982]" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="pb-5 text-sm text-[#475569] dark:text-slate-400 leading-relaxed max-w-[65ch] animate-fade-in">
                      {item.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
      </Reveal>
    </PublicLayout>
  );
}
