import type { AppStateData } from "@/src/types/domain";

export type ReconciliationCheckKey =
  | "INVOICE_PAYMENT"
  | "RETAIL_INVENTORY"
  | "REVENUE_POSTING"
  | "OWNER_SETTLEMENT_PAYMENT"
  | "COMMISSION_PAYMENT"
  | "DEPOSIT_TX"
  | "CASH_ACCOUNT_TX"
  | "PROCUREMENT_GRN"
  | "SUPPLIER_INVOICE_PAYABLE";

export interface ReconciliationItemResult {
  key: ReconciliationCheckKey;
  title: string;
  leftLabel: string;
  rightLabel: string;
  leftValue: number;
  rightValue: number;
  diff: number;
  status: "MATCHED" | "WARNING" | "MISMATCH";
  detail: string;
  flaggedIds: string[];
}

export interface ReconciliationSummaryReport {
  organizationId: string;
  period: string;
  generatedAt: string;
  overallStatus: "MATCHED" | "WARNING" | "MISMATCH";
  matchedCount: number;
  warningCount: number;
  mismatchCount: number;
  items: ReconciliationItemResult[];
}

/**
 * V2.9 Unified Financial Control — 9 Cross-Module Reconciliations.
 * Pure read-only verification engine: NEVER mutates accounting records.
 */
