import {
  Booking,
  Building,
  Contract,
  Listing,
  Room,
  RoomReservation,
} from "@/src/types/domain";
import { getTodayISO } from "@/src/utils/format";
import { AvailabilityService } from "./AvailabilityService";

export const BookingService = {
  validateBooking(
    input: {
      room: Room | undefined;
      listing?: Listing;
      building?: Building;
      date: string;
      timeSlot: string;
      assignedStaff?: string;
    },
    existingBookings: Booking[],
    contracts: Contract[] = [],
    reservations: RoomReservation[] = []
  ): { ok: boolean; error?: string } {
    if (!input.room) {
      return { ok: false, error: "Phòng không tồn tại." };
    }

    const viewCheck = AvailabilityService.canCreateBooking(
      input.room,
      input.listing,
      contracts,
      reservations
    );
    if (!viewCheck.ok) {
      return { ok: false, error: viewCheck.reason || "Phòng hiện không nhận lịch xem." };
    }

    const today = getTodayISO();
    if (!input.date || input.date < today) {
      return { ok: false, error: "Không thể đặt lịch xem trong quá khứ." };
    }

    if (!input.timeSlot || !/^\d{2}:\d{2}$/.test(input.timeSlot)) {
      return { ok: false, error: "Khung giờ xem phòng không hợp lệ." };
    }

    // Check building working hours / closed days
    if (input.building?.workingHours) {
      const wh = input.building.workingHours;
      const dayOfWeek = new Date(input.date).getDay();
      if (wh.closedDays?.includes(dayOfWeek)) {
        return { ok: false, error: "Tòa nhà tạm đóng cửa tiếp khách vào ngày này." };
      }
      if (input.timeSlot < wh.start || input.timeSlot > wh.end) {
        return { ok: false, error: `Khung giờ ngoài giờ làm việc (${wh.start}–${wh.end}).` };
      }
    }

    // Room time-slot conflict
    const roomConflict = existingBookings.some(
      (b) =>
        b.roomId === input.room!.id &&
        b.date === input.date &&
        b.timeSlot === input.timeSlot &&
        !["CANCELLED", "DECLINED", "EXPIRED"].includes(b.status)
    );
    if (roomConflict) {
      return { ok: false, error: "Khung giờ này của phòng đã có người đặt xem." };
    }

    // Assigned staff conflict
    if (input.assignedStaff) {
      const staffConflict = existingBookings.some(
        (b) =>
          b.assignedStaff === input.assignedStaff &&
          b.date === input.date &&
          b.timeSlot === input.timeSlot &&
          !["CANCELLED", "DECLINED", "EXPIRED"].includes(b.status)
      );
      if (staffConflict) {
        return { ok: false, error: `Nhân viên ${input.assignedStaff} đã có lịch xem khác vào khung giờ này.` };
      }
    }

    return { ok: true };
  },

  canTransition(from: Booking["status"], to: Booking["status"]): boolean {
    const allowed: Record<Booking["status"], Booking["status"][]> = {
      PENDING: ["CONFIRMED", "RESCHEDULED", "DECLINED", "CANCELLED", "EXPIRED"],
      CONFIRMED: ["COMPLETED", "NO_SHOW", "RESCHEDULED", "CANCELLED"],
      RESCHEDULED: ["CONFIRMED", "CANCELLED", "DECLINED", "COMPLETED"],
      COMPLETED: [],
      NO_SHOW: ["RESCHEDULED"],
      DECLINED: [],
      CANCELLED: [],
      EXPIRED: [],
    };
    return allowed[from]?.includes(to) ?? false;
  },
};
