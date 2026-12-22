import type { AppStateData } from "@/src/types/domain";
import { ProfitabilityService } from "./ProfitabilityService";
import { MiniMartService } from "./MiniMartService";
import { RevenueManagementService } from "./RevenueManagementService";

export type AIProviderMode = "LOCAL_RULE" | "GEMINI_PROXY" | "FUTURE_EXTERNAL";

export interface AIRecommendation {
  id: string;
  priority: "HIGH" | "MEDIUM" | "LOW";
  category: "OCCUPANCY" | "CASHFLOW" | "MAINTENANCE" | "MINIMART" | "EXPENSE" | "COMMISSION";
  title: string;
  reasoning: string;
  citedMetric: string;
  suggestedAction: string;
  sourceModule: string;
}

export interface ExecutiveBriefing {
  provider: AIProviderMode;
  cadence: "DAILY" | "WEEKLY" | "MONTHLY";
  organizationId: string;
  period: string;
  generatedAt: string;
  headline: string;
  highlights: Array<{ label: string; value: string; source: string }>;
  recommendations: AIRecommendation[];
  disclaimer: string;
}

export interface AIPropertyIntelligenceProvider {
  mode: AIProviderMode;
  generateBriefing(input: {
    state: AppStateData;
    organizationId: string;
    period?: string;
    cadence?: "DAILY" | "WEEKLY" | "MONTHLY";
  }): Promise<ExecutiveBriefing>;
}

/**
 * Default zero-API-key deterministic provider grounded 100% in actual IndexedDB state.
 * Never fabricates metrics or requires external paid keys.
 */
