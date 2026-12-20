import {
  FeeCalculationMethod,
  FeeRule,
  FeeType,
  PricingRule,
} from "@/src/types/domain";
import { safeNumber } from "@/src/utils/format";

export interface PricingContext {
  organizationId: string;
  buildingId?: string;
  roomTypeId?: string;
  roomId?: string;
  contractId?: string;
  referenceDate: string; // YYYY-MM-DD
  occupants: number;
  motorbikes?: number;
  cars?: number;
  evVehicles?: number;
  area?: number;
  beds?: number;
  electricityKwh?: number;
  waterM3?: number;
  daysActive?: number;
  daysInMonth?: number;
}

export interface CalculatedFeeLine {
  feeRuleId: string;
  feeType: FeeType;
  label: string;
  calculationMethod: FeeCalculationMethod;
  quantity: number;
  unit: string;
  unitPrice: number | null;
  amount: number | null; // null = unknown/missing data (NEVER treated as 0)
  status: "confirmed" | "estimated" | "included" | "free" | "unknown";
  note: string;
  version: number;
}

function getRuleSpecificityScore(rule: PricingRule): number {
  // Priority: 1. Contract > 2. Room > 3. RoomType > 4. Building > 5. Organization
  if (rule.contractId) return 5;
  if (rule.roomId) return 4;
  if (rule.roomTypeId) return 3;
  if (rule.buildingId) return 2;
  return 1;
}

function ruleMatchesContext(rule: PricingRule, ctx: PricingContext): boolean {
  if (rule.status !== "ACTIVE") return false;
  if (rule.organizationId !== ctx.organizationId) return false;
  if (rule.effectiveFrom && rule.effectiveFrom > ctx.referenceDate) return false;
  if (rule.effectiveTo && rule.effectiveTo < ctx.referenceDate) return false;
  if (rule.contractId && rule.contractId !== ctx.contractId) return false;
  if (rule.roomId && rule.roomId !== ctx.roomId) return false;
  if (rule.roomTypeId && rule.roomTypeId !== ctx.roomTypeId) return false;
  if (rule.buildingId && rule.buildingId !== ctx.buildingId) return false;
  return true;
}

function computeTieredAmount(units: number, rule: PricingRule): number {
  if (!rule.tiers || rule.tiers.length === 0) {
    return units * safeNumber(rule.unitPrice, 0);
  }
  let remaining = Math.max(0, units);
  let prevCap = 0;
  let total = 0;
  for (const tier of rule.tiers) {
    if (remaining <= 0) break;
    const cap = tier.upTo === null ? Infinity : Math.max(prevCap, tier.upTo);
    const slice = Math.min(remaining, cap - prevCap);
    total += slice * safeNumber(tier.unitPrice, 0);
    remaining -= slice;
    prevCap = cap;
  }
  return Math.round(total);
}

