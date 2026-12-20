import React, { createContext, useCallback, useContext, useMemo, useState } from "react";
import { CostScenario, HouseholdProfile } from "@/src/types/domain";

const HOUSEHOLD_STORAGE_KEY = "nestra_household_profile_v1";

export const COST_SCENARIO_CONFIG: Record<
  Exclude<CostScenario, "CUSTOM">,
  { label: string; kwhPerPerson: number; m3PerPerson: number; desc: string }
> = {
  ECONOMY: { label: "Tiết kiệm", kwhPerPerson: 50, m3PerPerson: 3, desc: "Ít dùng điều hòa" },
  STANDARD: { label: "Tiêu chuẩn", kwhPerPerson: 85, m3PerPerson: 4, desc: "Sinh hoạt phổ biến" },
  HIGH_USAGE: { label: "Dùng nhiều", kwhPerPerson: 150, m3PerPerson: 6, desc: "Điều hòa / WFH thường xuyên" },
};

export const DEFAULT_HOUSEHOLD_PROFILE: HouseholdProfile = {
  occupants: 1,
  numberOfMotorcycles: 1,
  numberOfCars: 0,
  numberOfElectricVehicles: 0,
  estimatedElectricityKwh: 85,
  estimatedWaterM3: 4,
  expectedRentalMonths: 12,
  maximumMonthlyBudget: null,
  maximumPerPersonBudget: null,
  maximumMoveInBudget: null,
  selectedServices: [],
  costScenario: "STANDARD",
};

function loadSavedProfile(): HouseholdProfile {
  if (typeof localStorage === "undefined") return DEFAULT_HOUSEHOLD_PROFILE;
  try {
    const raw = localStorage.getItem(HOUSEHOLD_STORAGE_KEY);
    if (!raw) return DEFAULT_HOUSEHOLD_PROFILE;
    const parsed = JSON.parse(raw) as Partial<HouseholdProfile>;
    return {
      ...DEFAULT_HOUSEHOLD_PROFILE,
      ...parsed,
      occupants: Math.max(1, Number(parsed.occupants) || 1),
      numberOfMotorcycles: Math.max(0, Number(parsed.numberOfMotorcycles) || 0),
      numberOfCars: Math.max(0, Number(parsed.numberOfCars) || 0),
      numberOfElectricVehicles: Math.max(0, Number(parsed.numberOfElectricVehicles) || 0),
      estimatedElectricityKwh: Math.max(0, Number(parsed.estimatedElectricityKwh) || 85),
      estimatedWaterM3: Math.max(0, Number(parsed.estimatedWaterM3) || 4),
    };
  } catch {
    return DEFAULT_HOUSEHOLD_PROFILE;
  }
}

interface HouseholdContextValue {
  profile: HouseholdProfile;
  updateProfile: (partial: Partial<HouseholdProfile>) => void;
  setScenario: (scenario: CostScenario) => void;
  resetProfile: () => void;
  toQueryParams: () => URLSearchParams;
  hydrateFromQueryParams: (params: URLSearchParams) => void;
}

const HouseholdContext = createContext<HouseholdContextValue | null>(null);

