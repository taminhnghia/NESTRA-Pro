/**
 * NESTRA PRO V2.2 (SMP 12 — Phase 05)
 * Configurable Multi-Tenant SaaS Subscription & Entitlements Service.
 *
 * Commercial prices are intentionally NOT hardcoded (`monthlyPriceVnd: null` = configurable/contact sales).
 * No real customer charges occur in Functional Demo mode.
 */

export type SaaSPlanCode = "starter" | "professional" | "business" | "enterprise";

export interface SaaSPlanConfig {
  code: SaaSPlanCode;
  displayNameVi: string;
  displayNameEn: string;
  monthlyPriceVnd: number | null; // null = configured commercially later (never hardcoded)
  trialDays: number;
  quotas: {
    maxBuildings: number | null; // null = unlimited
    maxRooms: number | null;
    maxStaff: number | null;
    maxStorageMb: number | null;
  };
  entitlements: {
    smartMap: boolean;
    brokerNetwork: boolean;
    financialOs: boolean;
    executiveBi: boolean;
    nestraConnect: boolean;
    nexoErp: boolean;
    smartBuildingIot: boolean;
    customDomain: boolean;
    prioritySla: boolean;
  };
}

export const SAAS_PLAN_TEMPLATES: Record<SaaSPlanCode, SaaSPlanConfig> = {
  starter: {
    code: "starter",
    displayNameVi: "Khởi đầu (Starter)",
    displayNameEn: "Starter",
    monthlyPriceVnd: null,
    trialDays: 14,
    quotas: { maxBuildings: 2, maxRooms: 30, maxStaff: 3, maxStorageMb: 1024 },
    entitlements: {
      smartMap: true,
      brokerNetwork: false,
      financialOs: true,
      executiveBi: false,
      nestraConnect: true,
      nexoErp: false,
      smartBuildingIot: false,
      customDomain: false,
      prioritySla: false,
    },
  },
  professional: {
    code: "professional",
    displayNameVi: "Chuyên nghiệp (Professional)",
    displayNameEn: "Professional",
    monthlyPriceVnd: null,
    trialDays: 14,
    quotas: { maxBuildings: 10, maxRooms: 200, maxStaff: 15, maxStorageMb: 10240 },
    entitlements: {
      smartMap: true,
      brokerNetwork: true,
      financialOs: true,
      executiveBi: true,
      nestraConnect: true,
      nexoErp: false,
      smartBuildingIot: true,
      customDomain: false,
      prioritySla: false,
    },
  },
  business: {
    code: "business",
    displayNameVi: "Doanh nghiệp (Business)",
    displayNameEn: "Business",
    monthlyPriceVnd: null,
    trialDays: 30,
    quotas: { maxBuildings: 50, maxRooms: 1500, maxStaff: 100, maxStorageMb: 102400 },
    entitlements: {
      smartMap: true,
      brokerNetwork: true,
      financialOs: true,
      executiveBi: true,
      nestraConnect: true,
      nexoErp: true,
      smartBuildingIot: true,
      customDomain: true,
      prioritySla: false,
    },
  },
  enterprise: {
    code: "enterprise",
    displayNameVi: "Tập đoàn (Enterprise)",
    displayNameEn: "Enterprise",
    monthlyPriceVnd: null,
    trialDays: 30,
    quotas: { maxBuildings: null, maxRooms: null, maxStaff: null, maxStorageMb: null },
    entitlements: {
      smartMap: true,
      brokerNetwork: true,
      financialOs: true,
      executiveBi: true,
      nestraConnect: true,
      nexoErp: true,
      smartBuildingIot: true,
      customDomain: true,
      prioritySla: true,
    },
  },
};

export interface QuotaCheckResult {
  allowed: boolean;
  limit: number | null;
  current: number;
  reason?: string;
}

export function checkOrgQuota(
  planCode: SaaSPlanCode,
  metric: keyof SaaSPlanConfig["quotas"],
  currentCount: number
): QuotaCheckResult {
  const plan = SAAS_PLAN_TEMPLATES[planCode];
  const limit = plan.quotas[metric];
  if (limit === null) {
    return { allowed: true, limit: null, current: currentCount };
  }
  if (currentCount >= limit) {
    return {
      allowed: false,
      limit,
      current: currentCount,
      reason: `Đã đạt giới hạn gói ${plan.displayNameEn} (${currentCount}/${limit} cho ${metric}).`,
    };
  }
  return { allowed: true, limit, current: currentCount };
}

export function hasPlanEntitlement(
  planCode: SaaSPlanCode,
  feature: keyof SaaSPlanConfig["entitlements"]
): boolean {
  return Boolean(SAAS_PLAN_TEMPLATES[planCode]?.entitlements[feature]);
}
