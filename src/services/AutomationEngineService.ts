import type {
  AppStateData,
  AutomationActionType,
  AutomationExecutionLog,
  AutomationTriggerType,
  AutomationWorkflowRecord,
} from "@/src/types/domain";

const FORBIDDEN_AUTO_ACTIONS = [
  "AUTO_PAY",
  "AUTO_CONTRACT_EDIT",
  "DEBT_LOCKOUT",
  "EXTERNAL_SEND",
] as const;

export const AUTOMATION_TEMPLATES: Array<{
  name: string;
  trigger: AutomationTriggerType;
  conditionSummary: string;
  thresholdValue?: number;
  action: AutomationActionType;
  requiresApproval: boolean;
}> = [
  {
    name: "Nhắc gia hạn hợp đồng sắp hết hạn (30 ngày)",
    trigger: "CONTRACT_EXPIRING",
    conditionSummary: "Hợp đồng ACTIVE còn ≤ 30 ngày",
    thresholdValue: 30,
    action: "SUGGEST_TENANT_CONTACT",
    requiresApproval: true,
  },
  {
    name: "Cảnh báo hóa đơn quá hạn thanh toán",
    trigger: "INVOICE_OVERDUE",
    conditionSummary: "Hóa đơn OVERDUE chưa thu đủ",
    action: "CREATE_REMINDER",
    requiresApproval: false,
  },
  {
    name: "Cảnh báo phòng trống lâu (> 30 ngày)",
    trigger: "ROOM_VACANT_LONG",
    conditionSummary: "Phòng AVAILABLE đề xuất rà soát giá",
    thresholdValue: 30,
    action: "SUGGEST_PRICE_ADJUSTMENT",
    requiresApproval: true,
  },
  {
    name: "Tạo nháp đề xuất nhập kho khi tồn thấp",
    trigger: "STOCK_LOW",
    conditionSummary: "SKU có stockQty ≤ minStockQty",
    action: "CREATE_DRAFT_PO",
    requiresApproval: true,
  },
  {
    name: "Nhắc đối soát hoa hồng môi giới đến kỳ",
    trigger: "COMMISSION_DUE",
    conditionSummary: "Quyền hưởng hoa hồng ở trạng thái ELIGIBLE/APPROVED",
    action: "REQUEST_APPROVAL",
    requiresApproval: true,
  },
  {
    name: "Cảnh báo thiết bị IoT mất kết nối",
    trigger: "DEVICE_OFFLINE",
    conditionSummary: "Thiết bị có trạng thái OFFLINE",
    action: "CREATE_TASK",
    requiresApproval: false,
  },
];

/**
 * V3.3 Automation Studio Engine.
 * Pipeline: Trigger -> Condition -> Action -> Approval -> Log.
 * Strictly forbids: auto-payment, auto-contract edits, debt-based door lockouts, and external sends.
 */
