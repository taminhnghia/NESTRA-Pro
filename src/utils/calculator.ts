import { FeeRule, Listing } from "@/src/types/domain";
import { PricingService } from "@/src/services/PricingService";

export interface CostCalculatorInput {
  baseRent: number;
  depositAmount: number;
  feeRules: FeeRule[];
  occupants: number;
  vehicles: number;
  cars?: number;
  evVehicles?: number;
  electricityKwh: number;
  waterM3: number;
  leaseMonths: number;
  prepaidMonths: number; // Note: month 1 rent is included here to avoid double-counting
  oneTimeFees?: number;
  discountMonthly?: number;
}

export interface CostBreakdownLine {
  label: string;
  amount: number | null;
  status: "confirmed" | "estimated" | "included" | "unknown";
  note: string;
}

export interface CostCalculatorResult {
  baseRent: number;
  fixedRecurringFees: number;
  estimatedUsageFees: number;
  discountMonthly: number;
  monthlyEstimatedCost: number;
  costPerPerson: number;
  total6Months: number;
  total12Months: number;
  totalForLease: number;
  initialMoveInCost: number;
  refundableDeposit: number;
  unknownItems: string[];
  lines: CostBreakdownLine[];
}

export type UsageScenario = "saving" | "average" | "heavy";

export const USAGE_SCENARIO_PRESETS: Record<UsageScenario, { label: string; kwhPerPerson: number; m3PerPerson: number }> = {
  saving: { label: "Tiết kiệm (ước tính)", kwhPerPerson: 50, m3PerPerson: 3 },
  average: { label: "Trung bình (ước tính)", kwhPerPerson: 85, m3PerPerson: 4 },
  heavy: { label: "Sử dụng cao (ước tính)", kwhPerPerson: 150, m3PerPerson: 6 },
};

/**
 * Unified True Cost Calculator V2 powered by the shared PricingService engine.
 * Marketplace and Host portals now use identical pricing calculations.
 */
export function calculateTrueCost(input: CostCalculatorInput): CostCalculatorResult {
  const occupants = Math.max(1, Number.isFinite(input.occupants) ? input.occupants : 1);
  const vehicles = Math.max(0, Number.isFinite(input.vehicles) ? input.vehicles : 0);
  const cars = Math.max(0, input.cars ?? 0);
  const evVehicles = Math.max(0, input.evVehicles ?? 0);
  const kwh = Math.max(0, Number.isFinite(input.electricityKwh) ? input.electricityKwh : 0);
  const m3 = Math.max(0, Number.isFinite(input.waterM3) ? input.waterM3 : 0);
  const prepaidMonths = Math.max(1, input.prepaidMonths);
  const oneTimeFees = Math.max(0, input.oneTimeFees ?? 0);
  const discountMonthly = Math.max(0, input.discountMonthly ?? 0);

  let fixedRecurringFees = 0;
  let estimatedUsageFees = 0;
  const unknownItems: string[] = [];
  const lines: CostBreakdownLine[] = [
    {
      label: "Tiền thuê cơ bản",
      amount: Math.round(input.baseRent),
      status: "confirmed",
      note: "Cố định hàng tháng",
    },
  ];

  // Delegate calculation to unified PricingService
  const pricingRules = PricingService.fromListingFeeRules("marketplace", "calc", input.feeRules);
  const ctx = {
    organizationId: "marketplace",
    roomId: "calc",
    referenceDate: new Date().toISOString().slice(0, 10),
    occupants,
    motorbikes: vehicles,
    cars,
    evVehicles,
    electricityKwh: kwh,
    waterM3: m3,
  };

  for (const rule of pricingRules) {
    const calculated = PricingService.calculateRule(rule, ctx);
    if (calculated.status === "included" || calculated.status === "free") {
      lines.push({
        label: calculated.label,
        amount: 0,
        status: "included",
        note: calculated.note,
      });
      continue;
    }

    if (calculated.status === "unknown" || calculated.amount === null) {
      unknownItems.push(calculated.label);
      lines.push({
        label: calculated.label,
        amount: null,
        status: "unknown",
        note: "Chưa có dữ liệu — cần hỏi chủ nhà (không coi là miễn phí)",
      });
      continue;
    }

    const isUsage = calculated.calculationMethod === "METER_BASED" || calculated.calculationMethod === "TIER_BASED";
    if (isUsage) {
      estimatedUsageFees += calculated.amount;
    } else {
      fixedRecurringFees += calculated.amount;
    }

    lines.push({
      label: calculated.label,
      amount: calculated.amount,
      status: isUsage ? "estimated" : "confirmed",
      note: calculated.note,
    });
  }

  const monthlyEstimatedCost = Math.max(
    0,
    Math.round(input.baseRent + fixedRecurringFees + estimatedUsageFees - discountMonthly)
  );
  const costPerPerson = Math.round(monthlyEstimatedCost / occupants);
  const requiredPrepaidRent = Math.round(input.baseRent * prepaidMonths);
  const initialMoveInCost = Math.round(input.depositAmount + requiredPrepaidRent + oneTimeFees);

  return {
    baseRent: Math.round(input.baseRent),
    fixedRecurringFees: Math.round(fixedRecurringFees),
    estimatedUsageFees: Math.round(estimatedUsageFees),
    discountMonthly: Math.round(discountMonthly),
    monthlyEstimatedCost,
    costPerPerson,
    total6Months: monthlyEstimatedCost * 6,
    total12Months: monthlyEstimatedCost * 12,
    totalForLease: monthlyEstimatedCost * Math.max(1, input.leaseMonths),
    initialMoveInCost,
    refundableDeposit: Math.round(input.depositAmount),
    unknownItems,
    lines,
  };
}

