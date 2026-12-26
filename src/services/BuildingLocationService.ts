import type { AppStateData, Building } from "@/src/types/domain";
import { MapProviderService } from "./MapProviderService";

export interface ApplyBuildingLocationOptions {
  buildingId: string;
  organizationId: string;
  lat: number;
  lng: number;
  confirmed?: boolean;
  syncListings?: boolean;
  overwriteConfirmedListings?: boolean;
  timestampIso?: string;
}

export interface ApplyBuildingLocationResult {
  ok: boolean;
  error?: string;
  nextState?: AppStateData;
  building?: Building;
  updatedListings?: number;
  skippedConfirmedListings?: number;
  summary?: string;
}

/**
 * Pure, atomic domain mutation helper for building coordinates (MEGA RELEASE 10 — Phase 03).
 * Called strictly inside TransactionRunner.execute so authorization, membership,
 * resource ownership, idempotency, audit, and IndexedDB persistence are all atomic.
 */
export function applyBuildingLocationMutation(
  state: AppStateData,
  input: ApplyBuildingLocationOptions
): ApplyBuildingLocationResult {
  if (!MapProviderService.isValidCoordinate(input.lat, input.lng)) {
    return {
      ok: false,
      error: "Tọa độ không hợp lệ (vĩ độ: -90..90, kinh độ: -180..180, phải là số hữu hạn).",
    };
  }

  const existing = (state.buildings || []).find((b) => b.id === input.buildingId);
  if (!existing) {
    return { ok: false, error: "Không tìm thấy tòa nhà trong dữ liệu hiện hành." };
  }
  if (existing.organizationId !== input.organizationId) {
    return {
      ok: false,
      error: "Từ chối cập nhật vị trí chéo tổ chức (organization isolation).",
    };
  }

  const roundedLat = Number(input.lat.toFixed(6));
  const roundedLng = Number(input.lng.toFixed(6));
  const nowIso = input.timestampIso || new Date().toISOString();
  const confirmed = input.confirmed ?? true;

  const updatedBuilding: Building = {
    ...existing,
    lat: roundedLat,
    lng: roundedLng,
    locationConfirmed: confirmed,
    locationUpdatedAt: nowIso,
  };

  let updatedListings = 0;
  let skippedConfirmedListings = 0;

  const nextListings = input.syncListings
    ? (state.listings || []).map((l) => {
        // Strict org + building isolation when syncing
        if (l.buildingId !== input.buildingId || l.organizationId !== existing.organizationId) {
          return l;
        }
        const isManuallyConfirmed =
          l.locationSource === "MANUAL_CONFIRMED" || Boolean(l.locationConfirmed);
        if (isManuallyConfirmed && !input.overwriteConfirmedListings) {
          skippedConfirmedListings += 1;
          return l;
        }
        updatedListings += 1;
        return {
          ...l,
          lat: roundedLat,
          lng: roundedLng,
          locationSource: "BUILDING_INHERITED" as const,
          locationConfirmed: false,
          locationUpdatedAt: nowIso,
        };
      })
    : state.listings;

  const nextState: AppStateData = {
    ...state,
    buildings: (state.buildings || []).map((b) =>
      b.id === input.buildingId ? updatedBuilding : b
    ),
    listings: nextListings,
  };

  const summary =
    `Cập nhật vị trí tòa nhà ${existing.name} (${roundedLat}, ${roundedLng})` +
    (confirmed ? " [Đã xác nhận]" : " [Chưa xác nhận]") +
    (input.syncListings
      ? ` · đồng bộ ${updatedListings} tin${skippedConfirmedListings ? `, giữ nguyên ${skippedConfirmedListings} tin đã xác nhận riêng` : ""}`
      : "");

  return {
    ok: true,
    nextState,
    building: updatedBuilding,
    updatedListings,
    skippedConfirmedListings,
    summary,
  };
}
