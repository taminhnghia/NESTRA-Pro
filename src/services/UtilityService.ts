import { MeterReading, MeterType, Room } from "@/src/types/domain";
import { safeNumber } from "@/src/utils/format";

export interface MeterValidationResult {
  ok: boolean;
  error?: string;
  anomalyFlag?: boolean;
  anomalyNote?: string;
}

export const UtilityService = {
  getLatestReading(
    readings: MeterReading[],
    roomId: string,
    type: MeterType
  ): MeterReading | null {
    const filtered = readings
      .filter((r) => r.roomId === roomId && r.type === type && r.status !== "CANCELLED")
      .sort((a, b) => b.period.localeCompare(a.period) || b.recordedAt.localeCompare(a.recordedAt));
    return filtered[0] ?? null;
  },

  validateMeterReading(
    input: {
      roomId: string;
      type: MeterType;
      period: string;
      previousReading: number;
      currentReading: number;
      unitPrice: number;
      meterReplaced?: boolean;
      replacementReason?: string;
    },
    existingReadings: MeterReading[]
  ): MeterValidationResult {
    const prev = safeNumber(input.previousReading, NaN);
    const curr = safeNumber(input.currentReading, NaN);
    const price = safeNumber(input.unitPrice, NaN);

    if (!Number.isFinite(prev) || !Number.isFinite(curr) || prev < 0 || curr < 0) {
      return { ok: false, error: "Chỉ số công tơ phải là số không âm hợp lệ." };
    }
    if (!Number.isFinite(price) || price < 0) {
      return { ok: false, error: "Đơn giá không hợp lệ." };
    }

    // Prevent duplicate period reading for the same room & meter type
    const duplicate = existingReadings.some(
      (r) =>
        r.roomId === input.roomId &&
        r.type === input.type &&
        r.period === input.period &&
        r.status !== "CANCELLED"
    );
    if (duplicate) {
      return {
        ok: false,
        error: `Đã tồn tại chỉ số ${input.type === "electricity" ? "điện" : "nước"} cho kỳ ${input.period} (chống ghi trùng kỳ).`,
      };
    }

    // Reject negative consumption unless meter replacement is explicitly recorded
    if (curr < prev) {
      if (!input.meterReplaced || !input.replacementReason?.trim()) {
        return {
          ok: false,
          error: "Chỉ số mới không được nhỏ hơn chỉ số cũ (trừ khi đánh dấu thay công tơ và ghi lý do).",
        };
      }
    }

    // Anomaly detection against previous 3 readings
    const consumption = input.meterReplaced && curr < prev ? curr : curr - prev;
    const history = existingReadings
      .filter((r) => r.roomId === input.roomId && r.type === input.type && r.status !== "CANCELLED")
      .slice(0, 3);
    if (history.length > 0) {
      const avg = history.reduce((s, r) => s + r.consumption, 0) / history.length;
      if (avg > 0 && consumption > avg * 2.2 && consumption > 30) {
        return {
          ok: true,
          anomalyFlag: true,
          anomalyNote: `Tiêu thụ tăng đột biến (${consumption} so với TB ${Math.round(avg)}). Vui lòng kiểm tra lại ảnh công tơ.`,
        };
      }
    }

    return { ok: true, anomalyFlag: false };
  },

  createReading(
    room: Room,
    input: {
      type: MeterType;
      period: string;
      previousReading: number;
      currentReading: number;
      unitPrice: number;
      recordedBy?: string;
      meterReplaced?: boolean;
      replacementReason?: string;
      imageRef?: string;
    },
    existingReadings: MeterReading[]
  ): { ok: boolean; reading?: MeterReading; error?: string; warning?: string } {
    const check = this.validateMeterReading(
      {
        roomId: room.id,
        type: input.type,
        period: input.period,
        previousReading: input.previousReading,
        currentReading: input.currentReading,
        unitPrice: input.unitPrice,
        meterReplaced: input.meterReplaced,
        replacementReason: input.replacementReason,
      },
      existingReadings
    );
    if (!check.ok) return { ok: false, error: check.error };

    const consumption =
      input.meterReplaced && input.currentReading < input.previousReading
        ? Math.round(input.currentReading * 100) / 100
        : Math.round((input.currentReading - input.previousReading) * 100) / 100;
    const amount = Math.round(consumption * input.unitPrice);

    const reading: MeterReading = {
      id: `mtr-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      organizationId: room.organizationId,
      buildingId: room.buildingId,
      roomId: room.id,
      period: input.period,
      type: input.type,
      previousReading: input.previousReading,
      currentReading: input.currentReading,
      consumption,
      unitPrice: input.unitPrice,
      tariffVersion: 1,
      amount,
      recordedAt: new Date().toISOString().slice(0, 10),
      recordedBy: input.recordedBy,
      meterReplaced: input.meterReplaced,
      replacementReason: input.replacementReason,
      anomalyFlag: check.anomalyFlag,
      anomalyNote: check.anomalyNote,
      imageRef: input.imageRef,
      status: "APPROVED",
    };

    return { ok: true, reading, warning: check.anomalyNote };
  },

  getMissingRoomsForPeriod(
    rooms: Room[],
    readings: MeterReading[],
    period: string,
    type: MeterType = "electricity"
  ): Room[] {
    const recordedRoomIds = new Set(
      readings
        .filter((r) => r.period === period && r.type === type && r.status !== "CANCELLED")
        .map((r) => r.roomId)
    );
    return rooms.filter((r) => r.status === "OCCUPIED" && !recordedRoomIds.has(r.id));
  },

  exportReadingsCSV(readings: MeterReading[], rooms: Room[]): string {
    const roomMap = new Map(rooms.map((r) => [r.id, r.code]));
    const header = "Ky,MaPhong,Loai,ChiSoCu,ChiSoMoi,TieuThu,DonGia,ThanhTien,TrangThai";
    const rows = readings.map(
      (r) =>
        `${r.period},${roomMap.get(r.roomId) || r.roomId},${r.type},${r.previousReading},${r.currentReading},${r.consumption},${r.unitPrice},${r.amount},${r.status}`
    );
    return [header, ...rows].join("\n");
  },
};