export const LocalRuleProvider: AIPropertyIntelligenceProvider = {
  mode: "LOCAL_RULE",
  async generateBriefing({ state, organizationId, period, cadence = "MONTHLY" }) {
    const activePeriod = period || new Date().toISOString().slice(0, 7);
    const rooms = (state.rooms || []).filter((r) => r.organizationId === organizationId);
    const contracts = (state.contracts || []).filter((c) => c.organizationId === organizationId);
    const invoices = (state.invoices || []).filter((i) => i.organizationId === organizationId);
    const maintenance = (state.maintenanceTickets || []).filter((m) => m.organizationId === organizationId);
    const products = (state.storeProducts || []).filter((p) => p.organizationId === organizationId);
    const orders = (state.retailOrders || []).filter((o) => o.organizationId === organizationId);
    const containers = (state.containerLedgers || []).filter((c) => c.organizationId === organizationId);
    const expenses = (state.expenses || []).filter((e) => e.organizationId === organizationId);

    const occ = RevenueManagementService.computeOccupancyIntelligence(rooms, contracts);
    const profit = ProfitabilityService.calculateActualOperationKPIs({
      period: activePeriod,
      rooms,
      contracts,
      invoices,
      payments: (state.payments || []).filter((p) => p.organizationId === organizationId),
      expenses,
      deposits: (state.deposits || []).filter((d) => d.organizationId === organizationId),
      commissionEntitlements: (state.commissionEntitlements || []).filter((c) => c.organizationId === organizationId),
      financialPostings: (state.financialPostings || []).filter((p) => p.organizationId === organizationId),
    });
    const retail = MiniMartService.summarizeRetailKPIs(orders, products, containers);
    const overdueInvoices = invoices.filter((i) => i.status === "OVERDUE" || i.paidAmount < i.totalAmount);
    const overdueTotal = overdueInvoices.reduce((s, i) => s + Math.max(0, i.totalAmount - i.paidAmount), 0);
    const openMaintenance = maintenance.filter((m) => m.status === "OPEN" || m.status === "IN_PROGRESS").length;

    const recommendations: AIRecommendation[] = [];

    if (occ.vacant > 0) {
      recommendations.push({
        id: "rec-vacant",
        priority: occ.occupancyRatePercent < 75 ? "HIGH" : "MEDIUM",
        category: "OCCUPANCY",
        title: `Tối ưu lấp đầy ${occ.vacant} phòng đang trống`,
        reasoning: `Tỷ lệ lấp đầy hiện đạt ${occ.occupancyRatePercent}%. Phòng trống đang làm hụt doanh thu tiềm năng khoảng ${occ.monthlyVacancyLoss.toLocaleString("vi-VN")} đ/tháng.`,
        citedMetric: `${occ.vacant}/${occ.total} phòng trống`,
        suggestedAction: "Mở Revenue Management để xem giá đề xuất và đẩy tin lên NESTRA Connect.",
        sourceModule: "Rooms & Revenue Management",
      });
    }

    if (overdueTotal > 0) {
      recommendations.push({
        id: "rec-debt",
        priority: "HIGH",
        category: "CASHFLOW",
        title: `Thu hồi công nợ ${overdueTotal.toLocaleString("vi-VN")} đ`,
        reasoning: `Có ${overdueInvoices.length} hóa đơn chưa thu đủ tiền cần ưu tiên nhắc thanh toán trước kỳ khóa sổ.`,
        citedMetric: `${overdueInvoices.length} hóa đơn chưa tất toán`,
        suggestedAction: "Kích hoạt quy trình nhắc nợ tự động (không khóa cửa tự động) trong Automation Studio.",
        sourceModule: "Invoices & AR",
      });
    }

    if (retail.lowStockCount > 0) {
      recommendations.push({
        id: "rec-stock",
        priority: "MEDIUM",
        category: "MINIMART",
        title: `Bổ sung tồn kho cho ${retail.lowStockCount} SKU Mini Mart`,
        reasoning: `Có ${retail.lowStockCount} sản phẩm chạm ngưỡng tồn tối thiểu và ${retail.outstandingContainers} vỏ bình đang lưu hành ngoài phòng.`,
        citedMetric: `${retail.lowStockCount} SKU sắp hết hàng`,
        suggestedAction: "Tạo đề xuất PO nháp trong Procurement hoặc kiểm kê lại Mini Mart.",
        sourceModule: "Mini Mart",
      });
    }

    if (openMaintenance > 0) {
      recommendations.push({
        id: "rec-maint",
        priority: openMaintenance >= 3 ? "HIGH" : "LOW",
        category: "MAINTENANCE",
        title: `Xử lý ${openMaintenance} phiếu bảo trì đang mở`,
        reasoning: "Bảo trì nhanh giúp giữ trải nghiệm cư dân và hạn chế chi phí phát sinh leo thang.",
        citedMetric: `${openMaintenance} phiếu OPEN/IN_PROGRESS`,
        suggestedAction: "Phân công kỹ thuật viên và cập nhật chi phí thực tế sau nghiệm thu.",
        sourceModule: "Maintenance",
      });
    }

    if (occ.expiring30 > 0) {
      recommendations.push({
        id: "rec-renew",
        priority: "MEDIUM",
        category: "OCCUPANCY",
        title: `${occ.expiring30} hợp đồng hết hạn trong 30 ngày tới`,
        reasoning: "Liên hệ gia hạn sớm giúp duy trì tỷ lệ lấp đầy ổn định và tránh gián đoạn dòng tiền.",
        citedMetric: `${occ.expiring30} HĐ sắp hết hạn`,
        suggestedAction: "Gửi đề xuất gia hạn kèm ưu đãi kỳ hạn 12 tháng.",
        sourceModule: "Contracts",
      });
    }

    if (recommendations.length === 0) {
      recommendations.push({
        id: "rec-healthy",
        priority: "LOW",
        category: "CASHFLOW",
        title: "Vận hành ổn định trong kỳ báo cáo",
        reasoning: "Chưa phát hiện cảnh báo nghiêm trọng về tồn kho, công nợ hay bảo trì từ dữ liệu hiện tại.",
        citedMetric: `Lấp đầy ${occ.occupancyRatePercent}%`,
        suggestedAction: "Tiếp tục rà soát Trung tâm Đối soát trước khi khóa sổ tháng.",
        sourceModule: "Reconciliation Center",
      });
    }

    return {
      provider: "LOCAL_RULE",
      cadence,
      organizationId,
      period: activePeriod,
      generatedAt: new Date().toISOString(),
      headline: `Bản tin điều hành (${cadence === "DAILY" ? "Ngày" : cadence === "WEEKLY" ? "Tuần" : "Tháng"}) — Lấp đầy ${occ.occupancyRatePercent}%, Doanh thu ghi nhận ${profit.recognizedRevenue.toLocaleString("vi-VN")} đ.`,
      highlights: [
        { label: "Tỷ lệ lấp đầy", value: `${occ.occupancyRatePercent}% (${occ.occupied}/${occ.total})`, source: "Rooms" },
        { label: "Doanh thu HĐ thực tế", value: `${profit.recognizedRevenue.toLocaleString("vi-VN")} đ`, source: "ProfitabilityService (ACTUAL_OPERATION)" },
        { label: "Tiền thực thu", value: `${profit.cashCollected.toLocaleString("vi-VN")} đ`, source: "Invoices/Payments" },
        { label: "DT Mini Mart ròng", value: `${retail.revenue.toLocaleString("vi-VN")} đ`, source: "MiniMartService" },
        { label: "Công nợ chưa thu", value: `${overdueTotal.toLocaleString("vi-VN")} đ`, source: "Invoices" },
      ],
      recommendations,
      disclaimer:
        "Phân tích được tính toán hoàn toàn cục bộ từ dữ liệu IndexedDB hiện tại bằng LocalRuleProvider (không yêu cầu API key, không bịa đặt số liệu).",
    };
  },
};

/**
 * Placeholder server-proxy Gemini provider (never exposes API keys in client bundle).
 * Falls back cleanly to LocalRuleProvider when proxy route is not configured.
 */
export const GeminiProxyProvider: AIPropertyIntelligenceProvider = {
  mode: "GEMINI_PROXY",
  async generateBriefing(input) {
    try {
      const resp = await fetch("/api/ai/host-assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationId: input.organizationId,
          period: input.period,
          cadence: input.cadence || "MONTHLY",
        }),
      });
      if (!resp.ok) {
        return LocalRuleProvider.generateBriefing(input);
      }
      const data = (await resp.json()) as ExecutiveBriefing;
      if (data && data.headline && Array.isArray(data.recommendations)) {
        return data;
      }
    } catch {
      // Safe fallback to LocalRuleProvider when running static Vercel demo without AI proxy
    }
    return LocalRuleProvider.generateBriefing(input);
  },
};

export const AIPropertyIntelligenceService = {
  LocalRuleProvider,
  GeminiProxyProvider,

  getProvider(mode: AIProviderMode = "LOCAL_RULE"): AIPropertyIntelligenceProvider {
    if (mode === "GEMINI_PROXY") return GeminiProxyProvider;
    return LocalRuleProvider;
  },
};
