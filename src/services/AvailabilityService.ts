import {
  AvailabilityConfig,
  ConfirmationStatus,
  Contract,
  Listing,
  ListingLifecycleStatus,
  OccupancyStatus,
  ReservationStatus,
  Room,
  RoomOccupancyState,
  RoomOperationalStatus,
  RoomReservation,
} from "@/src/types/domain";
import { getTodayISO, halfOpenRangesOverlap, hoursSince } from "@/src/utils/format";

export const DEFAULT_AVAILABILITY_CONFIG: AvailabilityConfig = {
  confirmedMaxHours: 72,
  expiringMaxHours: 168, // 7 days
};

export interface RoomAvailabilitySnapshot {
  roomId: string;
  operationalStatus: RoomOperationalStatus;
  occupancyState: RoomOccupancyState;
  reservationStatus: ReservationStatus;
  listingStatus: ListingLifecycleStatus;
  confirmationStatus: ConfirmationStatus;
  displayStatus: OccupancyStatus;
  availableBedsCount: number;
  occupiedBedsCount: number;
  isPubliclyVisible: boolean;
  isRentable: boolean;
  isViewable: boolean;
  nextAvailableDate: string | null;
  reason: string;
}

function inferOperationalStatus(room: Room): RoomOperationalStatus {
  if (room.operationalStatus) return room.operationalStatus;
  if (room.status === "MAINTENANCE") return "MAINTENANCE";
  if (room.status === "INACTIVE") return "INACTIVE";
  return "ACTIVE";
}

function inferOccupancyState(room: Room, activeContracts: Contract[], today: string): RoomOccupancyState {
  if (room.occupancyState) return room.occupancyState;
  const activeNow = activeContracts.filter(
    (c) =>
      c.roomId === room.id &&
      ["ACTIVE", "EXPIRING_SOON"].includes(c.status) &&
      c.startDate <= today &&
      today < c.endDate
  );
  if (activeNow.length > 0) {
    if (room.rentalMode === "per_bed" && activeNow.length < room.maxOccupants) {
      return "PARTIALLY_OCCUPIED";
    }
    const expiringSoon = activeNow.some((c) => c.status === "EXPIRING_SOON");
    return expiringSoon ? "MOVE_OUT_PENDING" : "OCCUPIED";
  }
  if (room.status === "OCCUPIED") return "OCCUPIED";
  if (room.status === "AVAILABLE_SOON") return "MOVE_OUT_PENDING";
  return "VACANT";
}

function inferReservationStatus(
  room: Room,
  reservations: RoomReservation[],
  nowISO: string
): ReservationStatus {
  const validRes = reservations.filter(
    (r) => r.roomId === room.id && ["HELD", "RESERVED"].includes(r.status) && r.expiresAt > nowISO
  );
  if (validRes.some((r) => r.status === "RESERVED")) return "RESERVED";
  if (validRes.some((r) => r.status === "HELD")) return "HELD";
  if (room.reservationStatus && !["EXPIRED", "CANCELLED"].includes(room.reservationStatus)) {
    return room.reservationStatus;
  }
  if (room.status === "RESERVED") return "RESERVED";
  return "NONE";
}

