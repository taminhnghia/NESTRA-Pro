import type { Contract, Room } from "@/src/types/domain";

export interface PricingSuggestionInput {
  room: Room;
  occupancyRatePercent: number;
  vacantDays: number;
  furnishedLevel?: "BASIC" | "STANDARD" | "FULL_PREMIUM";
  contractMonths?: number;
  seasonalFactorPercent?: number; // e.g., +5 in peak semester, -5 in low season
  weekendRate?: boolean;
  includeAgencyMarginPercent?: number;
}

export interface PricingSuggestionResult {
  roomId: string;
  roomCode: string;
  currentBaseRent: number;
  suggestedRent: number;
  deltaAmount: number;
  deltaPercent: number;
  factors: Array<{ label: string; adjustmentPercent: number; impactAmount: number }>;
  note: string;
  autoModifiedActiveContract: false; // Strict safety guarantee
}

export interface MasterLeaseScenarioResult {
  scenario: "WORST" | "BASE" | "BEST";
  occupancyPercent: number;
  avgRentAchieved: number;
  grossRevenue: number;
  operatingCost: number;
  masterLeaseCost: number;
  brokerCommissionCost: number;
  netMonthlyProfit: number;
  annualProfit: number;
  paybackMonths: number | null;
  breakEvenOccupancyPercent: number;
}

/**
 * V3.1 Revenue Management Engine.
 * - Dynamic pricing suggestions (NEVER auto-modifies active contracts!)
 * - Occupancy intelligence
 * - Master Lease worst / base / best scenario simulator
 */