export const AutomationEngineService = {
  templates: AUTOMATION_TEMPLATES,

  validateWorkflowSafety(workflow: Pick<AutomationWorkflowRecord, "action" | "name">): {
    ok: boolean;
    error?: string;
  } {
    const raw = `${workflow.action}`.toUpperCase();
    for (const forbidden of FORBIDDEN_AUTO_ACTIONS) {
      if (raw.includes(forbidden)) {
        return {
          ok: false,
          error: `Hành động "${workflow.action}" bị cấm bởi chính sách an toàn vận hành NESTRA Pro (${forbidden}).`,
        };
      }
    }
    return { ok: true };
  },

  evaluateMatches(
    state: AppStateData,
    workflow: AutomationWorkflowRecord
  ): { matchedCount: number; summary: string } {
    const orgId = workflow.organizationId;
    const today = Date.now();
    const threshold = workflow.thresholdValue ?? 30;

    switch (workflow.trigger) {
      case "CONTRACT_EXPIRING": {
        const count = (state.contracts || []).filter((c) => {
          if (c.organizationId !== orgId) return false;
          if (c.status !== "ACTIVE" && c.status !== "EXPIRING_SOON") return false;
          const days = (new Date(c.endDate).getTime() - today) / 86_400_000;
          return days >= 0 && days <= threshold;
        }).length;
        return { matchedCount: count, summary: `Tìm thấy ${count} hợp đồng sắp hết hạn trong ${threshold} ngày.` };
      }
      case "INVOICE_DUE_SOON": {
        const count = (state.invoices || []).filter((i) => {
          if (i.organizationId !== orgId || i.status !== "ISSUED") return false;
          const days = (new Date(i.dueDate).getTime() - today) / 86_400_000;
          return days >= 0 && days <= 5;
        }).length;
        return { matchedCount: count, summary: `Tìm thấy ${count} hóa đơn sắp đến hạn trong 5 ngày.` };
      }
      case "INVOICE_OVERDUE": {
        const count = (state.invoices || []).filter(
          (i) => i.organizationId === orgId && (i.status === "OVERDUE" || (i.status === "PARTIALLY_PAID" && i.dueDate < new Date().toISOString().slice(0, 10)))
        ).length;
        return { matchedCount: count, summary: `Tìm thấy ${count} hóa đơn quá hạn cần nhắc thanh toán.` };
      }
      case "ROOM_VACANT_LONG": {
        const matchedRooms = (state.rooms || []).filter((r) => {
          if (r.organizationId !== orgId || r.status !== "AVAILABLE") return false;
          // Resolve vacant start timestamp strictly: vacantSince -> latest AVAILABLE history -> lastConfirmedAt
          let vacantRef = r.vacantSince;
          if (!vacantRef && r.statusHistory && r.statusHistory.length > 0) {
            const availEvent = [...r.statusHistory]
              .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
              .find((h) => h.newValue === "AVAILABLE" || h.newValue === "VACANT");
            vacantRef = availEvent?.timestamp;
          }
          if (!vacantRef) vacantRef = r.lastConfirmedAt;
          if (!vacantRef) return false;
          const vacantMs = new Date(vacantRef).getTime();
          if (!Number.isFinite(vacantMs)) return false;
          const vacantDays = (today - vacantMs) / 86_400_000;
          return vacantDays >= threshold;
        });
        const count = matchedRooms.length;
        return {
          matchedCount: count,
          summary:
            count > 0
              ? `Có ${count} phòng trống ≥ ${threshold} ngày đủ điều kiện rà soát giá đề xuất.`
              : `Không có phòng nào trống đủ ${threshold} ngày.`,
        };
      }
      case "STOCK_LOW": {
        const count = (state.storeProducts || []).filter(
          (p) => p.organizationId === orgId && p.stockQty <= (p.minStockQty ?? 15)
        ).length;
        return { matchedCount: count, summary: `Phát hiện ${count} SKU Mini Mart chạm ngưỡng tồn kho thấp.` };
      }
      case "STOCK_EXPIRING": {
        const soon = new Date(today + 30 * 86_400_000).toISOString().slice(0, 10);
        const count = (state.storeProducts || []).filter(
          (p) => p.organizationId === orgId && p.expiryDate && p.expiryDate <= soon
        ).length;
        return { matchedCount: count, summary: `Có ${count} SKU sắp hết hạn sử dụng (≤ 30 ngày).` };
      }
      case "NEW_RETAIL_ORDER": {
        const count = (state.retailOrders || []).filter(
          (o) => o.organizationId === orgId && o.status === "NEW"
        ).length;
        return { matchedCount: count, summary: `Có ${count} đơn hàng Mini Mart mới chờ xử lý.` };
      }
      case "NEW_MAINTENANCE": {
        const count = (state.maintenanceTickets || []).filter(
          (m) => m.organizationId === orgId && m.status === "OPEN"
        ).length;
        return { matchedCount: count, summary: `Có ${count} yêu cầu bảo trì đang mở.` };
      }
      case "COMMISSION_DUE": {
        const count = (state.commissionEntitlements || []).filter(
          (e) => e.organizationId === orgId && (e.status === "ELIGIBLE" || e.status === "APPROVED")
        ).length;
        return { matchedCount: count, summary: `Có ${count} khoản hoa hồng đủ điều kiện xét duyệt chi.` };
      }
      case "OWNER_SETTLEMENT_DUE": {
        const count = (state.ownerSettlements || []).filter(
          (s) => s.organizationId === orgId && s.status !== "PAID"
        ).length;
        return { matchedCount: count, summary: `Có ${count} kỳ đối soát chủ nhà chưa hoàn tất thanh toán.` };
      }
      case "DEVICE_OFFLINE": {
        const count = (state.iotDevices || []).filter(
          (d) => d.organizationId === orgId && d.status === "OFFLINE"
        ).length;
        return { matchedCount: count, summary: `Có ${count} thiết bị thông minh đang ngoại tuyến.` };
      }
      case "UTILITY_ANOMALY": {
        const count = (state.meterReadings || []).filter(
          (m) => m.organizationId === orgId && m.anomalyFlag
        ).length;
        return { matchedCount: count, summary: `Phát hiện ${count} chỉ số điện/nước bất thường.` };
      }
      default:
        return { matchedCount: 0, summary: "Không có mục phù hợp." };
    }
  },

  runWorkflow(
    state: AppStateData,
    workflow: AutomationWorkflowRecord,
    mode: "DRY_RUN" | "LIVE_DEMO",
    options?: { targetEntityId?: string; nowIso?: string }
  ): { ok: boolean; skippedCooldown?: boolean; error?: string; log?: AutomationExecutionLog; updatedWorkflow?: AutomationWorkflowRecord } {
    const safety = this.validateWorkflowSafety(workflow);
    if (!safety.ok) {
      return { ok: false, error: safety.error };
    }

    const now = options?.nowIso || new Date().toISOString();
    const { matchedCount, summary } = this.evaluateMatches(state, workflow);
    const triggerFingerprint = `${workflow.organizationId}:${workflow.id}:${workflow.trigger}:${options?.targetEntityId || "ALL"}:${matchedCount}:${now.slice(0, 10)}`;

    // Cooldown / duplicate suppression for LIVE_DEMO
    if (mode === "LIVE_DEMO" && workflow.cooldownHours && workflow.cooldownHours > 0) {
      const cutoffMs = new Date(now).getTime() - workflow.cooldownHours * 3_600_000;
      const recentSame = (state.automationLogs || []).find(
        (l) =>
          l.workflowId === workflow.id &&
          l.mode === "LIVE_DEMO" &&
          l.triggerFingerprint === triggerFingerprint &&
          new Date(l.executedAt).getTime() >= cutoffMs
      );
      if (recentSame) {
        return {
          ok: true,
          skippedCooldown: true,
          log: {
            id: `alog-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            executionId: `exec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            workflowId: workflow.id,
            organizationId: workflow.organizationId,
            triggerFingerprint,
            targetEntityId: options?.targetEntityId,
            mode,
            status: "SKIPPED",
            summary: `[CHỐNG LẶP] Đã bỏ qua do đang trong thời gian chờ ${workflow.cooldownHours} giờ.`,
            matchedCount,
            retryCount: 0,
            executedAt: now,
          },
          updatedWorkflow: workflow,
        };
      }
    }

    const status: AutomationExecutionLog["status"] =
      matchedCount === 0
        ? "SKIPPED"
        : workflow.requiresApproval && mode === "LIVE_DEMO"
          ? "PENDING_APPROVAL"
          : "SUCCESS";

    const log: AutomationExecutionLog = {
      id: `alog-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      executionId: `exec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      workflowId: workflow.id,
      organizationId: workflow.organizationId,
      triggerFingerprint,
      targetEntityId: options?.targetEntityId,
      mode,
      status,
      summary:
        mode === "DRY_RUN"
          ? `[CHẠY THỬ] ${summary} Hành động dự kiến: ${workflow.action}.`
          : status === "PENDING_APPROVAL"
            ? `[CHỜ DUYỆT] ${summary} Đã tạo đề xuất ${workflow.action}.`
            : `${summary}`,
      matchedCount,
      retryCount: 0,
      executedAt: now,
    };

    const updatedWorkflow: AutomationWorkflowRecord =
      mode === "LIVE_DEMO"
        ? { ...workflow, lastRunAt: now, runCount: workflow.runCount + 1 }
        : workflow;

    return { ok: true, log, updatedWorkflow };
  },
};
