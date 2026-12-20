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

export function VideoReelsPage() {
  const { state, toggleFavorite, notify } = useApp();
  const { profile } = useHousehold();
  const reels = MarketplaceQueryService.getPublicListings(state).filter((l) => l.hasVideo || l.isVerified).slice(0, 6);
  const [index, setIndex] = useState(0);
  const [muted, setMuted] = useState(true);
  const current = reels[index] || reels[0];
  if (!current) {
    return (
      <PublicLayout>
        <div className="max-w-[1000px] mx-auto px-4 py-16 text-center text-sm text-[#64748B]">
          Hiện chưa có video/phòng đang mở để hiển thị.
        </div>
      </PublicLayout>
    );
  }
  const isFav = state.favorites.includes(current.id);
  const est = estimateWithHouseholdProfile(current, profile);

  const prev = () => setIndex((i) => (i > 0 ? i - 1 : reels.length - 1));
  const next = () => setIndex((i) => (i + 1) % reels.length);

  return (
    <PublicLayout>
      <div className="max-w-[1000px] mx-auto px-4 py-8 flex flex-col lg:flex-row items-center justify-center gap-8">
        {/* 9:16 Vertical Preview Frame (Zero fake autoplay audio) */}
        <div className="relative w-full max-w-[360px] aspect-[9/16] rounded-3xl overflow-hidden bg-[#102A43] shadow-xl border border-[#E2E8F0] dark:border-slate-800">
          <SafeImage
            src={current.images[0]}
            alt={current.title}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-black/35" />

          {/* Top Controls */}
          <div className="absolute top-4 inset-x-4 flex items-center justify-between text-white">
            <span className="text-xs font-medium bg-black/45 px-2.5 py-1 rounded-full backdrop-blur-sm">
              Reels · {index + 1}/{reels.length} (Ảnh minh họa)
            </span>
            <button
              onClick={() => setMuted((m) => !m)}
              aria-label={muted ? "Bật âm thanh" : "Tắt âm thanh"}
              className="w-8 h-8 rounded-full bg-black/45 backdrop-blur-sm flex items-center justify-center"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>

          {/* Right Vertical Actions */}
          <div className="absolute right-3 bottom-28 flex flex-col items-center gap-3 text-white">
            <button
              onClick={() => toggleFavorite(current.id)}
              aria-label="Lưu yêu thích"
              className="w-11 h-11 rounded-full bg-black/45 backdrop-blur-sm flex items-center justify-center"
            >
              <Heart className={`w-5 h-5 ${isFav ? "fill-[#FF6846] text-[#FF6846]" : ""}`} />
            </button>
            <button
              onClick={() => notify("Đã sao chép liên kết giới thiệu phòng (Demo).", "info")}
              aria-label="Chia sẻ"
              className="w-11 h-11 rounded-full bg-black/45 backdrop-blur-sm flex items-center justify-center"
            >
              <Share2 className="w-5 h-5" />
            </button>
          </div>

          {/* Bottom Overlay */}
          <div className="absolute bottom-5 inset-x-4 text-white space-y-2">
            <div className="flex items-center gap-2 text-xs text-white/90">
              <span>{current.legacyArea}, {current.city}</span>
              <span>·</span>
              <span>{current.area} m²</span>
              {current.isVerified && (
                <>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1 text-emerald-300 font-medium">
                    <ShieldCheck className="w-3.5 h-3.5" /> Xác thực
                  </span>
                </>
              )}
            </div>
            <h2 className="text-base font-bold leading-snug line-clamp-2">{current.title}</h2>
            <p className="font-mono text-lg font-bold tabular-nums">
              {formatVND(current.baseRent)}
              <span className="font-sans text-xs font-normal text-white/80"> /tháng · Tổng dự kiến {formatVND(est.monthlyEstimatedCost, true)}</span>
            </p>
            <Link
              to={`/phong/${current.slug}`}
              className="mt-2 w-full py-2.5 rounded-xl bg-[#00A982] hover:bg-[#007F64] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <ExternalLink className="w-4 h-4" />
              Xem chi tiết & đặt lịch
            </Link>
          </div>
        </div>

        {/* Desktop Queue Controls */}
        <div className="flex flex-col gap-4 max-w-sm w-full">
          <div>
            <h1 className="text-2xl font-bold text-[#102A43] dark:text-white">
              Khám phá không gian 9:16
            </h1>
            <p className="text-sm text-[#64748B] dark:text-slate-400 mt-1">
              Lướt nhanh phòng trống đã xác nhận trước khi quyết định đi xem trực tiếp. Không tự phát âm thanh.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={prev}
              className="flex-1 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 inline-flex items-center justify-center gap-1.5 text-sm font-medium hover:border-[#00A982]"
            >
              <ChevronUp className="w-4 h-4" /> Phòng trước
            </button>
            <button
              onClick={next}
              className="flex-1 py-2.5 rounded-xl bg-[#102A43] text-white dark:bg-[#00A982] dark:text-[#0B1622] inline-flex items-center justify-center gap-1.5 text-sm font-semibold"
            >
              <ChevronDown className="w-4 h-4" /> Phòng tiếp theo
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
                <span className="truncate">{r.title}</span>
                <span className="font-mono shrink-0 tabular-nums">{formatVND(r.baseRent, true)}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