export const RevenueManagementService = {
  suggestRoomPrice(input: PricingSuggestionInput): PricingSuggestionResult {
    const base = Math.max(0, input.room.baseRent);
    const factors: Array<{ label: string; adjustmentPercent: number; impactAmount: number }> = [];

    const addFactor = (label: string, pct: number) => {
      if (pct === 0) return;
      const impact = Math.round((base * pct) / 100);
      factors.push({ label, adjustmentPercent: pct, impactAmount: impact });
    };

    // Floor adjustment
    if (input.room.floor >= 5) addFactor(`Tầng cao (Tầng ${input.room.floor})`, 3);
    else if (input.room.floor === 0) addFactor("Tầng trệt", -2);

    // Area adjustment
    if (input.room.area >= 35) addFactor(`Diện tích rộng (${input.room.area}m²)`, 5);
    else if (input.room.area > 0 && input.room.area <= 18) addFactor(`Diện tích nhỏ (${input.room.area}m²)`, -4);

    // Furnishing
    if (input.furnishedLevel === "FULL_PREMIUM") addFactor("Full nội thất cao cấp", 8);
    else if (input.furnishedLevel === "BASIC") addFactor("Nội thất cơ bản", -5);

    // Contract term
    if ((input.contractMonths ?? 12) >= 12) addFactor("Ưu đãi cam kết ≥ 12 tháng", -3);
    else if ((input.contractMonths ?? 12) <= 3) addFactor("Thuê ngắn hạn ≤ 3 tháng", 10);

    // Seasonal & weekend
    if (input.seasonalFactorPercent) addFactor("Hệ số mùa vụ", input.seasonalFactorPercent);
    if (input.weekendRate) addFactor("Phụ thu cuối tuần (ngắn hạn)", 12);

    // Occupancy & vacancy intelligence
    if (input.occupancyRatePercent >= 90) addFactor("Tỷ lệ lấp đầy tòa nhà ≥ 90%", 5);
    else if (input.occupancyRatePercent < 65) addFactor("Tỷ lệ lấp đầy thấp (< 65%)", -5);

    if (input.vacantDays >= 60) addFactor(`Phòng trống ${input.vacantDays} ngày (ưu đãi xả phòng)`, -8);
    else if (input.vacantDays >= 30) addFactor(`Phòng trống ${input.vacantDays} ngày`, -4);

    // Agency / commission margin recovery
    if (input.includeAgencyMarginPercent && input.includeAgencyMarginPercent > 0) {
      addFactor(`Biên hoa hồng môi giới (${input.includeAgencyMarginPercent}%)`, input.includeAgencyMarginPercent);
    }

    const totalPct = factors.reduce((s, f) => s + f.adjustmentPercent, 0);
    const rawSuggested = base * (1 + totalPct / 100);
    const suggestedRent = Math.max(500_000, Math.round(rawSuggested / 50_000) * 50_000);
    const deltaAmount = suggestedRent - base;
    const deltaPercent = base > 0 ? Math.round((deltaAmount / base) * 1000) / 10 : 0;

    return {
      roomId: input.room.id,
      roomCode: input.room.code,
      currentBaseRent: base,
      suggestedRent,
      deltaAmount,
      deltaPercent,
      factors,
      note: "Đề xuất chỉ mang tính tham khảo cho niêm yết mới / gia hạn — không tự động sửa hợp đồng đang hiệu lực.",
      autoModifiedActiveContract: false,
    };
  },

  computeOccupancyIntelligence(rooms: Room[], contracts: Contract[]) {
    const total = rooms.length;
    const occupied = rooms.filter((r) => r.status === "OCCUPIED").length;
    const vacant = rooms.filter((r) => r.status === "AVAILABLE" || r.status === "AVAILABLE_SOON").length;
    const reserved = rooms.filter((r) => r.status === "RESERVED").length;
    const maintenance = rooms.filter((r) => r.status === "MAINTENANCE").length;
    const occupancyRatePercent = total > 0 ? Math.round((occupied / total) * 1000) / 10 : 0;

    const today = Date.now();
    const expiring30 = contracts.filter((c) => {
      if (c.status !== "ACTIVE" && c.status !== "EXPIRING_SOON") return false;
      const diffDays = (new Date(c.endDate).getTime() - today) / 86_400_000;
      return diffDays >= 0 && diffDays <= 30;
    }).length;
    const expiring60 = contracts.filter((c) => {
      if (c.status !== "ACTIVE" && c.status !== "EXPIRING_SOON") return false;
      const diffDays = (new Date(c.endDate).getTime() - today) / 86_400_000;
      return diffDays > 30 && diffDays <= 60;
    }).length;

    // Potential revenue loss strictly from currently vacant rooms at their baseRent
    const monthlyVacancyLoss = rooms
      .filter((r) => r.status === "AVAILABLE" || r.status === "AVAILABLE_SOON")
      .reduce((s, r) => s + r.baseRent, 0);

    return {
      total,
      occupied,
      vacant,
      reserved,
      maintenance,
      occupancyRatePercent,
      expiring30,
      expiring60,
      monthlyVacancyLoss,
    };
  },

  simulateMasterLeaseScenarios(input: {
    totalUnits: number;
    avgUnitRent: number;
    masterLeaseMonthlyCost: number;
    monthlyFixedOpex: number;
    variableOpexPerOccupiedUnit: number;
    monthlyBrokerCommissionBudget: number;
    initialCapex: number;
  }): MasterLeaseScenarioResult[] {
    const configs: Array<{ scenario: "WORST" | "BASE" | "BEST"; occ: number; rentMul: number }> = [
      { scenario: "WORST", occ: 65, rentMul: 0.92 },
      { scenario: "BASE", occ: 85, rentMul: 1.0 },
      { scenario: "BEST", occ: 96, rentMul: 1.08 },
    ];

    return configs.map(({ scenario, occ, rentMul }) => {
      const avgRentAchieved = Math.round(input.avgUnitRent * rentMul);
      const occupiedUnits = (input.totalUnits * occ) / 100;
      const grossRevenue = Math.round(occupiedUnits * avgRentAchieved);
      const operatingCost = Math.round(
        input.monthlyFixedOpex + occupiedUnits * input.variableOpexPerOccupiedUnit
      );
      const netMonthlyProfit = Math.round(
        grossRevenue - operatingCost - input.masterLeaseMonthlyCost - input.monthlyBrokerCommissionBudget
      );
      const annualProfit = netMonthlyProfit * 12;
      const paybackMonths =
        input.initialCapex > 0 && netMonthlyProfit > 0
          ? Math.round((input.initialCapex / netMonthlyProfit) * 10) / 10
          : null;

      const contributionPerUnit = Math.max(1, avgRentAchieved - input.variableOpexPerOccupiedUnit);
      const fixedTotal = input.masterLeaseMonthlyCost + input.monthlyFixedOpex + input.monthlyBrokerCommissionBudget;
      const breakEvenUnits = fixedTotal / contributionPerUnit;
      const breakEvenOccupancyPercent =
        input.totalUnits > 0 ? Math.min(100, Math.round((breakEvenUnits / input.totalUnits) * 1000) / 10) : 0;

      return {
        scenario,
        occupancyPercent: occ,
        avgRentAchieved,
        grossRevenue,
        operatingCost,
        masterLeaseCost: input.masterLeaseMonthlyCost,
        brokerCommissionCost: input.monthlyBrokerCommissionBudget,
        netMonthlyProfit,
        annualProfit,
        paybackMonths,
        breakEvenOccupancyPercent,
      };
    });
  },
};
