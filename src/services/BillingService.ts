import {
  Contract,
  Invoice,
  InvoiceItem,
  InvoiceStatus,
  MeterReading,
  PricingRule,
  Room,
  Tenant,
} from "@/src/types/domain";
import { getPeriodDateRange } from "@/src/utils/format";
import { ContractService } from "./ContractService";
import { PricingService } from "./PricingService";

function getActiveDaysInPeriod(
  contract: Contract,
  periodStart: string,
  periodEndExclusive: string
): { activeDays: number; totalDays: number } {
  const pStart = new Date(periodStart).getTime();
  const pEnd = new Date(periodEndExclusive).getTime();
  const totalDays = Math.max(1, Math.round((pEnd - pStart) / (1000 * 60 * 60 * 24)));
  const cStart = new Date(contract.startDate).getTime();
  const effectiveEndStr =
    contract.actualEndDate && contract.actualEndDate < contract.endDate
      ? contract.actualEndDate
      : contract.endDate;
  const cEnd = new Date(effectiveEndStr).getTime();
  const overlapStart = Math.max(pStart, cStart);
  const overlapEnd = Math.min(pEnd, cEnd);
  const activeDays = Math.max(0, Math.round((overlapEnd - overlapStart) / (1000 * 60 * 60 * 24)));
  return { activeDays, totalDays };
}

function isValidMeterReading(reading: MeterReading | undefined): reading is MeterReading {
  if (!reading) return false;
  if (reading.status === "CANCELLED" || reading.status === "DRAFT" || reading.status === "pending") {
    return false;
  }
  return Number.isFinite(reading.consumption) && reading.consumption >= 0;
}

export interface InvoiceMissingDataInfo {
  invoiceId: string;
  missingFields: string[];
  missingElectricity: boolean;
  missingWater: boolean;
  missingPricingRules: boolean;
  isComplete: boolean;
}

export interface InvoiceBuildContext {
  contracts: Contract[];
  rooms: Room[];
  tenants: Tenant[];
  pricingRules: PricingRule[];
  meterReadings: MeterReading[];
  existingInvoices: Invoice[];
  prorationPolicy?: "none" | "daily_actual" | "daily_30";
}

