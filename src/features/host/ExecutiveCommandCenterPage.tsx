import { useMemo } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, BarChart3, ShieldCheck } from "lucide-react";
import { useApp } from "@/src/contexts/AppContext";
import { MiniMartService } from "@/src/services/MiniMartService";
import { formatVND } from "@/src/utils/format";

function safePct(numerator: number, denominator: number): number {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator <= 0) {
    return 0;
  }
  return Math.round((numerator / denominator) * 1000) / 10;
}

function safeRatio(numerator: number, denominator: number): number {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator <= 0) {
    return 0;
  }
  return Math.round(numerator / denominator);
}

export function ExecutiveCommandCenterPage() {
  const { state, activeOrganization, language } = useApp();
  const orgId = activeOrganization?.id || "";

  const metrics = useMemo(() => {
    const rooms = state.rooms.filter((r) => r.organizationId === orgId);
    const activeRooms = rooms.filter((r) => r.operationalStatus !== "INACTIVE" && r.status !== "INACTIVE");
    const occupiedRooms = activeRooms.filter((r) => r.status === "OCCUPIED" || r.occupancyState === "OCCUPIED");
    const vacantRooms = activeRooms.filter((r) => r.status === "AVAILABLE" || r.status === "UNCONFIRMED");

    const invoices = state.invoices.filter((i) => i.organizationId === orgId && i.status !== "CANCELLED");
    const issuedInvoices = invoices.filter((i) => i.status !== "DRAFT");
    const billedRevenue = issuedInvoices.reduce((s, i) => s + i.totalAmount, 0);
    const cashCollected = issuedInvoices.reduce((s, i) => s + i.paidAmount, 0);
    const receivable = issuedInvoices.reduce((s, i) => s + Math.max(0, i.totalAmount - i.paidAmount), 0);

    const payables = (state.payables || []).filter(
      (p) => p.organizationId === orgId && p.status !== "CANCELLED"
    );
    const totalPayable = payables.reduce((s, p) => s + Math.max(0, p.remainingAmount), 0);

    const expenses = (state.expenses || []).filter((e) => e.organizationId === orgId);
    const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);

    const retailOrders = (state.retailOrders || []).filter((o) => o.organizationId === orgId);
    const storeProducts = (state.storeProducts || []).filter((p) => p.organizationId === orgId);
    const containerLedgers = (state.containerLedgers || []).filter((c) => c.organizationId === orgId);
    const retailKpis = MiniMartService.summarizeRetailKPIs(retailOrders, storeProducts, containerLedgers);

    const deposits = state.deposits.filter((d) => d.organizationId === orgId);
    const depositHeld = deposits.reduce(
      (s, d) =>
        s +
        (d.currentBalance ??
          Math.max(0, d.receivedAmount - d.refundedAmount - d.deductionAmount + (d.adjustmentNetAmount ?? 0))),
      0
    );

    const occupancyPct = safePct(occupiedRooms.length, activeRooms.length);
    const collectionRatePct = safePct(cashCollected, billedRevenue);
    const retailGrossMarginPct = safePct(retailKpis.grossProfit, retailKpis.revenue);
    const totalRevenue = billedRevenue + retailKpis.revenue;
    const totalOperatingCost = totalExpenses + retailKpis.cogs;
    const operatingProfit = totalRevenue - totalOperatingCost;
    const cashFlow = cashCollected + retailKpis.revenue - totalExpenses;
    const vacancyLoss = vacantRooms.reduce((s, r) => s + Math.max(0, r.baseRent), 0);
    const revpar = safeRatio(billedRevenue, activeRooms.length);

    return {
      roomCount: rooms.length,
      activeRoomCount: activeRooms.length,
      occupiedCount: occupiedRooms.length,
      vacantCount: vacantRooms.length,
      occupancyPct,
      billedRevenue,
      cashCollected,
      collectionRatePct,
      receivable,
      totalPayable,
      totalExpenses,
      operatingProfit,
      cashFlow,
      vacancyLoss,
      revpar,
      depositHeld,
      retailRevenue: retailKpis.revenue,
      retailGrossProfit: retailKpis.grossProfit,
      retailGrossMarginPct,
      retailOrderCount: retailKpis.orderCount,
      idempotencyCount: (state.idempotencyRegistry || []).filter((r) => r.organizationId === orgId).length,
      auditCount: state.auditLogs.filter((a) => !a.organizationId || a.organizationId === orgId).length,
    };
  }, [state, orgId]);

  if (!orgId) {
    return (
      <div className="p-8 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 text-sm text-[#64748B]">
        Vui lòng chọn tổ chức quản lý để xem Executive Command Center.
      </div>
    );
  }

  const cards = [
    {
      label: "Tỷ lệ lấp đầy thực tế",
      value: `${metrics.occupancyPct}%`,
      sub: `${metrics.occupiedCount}/${metrics.activeRoomCount} phòng đang khai thác`,
      to: "/host/room-360",
      tone: "text-[#007F64] dark:text-[#00A982]",
    },
    {
      label: "Doanh thu phát hành (HĐ + Mini Mart)",
      value: formatVND(metrics.billedRevenue + metrics.retailRevenue, false, language),
      sub: `HĐ thuê: ${formatVND(metrics.billedRevenue, true, language)} · Bán lẻ: ${formatVND(metrics.retailRevenue, true, language)}`,
      to: "/host/invoices",
    },
    {
      label: "Tiền thực thu (HĐ thuê)",
      value: formatVND(metrics.cashCollected, false, language),
      sub: `Tỷ lệ thu: ${metrics.collectionRatePct}%`,
      to: "/host/cashbook",
      tone: "text-[#007F64] dark:text-[#00A982]",
    },
    {
      label: "Phải thu khách (Receivable)",
      value: formatVND(metrics.receivable, false, language),
      sub: "Chỉ tính hóa đơn đã phát hành",
      to: "/host/debt-collection",
      tone: metrics.receivable > 0 ? "text-amber-600 dark:text-amber-400" : "",
    },
    {
      label: "Phải trả NCC / Chủ nhà (Payable)",
      value: formatVND(metrics.totalPayable, false, language),
      sub: "Chưa thanh toán trong sổ công nợ",
      to: "/host/accounts-payable",
      tone: metrics.totalPayable > 0 ? "text-[#FF6846]" : "",
    },
    {
      label: "Lợi nhuận vận hành (Operating Profit)",
      value: formatVND(metrics.operatingProfit, false, language),
      sub: `Trừ chi phí VH ${formatVND(metrics.totalExpenses, true, language)} & COGS`,
      to: "/host/profitability",
      tone: metrics.operatingProfit >= 0 ? "text-[#007F64] dark:text-[#00A982]" : "text-[#FF6846]",
    },
    {
      label: "Dòng tiền thuần (ước từ thực thu)",
      value: formatVND(metrics.cashFlow, false, language),
      sub: "Không tính tiền cọc đang giữ",
      to: "/host/cash-flow",
    },
    {
      label: "Thất thoát do phòng trống (Vacancy Loss)",
      value: formatVND(metrics.vacancyLoss, false, language),
      sub: `${metrics.vacantCount} phòng trống × giá niêm yết thực từng phòng`,
      to: "/host/occupancy",
      tone: metrics.vacancyLoss > 0 ? "text-amber-600 dark:text-amber-400" : "",
    },
    {
      label: "RevPAR (trên phòng khai thác)",
      value: formatVND(metrics.revpar, false, language),
      sub: "Bảo vệ chia cho 0 khi tổ chức chưa có phòng",
      to: "/host/revenue",
    },
    {
      label: "Lợi nhuận gộp Mini Mart",
      value: formatVND(metrics.retailGrossProfit, false, language),
      sub: `Biên gộp: ${metrics.retailGrossMarginPct}% (${metrics.retailOrderCount} đơn)`,
      to: "/host/mini-mart",
      tone: "text-[#007F64] dark:text-[#00A982]",
    },
    {
      label: "Tiền cọc đang giữ (riêng biệt)",
      value: formatVND(metrics.depositHeld, false, language),
      sub: "Tuyệt đối tách khỏi doanh thu & lợi nhuận",
      to: "/host/deposits",
    },
    {
      label: "Bằng chứng kiểm soát V3",
      value: `${metrics.idempotencyCount} TX / ${metrics.auditCount} Log`,
      sub: "Idempotency SHA-256 & Audit trail cục bộ",
      to: "/host/data-integrity",
      tone: "text-[#102A43] dark:text-white",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#102A43] dark:text-white flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[#00A982]" />
            Executive Command Center — {activeOrganization?.name}
          </h1>
          <p className="text-xs text-[#64748B] mt-0.5">
            Số liệu thời gian thực tính trực tiếp từ IndexedDB tổ chức hiện tại — bảo vệ chia cho 0 (không phát sinh NaN / Infinity).
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/host/reconciliation"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold hover:border-[#00A982]"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-[#00A982]" /> Đối soát 9 cặp
          </Link>
          <Link
            to="/host/reports"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#102A43] text-white text-xs font-semibold hover:bg-[#007F64]"
          >
            Trung tâm báo cáo
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {cards.map((c) => (
          <Link
            key={c.label}
            to={c.to}
            className="group p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 hover:border-[#00A982] transition-colors flex flex-col justify-between"
          >
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs font-medium text-[#64748B] dark:text-slate-400">{c.label}</p>
              <ArrowUpRight className="w-4 h-4 text-[#CBD5E1] group-hover:text-[#00A982] shrink-0" />
            </div>
            <p className={`font-mono text-xl font-bold tabular-nums mt-2 ${c.tone || "text-[#102A43] dark:text-white"}`}>
              {c.value}
            </p>
            <p className="text-[11px] text-[#64748B] dark:text-slate-400 mt-1.5 leading-snug">{c.sub}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