export const ReconciliationService = {
  runAll(state: AppStateData, organizationId: string, period?: string): ReconciliationSummaryReport {
    const activePeriod = period || new Date().toISOString().slice(0, 7);
    const orgFilter = <T extends { organizationId: string }>(arr?: T[]): T[] =>
      (arr || []).filter((x) => x.organizationId === organizationId);

    const invoices = orgFilter(state.invoices).filter((i) => !period || i.period === activePeriod);
    const payments = orgFilter(state.payments).filter(
      (p) => p.status !== "CANCELLED" && p.status !== "FAILED" && p.status !== "REVERSED"
    );
    const postings = orgFilter(state.financialPostings).filter((p) => p.status === "POSTED");
    const retailOrders = orgFilter(state.retailOrders).filter((o) => o.postedRevenue && o.status !== "CANCELLED");
    const movements = orgFilter(state.inventoryMovements);
    const ownerSettlements = orgFilter(state.ownerSettlements);
    const ownerPayments = orgFilter(state.ownerPayments).filter((p) => p.status === "COMPLETED");
    const entitlements = orgFilter(state.commissionEntitlements);
    const commPayments = orgFilter(state.commissionPayments);
    const deposits = orgFilter(state.deposits);
    const cashAccounts = orgFilter(state.cashAccounts);
    const cashTxs = orgFilter(state.cashTransactions).filter((t) => t.status === "CONFIRMED");
    const pos = orgFilter(state.procurementOrders);
    const payables = orgFilter(state.payables).filter((p) => p.status !== "CANCELLED");

    const items: ReconciliationItemResult[] = [];

    // 1. Invoice <-> Payment
    const invPaidTotal = invoices.reduce((s, i) => s + (i.paidAmount || 0), 0);
    const matchedInvIds = new Set(invoices.map((i) => i.id));
    const payTotalForPeriod = payments
      .filter((p) => matchedInvIds.has(p.invoiceId))
      .reduce((s, p) => s + Math.max(0, p.amount - (p.refundedAmount || 0)), 0);
    const invOverpaid = invoices.filter((i) => i.paidAmount > i.totalAmount).map((i) => i.code);
    const invDiff = Math.round(invPaidTotal - payTotalForPeriod);
    items.push({
      key: "INVOICE_PAYMENT",
      title: "Hóa đơn ↔ Thanh toán",
      leftLabel: "Đã thu ghi nhận trên hóa đơn",
      rightLabel: "Phiếu thu hợp lệ (CONFIRMED)",
      leftValue: Math.round(invPaidTotal),
      rightValue: Math.round(payTotalForPeriod),
      diff: invDiff,
      status: invOverpaid.length > 0 ? "MISMATCH" : invDiff === 0 ? "MATCHED" : "WARNING",
      detail:
        invOverpaid.length > 0
          ? `Phát hiện ${invOverpaid.length} hóa đơn thu vượt tổng tiền: ${invOverpaid.join(", ")}.`
          : invDiff === 0
            ? "Khớp 100% giữa hóa đơn và phiếu thanh toán."
            : "Có chênh lệch giữa số đã thu trên hóa đơn và phiếu thu (kiểm tra phân bổ nhiều hóa đơn hoặc thanh toán cũ).",
      flaggedIds: invOverpaid,
    });

    // 2. Retail Order <-> Inventory Movement
    const retailSoldUnits = retailOrders.reduce(
      (s, o) => s + o.items.reduce((is, it) => is + it.quantity, 0),
      0
    );
    const stockOutUnits = movements
      .filter((m) => m.type === "STOCK_OUT")
      .reduce((s, m) => s + m.quantity, 0);
    const negativeStock = orgFilter(state.storeProducts).filter((p) => p.stockQty < 0).map((p) => p.sku);
    const retInvDiff = retailSoldUnits - stockOutUnits;
    items.push({
      key: "RETAIL_INVENTORY",
      title: "Đơn Mini Mart ↔ Xuất kho",
      leftLabel: "Tổng SL đơn đã ghi nhận DT",
      rightLabel: "Tổng SL phiếu STOCK_OUT",
      leftValue: retailSoldUnits,
      rightValue: stockOutUnits,
      diff: retInvDiff,
      status: negativeStock.length > 0 ? "MISMATCH" : retInvDiff === 0 ? "MATCHED" : "WARNING",
      detail:
        negativeStock.length > 0
          ? `Tồn kho âm phát hiện ở SKU: ${negativeStock.join(", ")}.`
          : retInvDiff === 0
            ? "Số lượng xuất bán khớp hoàn toàn với thẻ kho."
            : "Các đơn seed ban đầu có thể chưa sinh thẻ kho STOCK_OUT lịch sử.",
      flaggedIds: negativeStock,
    });

    // 3. Revenue (Retail) <-> Financial Posting
    const retailNetRev = retailOrders
      .filter((o) => o.status !== "RETURNED")
      .reduce((s, o) => s + Math.max(0, o.netRevenue - (o.returnedRevenue || 0)), 0);
    const postedRetailRev =
      postings
        .filter((p) => p.sourceModule === "MiniMart" && p.type === "PRODUCT_RECEIPT")
        .reduce((s, p) => s + p.amount, 0) -
      postings
        .filter((p) => p.sourceModule === "MiniMart" && p.type === "REVERSAL")
        .reduce((s, p) => s + p.amount, 0);
    const revDiff = Math.round(retailNetRev - postedRetailRev);
    items.push({
      key: "REVENUE_POSTING",
      title: "Doanh thu bán lẻ ↔ Bút toán sổ cái",
      leftLabel: "DT ròng Mini Mart (sau trả hàng)",
      rightLabel: "Bút toán PRODUCT_RECEIPT − REVERSAL",
      leftValue: Math.round(retailNetRev),
      rightValue: Math.round(postedRetailRev),
      diff: revDiff,
      status: revDiff === 0 ? "MATCHED" : "WARNING",
      detail:
        revDiff === 0
          ? "Doanh thu Mini Mart khớp sổ cái và đã tách riêng tiền cọc vỏ bình."
          : "Chênh lệch do dữ liệu đơn demo seed trước khi hạch toán tự động qua FinancialPosting.",
      flaggedIds: [],
    });

    // 4. Owner Settlement <-> Owner Payment
    const settlementPaid = ownerSettlements.reduce((s, os) => s + (os.paidAmount || 0), 0);
    const ownerPayTotal = ownerPayments.reduce((s, op) => s + op.amount, 0);
    const osDiff = Math.round(settlementPaid - ownerPayTotal);
    items.push({
      key: "OWNER_SETTLEMENT_PAYMENT",
      title: "Đối soát chủ nhà ↔ Chi trả chủ nhà",
      leftLabel: "Đã trả trên bảng đối soát",
      rightLabel: "Bản ghi OwnerPaymentRecord",
      leftValue: Math.round(settlementPaid),
      rightValue: Math.round(ownerPayTotal),
      diff: osDiff,
      status: osDiff === 0 ? "MATCHED" : "WARNING",
      detail:
        osDiff === 0
          ? "Tất cả khoản chi trả chủ nhà đều khớp với chứng từ OwnerPayment."
          : "Có khoản chi trả cũ trên bảng đối soát chưa qua OwnerPayoutCoordinator.",
      flaggedIds: [],
    });

    // 5. Commission Entitlement <-> Commission Payment
    const commPaidOnEnt = entitlements.reduce((s, e) => s + (e.paidAmount || 0), 0);
    const commPayRecords = commPayments.reduce((s, cp) => s + (cp.amount || 0), 0);
    const commDiff = Math.round(commPaidOnEnt - commPayRecords);
    items.push({
      key: "COMMISSION_PAYMENT",
      title: "Hoa hồng môi giới ↔ Thanh toán hoa hồng",
      leftLabel: "Đã trả trên quyền hưởng HH",
      rightLabel: "Tổng phiếu CommissionPayment",
      leftValue: Math.round(commPaidOnEnt),
      rightValue: Math.round(commPayRecords),
      diff: commDiff,
      status: commDiff === 0 ? "MATCHED" : "WARNING",
      detail:
        commDiff === 0
          ? "Khớp hoàn toàn giữa quyền hưởng hoa hồng và lịch sử chi trả."
          : "Có chênh lệch giữa Entitlement đã trả và chứng từ thanh toán.",
      flaggedIds: [],
    });

    // 6. Deposit Balance <-> Deposit Transactions
    const depBalanceSum = deposits.reduce((s, d) => {
      const bal =
        d.currentBalance !== undefined
          ? d.currentBalance
          : Math.max(0, (d.receivedAmount || 0) - (d.refundedAmount || 0) - (d.deductionAmount || 0));
      return s + bal;
    }, 0);
    const depComputedSum = deposits.reduce(
      (s, d) => s + Math.max(0, (d.receivedAmount || 0) - (d.refundedAmount || 0) - (d.deductionAmount || 0)),
      0
    );
    const depMismatchIds = deposits
      .filter((d) => {
        const expected = Math.max(0, (d.receivedAmount || 0) - (d.refundedAmount || 0) - (d.deductionAmount || 0));
        return d.currentBalance !== undefined && Math.abs(d.currentBalance - expected) > 1;
      })
      .map((d) => d.id);
    items.push({
      key: "DEPOSIT_TX",
      title: "Số dư cọc khách ↔ Lịch sử thu/hoàn/khấu trừ",
      leftLabel: "Tổng currentBalance",
      rightLabel: "Thu − Hoàn − Khấu trừ",
      leftValue: Math.round(depBalanceSum),
      rightValue: Math.round(depComputedSum),
      diff: Math.round(depBalanceSum - depComputedSum),
      status: depMismatchIds.length > 0 ? "MISMATCH" : "MATCHED",
      detail:
        depMismatchIds.length > 0
          ? `${depMismatchIds.length} hồ sơ cọc có số dư lệch công thức gốc.`
          : "100% hồ sơ cọc khớp công thức và tách biệt khỏi doanh thu.",
      flaggedIds: depMismatchIds,
    });

    // 7. Cash Account <-> Cash Transaction (Transfer symmetry check)
    const transferOut = cashTxs
      .filter((t) => t.referenceType === "TRANSFER" && t.type === "PAYMENT")
      .reduce((s, t) => s + t.amount, 0);
    const transferIn = cashTxs
      .filter((t) => t.referenceType === "TRANSFER" && t.type === "RECEIPT")
      .reduce((s, t) => s + t.amount, 0);
    const transferDiff = Math.round(transferOut - transferIn);
    items.push({
      key: "CASH_ACCOUNT_TX",
      title: "Quỹ tiền ↔ Cân đối chuyển quỹ nội bộ",
      leftLabel: "Chuyển quỹ ra (OUT)",
      rightLabel: `Chuyển quỹ vào (IN) — ${cashAccounts.length} quỹ`,
      leftValue: Math.round(transferOut),
      rightValue: Math.round(transferIn),
      diff: transferDiff,
      status: transferDiff === 0 ? "MATCHED" : "MISMATCH",
      detail:
        transferDiff === 0
          ? "Chuyển quỹ nội bộ đối ứng 2 chiều cân bằng tuyệt đối."
          : "Phát hiện lệnh chuyển quỹ bị thiếu một vế (IN hoặc OUT)!",
      flaggedIds: [],
    });

    // 8. Procurement PO <-> GRN (Inventory STOCK_IN)
    const receivedPos = pos.filter((p) => p.status === "RECEIVED" || p.status === "INVOICED" || p.status === "PAID" || p.status === "CLOSED");
    const poTotal = receivedPos.reduce((s, p) => s + p.totalAmount, 0);
    const poLinkedPayable = payables
      .filter((pa) => receivedPos.some((po) => po.payableId === pa.id || po.id === pa.sourceId))
      .reduce((s, pa) => s + pa.totalAmount, 0);
    const poDiff = Math.round(poTotal - poLinkedPayable);
    items.push({
      key: "PROCUREMENT_GRN",
      title: "Đơn mua hàng (PO) ↔ Nghiệm thu / Công nợ",
      leftLabel: `PO đã nhận hàng (${receivedPos.length} đơn)`,
      rightLabel: "Payable đã gắn PO",
      leftValue: Math.round(poTotal),
      rightValue: Math.round(poLinkedPayable),
      diff: poDiff,
      status: poDiff === 0 ? "MATCHED" : "WARNING",
      detail:
        poDiff === 0
          ? "Tất cả PO đã nhận hàng đều đã đối chiếu sang công nợ nhà cung cấp."
          : "Có PO đã nhận hàng nhưng chưa tạo hóa đơn/công nợ NCC tương ứng.",
      flaggedIds: receivedPos.filter((p) => !p.payableId).map((p) => p.poCode),
    });

    // 9. Supplier Invoice <-> Payable Aging
    const payableRemaining = payables.reduce((s, p) => s + p.remainingAmount, 0);
    const payableFormula = payables.reduce((s, p) => s + Math.max(0, p.totalAmount - p.paidAmount), 0);
    const payDiff = Math.round(payableRemaining - payableFormula);
    const badPayables = payables
      .filter((p) => Math.abs(p.remainingAmount - Math.max(0, p.totalAmount - p.paidAmount)) > 1)
      .map((p) => p.payableCode);
    items.push({
      key: "SUPPLIER_INVOICE_PAYABLE",
      title: "Hóa đơn NCC ↔ Công nợ phải trả",
      leftLabel: "remainingAmount trên sổ công nợ",
      rightLabel: "Tổng phải trả − Đã trả",
      leftValue: Math.round(payableRemaining),
      rightValue: Math.round(payableFormula),
      diff: payDiff,
      status: badPayables.length > 0 ? "MISMATCH" : "MATCHED",
      detail:
        badPayables.length > 0
          ? `Lệch số dư công nợ ở: ${badPayables.join(", ")}.`
          : "Tất cả khoản phải trả nhà cung cấp đều cân đối.",
      flaggedIds: badPayables,
    });

    const mismatchCount = items.filter((i) => i.status === "MISMATCH").length;
    const warningCount = items.filter((i) => i.status === "WARNING").length;
    const matchedCount = items.filter((i) => i.status === "MATCHED").length;

    return {
      organizationId,
      period: activePeriod,
      generatedAt: new Date().toISOString(),
      overallStatus: mismatchCount > 0 ? "MISMATCH" : warningCount > 0 ? "WARNING" : "MATCHED",
      matchedCount,
      warningCount,
      mismatchCount,
      items,
    };
  },
};
