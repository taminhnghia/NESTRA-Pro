import { useMemo } from "react";
import { Play, Plus, ShieldAlert, Zap } from "lucide-react";
import { useApp } from "@/src/contexts/AppContext";
import { AutomationEngineService } from "@/src/services/AutomationEngineService";
import type { AutomationWorkflowRecord } from "@/src/types/domain";

export function AutomationStudioPage() {
  const { state, activeOrganization, mutateState, notify } = useApp();

  const workflows = useMemo(
    () => (activeOrganization ? (state.automationWorkflows || []).filter((w) => w.organizationId === activeOrganization.id) : []),
    [state.automationWorkflows, activeOrganization]
  );
  const logs = useMemo(
    () => (activeOrganization ? (state.automationLogs || []).filter((l) => l.organizationId === activeOrganization.id) : []),
    [state.automationLogs, activeOrganization]
  );

  if (!activeOrganization) return null;

  const addTemplate = (tpl: (typeof AutomationEngineService.templates)[number]) => {
    const rec: AutomationWorkflowRecord = {
      id: `awf-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      organizationId: activeOrganization.id,
      name: tpl.name,
      trigger: tpl.trigger,
      conditionSummary: tpl.conditionSummary,
      thresholdValue: tpl.thresholdValue,
      action: tpl.action,
      requiresApproval: tpl.requiresApproval,
      enabled: true,
      runCount: 0,
    };
    mutateState((prev) => ({
      ...prev,
      automationWorkflows: [rec, ...(prev.automationWorkflows || [])],
    }));
    notify(`Đã thêm quy trình "${tpl.name}".`, "success");
  };

  const runWf = (wf: AutomationWorkflowRecord, mode: "DRY_RUN" | "LIVE_DEMO") => {
    const res = AutomationEngineService.runWorkflow(state, wf, mode);
    if (!res.ok || !res.log) {
      notify(res.error || "Không thể chạy quy trình.", "warning");
      return;
    }
    mutateState((prev) => ({
      ...prev,
      automationLogs: [res.log!, ...(prev.automationLogs || [])],
      automationWorkflows: (prev.automationWorkflows || []).map((w) =>
        w.id === wf.id && res.updatedWorkflow ? res.updatedWorkflow : w
      ),
    }));
    notify(res.log.summary, mode === "DRY_RUN" ? "info" : "success");
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E2E8F0] dark:border-slate-800 pb-4">
        <p className="text-xs font-semibold text-[#007F64] dark:text-[#00A982]">V3.3 Automation Studio</p>
        <h1 className="text-2xl font-bold text-[#102A43] dark:text-white mt-0.5">Tự động hóa vận hành (An toàn & Có kiểm soát)</h1>
        <p className="text-xs text-[#64748B] mt-1 flex items-center gap-1.5">
          <ShieldAlert className="w-3.5 h-3.5 text-amber-500" />
          Chính sách bảo vệ: Nghiêm cấm tự động chi tiền, tự sửa hợp đồng, tự khóa cửa vì nợ và tự gửi thông báo ra ngoài.
        </p>
      </div>

      <div className="p-5 rounded-2xl bg-white dark:bg-[#0F1B2A] border border-[#E2E8F0] dark:border-slate-800 space-y-3">
        <h2 className="text-sm font-bold flex items-center gap-2"><Zap className="w-4 h-4 text-[#00A982]" /> Mẫu quy trình sẵn có</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {AutomationEngineService.templates.map((tpl) => (
            <div key={tpl.name} className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 flex flex-col justify-between gap-2 text-xs">
              <div>
                <p className="font-semibold text-[#102A43] dark:text-white">{tpl.name}</p>
                <p className="text-[#64748B] mt-1">{tpl.conditionSummary}</p>
              </div>
              <button
                onClick={() => addTemplate(tpl)}
                className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-[#102A43] text-white font-semibold hover:bg-[#007F64]"
              >
                <Plus className="w-3.5 h-3.5" /> Thêm quy trình
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="p-5 rounded-2xl bg-white dark:bg-[#0F1B2A] border border-[#E2E8F0] dark:border-slate-800 space-y-3">
        <h2 className="text-sm font-bold">Quy trình đang kích hoạt ({workflows.length})</h2>
        {workflows.length === 0 ? (
          <p className="text-xs text-[#64748B]">Chưa có quy trình nào — chọn một mẫu ở trên để tạo mới.</p>
        ) : (
          <div className="divide-y divide-[#F1F5F9] dark:divide-slate-800 text-xs">
            {workflows.map((wf) => (
              <div key={wf.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-bold text-[#102A43] dark:text-white">{wf.name}</p>
                  <p className="text-[#64748B]">{wf.trigger} → {wf.action} · {wf.requiresApproval ? "Cần phê duyệt" : "Tự tạo nhắc việc"} · Đã chạy {wf.runCount} lần</p>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => runWf(wf, "DRY_RUN")} className="px-3 py-1.5 rounded-lg border border-[#CBD5E1] font-semibold">
                    Chạy thử (Dry Run)
                  </button>
                  <button onClick={() => runWf(wf, "LIVE_DEMO")} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#00A982] text-white font-semibold">
                    <Play className="w-3 h-3" /> Thực thi Demo
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="p-5 rounded-2xl bg-white dark:bg-[#0F1B2A] border border-[#E2E8F0] dark:border-slate-800 space-y-3">
        <h2 className="text-sm font-bold">Lịch sử thực thi ({logs.length})</h2>
        {logs.length === 0 ? (
          <p className="text-xs text-[#64748B]">Chưa có nhật ký chạy quy trình.</p>
        ) : (
          <div className="divide-y divide-[#F1F5F9] dark:divide-slate-800 text-xs">
            {logs.slice(0, 10).map((lg) => (
              <div key={lg.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                <span>{lg.summary}</span>
                <span className="font-semibold text-[#007F64]">{lg.status} ({lg.mode})</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
