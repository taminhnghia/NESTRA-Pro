import {
  Contract,
  Invoice,
  InvoiceItem,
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
  const effectiveEndStr = contract.actualEndDate && contract.actualEndDate < contract.endDate
    ? contract.actualEndDate
    : contract.endDate;
  const cEnd = new Date(effectiveEndStr).getTime();
  const overlapStart = Math.max(pStart, cStart);
  const overlapEnd = Math.min(pEnd, cEnd);
  const activeDays = Math.max(0, Math.round((overlapEnd - overlapStart) / (1000 * 60 * 60 * 24)));
  return { activeDays, totalDays };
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
   * Generates monthly invoices using PricingService & real MeterReadings.
   * CRITICAL V1.1 FIXES:
   * - ZERO hardcoded water (100000) or management/trash (150000) fees!
   * - Filters contracts intersecting the billing period [periodStart, periodEndExclusive) — works for past/future periods!
   * - If a required METER_BASED reading is missing, creates invoice in PENDING_DATA (never fakes 0 or issues).
   * - Prevents duplicates on (organizationId, contractId, period, invoiceType).
   * - Stores immutable fee line snapshot (unitPrice, quantity, feeRuleId, tariffVersion).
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
  }): { created: Invoice[]; skippedDuplicates: number; pendingDataCount: number } {
    const { start: periodStart, endExclusive: periodEndExclusive } = getPeriodDateRange(input.period);
    const created: Invoice[] = [];
    let skippedDuplicates = 0;
    let pendingDataCount = 0;
    const today = new Date().toISOString().slice(0, 10);
    const prorationPolicy = input.prorationPolicy ?? "daily_actual";

    const eligibleContracts = input.contracts.filter((c) => {
      if (c.organizationId !== input.organizationId) return false;
      if (input.buildingId && c.buildingId && c.buildingId !== input.buildingId) return false;
      return ContractService.overlapsPeriod(c, periodStart, periodEndExclusive);
    });

    for (const ctr of eligibleContracts) {
      const duplicate = input.existingInvoices.some(
        (inv) =>
          inv.organizationId === input.organizationId &&
          inv.contractId === ctr.id &&
          inv.period === input.period &&
          (inv.invoiceType || "MONTHLY") === "MONTHLY" &&
          inv.status !== "CANCELLED"
      );
      if (duplicate) {
        skippedDuplicates++;
        continue;
      }

      const room = input.rooms.find((r) => r.id === ctr.roomId);
      const tenant = input.tenants.find((t) => t.id === ctr.tenantId);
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

      const elecReading = input.meterReadings.find(
        (m) => m.roomId === ctr.roomId && m.type === "electricity" && m.period === input.period && m.status !== "CANCELLED"
      );
      const waterReading = input.meterReadings.find(
        (m) => m.roomId === ctr.roomId && m.type === "water" && m.period === input.period && m.status !== "CANCELLED"
      );

      // Use contract snapshot if present, otherwise resolve live pricing rules
      const rulePool =
        ctr.feeScheduleSnapshot && ctr.feeScheduleSnapshot.length > 0
          ? ctr.feeScheduleSnapshot
          : input.pricingRules;

      const resolvedRules = PricingService.resolveApplicableRules(rulePool, {
        organizationId: input.organizationId,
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
      });

      const missingFields: string[] = [];

      for (const rule of resolvedRules) {
        if (rule.feeType === "rent") continue;
        const line = PricingService.calculateRule(rule, {
          organizationId: input.organizationId,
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
        });

        if (line.status === "included" || line.status === "free") continue;
        if (line.amount === null) {
          missingFields.push(line.label);
          continue;
        }

        // For meter-based reading with exact reading amount, keep snapshot synchronized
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

      // Compute separate previous debt balance (do NOT add to current period revenue)
      const previousBalance = input.existingInvoices
        .filter(
          (i) =>
            i.contractId === ctr.id &&
            i.period < input.period &&
            !["CANCELLED", "PAID", "DRAFT"].includes(i.status)
        )
        .reduce((s, i) => s + Math.max(0, i.totalAmount - i.paidAmount), 0);

      const totalAmount = items.reduce((sum, i) => sum + i.amount, 0);
      const hasMissing = missingFields.length > 0;
      if (hasMissing) pendingDataCount++;

      const dueDay = String(Math.min(28, Math.max(1, ctr.paymentDay || 5))).padStart(2, "0");
      const invoice: Invoice = {
        id: `inv-${Date.now()}-${created.length}-${Math.random().toString(36).slice(2, 4)}`,
        code: this.generateInvoiceCode([...input.existingInvoices, ...created], input.period),
        organizationId: input.organizationId,
        buildingId: room?.buildingId,
        roomId: ctr.roomId,
        tenantId: ctr.tenantId,
        contractId: ctr.id,
        invoiceType: "MONTHLY",
        period: input.period,
        dueDate: `${input.period}-${dueDay}`,
        items,
        totalAmount,
        paidAmount: 0,
        previousBalance,
        missingFields: hasMissing ? missingFields : undefined,
        status: hasMissing ? "PENDING_DATA" : "ISSUED",
        issuedAt: today,
        snapshotVersion: 1,
      };
      created.push(invoice);
    }

    return { created, skippedDuplicates, pendingDataCount };
  },
};
