import { useState } from "react";
import { Link } from "react-router-dom";
import { Heart, ChevronUp, ChevronDown, Share2, ShieldCheck, ExternalLink, Volume2, VolumeX } from "lucide-react";
import { useApp } from "@/src/contexts/AppContext";
import { PublicLayout } from "@/src/components/layout/PublicLayout";
import { SafeImage } from "@/src/components/common/SafeImage";
import { formatVND } from "@/src/utils/format";
import { estimateWithHouseholdProfile } from "@/src/utils/calculator";
import { MarketplaceQueryService } from "@/src/services/MarketplaceQueryService";
import { useHousehold } from "@/src/contexts/HouseholdContext";
import { localizeAddress, localizeCity, localizeListingTitle } from "@/src/i18n/contentLocalizer";

export function VideoReelsPage() {
  const { state, language, toggleFavorite, notify } = useApp();
  const isEn = language === "en";
  const { profile } = useHousehold();
  const reels = MarketplaceQueryService.getPublicListings(state).filter((l) => l.hasVideo || l.isVerified).slice(0, 6);
  const [index, setIndex] = useState(0);
  const [muted, setMuted] = useState(true);
  const current = reels[index] || reels[0];
  if (!current) {
    return (
      <PublicLayout>
        <div className="max-w-[1000px] mx-auto px-4 py-16 text-center text-sm text-[#64748B]">
          {isEn
            ? "No active room reels available right now."
            : "Hiện chưa có video hoặc phòng đang mở để hiển thị."}
        </div>
      </PublicLayout>
    );
  }
  const isFav = state.favorites.includes(current.id);
  const est = estimateWithHouseholdProfile(current, profile);
  const currentTitle = localizeListingTitle(current, language);

  const prev = () => setIndex((i) => (i > 0 ? i - 1 : reels.length - 1));
  const next = () => setIndex((i) => (i + 1) % reels.length);

  return (
    <PublicLayout>
      <div className="max-w-[1000px] mx-auto px-4 py-8 flex flex-col lg:flex-row items-center justify-center gap-8">
        {/* 9:16 Vertical Preview Frame */}
        <div className="relative w-full max-w-[360px] aspect-[9/16] rounded-3xl overflow-hidden bg-[#102A43] shadow-xl border border-[#E2E8F0] dark:border-slate-800">
          <SafeImage
            src={current.images[0]}
            alt={currentTitle}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-black/35" />

          <div className="absolute top-4 inset-x-4 flex items-center justify-between text-white">
            <span className="text-xs font-medium bg-black/45 px-2.5 py-1 rounded-full backdrop-blur-sm">
              {isEn
                ? `Reels · ${index + 1}/${reels.length} (Sample photo)`
                : `Video ngắn · ${index + 1}/${reels.length} (Ảnh minh họa)`}
            </span>
            <button
              onClick={() => setMuted((m) => !m)}
              aria-label={muted ? (isEn ? "Unmute" : "Bật âm thanh") : isEn ? "Mute" : "Tắt âm thanh"}
              className="w-8 h-8 rounded-full bg-black/45 backdrop-blur-sm flex items-center justify-center"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>

          <div className="absolute right-3 bottom-28 flex flex-col items-center gap-3 text-white">
            <button
              onClick={() => toggleFavorite(current.id)}
              aria-label={isEn ? "Save room" : "Lưu yêu thích"}
              className="w-11 h-11 rounded-full bg-black/45 backdrop-blur-sm flex items-center justify-center"
            >
              <Heart className={`w-5 h-5 ${isFav ? "fill-[#FF6846] text-[#FF6846]" : ""}`} />
            </button>
            <button
              onClick={() =>
                notify(
                  isEn
                    ? "Copied room share link (demo)."
                    : "Đã sao chép liên kết giới thiệu phòng.",
                  "info"
                )
              }
              aria-label={isEn ? "Share" : "Chia sẻ"}
              className="w-11 h-11 rounded-full bg-black/45 backdrop-blur-sm flex items-center justify-center"
            >
              <Share2 className="w-5 h-5" />
            </button>
          </div>

          <div className="absolute bottom-5 inset-x-4 text-white space-y-2">
            <div className="flex items-center gap-2 text-xs text-white/90">
              <span>
                {localizeAddress(current.legacyArea, language)}, {localizeCity(current.city, language)}
              </span>
              <span>·</span>
              <span>{current.area} {isEn ? "sqm" : "m²"}</span>
              {current.isVerified && (
                <>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1 text-emerald-300 font-medium">
                    <ShieldCheck className="w-3.5 h-3.5" /> {isEn ? "Verified" : "Xác thực"}
                  </span>
                </>
              )}
            </div>
            <h2 className="text-base font-bold leading-snug line-clamp-2">{currentTitle}</h2>
            <p className="font-mono text-lg font-bold tabular-nums">
              {formatVND(current.baseRent, false, language)}
              <span className="font-sans text-xs font-normal text-white/80">
                {" "}
                /{isEn ? "mo" : "tháng"} · {isEn ? "Est. total" : "Tổng dự kiến"}{" "}
                {formatVND(est.monthlyEstimatedCost, true, language)}
              </span>
            </p>
            <Link
              to={`/phong/${current.slug}`}
              className="mt-2 w-full py-2.5 rounded-xl bg-[#00A982] hover:bg-[#007F64] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <ExternalLink className="w-4 h-4" />
              {isEn ? "View details & book viewing" : "Xem chi tiết & đặt lịch"}
            </Link>
          </div>
        </div>

        {/* Desktop Queue Controls */}
        <div className="flex flex-col gap-4 max-w-sm w-full">
          <div>
            <h1 className="text-2xl font-bold text-[#102A43] dark:text-white">
              {isEn ? "Explore spaces in 9:16" : "Khám phá không gian 9:16"}
            </h1>
            <p className="text-sm text-[#64748B] dark:text-slate-400 mt-1">
              {isEn
                ? "Quickly swipe through confirmed available rooms before scheduling an in-person tour. Audio stays muted by default."
                : "Lướt nhanh phòng trống đã xác nhận trước khi quyết định đi xem trực tiếp. Không tự phát âm thanh."}
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={prev}
              className="flex-1 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 inline-flex items-center justify-center gap-1.5 text-sm font-medium hover:border-[#00A982]"
            >
              <ChevronUp className="w-4 h-4" /> {isEn ? "Previous" : "Phòng trước"}
            </button>
            <button
              onClick={next}
              className="flex-1 py-2.5 rounded-xl bg-[#102A43] text-white dark:bg-[#00A982] dark:text-[#0B1622] inline-flex items-center justify-center gap-1.5 text-sm font-semibold"
            >
              <ChevronDown className="w-4 h-4" /> {isEn ? "Next room" : "Phòng tiếp theo"}
            </button>
          </div>
          <div className="divide-y divide-[#E2E8F0] dark:divide-slate-800 border-t border-[#E2E8F0] dark:border-slate-800">
            {reels.map((r, idx) => (
              <button
                key={r.id}
                onClick={() => setIndex(idx)}
                className={`w-full py-3 flex items-center justify-between gap-3 text-left text-xs ${
                  idx === index ? "font-semibold text-[#007F64] dark:text-emerald-400" : "text-[#64748B] dark:text-slate-400"
                }`}
              >
                <span className="truncate">{localizeListingTitle(r, language)}</span>
                <span className="font-mono shrink-0 tabular-nums">{formatVND(r.baseRent, true, language)}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