function buildInvoiceComputation(
  ctr: Contract,
  period: string,
  ctx: InvoiceBuildContext
): {
  items: InvoiceItem[];
  totalAmount: number;
  previousBalance: number;
  missingFields: string[];
  buildingId?: string;
} {
  const { start: periodStart, endExclusive: periodEndExclusive } = getPeriodDateRange(period);
  const prorationPolicy = ctx.prorationPolicy ?? "daily_actual";
  const room = ctx.rooms.find((r) => r.id === ctr.roomId);
  const tenant = ctx.tenants.find((t) => t.id === ctr.tenantId);
  const { activeDays, totalDays } = getActiveDaysInPeriod(ctr, periodStart, periodEndExclusive);
  const rentAmount = PricingService.calculateProratedRent(
    ctr.monthlyRent,
    activeDays,
    totalDays,
    prorationPolicy
  );

  const items: InvoiceItem[] = [
    {
      label:
        activeDays < totalDays
          ? `Tiền thuê phòng (${activeDays}/${totalDays} ngày)`
          : "Tiền thuê phòng",
      amount: rentAmount,
      category: "rent",
      quantity: activeDays < totalDays ? activeDays : 1,
      unit: activeDays < totalDays ? "ngày" : "tháng",
      unitPrice: activeDays < totalDays ? Math.round(ctr.monthlyRent / totalDays) : ctr.monthlyRent,
      sourceReference: ctr.code,
      calculationDetails:
        activeDays < totalDays
          ? `Phân bổ ${activeDays}/${totalDays} ngày theo hợp đồng`
          : "Trọn kỳ theo hợp đồng",
    },
  ];

  const elecReading = ctx.meterReadings.find(
    (m) => m.roomId === ctr.roomId && m.type === "electricity" && m.period === period && isValidMeterReading(m)
  );
  const waterReading = ctx.meterReadings.find(
    (m) => m.roomId === ctr.roomId && m.type === "water" && m.period === period && isValidMeterReading(m)
  );

  const rulePool =
    ctr.feeScheduleSnapshot && ctr.feeScheduleSnapshot.length > 0
      ? ctr.feeScheduleSnapshot
      : ctx.pricingRules;

  const basePricingCtx = {
    organizationId: ctr.organizationId,
    buildingId: room?.buildingId,
    roomTypeId: room?.roomType,
    roomId: room?.id,
    contractId: ctr.id,
    referenceDate: periodStart,
    occupants: tenant?.occupantsCount ?? 1,
    motorbikes: tenant?.vehiclesCount ?? 0,
    cars: tenant?.carsCount ?? 0,
    evVehicles: tenant?.evVehiclesCount ?? 0,
    area: room?.area ?? 0,
    electricityKwh: elecReading?.consumption,
    waterM3: waterReading?.consumption,
    daysActive: activeDays,
    daysInMonth: totalDays,
  };

  const resolvedRules = PricingService.resolveApplicableRules(rulePool, basePricingCtx);
  const missingFields: string[] = [];

  for (const rule of resolvedRules) {
    if (rule.feeType === "rent") continue;
    const line = PricingService.calculateRule(rule, basePricingCtx);
    if (line.status === "included" || line.status === "free") continue;
    if (line.amount === null) {
      missingFields.push(line.label);
      continue;
    }

    let finalAmount = line.amount;
    let sourceRef = rule.id;
    if (rule.feeType === "electricity" && elecReading) {
      finalAmount = elecReading.amount;
      sourceRef = elecReading.id;
    } else if (rule.feeType === "water" && waterReading) {
      finalAmount = waterReading.amount;
      sourceRef = waterReading.id;
    }

    if (finalAmount <= 0 && rule.calculationMethod !== "METER_BASED") continue;

    const category: InvoiceItem["category"] =
      rule.feeType === "electricity"
        ? "electricity"
        : rule.feeType === "water"
          ? "water"
          : rule.feeType.includes("parking") || rule.feeType === "ev_charging"
            ? "parking"
            : "service";

    items.push({
      label: line.label,
      amount: finalAmount,
      category,
      quantity: line.quantity,
      unit: line.unit,
      unitPrice: line.unitPrice ?? undefined,
      feeRuleId: rule.id,
      tariffVersion: rule.version,
      sourceReference: sourceRef,
      calculationDetails: line.note,
    });
  }

  const previousBalance = ctx.existingInvoices
    .filter(
      (i) =>
        i.contractId === ctr.id &&
        i.period < period &&
        !["CANCELLED", "PAID", "DRAFT"].includes(i.status)
    )
    .reduce((s, i) => s + Math.max(0, i.totalAmount - i.paidAmount), 0);

  return {
    items,
    totalAmount: items.reduce((sum, i) => sum + i.amount, 0),
    previousBalance,
    missingFields,
    buildingId: room?.buildingId,
  };
}

