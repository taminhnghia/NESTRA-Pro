import { FeeRule, Listing } from "@/src/types/domain";

export interface CostCalculatorInput {
  baseRent: number;
  depositAmount: number;
  feeRules: FeeRule[];
  occupants: number;
  vehicles: number;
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

export function calculateTrueCost(input: CostCalculatorInput): CostCalculatorResult {
  const occupants = Math.max(1, input.occupants);
  const vehicles = Math.max(0, input.vehicles);
  const kwh = Math.max(0, input.electricityKwh);
  const m3 = Math.max(0, input.waterM3);
  const prepaidMonths = Math.max(1, input.prepaidMonths);
  const oneTimeFees = Math.max(0, input.oneTimeFees ?? 0);
  const discountMonthly = Math.max(0, input.discountMonthly ?? 0);

  let fixedRecurringFees = 0;
  let estimatedUsageFees = 0;
  const unknownItems: string[] = [];
  const lines: CostBreakdownLine[] = [
    {
      label: "Tiền thuê cơ bản",
      amount: input.baseRent,
      status: "confirmed",
      note: "Cố định hàng tháng",
    },
  ];

  for (const rule of input.feeRules) {
    if (rule.unit === "free" || rule.unit === "included") {
      lines.push({
        label: rule.label,
        amount: 0,
        status: "included",
        note: rule.unit === "free" ? "Miễn phí" : "Đã gồm trong giá thuê",
      });
      continue;
    }

    if (rule.unit === "unknown" || rule.amount === null) {
      unknownItems.push(rule.label);
      lines.push({
        label: rule.label,
        amount: null,
        status: "unknown",
        note: "Chưa có dữ liệu — cần hỏi chủ nhà",
      });
      continue;
    }

    let computed = 0;
    let isUsage = false;
    let note = "";

    switch (rule.unit) {
      case "vnd_kwh":
        computed = rule.amount * kwh;
        isUsage = true;
        note = `${kwh} kWh × ${rule.amount.toLocaleString("vi-VN")} đ`;
        break;
      case "vnd_m3":
        computed = rule.amount * m3;
        isUsage = true;
        note = `${m3} m³ × ${rule.amount.toLocaleString("vi-VN")} đ`;
        break;
      case "vnd_person":
        computed = rule.amount * occupants;
        note = `${occupants} người × ${rule.amount.toLocaleString("vi-VN")} đ`;
        break;
      case "vnd_vehicle":
        computed = rule.amount * vehicles;
        note = `${vehicles} xe × ${rule.amount.toLocaleString("vi-VN")} đ`;
        break;
      case "vnd_room":
      case "vnd_month":
        computed = rule.amount;
        note = "Cố định mỗi tháng";
        break;
    }

    if (isUsage) {
      estimatedUsageFees += computed;
    } else {
      fixedRecurringFees += computed;
    }

    lines.push({
      label: rule.label,
      amount: computed,
      status: rule.confirmed && !isUsage ? "confirmed" : "estimated",
      note,
    });
  }

  const monthlyEstimatedCost = Math.max(
    0,
    input.baseRent + fixedRecurringFees + estimatedUsageFees - discountMonthly
  );
  const costPerPerson = Math.round(monthlyEstimatedCost / occupants);
  const requiredPrepaidRent = input.baseRent * prepaidMonths;
  // Do NOT double count prepaid rent and first month rent
  const initialMoveInCost = input.depositAmount + requiredPrepaidRent + oneTimeFees;

  return {
    baseRent: input.baseRent,
    fixedRecurringFees,
    estimatedUsageFees,
    discountMonthly,
    monthlyEstimatedCost,
    costPerPerson,
    total6Months: monthlyEstimatedCost * 6,
    total12Months: monthlyEstimatedCost * 12,
    totalForLease: monthlyEstimatedCost * Math.max(1, input.leaseMonths),
    initialMoveInCost,
    refundableDeposit: input.depositAmount,
    unknownItems,
    lines,
  };
}

export function quickEstimateListingTotal(listing: Listing, occupants = 1): CostCalculatorResult {
  return calculateTrueCost({
    baseRent: listing.baseRent,
    depositAmount: listing.depositAmount,
    feeRules: listing.feeRules,
    occupants,
    vehicles: occupants,
    electricityKwh: occupants * 85,
    waterM3: occupants * 4,
    leaseMonths: listing.minLeaseMonths || 12,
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

  // Trust Score (independent from Match Score & sponsorship!)
  let trustScore = 40;
  if (listing.isVerified) trustScore += 25;
  trustScore += Math.min(25, listing.verificationBadges.length * 6);
  if (listing.feeRules.every((f) => f.unit !== "unknown")) trustScore += 10;
  trustScore = Math.min(100, trustScore);

  // Match components (0..100)
  let budgetScore = 80;
  if (prefs.maxTotalMonthlyCost) {
    if (est.monthlyEstimatedCost <= prefs.maxTotalMonthlyCost) {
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