export function quickEstimateListingTotal(
  listing: Listing,
  occupants = 1,
  scenario: UsageScenario = "average"
): CostCalculatorResult {
  const preset = USAGE_SCENARIO_PRESETS[scenario];
  return calculateTrueCost({
    baseRent: listing.baseRent,
    depositAmount: listing.depositAmount,
    feeRules: listing.feeRules,
    occupants,
    vehicles: occupants,
    electricityKwh: occupants * preset.kwhPerPerson,
    waterM3: occupants * preset.m3PerPerson,
    leaseMonths: listing.minLeaseMonths || 12,
    prepaidMonths: 1,
  });
}

export function estimateWithHouseholdProfile(
  listing: Listing,
  profile: {
    occupants: number;
    numberOfMotorcycles: number;
    numberOfCars: number;
    numberOfElectricVehicles: number;
    estimatedElectricityKwh: number;
    estimatedWaterM3: number;
    expectedRentalMonths: number;
  }
): CostCalculatorResult {
  return calculateTrueCost({
    baseRent: listing.baseRent,
    depositAmount: listing.depositAmount,
    feeRules: listing.feeRules,
    occupants: Math.max(1, profile.occupants),
    vehicles: Math.max(0, profile.numberOfMotorcycles),
    cars: Math.max(0, profile.numberOfCars),
    evVehicles: Math.max(0, profile.numberOfElectricVehicles),
    electricityKwh: Math.max(0, profile.estimatedElectricityKwh),
    waterM3: Math.max(0, profile.estimatedWaterM3),
    leaseMonths: Math.max(1, profile.expectedRentalMonths || listing.minLeaseMonths || 12),
    prepaidMonths: 1,
  });
}

export interface MatchWeights {
  budget: number;
  travelTime: number;
  amenities: number;
  verification: number;
  livingConditions: number;
  neighborhood: number;
  reviews: number;
}

export const DEFAULT_MATCH_WEIGHTS: MatchWeights = {
  budget: 25,
  travelTime: 20,
  amenities: 15,
  verification: 15,
  livingConditions: 10,
  neighborhood: 10,
  reviews: 5,
};