export function HouseholdProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<HouseholdProfile>(loadSavedProfile);

  const persist = useCallback((next: HouseholdProfile) => {
    try {
      localStorage.setItem(HOUSEHOLD_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Non-sensitive preference only
    }
  }, []);

  const updateProfile = useCallback(
    (partial: Partial<HouseholdProfile>) => {
      setProfile((prev) => {
        const nextOcc = partial.occupants !== undefined ? Math.max(1, partial.occupants) : prev.occupants;
        let nextKwh = partial.estimatedElectricityKwh ?? prev.estimatedElectricityKwh;
        let nextM3 = partial.estimatedWaterM3 ?? prev.estimatedWaterM3;
        let nextScenario = partial.costScenario ?? prev.costScenario;

        if (
          partial.occupants !== undefined &&
          partial.estimatedElectricityKwh === undefined &&
          prev.costScenario !== "CUSTOM"
        ) {
          const cfg = COST_SCENARIO_CONFIG[prev.costScenario];
          nextKwh = nextOcc * cfg.kwhPerPerson;
          nextM3 = nextOcc * cfg.m3PerPerson;
        }
        if (partial.estimatedElectricityKwh !== undefined || partial.estimatedWaterM3 !== undefined) {
          nextScenario = partial.costScenario ?? "CUSTOM";
        }

        const next: HouseholdProfile = {
          ...prev,
          ...partial,
          occupants: nextOcc,
          estimatedElectricityKwh: Math.max(0, nextKwh),
          estimatedWaterM3: Math.max(0, nextM3),
          costScenario: nextScenario,
        };
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const setScenario = useCallback(
    (scenario: CostScenario) => {
      setProfile((prev) => {
        const cfg = scenario === "CUSTOM" ? null : COST_SCENARIO_CONFIG[scenario];
        const next: HouseholdProfile = {
          ...prev,
          costScenario: scenario,
          estimatedElectricityKwh: cfg ? prev.occupants * cfg.kwhPerPerson : prev.estimatedElectricityKwh,
          estimatedWaterM3: cfg ? prev.occupants * cfg.m3PerPerson : prev.estimatedWaterM3,
        };
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const resetProfile = useCallback(() => {
    persist(DEFAULT_HOUSEHOLD_PROFILE);
    setProfile(DEFAULT_HOUSEHOLD_PROFILE);
  }, [persist]);

  const toQueryParams = useCallback(() => {
    const sp = new URLSearchParams();
    sp.set("occ", String(profile.occupants));
    if (profile.numberOfMotorcycles > 0) sp.set("moto", String(profile.numberOfMotorcycles));
    if (profile.numberOfCars > 0) sp.set("car", String(profile.numberOfCars));
    if (profile.numberOfElectricVehicles > 0) sp.set("ev", String(profile.numberOfElectricVehicles));
    sp.set("kwh", String(profile.estimatedElectricityKwh));
    sp.set("m3", String(profile.estimatedWaterM3));
    sp.set("sc", profile.costScenario);
    if (profile.maximumMonthlyBudget) sp.set("maxTotal", String(profile.maximumMonthlyBudget));
    if (profile.maximumMoveInBudget) sp.set("maxMoveIn", String(profile.maximumMoveInBudget));
    if (profile.maximumPerPersonBudget) sp.set("maxPP", String(profile.maximumPerPersonBudget));
    return sp;
  }, [profile]);

  const hydrateFromQueryParams = useCallback(
    (params: URLSearchParams) => {
      const occ = Number(params.get("occ"));
      const moto = Number(params.get("moto"));
      const car = Number(params.get("car"));
      const ev = Number(params.get("ev"));
      const kwh = Number(params.get("kwh"));
      const m3 = Number(params.get("m3"));
      const sc = params.get("sc") as CostScenario | null;
      const maxTotal = Number(params.get("maxTotal"));
      const maxMoveIn = Number(params.get("maxMoveIn"));
      const maxPP = Number(params.get("maxPP"));

      const patch: Partial<HouseholdProfile> = {};
      if (Number.isFinite(occ) && occ >= 1) patch.occupants = occ;
      if (params.has("moto") && Number.isFinite(moto) && moto >= 0) patch.numberOfMotorcycles = moto;
      if (params.has("car") && Number.isFinite(car) && car >= 0) patch.numberOfCars = car;
      if (params.has("ev") && Number.isFinite(ev) && ev >= 0) patch.numberOfElectricVehicles = ev;
      if (params.has("kwh") && Number.isFinite(kwh) && kwh >= 0) patch.estimatedElectricityKwh = kwh;
      if (params.has("m3") && Number.isFinite(m3) && m3 >= 0) patch.estimatedWaterM3 = m3;
      if (sc && ["ECONOMY", "STANDARD", "HIGH_USAGE", "CUSTOM"].includes(sc)) patch.costScenario = sc;
      if (params.has("maxTotal") && Number.isFinite(maxTotal) && maxTotal > 0) patch.maximumMonthlyBudget = maxTotal;
      if (params.has("maxMoveIn") && Number.isFinite(maxMoveIn) && maxMoveIn > 0) patch.maximumMoveInBudget = maxMoveIn;
      if (params.has("maxPP") && Number.isFinite(maxPP) && maxPP > 0) patch.maximumPerPersonBudget = maxPP;
      if (Object.keys(patch).length > 0) {
        updateProfile(patch);
      }
    },
    [updateProfile]
  );

  const value = useMemo(
    () => ({ profile, updateProfile, setScenario, resetProfile, toQueryParams, hydrateFromQueryParams }),
    [profile, updateProfile, setScenario, resetProfile, toQueryParams, hydrateFromQueryParams]
  );

  return <HouseholdContext.Provider value={value}>{children}</HouseholdContext.Provider>;
}

export function useHousehold(): HouseholdContextValue {
  const ctx = useContext(HouseholdContext);
  if (!ctx) {
    return {
      profile: DEFAULT_HOUSEHOLD_PROFILE,
      updateProfile: () => undefined,
      setScenario: () => undefined,
      resetProfile: () => undefined,
      toQueryParams: () => new URLSearchParams(),
      hydrateFromQueryParams: () => undefined,
    };
  }
  return ctx;
}
