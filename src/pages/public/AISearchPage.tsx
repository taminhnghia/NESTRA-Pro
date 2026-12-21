import React, { useEffect, useState } from "react";
import { Sparkles, Send, Sliders, CheckCircle2, AlertCircle } from "lucide-react";
import { useApp } from "@/src/contexts/AppContext";
import { PublicLayout } from "@/src/components/layout/PublicLayout";
import { ListingCard } from "@/src/components/marketplace/ListingCard";
import { computeListingScores, DEFAULT_MATCH_WEIGHTS, MatchWeights, estimateWithHouseholdProfile } from "@/src/utils/calculator";
import { MarketplaceQueryService } from "@/src/services/MarketplaceQueryService";
import { useHousehold } from "@/src/contexts/HouseholdContext";
import { formatVND } from "@/src/utils/format";

interface AIResult {
  engine: string;
  summary: string;
  filters: {
    occupants?: number | null;
    destination?: string | null;
    maxTotalMonthlyCost?: number | null;
    requiredAmenities?: string[];
    category?: string | null;
    travelMode?: string;
    maxTravelMinutes?: number | null;
  };
  recommendedIds: string[];
  checklist: string[];
}

export function AISearchPage() {
  const { state, language } = useApp();
  const isEn = language === "en";
  const { profile } = useHousehold();
  const defaultViPrompt = "Tôi cần phòng cho hai người gần UEH, tổng chi phí không quá 5 triệu, có máy lạnh, cửa sổ, cho nuôi mèo.";
  const defaultEnPrompt = "I need a room for two people near UEH, total monthly cost under 5M VND, with AC, window, and pet-friendly.";
  const [input, setInput] = useState(isEn ? defaultEnPrompt : defaultViPrompt);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AIResult | null>(null);
  const [weights, setWeights] = useState<MatchWeights>(DEFAULT_MATCH_WEIGHTS);
  const [showWeights, setShowWeights] = useState(false);

  useEffect(() => {
    setInput((prev) => {
      if (isEn && prev === defaultViPrompt) return defaultEnPrompt;
      if (!isEn && prev === defaultEnPrompt) return defaultViPrompt;
      return prev;
    });
  }, [isEn]);

  const runSearch = async (queryText: string) => {
    const q = queryText.trim();
    if (!q) return;
    setLoading(true);
    try {
      const compact = MarketplaceQueryService.getAIEligibleListings(state).map((l) => ({
        id: l.id,
        title: l.title,
        city: l.city,
        ward: l.ward,
        category: l.category,
        baseRent: l.baseRent,
        estimatedTotal: estimateWithHouseholdProfile(l, profile).monthlyEstimatedCost,
        area: l.area,
        maxOccupants: l.maxOccupants,
        amenities: l.amenities,
        nearbyLandmarks: l.nearbyLandmarks.map((n) => n.name),
        isVerified: l.isVerified,
      }));

      const res = await fetch("/api/ai/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: q, listings: compact }),
      });
      const json = await res.json();
      if (json?.success && json.data) {
        setResult(json.data);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runSearch(input);
  };

  const scoredListings = MarketplaceQueryService.getAIEligibleListings(state)
    .map((l) => ({
      listing: l,
      ...computeListingScores(
        l,
        {
          maxTotalMonthlyCost: result?.filters?.maxTotalMonthlyCost ?? null,
          requiredAmenities: result?.filters?.requiredAmenities ?? [],
          destination: result?.filters?.destination ?? null,
          occupants: result?.filters?.occupants ?? 1,
        },
        weights
      ),
    }))
    .sort((a, b) => b.matchScore - a.matchScore);

  const examples = isEn
    ? [
        "Room for 2 near UEH under 5M VND with AC and pet-friendly",
        "Balcony studio near Metro line under 8M VND",
        "Mezzanine loft right next to HUTECH for students",
        "Thao Dien apartment with EV charging station",
      ]
    : [
        "Phòng cho 2 người gần UEH dưới 5 triệu có máy lạnh nuôi mèo",
        "Studio có ban công gần tuyến Metro dưới 8 triệu",
        "Phòng gác lửng sát HUTECH cho sinh viên",
        "Căn hộ Thảo Điền có trạm sạc xe điện",
      ];

  const weightLabels: Array<[keyof MatchWeights, string]> = isEn
    ? [
        ["budget", "Budget"],
        ["travelTime", "Commute"],
        ["amenities", "Amenities"],
        ["verification", "Verification"],
        ["livingConditions", "Living space"],
        ["neighborhood", "Neighborhood"],
        ["reviews", "Reviews"],
      ]
    : [
        ["budget", "Ngân sách"],
        ["travelTime", "Đi lại"],
        ["amenities", "Tiện nghi"],
        ["verification", "Xác thực"],
        ["livingConditions", "Không gian sống"],
        ["neighborhood", "Tiện ích khu vực"],
        ["reviews", "Đánh giá"],
      ];

  return (
    <PublicLayout>
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10">
        <div className="max-w-3xl mb-8">
          <p className="text-xs font-semibold text-[#007F64] dark:text-emerald-400 inline-flex items-center gap-1.5 mb-2">
            <Sparkles className="w-4 h-4" />
            {isEn
              ? "NESTRA AI · Verified conversational search"
              : "NESTRA AI · Tìm kiếm hội thoại có kiểm chứng"}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#102A43] dark:text-white headline-balance">
            {isEn
              ? "Describe your ideal home in natural language"
              : "Mô tả nơi ở bạn mong muốn bằng tiếng Việt tự nhiên"}
          </h1>
          <p className="text-sm text-[#64748B] dark:text-slate-400 mt-2 leading-relaxed">
            {isEn
              ? "Your request is converted into structured filters and scored strictly against real verified inventory — no fabricated listings or fake prices."
              : "Hệ thống chuyển câu nói thành bộ lọc có cấu trúc và chỉ chấm điểm trên dữ liệu phòng có thật trong hệ thống — không tạo ra tin ảo hay giá thuê không tồn tại."}
          </p>
        </div>

        {/* Prompt Input */}
        <form onSubmit={handleSubmit} className="bg-[#F5F7FA] dark:bg-slate-900 p-4 rounded-2xl border border-[#E2E8F0] dark:border-slate-800 space-y-3">
          <textarea
            rows={3}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              isEn
                ? "Example: Studio near District 1 for 2 people, total cost up to 7M VND, kitchen and balcony..."
                : "Ví dụ: Tìm studio gần Quận 1 cho 2 người, tổng chi phí tối đa 7 triệu, có bếp và ban công..."
            }
            className="w-full p-3.5 rounded-xl bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-[#00A982]"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setShowWeights((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B] hover:text-[#102A43] dark:hover:text-white"
            >
              <Sliders className="w-3.5 h-3.5" />
              {showWeights
                ? isEn ? "Hide scoring weights" : "Ẩn trọng số chấm điểm"
                : isEn ? "Customize Match Score weights" : "Tùy chỉnh trọng số chấm điểm"}
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#102A43] hover:bg-[#007F64] dark:bg-[#00A982] dark:text-[#0B1622] text-white text-sm font-semibold disabled:opacity-60 transition-colors"
            >
              <Send className="w-4 h-4" />
              {loading
                ? isEn ? "Analyzing..." : "Đang phân tích..."
                : isEn ? "Analyze & recommend rooms" : "Phân tích & gợi ý phòng"}
            </button>
          </div>

          <div className="pt-2 flex flex-wrap gap-2">
            {examples.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => {
                  setInput(ex);
                  runSearch(ex);
                }}
                className="text-xs px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-[#0F172A] dark:text-slate-200 hover:border-[#00A982]"
              >
                {ex}
              </button>
            ))}
          </div>
        </form>

        {/* Adjustable Weights */}
        {showWeights && (
          <div className="mt-4 p-5 rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900">
            <h2 className="text-sm font-semibold text-[#102A43] dark:text-white mb-3">
              {isEn ? "Match Score Weights" : "Trọng số chấm điểm phù hợp"}
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
              {weightLabels.map(([key, label]) => (
                <label key={key} className="block">
                  <div className="flex justify-between mb-1">
                    <span>{label}</span>
                    <span className="font-mono font-semibold tabular-nums">{weights[key]}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={50}
                    value={weights[key]}
                    onChange={(e) => setWeights((prev) => ({ ...prev, [key]: Number(e.target.value) }))}
                    className="w-full accent-[#00A982]"
                  />
                </label>
              ))}
            </div>
          </div>
        )}

        {/* Structured Result Summary */}
        {result && (
          <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 p-5 rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-[#102A43] dark:text-white">
                  {isEn ? "Parsed requirements" : "Phân tích yêu cầu"}
                </h2>
                <span className="text-xs font-medium text-[#007F64] dark:text-emerald-400">
                  {result.engine === "gemini_helium"
                    ? "Gemini AI"
                    : isEn
                    ? "Basic suggestion (Rule-based demo)"
                    : "Gợi ý cơ bản (Quy tắc thử nghiệm)"}
                </span>
              </div>
              <p className="text-sm text-[#334155] dark:text-slate-300 leading-relaxed">{result.summary}</p>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#64748B] dark:text-slate-400 pt-2 border-t border-[#E2E8F0] dark:border-slate-800">
                <span>
                  {isEn ? "Occupants:" : "Số người:"}{" "}
                  <strong className="text-[#0F172A] dark:text-white">
                    {result.filters.occupants ?? (isEn ? "Not specified" : "Chưa nêu")}
                  </strong>
                </span>
                <span>
                  {isEn ? "Area:" : "Khu vực:"}{" "}
                  <strong className="text-[#0F172A] dark:text-white">
                    {result.filters.destination ?? (isEn ? "All areas" : "Toàn bộ")}
                  </strong>
                </span>
                <span>
                  {isEn ? "Max monthly total:" : "Tổng chi phí tối đa:"}{" "}
                  <strong className="text-[#0F172A] dark:text-white">
                    {result.filters.maxTotalMonthlyCost
                      ? formatVND(result.filters.maxTotalMonthlyCost, false, language)
                      : isEn ? "No limit" : "Không giới hạn"}
                  </strong>
                </span>
              </div>
            </div>

            <div className="lg:col-span-5 p-5 rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-[#F5F7FA] dark:bg-slate-900">
              <h3 className="text-sm font-semibold text-[#102A43] dark:text-white mb-2.5">
                {isEn ? "Viewing checklist" : "Danh sách kiểm tra đi xem phòng"}
              </h3>
              <ul className="space-y-2 text-xs text-[#334155] dark:text-slate-300">
                {result.checklist.map((c) => (
                  <li key={c} className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#00A982] mt-0.5 shrink-0" />
                    <span>{c}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* Ranked Real Inventory */}
        <section className="mt-10">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <h2 className="text-lg font-bold text-[#102A43] dark:text-white">
              {isEn
                ? `Best matches from real inventory (${scoredListings.length})`
                : `Xếp hạng phù hợp từ kho phòng thật (${scoredListings.length})`}
            </h2>
            <p className="text-xs text-[#64748B] dark:text-slate-400">
              {isEn
                ? "Match Score is strictly independent from Trust Score & ads"
                : "Điểm phù hợp độc lập hoàn toàn với Điểm uy tín & quảng cáo"}
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {scoredListings.slice(0, 6).map(({ listing, matchScore, trustScore, reasons, warnings }) => (
              <div key={listing.id} className="flex flex-col gap-2">
                <ListingCard listing={listing} matchScore={matchScore} />
                <div className="px-2 text-xs space-y-1">
                  <p className="text-[#64748B] dark:text-slate-400 tabular-nums">
                    {isEn ? "Trust Score:" : "Độ tin cậy:"}{" "}
                    <strong className="text-[#102A43] dark:text-white">{trustScore}/100</strong>
                  </p>
                  {reasons[0] && (
                    <p className="text-[#007F64] dark:text-emerald-400 flex items-start gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>{reasons[0]}</span>
                    </p>
                  )}
                  {warnings[0] && (
                    <p className="text-amber-600 dark:text-amber-400 flex items-start gap-1">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>{warnings[0]}</span>
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </PublicLayout>
  );
}