export function computeListingScores(
  listing: Listing,
  prefs: {
    maxTotalMonthlyCost?: number | null;
    requiredAmenities?: string[];
    destination?: string | null;
    occupants?: number;
  },
  weights: MatchWeights = DEFAULT_MATCH_WEIGHTS
): { matchScore: number; trustScore: number; reasons: string[]; warnings: string[] } {
  const est = quickEstimateListingTotal(listing, prefs.occupants || 1);
  const reasons: string[] = [];
  const warnings: string[] = [];

  let trustScore = 40;
  if (listing.isVerified) trustScore += 25;
  trustScore += Math.min(25, listing.verificationBadges.length * 6);
  if (listing.feeRules.every((f) => f.unit !== "unknown")) trustScore += 10;
  trustScore = Math.min(100, trustScore);

  let budgetScore = 80;
  if (prefs.maxTotalMonthlyCost) {
    if (est.unknownItems.length > 0) {
      budgetScore = 55;
      warnings.push("Chưa đủ dữ liệu phí để khẳng định trong ngân sách nghiêm ngặt");
    } else if (est.monthlyEstimatedCost <= prefs.maxTotalMonthlyCost) {
      budgetScore = 100;
      reasons.push(`Tổng dự kiến ${est.monthlyEstimatedCost.toLocaleString("vi-VN")} đ nằm trong ngân sách`);
    } else {
      const overRatio = (est.monthlyEstimatedCost - prefs.maxTotalMonthlyCost) / prefs.maxTotalMonthlyCost;
      budgetScore = Math.max(15, Math.round(90 - overRatio * 120));
      warnings.push(`Tổng dự kiến vượt ngân sách ${Math.round(overRatio * 100)}%`);
    }
  }

  let travelScore = 72;
  if (prefs.destination) {
    const destLower = prefs.destination.toLowerCase();
    const matched = listing.nearbyLandmarks.find((l) => l.name.toLowerCase().includes(destLower));
    if (matched) {
      travelScore = matched.straightKm <= 2.5 ? 100 : matched.straightKm <= 5 ? 85 : 65;
      reasons.push(`Cách ${matched.name} khoảng ${matched.straightKm} km (đường chim bay)`);
    } else if (
      listing.ward.toLowerCase().includes(destLower) ||
      listing.legacyArea.toLowerCase().includes(destLower) ||
      listing.city.toLowerCase().includes(destLower)
    ) {
      travelScore = 88;
      reasons.push(`Nằm tại khu vực ${listing.legacyArea}, ${listing.city}`);
    } else {
      travelScore = 45;
      warnings.push(`Chưa có dữ liệu gần ${prefs.destination}`);
    }
  }

  let amenityScore = 80;
  if (prefs.requiredAmenities && prefs.requiredAmenities.length > 0) {
    const matchedCount = prefs.requiredAmenities.filter((a) => listing.amenities.includes(a)).length;
    amenityScore = Math.round((matchedCount / prefs.requiredAmenities.length) * 100);
    if (matchedCount === prefs.requiredAmenities.length) {
      reasons.push(`Đáp ứng đủ ${matchedCount}/${prefs.requiredAmenities.length} tiện ích yêu cầu`);
    } else {
      warnings.push(`Thiếu ${prefs.requiredAmenities.length - matchedCount} tiện ích yêu cầu`);
    }
  }

  const verificationScore = listing.isVerified ? 95 : 50;
  const livingScore =
    (listing.amenities.includes("window") ? 35 : 15) +
    (listing.amenities.includes("balcony") ? 30 : 10) +
    (listing.amenities.includes("independent_access") ? 35 : 20);
  const neighborhoodScore = Math.min(100, 60 + listing.nearbyLandmarks.length * 10);
  const reviewScore = listing.rating ? Math.round((listing.rating / 5) * 100) : 60;

  if (est.unknownItems.length > 0) {
    warnings.push(`Cần hỏi chủ nhà: ${est.unknownItems.join(", ")}`);
  }

  const totalWeight =
    weights.budget +
    weights.travelTime +
    weights.amenities +
    weights.verification +
    weights.livingConditions +
    weights.neighborhood +
    weights.reviews || 100;

  const matchScore = Math.round(
    (budgetScore * weights.budget +
      travelScore * weights.travelTime +
      amenityScore * weights.amenities +
      verificationScore * weights.verification +
      livingScore * weights.livingConditions +
      neighborhoodScore * weights.neighborhood +
      reviewScore * weights.reviews) /
      totalWeight
  );

  return { matchScore, trustScore, reasons, warnings };
}