export const AvailabilityService = {
  getConfirmationStatus(
    lastConfirmedAt: string,
    config: AvailabilityConfig = DEFAULT_AVAILABILITY_CONFIG
  ): ConfirmationStatus {
    const hrs = hoursSince(lastConfirmedAt);
    if (hrs < config.confirmedMaxHours) return "CONFIRMED";
    if (hrs < config.expiringMaxHours) return "EXPIRING";
    return "UNCONFIRMED";
  },

  getActiveContractsForRoom(
    contracts: Contract[],
    roomId: string,
    referenceDate = getTodayISO()
  ): Contract[] {
    return contracts.filter(
      (c) =>
        c.roomId === roomId &&
        ["ACTIVE", "EXPIRING_SOON", "SIGNED", "SCHEDULED"].includes(c.status) &&
        c.startDate <= referenceDate &&
        referenceDate < c.endDate
    );
  },

  getFutureReservations(
    reservations: RoomReservation[] = [],
    roomId: string,
    nowISO = new Date().toISOString()
  ): RoomReservation[] {
    return reservations.filter(
      (r) => r.roomId === roomId && ["HELD", "RESERVED"].includes(r.status) && r.expiresAt > nowISO
    );
  },

  getNextAvailableDate(
    room: Room,
    contracts: Contract[] = [],
    referenceDate = getTodayISO()
  ): string | null {
    const active = this.getActiveContractsForRoom(contracts, room.id, referenceDate);
    if (active.length === 0) {
      return room.expectedMoveOutDate || room.availableFrom || referenceDate;
    }
    const earliestEnd = active
      .map((c) => c.endDate)
      .filter(Boolean)
      .sort()[0];
    return earliestEnd || room.expectedMoveOutDate || null;
  },

  getRoomAvailability(
    room: Room,
    context?: {
      contracts?: Contract[];
      reservations?: RoomReservation[];
      listing?: Listing;
      config?: AvailabilityConfig;
      referenceDate?: string;
    }
  ): RoomAvailabilitySnapshot {
    const today = context?.referenceDate || getTodayISO();
    const nowISO = new Date().toISOString();
    const contracts = context?.contracts || [];
    const reservations = context?.reservations || [];
    const config = context?.config || DEFAULT_AVAILABILITY_CONFIG;

    const operationalStatus = inferOperationalStatus(room);
    const occupancyState = inferOccupancyState(room, contracts, today);
    const reservationStatus = inferReservationStatus(room, reservations, nowISO);
    const confirmationStatus = this.getConfirmationStatus(room.lastConfirmedAt, config);
    const listingStatus: ListingLifecycleStatus = context?.listing?.listingStatus || "PUBLISHED";

    const activeOccupanciesCount = this.getActiveContractsForRoom(contracts, room.id, today).length;
    const isPerBed = room.rentalMode === "per_bed";
    const capacity = Math.max(1, room.maxOccupants || 1);
    const occupiedBedsCount = isPerBed ? Math.min(capacity, activeOccupanciesCount) : occupancyState === "OCCUPIED" ? capacity : 0;
    const availableBedsCount = isPerBed ? Math.max(0, capacity - occupiedBedsCount) : occupancyState === "VACANT" ? 1 : 0;

    let displayStatus: OccupancyStatus = "AVAILABLE";
    let reason = "Phòng sẵn sàng cho thuê";
    let isRentable = true;
    let isViewable = true;
    let isPubliclyVisible = listingStatus === "PUBLISHED";

    if (operationalStatus === "INACTIVE") {
      displayStatus = "INACTIVE";
      isRentable = false;
      isViewable = false;
      isPubliclyVisible = false;
      reason = "Phòng tạm ngừng khai thác";
    } else if (operationalStatus === "MAINTENANCE" || operationalStatus === "UNDER_RENOVATION") {
      displayStatus = "MAINTENANCE";
      isRentable = false;
      isViewable = false;
      isPubliclyVisible = false;
      reason = "Phòng đang bảo trì / cải tạo";
    } else if (occupancyState === "OCCUPIED" && (!isPerBed || availableBedsCount === 0)) {
      displayStatus = "OCCUPIED";
      isRentable = false;
      isViewable = false;
      reason = "Phòng đang có người thuê";
    } else if (occupancyState === "MOVE_OUT_PENDING" || room.status === "AVAILABLE_SOON") {
      displayStatus = "AVAILABLE_SOON";
      isRentable = true;
      isViewable = true;
      reason = `Sắp trống (${this.getNextAvailableDate(room, contracts, today) || "đang cập nhật"})`;
    } else if (reservationStatus === "RESERVED" || reservationStatus === "HELD") {
      displayStatus = "RESERVED";
      isRentable = isPerBed && availableBedsCount > 0;
      isViewable = false;
      reason = "Phòng đang được giữ chỗ";
    } else if (confirmationStatus === "UNCONFIRMED" || room.status === "UNCONFIRMED") {
      displayStatus = "UNCONFIRMED";
      isRentable = true;
      isViewable = true;
      reason = "Cần chủ nhà xác nhận lại tình trạng trống";
    } else if (occupancyState === "PARTIALLY_OCCUPIED" && isPerBed) {
      displayStatus = "AVAILABLE";
      isRentable = availableBedsCount > 0;
      isViewable = true;
      reason = `Còn trống ${availableBedsCount}/${capacity} giường`;
    }

    return {
      roomId: room.id,
      operationalStatus,
      occupancyState,
      reservationStatus,
      listingStatus,
      confirmationStatus,
      displayStatus,
      availableBedsCount,
      occupiedBedsCount,
      isPubliclyVisible,
      isRentable,
      isViewable,
      nextAvailableDate: this.getNextAvailableDate(room, contracts, today),
      reason,
    };
  },

  getAvailabilityForDateRange(
    room: Room,
    startDate: string,
    endDate: string,
    contracts: Contract[] = [],
    reservations: RoomReservation[] = []
  ): { available: boolean; reason?: string } {
    const op = inferOperationalStatus(room);
    if (op === "INACTIVE") return { available: false, reason: "Phòng ngừng khai thác." };
    if (op === "MAINTENANCE" || op === "UNDER_RENOVATION") {
      return { available: false, reason: "Phòng đang bảo trì / cải tạo." };
    }
    if (!startDate || !endDate || startDate >= endDate) {
      return { available: false, reason: "Khoảng thời gian không hợp lệ (ngày bắt đầu phải nhỏ hơn ngày kết thúc)." };
    }

    const nowISO = new Date().toISOString();
    const blockingContracts = contracts.filter(
      (c) =>
        c.roomId === room.id &&
        ["SIGNED", "SCHEDULED", "ACTIVE", "EXPIRING_SOON"].includes(c.status) &&
        halfOpenRangesOverlap(startDate, endDate, c.startDate, c.endDate)
    );

    const capacity = room.rentalMode === "per_bed" ? Math.max(1, room.maxOccupants) : 1;
    if (blockingContracts.length >= capacity) {
      return { available: false, reason: "Khoảng thời gian trùng với hợp đồng hiện có hoặc đã lên lịch." };
    }

    const blockingRes = reservations.filter(
      (r) =>
        r.roomId === room.id &&
        ["HELD", "RESERVED"].includes(r.status) &&
        r.expiresAt > nowISO &&
        halfOpenRangesOverlap(startDate, endDate, r.startDate, r.endDate)
    );
    if (blockingRes.length + blockingContracts.length >= capacity) {
      return { available: false, reason: "Phòng đã được giữ chỗ trùng khoảng thời gian này." };
    }

    return { available: true };
  },

  isRoomAvailable(room: Room, contracts: Contract[] = [], reservations: RoomReservation[] = []): boolean {
    const snap = this.getRoomAvailability(room, { contracts, reservations });
    return snap.displayStatus === "AVAILABLE" || snap.displayStatus === "AVAILABLE_SOON";
  },

  isRoomRentable(room: Room, contracts: Contract[] = [], reservations: RoomReservation[] = []): boolean {
    return this.getRoomAvailability(room, { contracts, reservations }).isRentable;
  },

  isRoomViewable(room: Room, contracts: Contract[] = [], reservations: RoomReservation[] = []): boolean {
    return this.getRoomAvailability(room, { contracts, reservations }).isViewable;
  },

  canCreateBooking(
    room: Room,
    listing?: Listing,
    contracts: Contract[] = [],
    reservations: RoomReservation[] = []
  ): { ok: boolean; reason?: string } {
    const snap = this.getRoomAvailability(room, { listing, contracts, reservations });
    if (!snap.isViewable) return { ok: false, reason: snap.reason };
    if (listing && listing.listingStatus && listing.listingStatus !== "PUBLISHED") {
      return { ok: false, reason: "Tin đăng hiện không ở trạng thái hiển thị công khai." };
    }
    return { ok: true };
  },

  canCreateContract(
    room: Room,
    startDate: string,
    endDate: string,
    contracts: Contract[] = [],
    reservations: RoomReservation[] = []
  ): { ok: boolean; reason?: string } {
    const res = this.getAvailabilityForDateRange(room, startDate, endDate, contracts, reservations);
    return { ok: res.available, reason: res.reason };
  },

  canPublishListing(room: Room): { ok: boolean; reason?: string } {
    const op = inferOperationalStatus(room);
    if (op === "INACTIVE") return { ok: false, reason: "Không thể đăng tin phòng đang ngừng khai thác." };
    if (op === "MAINTENANCE" || op === "UNDER_RENOVATION") {
      return { ok: false, reason: "Không thể đăng tin phòng đang bảo trì." };
    }
    if (this.getConfirmationStatus(room.lastConfirmedAt) === "UNCONFIRMED") {
      return { ok: false, reason: "Vui lòng xác nhận tình trạng phòng trống trước khi đăng lại." };
    }
    return { ok: true };
  },

  canReserveRoom(
    room: Room,
    startDate: string,
    endDate: string,
    contracts: Contract[] = [],
    reservations: RoomReservation[] = []
  ): { ok: boolean; reason?: string } {
    const res = this.getAvailabilityForDateRange(room, startDate, endDate, contracts, reservations);
    return { ok: res.available, reason: res.reason };
  },

  getAvailabilityTimeline(
    room: Room,
    contracts: Contract[] = [],
    reservations: RoomReservation[] = []
  ): Array<{ kind: "contract" | "reservation"; id: string; startDate: string; endDate: string; status: string; label: string }> {
    const items: Array<{ kind: "contract" | "reservation"; id: string; startDate: string; endDate: string; status: string; label: string }> = [];
    contracts
      .filter((c) => c.roomId === room.id && !["CANCELLED", "TERMINATED", "SETTLED"].includes(c.status))
      .forEach((c) =>
        items.push({ kind: "contract", id: c.id, startDate: c.startDate, endDate: c.endDate, status: c.status, label: `HĐ ${c.code}` })
      );
    reservations
      .filter((r) => r.roomId === room.id && ["HELD", "RESERVED"].includes(r.status))
      .forEach((r) =>
        items.push({ kind: "reservation", id: r.id, startDate: r.startDate, endDate: r.endDate, status: r.status, label: `Giữ chỗ: ${r.prospectName}` })
      );
    return items.sort((a, b) => a.startDate.localeCompare(b.startDate));
  },
};
