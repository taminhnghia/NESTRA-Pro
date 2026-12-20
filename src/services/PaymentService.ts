import { Invoice, PaymentAllocation, PaymentRecord } from "@/src/types/domain";
import { safeNumber } from "@/src/utils/format";

export const PaymentService = {
  /**
   * Records a validated payment with independent PaymentRecord + PaymentAllocation.
   * Rejects negative/NaN, duplicate idempotency keys, and silent overpayment dropping.
   */
  recordPayment(
    invoice: Invoice,
    existingPayments: PaymentRecord[],
    input: {
      amount: number;
      method: PaymentRecord["method"];
      collectedBy: string;
      idempotencyKey?: string;
      reference?: string;
      note?: string;
    }
  ): { ok: boolean; payment?: PaymentRecord; updatedInvoice?: Invoice; error?: string } {
    if (invoice.status === "CANCELLED" || invoice.status === "DRAFT" || invoice.status === "PENDING_DATA") {
      return { ok: false, error: "Chỉ được thu tiền đối với hóa đơn đã phát hành." };
    }

    const amount = safeNumber(input.amount, NaN);
    if (!Number.isFinite(amount) || amount <= 0) {
      return { ok: false, error: "Số tiền thanh toán phải là số dương hợp lệ." };
    }

    const outstanding = this.calculateInvoiceOutstanding(invoice, existingPayments);
    if (outstanding <= 0) {
      return { ok: false, error: "Hóa đơn này đã thanh toán đủ (chống ghi trùng)." };
    }

    if (amount > outstanding) {
      return {
        ok: false,
        error: `Số tiền thanh toán (${amount.toLocaleString("vi-VN")} đ) vượt quá số nợ còn lại (${outstanding.toLocaleString("vi-VN")} đ). Vui lòng xử lý rõ số dư thừa.`,
      };
    }

    const idemKey =
      input.idempotencyKey || `idem-${invoice.id}-${invoice.paidAmount}-${Math.round(amount)}`;
    const dup = existingPayments.some(
      (p) => p.idempotencyKey === idemKey && p.status !== "REVERSED" && p.status !== "CANCELLED"
    );
    if (dup) {
      return { ok: false, error: "Giao dịch thanh toán trùng lặp (idempotency check)." };
    }

    const nowISO = new Date().toISOString();
    const paymentId = `pay-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const roundedAmount = Math.round(amount);
    const allocation: PaymentAllocation = {
      id: `pal-${Date.now()}-${Math.random().toString(36).slice(2, 4)}`,
      paymentId,
      invoiceId: invoice.id,
      amount: roundedAmount,
      createdAt: nowISO,
    };

    const payment: PaymentRecord = {
      id: paymentId,
      invoiceId: invoice.id,
      organizationId: invoice.organizationId,
      tenantId: invoice.tenantId,
      amount: roundedAmount,
      currency: "VND",
      method: input.method,
      paidAt: nowISO.slice(0, 10),
      reference: input.reference?.trim() || `TX-${Date.now().toString().slice(-6)}`,
      idempotencyKey: idemKey,
      status: "CONFIRMED",
      collectedBy: input.collectedBy,
      note: input.note,
      allocations: [allocation],
      refundedAmount: 0,
    };

    const newPaid = Math.min(invoice.totalAmount, Math.round(invoice.paidAmount + roundedAmount));
    const newStatus: Invoice["status"] =
      newPaid >= invoice.totalAmount ? "PAID" : "PARTIALLY_PAID";

    return {
      ok: true,
      payment,
      updatedInvoice: { ...invoice, paidAmount: newPaid, status: newStatus },
    };
  },

  calculateInvoiceOutstanding(invoice: Invoice, payments: PaymentRecord[] = []): number {
    if (invoice.status === "CANCELLED") return 0;
    const relevant = payments.filter((p) => {
      if (p.status === "REVERSED" || p.status === "CANCELLED" || p.status === "FAILED" || p.status === "PENDING") {
        return false;
      }
      if (p.allocations && p.allocations.length > 0) {
        return p.allocations.some((a) => a.invoiceId === invoice.id && !a.reversed);
      }
      return p.invoiceId === invoice.id;
    });

    if (relevant.length === 0) {
      return Math.max(0, Math.round(invoice.totalAmount - safeNumber(invoice.paidAmount, 0)));
    }

    let validAlloc = 0;
    for (const p of relevant) {
      const refunded = safeNumber(p.refundedAmount, 0);
      if (p.allocations && p.allocations.length > 0) {
        for (const a of p.allocations) {
          if (a.invoiceId === invoice.id && !a.reversed) {
            validAlloc += Math.max(0, a.amount - refunded);
          }
        }
      } else {
        validAlloc += Math.max(0, p.amount - refunded);
      }
    }
    return Math.max(0, Math.round(invoice.totalAmount - validAlloc));
  },

  reversePayment(
    payment: PaymentRecord,
    invoice: Invoice,
    reason: string
  ): { ok: boolean; updatedPayment?: PaymentRecord; updatedInvoice?: Invoice; error?: string } {
    if (payment.status === "REVERSED" || payment.status === "CANCELLED") {
      return { ok: false, error: "Giao dịch này đã bị đảo trước đó." };
    }
    if (!reason.trim()) {
      return { ok: false, error: "Bắt buộc nhập lý do khi đảo hoặc hoàn giao dịch." };
    }
    const nowISO = new Date().toISOString();
    const updatedPayment: PaymentRecord = {
      ...payment,
      status: "REVERSED",
      reversedAt: nowISO,
      reversalReason: reason.trim(),
      allocations: payment.allocations?.map((a) => ({ ...a, reversed: true })),
    };
    const newPaid = Math.max(0, Math.round(invoice.paidAmount - payment.amount));
    const updatedInvoice: Invoice = {
      ...invoice,
      paidAmount: newPaid,
      status: newPaid === 0 ? "ISSUED" : newPaid < invoice.totalAmount ? "PARTIALLY_PAID" : "PAID",
    };
    return { ok: true, updatedPayment, updatedInvoice };
  },
};

export interface DebtAgingReport {
  totalBilled: number;
  totalCollected: number;
  totalOutstanding: number;
  notDue: number;
  dueToday: number;
  overdueTotal: number;
  days1To7: number;
  days8To15: number;
  days16To30: number;
  days8To30: number;
  days31To60: number;
  days61To90: number;
  over60Days: number;
  over90Days: number;
}

export const DebtService = {
  computeAgingReport(invoices: Invoice[], referenceDate = new Date().toISOString().slice(0, 10)): DebtAgingReport {
    const valid = invoices.filter((i) => !["CANCELLED", "DRAFT"].includes(i.status));
    const refTs = new Date(referenceDate).getTime();

    let totalBilled = 0;
    let totalCollected = 0;
    let totalOutstanding = 0;
    let notDue = 0;
    let dueToday = 0;
    let overdueTotal = 0;
    let days1To7 = 0;
    let days8To15 = 0;
    let days16To30 = 0;
    let days31To60 = 0;
    let days61To90 = 0;
    let over90Days = 0;

    for (const inv of valid) {
      totalBilled += safeNumber(inv.totalAmount, 0);
      totalCollected += safeNumber(inv.paidAmount, 0);
      const remain = Math.max(0, safeNumber(inv.totalAmount, 0) - safeNumber(inv.paidAmount, 0));
      if (remain <= 0) continue;
      totalOutstanding += remain;

      const dueTs = new Date(inv.dueDate).getTime();
      const diffDays = Number.isFinite(dueTs) ? Math.floor((refTs - dueTs) / (1000 * 60 * 60 * 24)) : 0;

      if (diffDays < 0) notDue += remain;
      else if (diffDays === 0) dueToday += remain;
      else {
        overdueTotal += remain;
        if (diffDays <= 7) days1To7 += remain;
        else if (diffDays <= 15) days8To15 += remain;
        else if (diffDays <= 30) days16To30 += remain;
        else if (diffDays <= 60) days31To60 += remain;
        else if (diffDays <= 90) days61To90 += remain;
        else over90Days += remain;
      }
    }

    return {
      totalBilled: Math.round(totalBilled),
      totalCollected: Math.round(totalCollected),
      totalOutstanding: Math.round(totalOutstanding),
      notDue: Math.round(notDue),
      dueToday: Math.round(dueToday),
      overdueTotal: Math.round(overdueTotal),
      days1To7: Math.round(days1To7),
      days8To15: Math.round(days8To15),
      days16To30: Math.round(days16To30),
      days8To30: Math.round(days8To15 + days16To30),
      days31To60: Math.round(days31To60),
      days61To90: Math.round(days61To90),
      over60Days: Math.round(days61To90 + over90Days),
      over90Days: Math.round(over90Days),
    };
  },
};
