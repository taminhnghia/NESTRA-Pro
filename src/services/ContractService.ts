import {
  Contract,
  ContractStatus,
  PricingRule,
  Room,
  RoomReservation,
  Tenant,
} from "@/src/types/domain";
import { getCurrentYear, getTodayISO, halfOpenRangesOverlap } from "@/src/utils/format";
import { AvailabilityService } from "./AvailabilityService";

export const ContractService = {
  /** Generates non-colliding contract code using dynamic current year: HD-YYYY-NNNNNN */
  generateContractCode(existingContracts: Contract[], year = getCurrentYear()): string {
    const prefix = `HD-${year}-`;
    let maxSeq = 0;
    for (const c of existingContracts) {
      if (c.code.startsWith(prefix)) {
        const num = Number(c.code.slice(prefix.length));
        if (Number.isFinite(num) && num > maxSeq) maxSeq = num;
      }
    }
    let next = maxSeq + 1;
    let candidate = `${prefix}${String(next).padStart(6, "0")}`;
    const existingSet = new Set(existingContracts.map((c) => c.code));
    while (existingSet.has(candidate)) {
      next++;
      candidate = `${prefix}${String(next).padStart(6, "0")}`;
    }
    return candidate;
  },

  validateContractCreation(
    input: {
      organizationId: string;
      room: Room | undefined;
      tenant: Tenant | undefined;
      monthlyRent: number;
      depositAmount: number;
      startDate: string;
      endDate: string;
    },
    existingContracts: Contract[],
    reservations: RoomReservation[] = []
  ): { ok: boolean; error?: string } {
    if (!input.room) return { ok: false, error: "Phòng không tồn tại." };
    if (!input.tenant) return { ok: false, error: "Hồ sơ người thuê không tồn tại." };
    if (input.room.organizationId !== input.organizationId || input.tenant.organizationId !== input.organizationId) {
      return { ok: false, error: "Phòng và người thuê phải thuộc cùng một tổ chức." };
    }
    if (!Number.isFinite(input.monthlyRent) || input.monthlyRent <= 0) {
      return { ok: false, error: "Giá thuê hàng tháng phải lớn hơn 0." };
    }
    if (!Number.isFinite(input.depositAmount) || input.depositAmount < 0) {
      return { ok: false, error: "Tiền cọc không được là số âm." };
    }
    if (!input.startDate || !input.endDate || input.startDate >= input.endDate) {
      return { ok: false, error: "Ngày bắt đầu phải nhỏ hơn ngày kết thúc (khoảng nửa mở [startDate, endDate))." };
    }
    const avail = AvailabilityService.canCreateContract(
      input.room,
      input.startDate,
      input.endDate,
      existingContracts,
      reservations
    );
    if (!avail.ok) return { ok: false, error: avail.reason };
    return { ok: true };
  },

  /**
   * Determines initial status cleanly:
   * - Defaults to DRAFT unless explicitly confirmed/signed.
   * - Confirmed future contracts become SCHEDULED (NOT ACTIVE).
   * - Confirmed contracts starting on or before today become ACTIVE.
   */
  resolveInitialStatus(
    startDate: string,
    mode: "draft" | "confirmed" = "draft",
    referenceDate = getTodayISO()
  ): ContractStatus {
    if (mode === "draft") return "DRAFT";
    return startDate > referenceDate ? "SCHEDULED" : "ACTIVE";
  },

  createContract(
    input: {
      organizationId: string;
      room: Room;
      tenant: Tenant;
      monthlyRent: number;
      depositAmount: number;
      startDate: string;
      endDate: string;
      paymentDay?: number;
      billingCycle?: "monthly" | "quarterly";
      mode?: "draft" | "confirmed";
      feeScheduleSnapshot?: PricingRule[];
      notes?: string;
    },
    existingContracts: Contract[],
    reservations: RoomReservation[] = []
  ): { ok: boolean; contract?: Contract; error?: string } {
    const check = this.validateContractCreation(
      {
        organizationId: input.organizationId,
        room: input.room,
        tenant: input.tenant,
        monthlyRent: input.monthlyRent,
        depositAmount: input.depositAmount,
        startDate: input.startDate,
        endDate: input.endDate,
      },
      existingContracts,
      reservations
    );
    if (!check.ok) return { ok: false, error: check.error };

    const now = getTodayISO();
    const status = this.resolveInitialStatus(input.startDate, input.mode ?? "draft", now);
    const code = this.generateContractCode(existingContracts);
    const contract: Contract = {
      id: `ctr-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      code,
      organizationId: input.organizationId,
      buildingId: input.room.buildingId,
      roomId: input.room.id,
      tenantId: input.tenant.id,
      monthlyRent: Math.round(input.monthlyRent),
      depositAmount: Math.round(input.depositAmount),
      startDate: input.startDate,
      endDate: input.endDate,
      signedAt: status === "ACTIVE" || status === "SCHEDULED" ? now : undefined,
      paymentDay: input.paymentDay ?? 5,
      billingCycle: input.billingCycle ?? "monthly",
      status,
      version: 1,
      signatureType: "demo_simulated",
      createdAt: now,
      feeScheduleSnapshot: input.feeScheduleSnapshot,
      appendices: [],
      notes: input.notes,
    };
    return { ok: true, contract };
  },

  /** Syncs SCHEDULED -> ACTIVE and ACTIVE -> EXPIRED/EXPIRING_SOON based on reference date */
  evaluateContractLifecycle(contract: Contract, referenceDate = getTodayISO()): ContractStatus {
    if (["DRAFT", "PENDING_REVIEW", "PENDING_SIGNATURE", "CANCELLED", "TERMINATED", "SETTLED", "RENEWED"].includes(contract.status)) {
      return contract.status;
    }
    if (contract.endDate <= referenceDate) return "EXPIRED";
    if (contract.startDate > referenceDate) return "SCHEDULED";
    const daysLeft = Math.round(
      (new Date(contract.endDate).getTime() - new Date(referenceDate).getTime()) / (1000 * 60 * 60 * 24)
    );
    if (daysLeft <= 30) return "EXPIRING_SOON";
    return "ACTIVE";
  },

  /** Checks whether a contract overlaps a billing date range [periodStart, periodEndExclusive) */
  overlapsPeriod(contract: Contract, periodStart: string, periodEndExclusive: string): boolean {
    if (["DRAFT", "CANCELLED", "PENDING_REVIEW", "PENDING_SIGNATURE"].includes(contract.status)) {
      return false;
    }
    const effectiveEnd = contract.actualEndDate && contract.actualEndDate < contract.endDate
      ? contract.actualEndDate
      : contract.endDate;
    return halfOpenRangesOverlap(contract.startDate, effectiveEnd, periodStart, periodEndExclusive);
  },
};
