import {
  Bed,
  Contract,
  FloorRecord,
  Room,
  RoomTypeTemplate,
} from "@/src/types/domain";
import { halfOpenRangesOverlap, safeDivide } from "@/src/utils/format";

export interface BulkRoomSpec {
  organizationId: string;
  buildingId: string;
  floors: number[];
  roomsPerFloor: number;
  prefix?: string;
  startNumber?: number;
  padding?: number;
  excludedCodes?: string[];
  defaultRoomType?: string;
  defaultArea?: number;
  defaultRent?: number;
  defaultDeposit?: number;
  defaultMaxOccupants?: number;
  rentalMode?: "whole_room" | "per_bed";
}

export interface BulkRoomPreviewResult {
  toCreate: Room[];
  duplicates: string[];
  skippedExcluded: string[];
}

export const PropertyService = {
  /**
   * B09 — Previews bulk room creation (e.g., 5 floors × 10 rooms = 50 rooms).
   * Detects duplicate room codes within the same building and honors excluded numbers.
   */
  previewBulkRooms(spec: BulkRoomSpec, existingRooms: Room[]): BulkRoomPreviewResult {
    const existingCodes = new Set(
      existingRooms
        .filter((r) => r.buildingId === spec.buildingId)
        .map((r) => r.code.toUpperCase())
    );
    const excluded = new Set((spec.excludedCodes || []).map((c) => c.trim().toUpperCase()).filter(Boolean));
    const prefix = (spec.prefix || "").trim();
    const startNum = spec.startNumber ?? 1;
    const pad = Math.max(2, spec.padding ?? 2);
    const now = new Date().toISOString();
    const today = now.slice(0, 10);

    const toCreate: Room[] = [];
    const duplicates: string[] = [];
    const skippedExcluded: string[] = [];
    const batchCodes = new Set<string>();

    for (const floor of spec.floors) {
      for (let i = 0; i < spec.roomsPerFloor; i++) {
        const seq = String(startNum + i).padStart(pad, "0");
        const code = `${prefix}${floor}${seq}`;
        const upper = code.toUpperCase();

        if (excluded.has(upper)) {
          skippedExcluded.push(code);
          continue;
        }
        if (existingCodes.has(upper) || batchCodes.has(upper)) {
          duplicates.push(code);
          continue;
        }
        batchCodes.add(upper);
        toCreate.push({
          id: `rm-bulk-${spec.buildingId}-${code}-${Math.random().toString(36).slice(2, 5)}`,
          buildingId: spec.buildingId,
          organizationId: spec.organizationId,
          code,
          floor,
          roomType: spec.defaultRoomType || "studio",
          area: spec.defaultArea ?? 25,
          maxOccupants: spec.defaultMaxOccupants ?? 2,
          rentalMode: spec.rentalMode ?? "whole_room",
          baseRent: spec.defaultRent ?? 4_000_000,
          depositAmount: spec.defaultDeposit ?? spec.defaultRent ?? 4_000_000,
          status: "AVAILABLE",
          operationalStatus: "ACTIVE",
          occupancyState: "VACANT",
          reservationStatus: "NONE",
          availableFrom: today,
          lastConfirmedAt: now,
          confirmationSource: "host_one_tap",
        });
      }
    }

    return { toCreate, duplicates, skippedExcluded };
  },

  /**
   * B03 — Copies floor structure & room configuration ONLY.
   * NEVER copies tenants, contracts, invoices, payments, or deposits.
   */
  copyFloorStructure(input: {
    sourceFloor: FloorRecord;
    targetFloorNumber: number;
    targetFloorName: string;
    sourceRooms: Room[];
    existingRooms: Room[];
  }): { floor: FloorRecord; rooms: Room[]; skippedDuplicates: string[] } {
    const now = new Date().toISOString();
    const today = now.slice(0, 10);
    const existingCodes = new Set(
      input.existingRooms
        .filter((r) => r.buildingId === input.sourceFloor.buildingId)
        .map((r) => r.code.toUpperCase())
    );

    const floor: FloorRecord = {
      id: `flr-${input.sourceFloor.buildingId}-${input.targetFloorNumber}-${Math.random().toString(36).slice(2, 4)}`,
      code: `F${input.targetFloorNumber}`,
      name: input.targetFloorName,
      buildingId: input.sourceFloor.buildingId,
      organizationId: input.sourceFloor.organizationId,
      floorType: "standard",
      sortOrder: input.targetFloorNumber,
      floorArea: input.sourceFloor.floorArea,
      description: `Sao chép cấu trúc từ ${input.sourceFloor.name}`,
      status: "ACTIVE",
    };

    const rooms: Room[] = [];
    const skippedDuplicates: string[] = [];

    for (const src of input.sourceRooms) {
      // Derive new code replacing leading floor digit if present
      const suffix = src.code.replace(/^[A-Za-z]*\d/, "");
      const newCode = `${input.targetFloorNumber}${suffix || "01"}`;
      if (existingCodes.has(newCode.toUpperCase())) {
        skippedDuplicates.push(newCode);
        continue;
      }
      rooms.push({
        id: `rm-copy-${floor.id}-${newCode}-${Math.random().toString(36).slice(2, 4)}`,
        buildingId: src.buildingId,
        organizationId: src.organizationId,
        code: newCode,
        floor: input.targetFloorNumber,
        roomType: src.roomType,
        area: src.area,
        maxOccupants: src.maxOccupants,
        rentalMode: src.rentalMode,
        baseRent: src.baseRent,
        depositAmount: src.depositAmount,
        status: "AVAILABLE",
        operationalStatus: "ACTIVE",
        occupancyState: "VACANT",
        reservationStatus: "NONE",
        availableFrom: today,
        lastConfirmedAt: now,
        confirmationSource: "host_one_tap",
        // Intentionally NO currentTenantId, NO statusHistory from tenant
      });
    }

    return { floor, rooms, skippedDuplicates };
  },

  /** B05 — Generates beds for a dormitory/co-living room */
  createBedsForRoom(
    room: Room,
    count: number,
    pricePerBed: number,
    depositPerBed = pricePerBed
  ): Bed[] {
    const safeCount = Math.max(1, Math.min(20, count));
    return Array.from({ length: safeCount }, (_, idx) => ({
      id: `bed-${room.id}-${idx + 1}`,
      roomId: room.id,
      buildingId: room.buildingId,
      organizationId: room.organizationId,
      code: `${room.code}-G${idx + 1}`,
      monthlyRent: Math.round(pricePerBed),
      occupancyState: "VACANT" as const,
    }));
  },

  /**
   * B05 — Strict Bed Occupancy & Whole-Room/Bed Conflict Validation.
   * Blocks overlapping contracts on the same bed AND blocks whole-room contracts when any bed is occupied.
   */
  canAssignContractToBedOrRoom(input: {
    room: Room;
    bedId?: string;
    startDate: string;
    endDate: string;
    contracts: Contract[];
  }): { ok: boolean; reason?: string } {
    const live = input.contracts.filter(
      (c) =>
        c.roomId === input.room.id &&
        ["SIGNED", "SCHEDULED", "ACTIVE", "EXPIRING_SOON"].includes(c.status) &&
        halfOpenRangesOverlap(input.startDate, input.endDate, c.startDate, c.endDate)
    );

    if (input.bedId) {
      // Whole-room lease blocks individual bed assignment
      if (live.some((c) => !c.bedId)) {
        return { ok: false, reason: "Phòng đang được thuê nguyên phòng trong khoảng thời gian này." };
      }
      // Same bed cannot have overlapping contracts
      if (live.some((c) => c.bedId === input.bedId)) {
        return { ok: false, reason: "Giường này đã có hợp đồng trùng thời gian." };
      }
      return { ok: true };
    }

    // Whole-room contract blocked if ANY bed or whole room already occupied
    if (live.length > 0) {
      return {
        ok: false,
        reason: live.some((c) => c.bedId)
          ? "Không thể thuê nguyên phòng vì đang có giường đã cho thuê trong khoảng thời gian này."
          : "Phòng đã có hợp đồng trùng khoảng thời gian.",
      };
    }
    return { ok: true };
  },

  /** B05 — Bed Portfolio Metrics */
  computeBedMetrics(beds: Bed[], contracts: Contract[]) {
    const totalBeds = beds.length;
    const occupiedBedIds = new Set(
      contracts
        .filter((c) => c.bedId && ["ACTIVE", "EXPIRING_SOON"].includes(c.status))
        .map((c) => c.bedId!)
    );
    const occupiedBeds = beds.filter((b) => occupiedBedIds.has(b.id) || b.occupancyState === "OCCUPIED").length;
    const availableBeds = beds.filter((b) => !occupiedBedIds.has(b.id) && b.occupancyState === "VACANT").length;
    const reservedBeds = beds.filter((b) => b.occupancyState === "RESERVED").length;
    const occupancyRate = Math.round(safeDivide(occupiedBeds, totalBeds, 0) * 100);
    const monthlyBedRevenue = beds
      .filter((b) => occupiedBedIds.has(b.id) || b.occupancyState === "OCCUPIED")
      .reduce((s, b) => s + b.monthlyRent, 0);
    const revenuePerBed = Math.round(safeDivide(monthlyBedRevenue, Math.max(1, occupiedBeds), 0));
    return { totalBeds, occupiedBeds, availableBeds, reservedBeds, occupancyRate, revenuePerBed };
  },

  /** B06 — Default Vietnamese Room Type Templates */
  getDefaultRoomTypeTemplates(organizationId: string): RoomTypeTemplate[] {
    return [
      { id: `rtt-std-${organizationId}`, organizationId, code: "STANDARD", name: "Phòng trọ tiêu chuẩn", defaultArea: 22, defaultCapacity: 2, defaultRent: 3_500_000, defaultDeposit: 3_500_000, defaultAmenities: ["wifi", "window", "ac"], defaultFurniture: ["Giường", "Tủ đồ"], status: "ACTIVE" },
      { id: `rtt-stu-${organizationId}`, organizationId, code: "STUDIO", name: "Studio ban công", defaultArea: 30, defaultCapacity: 2, defaultRent: 5_500_000, defaultDeposit: 5_500_000, defaultAmenities: ["wifi", "ac", "balcony", "kitchen"], defaultFurniture: ["Giường", "Tủ lạnh", "Máy lạnh", "Bếp"], status: "ACTIVE" },
      { id: `rtt-dup-${organizationId}`, organizationId, code: "DUPLEX", name: "Duplex gác lửng", defaultArea: 38, defaultCapacity: 3, defaultRent: 6_800_000, defaultDeposit: 6_800_000, defaultAmenities: ["wifi", "ac", "kitchen", "washer"], defaultFurniture: ["Sofa", "Giường", "Máy lạnh", "Tủ lạnh"], status: "ACTIVE" },
      { id: `rtt-1br-${organizationId}`, organizationId, code: "1BR", name: "Căn hộ 1 phòng ngủ", defaultArea: 45, defaultCapacity: 3, defaultRent: 8_500_000, defaultDeposit: 8_500_000, defaultAmenities: ["wifi", "ac", "balcony", "kitchen", "elevator"], defaultFurniture: ["Full nội thất"], status: "ACTIVE" },
      { id: `rtt-dorm-${organizationId}`, organizationId, code: "DORM", name: "Ký túc xá / Co-living", defaultArea: 36, defaultCapacity: 6, defaultRent: 1_800_000, defaultDeposit: 1_800_000, defaultAmenities: ["wifi", "ac", "locker"], defaultFurniture: ["Giường tầng", "Tủ cá nhân"], status: "ACTIVE" },
    ];
  },
};
