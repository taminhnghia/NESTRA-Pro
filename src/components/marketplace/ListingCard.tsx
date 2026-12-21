import { Link } from "react-router-dom";
import { Heart, GitCompare, Play, ShieldCheck } from "lucide-react";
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
}

export function ListingCard({ listing, highlighted, onHover, matchScore }: ListingCardProps) {
  const { state, language, toggleFavorite, toggleCompare } = useApp();
  const t = TRANSLATIONS[language];
  const { profile } = useHousehold();
  const isFav = state.favorites.includes(listing.id);
  const isCompared = state.compareIds.includes(listing.id);
  const est = estimateWithHouseholdProfile(listing, profile);
  const isStale = hoursSince(listing.lastConfirmedAt) > 168; // > 7 days

  return (
    <article
      onMouseEnter={() => onHover?.(listing.id)}
      onMouseLeave={() => onHover?.(null)}
      className={`group flex flex-col bg-white dark:bg-slate-900 rounded-2xl border overflow-hidden transition-all duration-200 ${
        highlighted
          ? "border-[#00A982] ring-2 ring-[#00A982]/20"
          : "border-[#E2E8F0] dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
      }`}
    >
      {/* Photo container with clean scrim for corner actions */}
      <div className="relative aspect-[4/3] overflow-hidden bg-[#F5F7FA] dark:bg-slate-800">
        <Link to={`/phong/${listing.slug}`} className="block w-full h-full">
          <SafeImage
            src={listing.images[0]}
            alt={localizeListingTitle(listing, language)}
            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
          />
        </Link>
        <div className="absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-black/40 to-transparent pointer-events-none" />
        <div className="absolute top-3 right-3 flex items-center gap-1.5">
          <button
            onClick={() => toggleCompare(listing.id)}
            title={isCompared ? t.common.removeCompare : t.common.addCompare}
            aria-label={isCompared ? t.common.removeCompare : t.common.addCompare}
            className={`w-8 h-8 rounded-full flex items-center justify-center backdrop-blur transition-colors ${
              isCompared
                ? "bg-[#00A982] text-white"
                : "bg-white/90 text-[#102A43] hover:bg-white"
            }`}
          >
            <GitCompare className="w-4 h-4" />
          </button>
          <button
            onClick={() => toggleFavorite(listing.id)}
            title={isFav ? t.common.unsave : t.common.save}
            aria-label={isFav ? t.common.unsave : t.common.save}
            className={`w-8 h-8 rounded-full flex items-center justify-center backdrop-blur transition-colors ${
              isFav
                ? "bg-[#FF6846] text-white"
                : "bg-white/90 text-[#102A43] hover:bg-white"
            }`}
          >
            <Heart className={`w-4 h-4 ${isFav ? "fill-current" : ""}`} />
          </button>
        </div>
        {listing.hasVideo && (
          <div className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/65 text-white text-xs font-medium backdrop-blur-sm">
            <Play className="w-3 h-3 fill-current" />
            <span>{language === "en" ? "Reels" : "Video"}</span>
          </div>
        )}
      </div>

      {/* Zero-pill unboxed metadata typography */}
      <div className="p-4 flex flex-col flex-1 gap-2">
        <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 text-xs text-[#64748B] dark:text-slate-400">
          {listing.isSponsored && (
            <>
              <span className="font-semibold text-[#FF6846]">{t.common.sponsored}</span>
              <span aria-hidden="true">·</span>
            </>
          )}
          <span className={isStale ? "text-amber-600 dark:text-amber-400 font-medium" : "text-[#007F64] dark:text-emerald-400 font-medium"}>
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

        <Link
          to={`/phong/${listing.slug}`}
          className="text-[15px] font-semibold text-[#0F172A] dark:text-white leading-snug line-clamp-2 hover:text-[#007F64] dark:hover:text-emerald-400 transition-colors"
        >
          {localizeListingTitle(listing, language)}
        </Link>

        <p className="text-xs text-[#64748B] dark:text-slate-400 line-clamp-1">
          {localizeAddress(listing.publicAddress, language)} · {listing.area} m² · {t.common.maxPeople} {listing.maxOccupants} {t.common.people}
        </p>

        {matchScore !== undefined && (
          <p className="text-xs font-medium text-[#007F64] dark:text-emerald-400 tabular-nums">
            {t.common.matchScore}: {matchScore}/100
          </p>
        )}

        <div className="mt-auto pt-3 border-t border-[#F1F5F9] dark:border-slate-800 flex items-end justify-between gap-2">
          <div>
            <p className="font-mono text-base font-bold text-[#102A43] dark:text-white tabular-nums">
              {formatVND(listing.baseRent, false, language)}
              <span className="font-sans text-xs font-normal text-[#64748B] dark:text-slate-400"> /{t.common.month}</span>
            </p>
            <p className="text-xs text-[#64748B] dark:text-slate-400 tabular-nums">
              {t.common.estTotal} ({profile.occupants} {t.common.people}):{" "}
              <span className="font-medium text-[#0F172A] dark:text-slate-200">
                {formatVND(est.monthlyEstimatedCost, true, language)}
              </span>
              {profile.occupants > 1 && (
                <span>
                  {" "}· {formatVND(Math.round(est.monthlyEstimatedCost / profile.occupants), true, language)}/{t.common.perPerson}
                </span>
              )}
              {est.unknownItems.length > 0 && (
                <span className="text-amber-600 dark:text-amber-400"> · {t.common.unknownFees}</span>
              )}
            </p>
          </div>

          <Link
            to={`/phong/${listing.slug}`}
            className="text-xs font-semibold text-[#007F64] dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0 pb-0.5"
          >
            {t.common.details}
          </Link>
        </div>
      </div>
    </article>
  );
}
