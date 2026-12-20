import { Contract, OccupancyRecord, Room } from "@/src/types/domain";
import { getTodayISO } from "@/src/utils/format";

export interface MoveInInput {
  contract: Contract;
  room: Room;
  occupantsCount: number;
  vehiclesCount: number;
  startElecReading?: number;
  startWaterReading?: number;
  depositChecked: boolean;
  assetsInventoryNote?: string;
  existingDamageNote?: string;
  keysHandedOver: boolean;
  confirmedBy: string;
}

export interface MoveOutInput {
  occupancy: OccupancyRecord;
  endElecReading?: number;
  endWaterReading?: number;
  assetsChecked: boolean;
  damageDeductionAmount?: number;
  damageNote?: string;
  actualMoveOutDate?: string;
  completedBy: string;
}

export const OccupancyService = {
  performMoveIn(input: MoveInInput): {
    ok: boolean;
    occupancy?: OccupancyRecord;
    updatedRoom?: Room;
    updatedContract?: Contract;
    error?: string;
  } {
    if (!input.keysHandedOver) {
      return { ok: false, error: "Cần xác nhận đã bàn giao chìa khóa trước khi hoàn tất nhận phòng." };
    }
    const now = new Date().toISOString();
    const today = now.slice(0, 10);
    const maxCap = Math.max(1, input.room.maxOccupants || 1);
    if (input.occupantsCount > maxCap) {
      return {
        ok: false,
        error: `Số người ở (${input.occupantsCount}) vượt quá sức chứa tối đa của phòng (${maxCap}).`,
      };
    }

    const occupancy: OccupancyRecord = {
      id: `occ-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      organizationId: input.contract.organizationId,
      buildingId: input.room.buildingId,
      roomId: input.room.id,
      contractId: input.contract.id,
      tenantId: input.contract.tenantId,
      moveInDate: today,
      expectedMoveOutDate: input.contract.endDate,
      occupantsCount: input.occupantsCount,
      vehiclesCount: input.vehiclesCount,
      status: "ACTIVE",
      moveInChecklist: {
        depositChecked: input.depositChecked,
        startElecReading: input.startElecReading,
        startWaterReading: input.startWaterReading,
        assetsInventoryNote: input.assetsInventoryNote,
        existingDamageNote: input.existingDamageNote,
        keysHandedOver: true,
        confirmedAt: now,
        confirmedBy: input.confirmedBy,
      },
    };

    const updatedRoom: Room = {
      ...input.room,
      status: "OCCUPIED",
      operationalStatus: "ACTIVE",
      occupancyState: "OCCUPIED",
      currentTenantId: input.contract.tenantId,
      lastConfirmedAt: now,
      statusHistory: [
        {
          id: `rsh-${Date.now()}`,
          timestamp: now,
          actor: input.confirmedBy,
          field: "occupancyState",
          previousValue: input.room.occupancyState || input.room.status,
          newValue: "OCCUPIED",
          reason: `Khách nhận phòng theo HĐ ${input.contract.code}`,
        },
        ...(input.room.statusHistory || []),
      ],
    };

    const updatedContract: Contract = {
      ...input.contract,
      status: input.contract.startDate > today ? "SCHEDULED" : "ACTIVE",
      moveInDate: today,
      signedAt: input.contract.signedAt || today,
    };

    return { ok: true, occupancy, updatedRoom, updatedContract };
  },

  /**
   * Completes move-out cleanly WITHOUT silently refunding the deposit.
   * Deposit refund/deduction MUST go through DepositService transactions explicitly.
   */
  performMoveOut(
    input: MoveOutInput,
    room: Room,
    contract: Contract
  ): {
    ok: boolean;
    updatedOccupancy?: OccupancyRecord;
    updatedRoom?: Room;
    updatedContract?: Contract;
    error?: string;
  } {
    if (!input.assetsChecked) {
      return { ok: false, error: "Cần xác nhận đã kiểm kê tài sản trước khi hoàn tất trả phòng." };
    }
    const now = new Date().toISOString();
    const moveOutDate = input.actualMoveOutDate || getTodayISO();

    const updatedOccupancy: OccupancyRecord = {
      ...input.occupancy,
      actualMoveOutDate: moveOutDate,
      status: "COMPLETED",
      moveOutChecklist: {
        ...input.occupancy.moveOutChecklist,
        endElecReading: input.endElecReading,
        endWaterReading: input.endWaterReading,
        assetsChecked: true,
        damageDeductionAmount: input.damageDeductionAmount ?? 0,
        damageNote: input.damageNote,
        completedAt: now,
        completedBy: input.completedBy,
      },
    };

    const updatedRoom: Room = {
      ...room,
      status: "UNCONFIRMED", // Requires explicit host confirmation before re-listing publicly
      occupancyState: "VACANT",
      currentTenantId: undefined,
      availableFrom: moveOutDate,
      expectedMoveOutDate: undefined,
      statusHistory: [
        {
          id: `rsh-${Date.now()}`,
          timestamp: now,
          actor: input.completedBy,
          field: "occupancyState",
          previousValue: room.occupancyState || room.status,
          newValue: "VACANT",
          reason: `Hoàn tất trả phòng (${contract.code}) — chờ xác nhận đăng lại`,
        },
        ...(room.statusHistory || []),
      ],
    };

    const updatedContract: Contract = {
      ...contract,
      status: "TERMINATED",
      actualEndDate: moveOutDate,
      settledAt: moveOutDate,
    };

    return { ok: true, updatedOccupancy, updatedRoom, updatedContract };
  },
};