export const BillingService = {
  generateInvoiceCode(existingInvoices: Invoice[], period: string, offset = 0): string {
    const cleanPeriod = period.replace("-", "");
    const prefix = `PT-${cleanPeriod}-`;
    let maxSeq = 0;
    for (const inv of existingInvoices) {
      if (inv.code.startsWith(prefix)) {
        const n = Number(inv.code.slice(prefix.length));
        if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
      }
    }
    const existingSet = new Set(existingInvoices.map((i) => i.code));
    let next = maxSeq + 1 + offset;
    let code = `${prefix}${String(next).padStart(4, "0")}`;
    while (existingSet.has(code)) {
      next++;
      code = `${prefix}${String(next).padStart(4, "0")}`;
    }
    return code;
  },

  /**
   * V1.2 A01 — Inspects what data is missing from an invoice before issuing.
   */
  getMissingInvoiceData(
    invoice: Invoice,
    ctx: Pick<InvoiceBuildContext, "contracts" | "rooms" | "pricingRules" | "meterReadings">
  ): InvoiceMissingDataInfo {
    const fields = invoice.missingFields ? [...invoice.missingFields] : [];
    const lower = fields.map((f) => f.toLowerCase());
    const missingElectricity = lower.some((f) => f.includes("điện") || f.includes("elec"));
    const missingWater = lower.some((f) => f.includes("nước") || f.includes("water"));
    const missingPricingRules = lower.some((f) => f.includes("giá") || f.includes("phí"));
    return {
      invoiceId: invoice.id,
      missingFields: fields,
      missingElectricity,
      missingWater,
      missingPricingRules,
      isComplete: fields.length === 0,
    };
  },

  /**
   * V1.2 A01 — Validates whether an invoice is eligible to transition to ISSUED.
   */
  validateInvoiceForIssue(invoice: Invoice): { ok: boolean; error?: string } {
    if (["ISSUED", "PARTIALLY_PAID", "PAID", "OVERDUE"].includes(invoice.status)) {
      return { ok: false, error: "Hóa đơn này đã được phát hành." };
    }
    if (invoice.status === "CANCELLED") {
      return { ok: false, error: "Không thể phát hành hóa đơn đã hủy." };
    }
    if (invoice.missingFields && invoice.missingFields.length > 0) {
      return {
        ok: false,
        error: `Còn thiếu dữ liệu: ${invoice.missingFields.join(", ")}. Vui lòng bổ sung và tính lại.`,
      };
    }
    if (invoice.status === "PENDING_DATA") {
      return { ok: false, error: "Hóa đơn đang chờ dữ liệu — hãy bấm Tính lại trước khi phát hành." };
    }
    if (!Number.isFinite(invoice.totalAmount) || invoice.totalAmount < 0) {
      return { ok: false, error: "Tổng tiền hóa đơn không hợp lệ." };
    }
    return { ok: true };
  },

  /**
   * V1.2 A01 — Recalculates a DRAFT or PENDING_DATA invoice in place.
   * PRESERVES invoice.id and invoice.code, appends recalculationHistory, NEVER overwrites ISSUED/PAID invoices.
   */
  recalculateInvoice(
    invoice: Invoice,
    ctx: InvoiceBuildContext,
    actor = "System",
    reason = "Tính lại hóa đơn sau khi cập nhật dữ liệu"
  ): { ok: boolean; invoice?: Invoice; error?: string; transitionedTo?: InvoiceStatus } {
    if (!["DRAFT", "PENDING_DATA", "PENDING_APPROVAL"].includes(invoice.status)) {
      return {
        ok: false,
        error: "Không được tự động sửa hóa đơn đã phát hành hoặc đã thanh toán.",
      };
    }
    const ctr = ctx.contracts.find((c) => c.id === invoice.contractId);
    if (!ctr) {
      return { ok: false, error: "Không tìm thấy hợp đồng liên kết với hóa đơn." };
    }

    const calc = buildInvoiceComputation(ctr, invoice.period, ctx);
    const hasMissing = calc.missingFields.length > 0;
    const newStatus: InvoiceStatus = hasMissing ? "PENDING_DATA" : "PENDING_APPROVAL";
    const historyEntry = {
      id: `recalc-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      at: new Date().toISOString(),
      actor,
      previousStatus: invoice.status,
      newStatus,
      previousTotal: invoice.totalAmount,
      newTotal: calc.totalAmount,
      reason,
    };

    const updated: Invoice = {
      ...invoice,
      buildingId: calc.buildingId ?? invoice.buildingId,
      items: calc.items,
      totalAmount: calc.totalAmount,
      previousBalance: calc.previousBalance,
      missingFields: hasMissing ? calc.missingFields : undefined,
      status: newStatus,
      snapshotVersion: (invoice.snapshotVersion ?? 1) + 1,
      recalculationHistory: [historyEntry, ...(invoice.recalculationHistory || [])],
    };

    return { ok: true, invoice: updated, transitionedTo: newStatus };
  },

  completePendingInvoice(
    invoice: Invoice,
    ctx: InvoiceBuildContext,
    actor = "System"
  ) {
    return this.recalculateInvoice(invoice, ctx, actor, "Bổ sung đủ dữ liệu & hoàn tất tính lại");
  },

  approveInvoice(
    invoice: Invoice,
    approvedBy: string
  ): { ok: boolean; invoice?: Invoice; error?: string } {
    if (invoice.missingFields && invoice.missingFields.length > 0) {
      return { ok: false, error: `Chưa thể duyệt vì thiếu: ${invoice.missingFields.join(", ")}.` };
    }
    if (!["PENDING_APPROVAL", "DRAFT"].includes(invoice.status)) {
      return { ok: false, error: "Chỉ duyệt được hóa đơn đang chờ phê duyệt." };
    }
    const now = new Date().toISOString();
    return {
      ok: true,
      invoice: {
        ...invoice,
        approvedBy,
        approvedAt: now,
        status: "PENDING_APPROVAL",
        recalculationHistory: [
          {
            id: `app-${Date.now()}`,
            at: now,
            actor: approvedBy,
            previousStatus: invoice.status,
            newStatus: "PENDING_APPROVAL",
            previousTotal: invoice.totalAmount,
            newTotal: invoice.totalAmount,
            reason: `Phê duyệt bởi ${approvedBy} — sẵn sàng phát hành`,
          },
          ...(invoice.recalculationHistory || []),
        ],
      },
    };
  },

  issueInvoice(
    invoice: Invoice,
    issuedBy: string
  ): { ok: boolean; invoice?: Invoice; error?: string } {
    const check = this.validateInvoiceForIssue(invoice);
    if (!check.ok) return { ok: false, error: check.error };
    const now = new Date().toISOString();
    return {
      ok: true,
      invoice: {
        ...invoice,
        status: "ISSUED",
        issuedAt: now.slice(0, 10),
        approvedBy: invoice.approvedBy || issuedBy,
        approvedAt: invoice.approvedAt || now,
        recalculationHistory: [
          {
            id: `iss-${Date.now()}`,
            at: now,
            actor: issuedBy,
            previousStatus: invoice.status,
            newStatus: "ISSUED",
            previousTotal: invoice.totalAmount,
            newTotal: invoice.totalAmount,
            reason: `Phát hành chính thức bởi ${issuedBy}`,
          },
          ...(invoice.recalculationHistory || []),
        ],
      },
    };
  },

  /**
   * V1.2 A01 — Recalculates all PENDING_DATA / DRAFT invoices for a given organization/period.
   */
  recalculatePendingBatch(
    organizationId: string,
    period: string | undefined,
    ctx: InvoiceBuildContext,
    actor = "System"
  ): { updated: Invoice[]; stillPending: number; readyForReview: number } {
    const updated: Invoice[] = [];
    let stillPending = 0;
    let readyForReview = 0;

    for (const inv of ctx.existingInvoices) {
      if (inv.organizationId !== organizationId) continue;
      if (period && inv.period !== period) continue;
      if (inv.status !== "PENDING_DATA" && inv.status !== "DRAFT") continue;

      const res = this.recalculateInvoice(inv, ctx, actor, "Tính lại hàng loạt hóa đơn chờ dữ liệu");
      if (res.ok && res.invoice) {
        updated.push(res.invoice);
        if (res.invoice.status === "PENDING_DATA") stillPending++;
        else readyForReview++;
      }
    }

    return { updated, stillPending, readyForReview };
  },

  /**
   * V1.2 A01 — Automatically refreshes PENDING_DATA invoices for a specific room + period
   * after a valid meter reading is recorded (NEVER mutates ISSUED/PAID invoices).
   */
  refreshPendingInvoicesAfterMeterReading(
    roomId: string,
    period: string,
    ctx: InvoiceBuildContext,
    actor = "System"
  ): { refreshed: Invoice[] } {
    const refreshed: Invoice[] = [];
    for (const inv of ctx.existingInvoices) {
      if (inv.roomId !== roomId || inv.period !== period) continue;
      if (inv.status !== "PENDING_DATA" && inv.status !== "DRAFT") continue;
      const res = this.recalculateInvoice(inv, ctx, actor, `Tự động tính lại sau khi ghi chỉ số ${period}`);
      if (res.ok && res.invoice) {
        refreshed.push(res.invoice);
      }
    }
    return { refreshed };
  },

  /**
   * Generates monthly invoices using PricingService & real MeterReadings.
   * V1.2 A01 FIX: Recalculates existing PENDING_DATA/DRAFT invoices IN PLACE (preserving invoice.id)
   * instead of skipping them forever!
   */
  generateBatchInvoices(input: {
    organizationId: string;
    period: string;
    buildingId?: string;
    contracts: Contract[];
    rooms: Room[];
    tenants: Tenant[];
    pricingRules: PricingRule[];
    meterReadings: MeterReading[];
    existingInvoices: Invoice[];
    prorationPolicy?: "none" | "daily_actual" | "daily_30";
    actor?: string;
  }): {
    created: Invoice[];
    updatedPending: Invoice[];
    skippedDuplicates: number;
    pendingDataCount: number;
  } {
    const { start: periodStart, endExclusive: periodEndExclusive } = getPeriodDateRange(input.period);
    const created: Invoice[] = [];
    const updatedPending: Invoice[] = [];
    let skippedDuplicates = 0;
    let pendingDataCount = 0;
    const today = new Date().toISOString().slice(0, 10);

    const eligibleContracts = input.contracts.filter((c) => {
      if (c.organizationId !== input.organizationId) return false;
      if (input.buildingId && c.buildingId && c.buildingId !== input.buildingId) return false;
      return ContractService.overlapsPeriod(c, periodStart, periodEndExclusive);
    });

    const ctx: InvoiceBuildContext = {
      contracts: input.contracts,
      rooms: input.rooms,
      tenants: input.tenants,
      pricingRules: input.pricingRules,
      meterReadings: input.meterReadings,
      existingInvoices: input.existingInvoices,
      prorationPolicy: input.prorationPolicy,
    };

    for (const ctr of eligibleContracts) {
      const existing = input.existingInvoices.find(
        (inv) =>
          inv.organizationId === input.organizationId &&
          inv.contractId === ctr.id &&
          inv.period === input.period &&
          (inv.invoiceType || "MONTHLY") === "MONTHLY" &&
          inv.status !== "CANCELLED"
      );

      if (existing) {
        // V1.2 A01: NEVER skip PENDING_DATA or DRAFT — recalculate in place preserving ID!
        if (existing.status === "PENDING_DATA" || existing.status === "DRAFT") {
          const rec = this.recalculateInvoice(
            existing,
            ctx,
            input.actor || "Billing Engine",
            "Cập nhật khi chạy lại lập hóa đơn kỳ"
          );
          if (rec.ok && rec.invoice) {
            updatedPending.push(rec.invoice);
            if (rec.invoice.status === "PENDING_DATA") pendingDataCount++;
            continue;
          }
        }
        skippedDuplicates++;
        continue;
      }

      const calc = buildInvoiceComputation(ctr, input.period, ctx);
      const hasMissing = calc.missingFields.length > 0;
      if (hasMissing) pendingDataCount++;

      const dueDay = String(Math.min(28, Math.max(1, ctr.paymentDay || 5))).padStart(2, "0");
      const invoice: Invoice = {
        id: `inv-${Date.now()}-${created.length}-${Math.random().toString(36).slice(2, 4)}`,
        code: this.generateInvoiceCode([...input.existingInvoices, ...created], input.period),
        organizationId: input.organizationId,
        buildingId: calc.buildingId,
        roomId: ctr.roomId,
        tenantId: ctr.tenantId,
        contractId: ctr.id,
        invoiceType: "MONTHLY",
        period: input.period,
        dueDate: `${input.period}-${dueDay}`,
        items: calc.items,
        totalAmount: calc.totalAmount,
        paidAmount: 0,
        previousBalance: calc.previousBalance,
        missingFields: hasMissing ? calc.missingFields : undefined,
        status: hasMissing ? "PENDING_DATA" : "ISSUED",
        issuedAt: today,
        snapshotVersion: 1,
      };
      created.push(invoice);
    }

    return { created, updatedPending, skippedDuplicates, pendingDataCount };
  },

  getInvoiceStatusStats(invoices: Invoice[]) {
    const stats = {
      pendingData: 0,
      missingElectricity: 0,
      missingWater: 0,
      missingPricing: 0,
      pendingApproval: 0,
      readyToIssue: 0,
      issued: 0,
      paid: 0,
    };
    for (const inv of invoices) {
      if (inv.status === "PENDING_DATA") {
        stats.pendingData++;
        const info = this.getMissingInvoiceData(inv, { contracts: [], rooms: [], pricingRules: [], meterReadings: [] });
        if (info.missingElectricity) stats.missingElectricity++;
        if (info.missingWater) stats.missingWater++;
        if (info.missingPricingRules) stats.missingPricing++;
      } else if (inv.status === "PENDING_APPROVAL") {
        stats.pendingApproval++;
        if (!inv.missingFields?.length) stats.readyToIssue++;
      } else if (inv.status === "ISSUED" || inv.status === "PARTIALLY_PAID" || inv.status === "OVERDUE") {
        stats.issued++;
      } else if (inv.status === "PAID") {
        stats.paid++;
      }
    }
    return stats;
  },
};