export const PricingService = {
  /**
   * Resolves effective non-duplicate PricingRules using 5-level specificity:
   * Contract > Room > RoomType > Building > Organization.
   */
  resolveApplicableRules(allRules: PricingRule[], ctx: PricingContext): PricingRule[] {
    const byType = new Map<FeeType, PricingRule>();
    const matching = allRules.filter((r) => ruleMatchesContext(r, ctx));
    matching.sort((a, b) => {
      const scoreDiff = getRuleSpecificityScore(b) - getRuleSpecificityScore(a);
      if (scoreDiff !== 0) return scoreDiff;
      return b.version - a.version;
    });
    for (const r of matching) {
      if (!byType.has(r.feeType)) {
        byType.set(r.feeType, r);
      }
    }
    return Array.from(byType.values());
  },

  calculateRule(rule: PricingRule, ctx: PricingContext): CalculatedFeeLine {
    if (rule.includedInRent || rule.calculationMethod === "INCLUDED") {
      return {
        feeRuleId: rule.id,
        feeType: rule.feeType,
        label: rule.label,
        calculationMethod: rule.calculationMethod,
        quantity: 1,
        unit: rule.unit,
        unitPrice: 0,
        amount: 0,
        status: "included",
        note: "Đã bao gồm trong giá thuê",
        version: rule.version,
      };
    }

    if (rule.calculationMethod === "FREE") {
      return {
        feeRuleId: rule.id,
        feeType: rule.feeType,
        label: rule.label,
        calculationMethod: rule.calculationMethod,
        quantity: 1,
        unit: rule.unit,
        unitPrice: 0,
        amount: 0,
        status: "free",
        note: "Miễn phí",
        version: rule.version,
      };
    }

    if (rule.unitPrice === null && rule.calculationMethod !== "TIER_BASED") {
      return {
        feeRuleId: rule.id,
        feeType: rule.feeType,
        label: rule.label,
        calculationMethod: rule.calculationMethod,
        quantity: 0,
        unit: rule.unit,
        unitPrice: null,
        amount: null,
        status: "unknown",
        note: "Chưa cấu hình đơn giá — không tự coi là 0",
        version: rule.version,
      };
    }

    const price = safeNumber(rule.unitPrice, 0);
    const occupants = Math.max(1, safeNumber(ctx.occupants, 1));
    const vehicles =
      safeNumber(ctx.motorbikes, 0) + safeNumber(ctx.cars, 0) + safeNumber(ctx.evVehicles, 0);

    let quantity = 1;
    let rawAmount: number | null = 0;
    let status: CalculatedFeeLine["status"] = "confirmed";
    let note = "";

    switch (rule.calculationMethod) {
      case "FIXED_PER_ROOM":
      case "ONE_TIME":
        quantity = 1;
        rawAmount = price;
        note = "Cố định theo phòng";
        break;
      case "FIXED_PER_PERSON":
        quantity = occupants;
        rawAmount = occupants * price;
        note = `${occupants} người × ${price.toLocaleString("vi-VN")} đ`;
        break;
      case "FIXED_PER_VEHICLE": {
        const qty =
          rule.feeType === "car_parking"
            ? safeNumber(ctx.cars, 0)
            : rule.feeType === "ev_charging"
              ? safeNumber(ctx.evVehicles, 0)
              : rule.feeType === "motorbike_parking"
                ? safeNumber(ctx.motorbikes, 0)
                : vehicles;
        quantity = qty;
        rawAmount = qty * price;
        note = `${qty} xe × ${price.toLocaleString("vi-VN")} đ`;
        break;
      }
      case "FIXED_PER_BED":
        quantity = Math.max(1, safeNumber(ctx.beds, 1));
        rawAmount = quantity * price;
        note = `${quantity} giường × ${price.toLocaleString("vi-VN")} đ`;
        break;
      case "FIXED_PER_AREA":
        quantity = Math.max(0, safeNumber(ctx.area, 0));
        rawAmount = quantity * price;
        note = `${quantity} m² × ${price.toLocaleString("vi-VN")} đ`;
        break;
      case "METER_BASED": {
        const isWater = rule.feeType === "water";
        const usage = isWater ? ctx.waterM3 : ctx.electricityKwh;
        if (usage === undefined || usage === null || !Number.isFinite(usage)) {
          return {
            feeRuleId: rule.id,
            feeType: rule.feeType,
            label: rule.label,
            calculationMethod: rule.calculationMethod,
            quantity: 0,
            unit: rule.unit,
            unitPrice: price,
            amount: null,
            status: "unknown",
            note: `Thiếu chỉ số ${isWater ? "nước" : "điện"} kỳ này`,
            version: rule.version,
          };
        }
        quantity = Math.max(0, usage);
        rawAmount = quantity * price;
        status = "estimated";
        note = `${quantity} ${isWater ? "m³" : "kWh"} × ${price.toLocaleString("vi-VN")} đ`;
        break;
      }
      case "TIER_BASED": {
        const usage = rule.feeType === "water" ? ctx.waterM3 : ctx.electricityKwh;
        if (usage === undefined || usage === null || !Number.isFinite(usage)) {
          rawAmount = null;
          status = "unknown";
          note = "Thiếu chỉ số tiêu thụ cho biểu bậc thang";
        } else {
          quantity = Math.max(0, usage);
          rawAmount = computeTieredAmount(quantity, rule);
          status = "estimated";
          note = `Tính bậc thang cho ${quantity} ${rule.unit}`;
        }
        break;
      }
      default:
        quantity = 1;
        rawAmount = price;
        note = "Cấu hình tùy chỉnh";
    }

    if (rawAmount !== null) {
      if (rule.minimumCharge !== undefined && rawAmount < rule.minimumCharge) {
        rawAmount = rule.minimumCharge;
      }
      if (rule.maximumCharge !== undefined && rawAmount > rule.maximumCharge) {
        rawAmount = rule.maximumCharge;
      }
      if (rule.prorationPolicy !== "none" && ctx.daysActive && ctx.daysInMonth && ctx.daysActive < ctx.daysInMonth) {
        const denom = rule.prorationPolicy === "daily_30" ? 30 : ctx.daysInMonth;
        if (rule.calculationMethod !== "METER_BASED" && rule.calculationMethod !== "TIER_BASED" && rule.calculationMethod !== "ONE_TIME") {
          rawAmount = (rawAmount * ctx.daysActive) / denom;
          note += ` (phân bổ ${ctx.daysActive}/${denom} ngày)`;
        }
      }
      if (rule.taxPercent && rule.taxPercent > 0) {
        rawAmount = rawAmount * (1 + rule.taxPercent / 100);
        note += ` (+${rule.taxPercent}% VAT)`;
      }
      rawAmount = Math.round(rawAmount);
    }

    return {
      feeRuleId: rule.id,
      feeType: rule.feeType,
      label: rule.label,
      calculationMethod: rule.calculationMethod,
      quantity,
      unit: rule.unit,
      unitPrice: price,
      amount: rawAmount,
      status,
      note,
      version: rule.version,
    };
  },

  /** Converts legacy Marketplace FeeRule[] into unified PricingRule[] so Marketplace & Host share one engine */
  fromListingFeeRules(organizationId: string, roomId: string, feeRules: FeeRule[]): PricingRule[] {
    const mapKeyToType: Record<FeeRule["key"], FeeType> = {
      electricity: "electricity",
      water: "water",
      internet: "internet",
      parking: "motorbike_parking",
      management: "management",
      trash: "trash",
      cleaning: "cleaning",
      pet: "pet",
      ev_charging: "ev_charging",
      other: "other",
    };
    const mapUnitToMethod: Record<FeeRule["unit"], FeeCalculationMethod> = {
      vnd_kwh: "METER_BASED",
      vnd_m3: "METER_BASED",
      vnd_person: "FIXED_PER_PERSON",
      vnd_vehicle: "FIXED_PER_VEHICLE",
      vnd_room: "FIXED_PER_ROOM",
      vnd_month: "FIXED_PER_ROOM",
      free: "FREE",
      included: "INCLUDED",
      unknown: "CUSTOM",
    };
    return feeRules.map((fr, idx) => ({
      id: `lst-pr-${roomId}-${fr.id}-${idx}`,
      organizationId,
      roomId,
      feeType: mapKeyToType[fr.key] || "other",
      label: fr.label,
      calculationMethod: mapUnitToMethod[fr.unit] || "FIXED_PER_ROOM",
      unit: fr.unit,
      unitPrice: fr.unit === "unknown" ? null : fr.amount,
      effectiveFrom: "2020-01-01",
      billingFrequency: "monthly",
      prorationPolicy: "none",
      includedInRent: fr.unit === "included",
      status: "ACTIVE",
      version: 1,
    }));
  },

  calculateProratedRent(
    monthlyRent: number,
    daysActive: number,
    daysInMonth: number,
    policy: "none" | "daily_actual" | "daily_30" = "daily_actual"
  ): number {
    if (policy === "none" || daysActive >= daysInMonth) return Math.round(monthlyRent);
    const denom = policy === "daily_30" ? 30 : Math.max(1, daysInMonth);
    return Math.round((monthlyRent * Math.max(0, daysActive)) / denom);
  },
};
