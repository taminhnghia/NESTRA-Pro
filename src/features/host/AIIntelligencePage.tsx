import { useEffect, useState } from "react";
import { RefreshCw, Sparkles } from "lucide-react";
import { useApp } from "@/src/contexts/AppContext";
import {
  AIPropertyIntelligenceService,
  type ExecutiveBriefing,
} from "@/src/services/AIPropertyIntelligenceService";

export function AIIntelligencePage() {
  const { state, activeOrganization } = useApp();
  const [cadence, setCadence] = useState<"DAILY" | "WEEKLY" | "MONTHLY">("MONTHLY");
  const [briefing, setBriefing] = useState<ExecutiveBriefing | null>(null);
  const [loading, setLoading] = useState(false);

  const loadBriefing = async (nextCadence: "DAILY" | "WEEKLY" | "MONTHLY") => {
    if (!activeOrganization) return;
    setLoading(true);
    try {
      const provider = AIPropertyIntelligenceService.getProvider("LOCAL_RULE");
      const res = await provider.generateBriefing({
        state,
        organizationId: activeOrganization.id,
        cadence: nextCadence,
      });
      setBriefing(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadBriefing(cadence);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeOrganization?.id, cadence]);

  if (!activeOrganization) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E2E8F0] dark:border-slate-800 pb-4">
        <div>
          <p className="text-xs font-semibold text-[#007F64] dark:text-[#00A982]">V3.4 AI Property Intelligence · LocalRuleProvider (0 API Key)</p>
          <h1 className="text-2xl font-bold text-[#102A43] dark:text-white mt-0.5">Bản tin điều hành & Khuyến nghị có trích dẫn nguồn</h1>
          <p className="text-xs text-[#64748B] mt-1">
            Phân tích trực tiếp từ dữ liệu IndexedDB hiện tại — không bịa số liệu, không yêu cầu API key trả phí.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {(["DAILY", "WEEKLY", "MONTHLY"] as const).map((c) => (
            <button
              key={c}
              onClick={() => setCadence(c)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${cadence === c ? "bg-[#00A982] text-white" : "border border-[#E2E8F0] dark:border-slate-700"}`}
            >
              {c === "DAILY" ? "Ngày" : c === "WEEKLY" ? "Tuần" : "Tháng"}
            </button>
          ))}
          <button
            onClick={() => void loadBriefing(cadence)}
            disabled={loading}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#102A43] text-white text-xs font-semibold"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} /> Cập nhật
          </button>
        </div>
      </div>

      {briefing && (
        <>
          <div className="p-5 rounded-2xl bg-[#E5F8F2]/60 dark:bg-emerald-950/20 border border-[#00A982]/30">
            <p className="text-sm font-bold text-[#102A43] dark:text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#00A982]" /> {briefing.headline}
            </p>
            <p className="text-[11px] text-[#64748B] mt-1">{briefing.disclaimer}</p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            {briefing.highlights.map((h) => (
              <div key={h.label} className="p-4 rounded-2xl bg-white dark:bg-[#0F1B2A] border border-[#E2E8F0] dark:border-slate-800">
                <p className="text-[11px] text-[#64748B]">{h.label}</p>
                <p className="font-mono text-sm font-bold text-[#102A43] dark:text-white mt-1">{h.value}</p>
                <p className="text-[10px] text-[#007F64] mt-1">Nguồn: {h.source}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {briefing.recommendations.map((r) => (
              <div key={r.id} className="p-5 rounded-2xl bg-white dark:bg-[#0F1B2A] border border-[#E2E8F0] dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#102A43] dark:text-white">{r.title}</span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${r.priority === "HIGH" ? "bg-rose-50 text-rose-600" : r.priority === "MEDIUM" ? "bg-amber-50 text-amber-700" : "bg-[#E5F8F2] text-[#007F64]"}`}>
                    {r.priority}
                  </span>
                </div>
                <p className="text-xs text-[#475569] dark:text-slate-300 leading-relaxed">{r.reasoning}</p>
                <div className="text-[11px] pt-2 border-t border-[#F1F5F9] dark:border-slate-800 flex flex-wrap justify-between gap-2">
                  <span className="font-mono text-[#007F64]">Số liệu trích dẫn: {r.citedMetric}</span>
                  <span className="text-[#64748B]">{r.sourceModule}</span>
                </div>
                <p className="text-[11px] font-semibold text-[#102A43] dark:text-slate-200">Hành động gợi ý: {r.suggestedAction}</p>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
