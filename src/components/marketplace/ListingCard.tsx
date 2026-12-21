import { Link } from "react-router-dom";
import { Heart, GitCompare, Play, ShieldCheck, ArrowUpRight, MapPin } from "lucide-react";
import { Listing } from "@/src/types/domain";
import { useApp } from "@/src/contexts/AppContext";
import { formatVND, formatRelativeTimeVi, getStatusLabelVi, hoursSince } from "@/src/utils/format";
import { useHousehold } from "@/src/contexts/HouseholdContext";
import { estimateWithHouseholdProfile } from "@/src/utils/calculator";
import { SafeImage } from "@/src/components/common/SafeImage";
import { TRANSLATIONS } from "@/src/i18n/translations";
import { localizeAddress, localizeListingTitle } from "@/src/i18n/contentLocalizer";

interface ListingCardProps {
  listing: Listing;
  highlighted?: boolean;
  onHover?: (id: string | null) => void;
  matchScore?: number;
  variant?: "grid" | "list";
}

export function ListingCard({
  listing,
  highlighted,
  onHover,
  matchScore,
  variant = "grid",
}: ListingCardProps) {
  const { state, language, toggleFavorite, toggleCompare } = useApp();
  const t = TRANSLATIONS[language];
  const { profile } = useHousehold();
  const isFav = state.favorites.includes(listing.id);
  const isCompared = state.compareIds.includes(listing.id);
  const est = estimateWithHouseholdProfile(listing, profile);
  const isStale = hoursSince(listing.lastConfirmedAt) > 168; // > 7 days
  const isList = variant === "list";

  return (
    <article
      onMouseEnter={() => onHover?.(listing.id)}
      onMouseLeave={() => onHover?.(null)}
      className={`group nestra-card-lift flex ${
        isList ? "flex-col sm:flex-row" : "flex-col"
      } bg-white dark:bg-[#0F1B2A] rounded-2xl border overflow-hidden ${
        highlighted
          ? "border-[#00A982] ring-2 ring-[#00A982]/20"
          : "border-[#E2E8F0] dark:border-slate-800 hover:border-[#00A982]/50 dark:hover:border-[#00A982]/40"
      }`}
    >
      {/* Architectural Photo Container */}
      <div
        className={`relative overflow-hidden bg-[#F1F5F9] dark:bg-slate-800 shrink-0 ${
          isList
            ? "aspect-[4/3] sm:aspect-auto sm:w-72 md:w-80"
            : "aspect-[16/9] sm:aspect-[2/1] lg:h-[168px] lg:aspect-auto"
        }`}
      >
        <Link to={`/phong/${listing.slug}`} className="block w-full h-full">
          <SafeImage
            src={listing.images[0]}
            alt={localizeListingTitle(listing, language)}
            className="w-full h-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04]"
          />
        </Link>
        <div className="absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-black/45 via-black/15 to-transparent pointer-events-none" />
        <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/45 via-black/10 to-transparent pointer-events-none" />

        {/* Corner interactive controls */}
        <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => toggleCompare(listing.id)}
            title={isCompared ? t.common.removeCompare : t.common.addCompare}
            aria-label={isCompared ? t.common.removeCompare : t.common.addCompare}
            className={`w-9 h-9 md:w-8 md:h-8 rounded-full flex items-center justify-center backdrop-blur-md transition-all duration-150 active:scale-90 ${
              isCompared
                ? "bg-[#00A982] text-white shadow-sm"
                : "bg-white/92 text-[#102A43] hover:bg-white shadow-sm"
            }`}
          >
            <GitCompare className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => toggleFavorite(listing.id)}
            title={isFav ? t.common.unsave : t.common.save}
            aria-label={isFav ? t.common.unsave : t.common.save}
            className={`w-9 h-9 md:w-8 md:h-8 rounded-full flex items-center justify-center backdrop-blur-md transition-all duration-150 active:scale-90 ${
              isFav
                ? "bg-[#FF6846] text-white shadow-sm"
                : "bg-white/92 text-[#102A43] hover:bg-white shadow-sm"
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${isFav ? "fill-current" : ""}`} />
          </button>
        </div>

        {/* Bottom media affordance & photo count */}
        <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between gap-2 pointer-events-none">
          {listing.hasVideo ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/60 text-white text-[10.5px] font-medium backdrop-blur-md">
              <Play className="w-2.5 h-2.5 fill-current" />
              <span>{language === "en" ? "Reels tour" : "Video tour"}</span>
            </span>
          ) : (
            <span />
          )}
          {listing.images.length > 1 && (
            <span className="text-[10.5px] font-mono font-medium text-white/90 tabular-nums drop-shadow">
              {listing.images.length} {language === "en" ? "photos" : "ảnh"}
            </span>
          )}
        </div>
      </div>

      {/* Zero-pill Editorial Content */}
      <div className={`flex flex-col flex-1 ${isList ? "p-5 gap-2.5 justify-between" : "px-4 py-3 gap-2"}`}>
        <div className={isList ? "space-y-2" : "space-y-1"}>
          {/* Unboxed status & freshness line */}
          <div className="flex items-center flex-wrap gap-x-1.5 gap-y-0.5 text-[11.5px] leading-4 text-[#64748B] dark:text-slate-400">
            {listing.isSponsored && (
              <>
                <span className="font-semibold text-[#FF6846]">{t.common.sponsored}</span>
                <span aria-hidden="true">·</span>
              </>
            )}
            <span
              className={
                isStale
                  ? "text-amber-600 dark:text-amber-400 font-semibold"
                  : "text-[#007F64] dark:text-[#00A982] font-semibold"
              }
            >
              {isStale ? t.common.needsConfirm : getStatusLabelVi(listing.status, language)}
            </span>
            <span aria-hidden="true">·</span>
            <span>{formatRelativeTimeVi(listing.lastConfirmedAt, language)}</span>
            {listing.isVerified && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-[#102A43] dark:text-slate-200 font-medium">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#00A982]" />
                  {t.common.verified}
                </span>
              </>
            )}
          </div>

          {/* Listing Headline */}
          <Link
            to={`/phong/${listing.slug}`}
            className={`block font-semibold text-[#0F172A] dark:text-white tracking-[-0.01em] group-hover:text-[#007F64] dark:group-hover:text-[#00A982] transition-colors ${
              isList ? "text-lg leading-snug line-clamp-2" : "text-[14.5px] leading-5 line-clamp-2 sm:line-clamp-1"
            }`}
          >
            {localizeListingTitle(listing, language)}
          </Link>

          {/* Address & Specs */}
          <p className="flex items-center gap-1 text-[11.5px] leading-4 text-[#64748B] dark:text-slate-400 line-clamp-1">
            <MapPin className="w-3 h-3 shrink-0 text-[#94A3B8]" />
            <span className="truncate">
              {localizeAddress(listing.publicAddress, language)} · {listing.area} m² · {t.common.maxPeople}{" "}
              {listing.maxOccupants} {t.common.people}
            </span>
          </p>

          {matchScore !== undefined && (
            <p className="text-[11.5px] leading-4 font-semibold text-[#007F64] dark:text-[#00A982] tabular-nums">
              {t.common.matchScore}: {matchScore}/100
            </p>
          )}
        </div>

        {/* Pricing Footer */}
        <div
          className={`mt-auto border-t border-[#F1F5F9] dark:border-slate-800/90 flex items-end justify-between gap-2 ${
            isList ? "pt-3.5" : "pt-2.5"
          }`}
        >
          <div className="min-w-0">
            <p
              className={`font-mono font-bold text-[#102A43] dark:text-white tabular-nums tracking-tight ${
                isList ? "text-[17px]" : "text-[15.5px] leading-5"
              }`}
            >
              {formatVND(listing.baseRent, false, language)}
              <span className="font-sans text-[11.5px] font-normal text-[#64748B] dark:text-slate-400">
                {" "}/{t.common.month}
              </span>
            </p>
            <p className="text-[11px] leading-4 text-[#64748B] dark:text-slate-400 tabular-nums mt-0.5 truncate">
              {t.common.estTotal} ({profile.occupants} {t.common.people}):{" "}
              <span className="font-semibold text-[#0F172A] dark:text-slate-200">
                {formatVND(est.monthlyEstimatedCost, true, language)}
              </span>
              {profile.occupants > 1 && (
                <span>
                  {" "}· {formatVND(Math.round(est.monthlyEstimatedCost / profile.occupants), true, language)}/
                  {t.common.perPerson}
                </span>
              )}
              {est.unknownItems.length > 0 && (
                <span className="text-amber-600 dark:text-amber-400"> · {t.common.unknownFees}</span>
              )}
            </p>
          </div>

          <Link
            to={`/phong/${listing.slug}`}
            className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#102A43] dark:text-slate-100 group-hover:text-[#007F64] dark:group-hover:text-[#00A982] whitespace-nowrap shrink-0 pb-0.5 transition-colors"
          >
            <span>{t.common.details}</span>
            <ArrowUpRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}
