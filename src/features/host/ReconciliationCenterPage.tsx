import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, RefreshCw, ShieldCheck } from "lucide-react";
import { useApp } from "@/src/contexts/AppContext";
import { ReconciliationService } from "@/src/services/ReconciliationService";
import { formatVND, getCurrentPeriod } from "@/src/utils/format";

export function ReconciliationCenterPage() {
  const { state, activeOrganization } = useApp();
  const [period, setPeriod] = useState(getCurrentPeriod());
  const [refreshTick, setRefreshTick] = useState(0);

  const report = useMemo(() => {
    void refreshTick;
    if (!activeOrganization) return null;
    return ReconciliationService.runAll(state, activeOrganization.id, period);
  }, [state, activeOrganization, period, refreshTick]);

  if (!activeOrganization || !report) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E2E8F0] dark:border-slate-800 pb-4">
        <div>
          <p className="text-xs font-semibold text-[#007F64] dark:text-[#00A982]">V2.9 Unified Financial Control</p>
          <h1 className="text-2xl font-bold text-[#102A43] dark:text-white mt-0.5">Trung tâm đối soát 9 cặp nghiệp vụ</h1>
          <p className="text-xs text-[#64748B] mt-1">
            Kiểm tra chéo chỉ đọc giữa Hóa đơn, Thanh toán, Mini Mart, Kho, Cọc, Hoa hồng, Quỹ tiền, PO và Công nợ NCC.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="month"
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
          />
          <button
            onClick={() => setRefreshTick((n) => n + 1)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#102A43] text-white text-xs font-semibold hover:bg-[#007F64]"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Chạy lại đối soát
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-white dark:bg-[#0F1B2A] border border-[#E2E8F0] dark:border-slate-800">
          <p className="text-xs text-[#64748B]">Trạng thái tổng</p>
          <p className={`text-lg font-bold mt-1 ${report.overallStatus === "MATCHED" ? "text-[#007F64]" : report.overallStatus === "WARNING" ? "text-amber-600" : "text-rose-600"}`}>
            {report.overallStatus === "MATCHED" ? "KHỚP TOÀN BỘ" : report.overallStatus === "WARNING" ? "CẦN RÀ SOÁT" : "CÓ SAI LỆCH"}
          </p>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-[#0F1B2A] border border-[#E2E8F0] dark:border-slate-800">
          <p className="text-xs text-[#64748B]">Khớp hoàn toàn</p>
          <p className="font-mono text-2xl font-bold text-[#007F64] mt-1">{report.matchedCount}/9</p>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-[#0F1B2A] border border-[#E2E8F0] dark:border-slate-800">
          <p className="text-xs text-[#64748B]">Cảnh báo dữ liệu lịch sử</p>
          <p className="font-mono text-2xl font-bold text-amber-600 mt-1">{report.warningCount}</p>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-[#0F1B2A] border border-[#E2E8F0] dark:border-slate-800">
          <p className="text-xs text-[#64748B]">Sai lệch nghiêm trọng</p>
          <p className="font-mono text-2xl font-bold text-rose-600 mt-1">{report.mismatchCount}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {report.items.map((item) => {
          const isCount = item.key === "RETAIL_INVENTORY";
          const fmt = (v: number) => (isCount ? `${v} đv` : formatVND(v));
          return (
            <div key={item.key} className="p-5 rounded-2xl bg-white dark:bg-[#0F1B2A] border border-[#E2E8F0] dark:border-slate-800 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-bold text-[#102A43] dark:text-white">{item.title}</h3>
                {item.status === "MATCHED" ? (
                  <CheckCircle2 className="w-4 h-4 text-[#00A982] shrink-0" />
                ) : item.status === "WARNING" ? (
                  <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                ) : (
                  <ShieldCheck className="w-4 h-4 text-rose-500 shrink-0" />
                )}
              </div>
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-[#64748B]">{item.leftLabel}</span>
                  <span className="font-mono font-semibold">{fmt(item.leftValue)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#64748B]">{item.rightLabel}</span>
                  <span className="font-mono font-semibold">{fmt(item.rightValue)}</span>
                </div>
                <div className="flex justify-between gap-2 pt-1.5 border-t border-[#F1F5F9] dark:border-slate-800">
                  <span className="font-semibold">Chênh lệch</span>
                  <span className={`font-mono font-bold ${item.diff === 0 ? "text-[#007F64]" : item.status === "MISMATCH" ? "text-rose-600" : "text-amber-600"}`}>
                    {fmt(item.diff)}
                  </span>
                </div>
              </div>
              <p className="text-[11px] text-[#64748B] leading-relaxed">{item.detail}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
