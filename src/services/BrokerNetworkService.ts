import {
  BrokerAgency,
  BrokerDeal,
  BrokerLead,
  BrokerListingAssignment,
  BrokerProfile,
  LeadDisputeCase,
  LeadRegistration,
  Listing,
  Room,
} from "@/src/types/domain";

/**
 * PII-safe deterministic normalization hash for lead duplicate detection.
 * NEVER exposes raw customer phone/email to competing brokers.
 */
export function hashContactPII(rawContact: string): string {
  const normalized = rawContact.replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `ch-${(h1 >>> 0).toString(16).padStart(8, "0")}${(h2 >>> 0).toString(16).padStart(8, "0")}`;
}

export function maskContactPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length < 7) return "***";
  return `${digits.slice(0, 3)}****${digits.slice(-3)}`;
}

export const BrokerNetworkService = {
  /**
   * C02 — Computes broker agency summary (agent count, deals, estimated/paid commission).
   */
  summarizeAgency(
    agency: BrokerAgency,
    brokers: BrokerProfile[],
    deals: BrokerDeal[],
    leads: BrokerLead[]
  ) {
    const agencyBrokers = brokers.filter((b) => b.agencyId === agency.id);
    const brokerIds = new Set(agencyBrokers.map((b) => b.id));
    const agencyDeals = deals.filter((d) => d.agencyId === agency.id || brokerIds.has(d.brokerId));
    const agencyLeads = leads.filter((l) => l.agencyId === agency.id || brokerIds.has(l.brokerId));
    return {
      agencyId: agency.id,
      brokerCount: agencyBrokers.length,
      activeBrokers: agencyBrokers.filter((b) => b.status === "ACTIVE").length,
      leadCount: agencyLeads.length,
      dealCount: agencyDeals.length,
      wonDeals: agencyDeals.filter((d) => ["CONTRACT_SIGNED", "MOVED_IN", "COMMISSION_ELIGIBLE", "SETTLED", "PAID"].includes(d.stage)).length,
      estimatedCommission: agencyDeals.reduce((s, d) => s + d.estimatedCommission, 0),
      paidCommission: agencyDeals.reduce((s, d) => s + d.paidCommission, 0),
    };
  },

  /**
   * C03 — Filters broker-assigned available inventory (NEVER duplicates availability logic).
   */
  getAssignedInventory(input: {
    broker: BrokerProfile;
    assignments: BrokerListingAssignment[];
    rooms: Room[];
    listings: Listing[];
  }) {
    const activeAssignments = input.assignments.filter(
      (a) =>
        a.status === "ACTIVE" &&
        (a.exclusivity === "OPEN" ||
          a.brokerId === input.broker.id ||
          (input.broker.agencyId && a.agencyId === input.broker.agencyId))
    );
    const roomIds = new Set(activeAssignments.map((a) => a.roomId));
    return activeAssignments
      .map((a) => {
        const room = input.rooms.find((r) => r.id === a.roomId);
        const listing = input.listings.find((l) => l.roomId === a.roomId);
        if (!room || !roomIds.has(room.id)) return null;
        return { assignment: a, room, listing };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  },

  /**
   * C05 — Registers a lead with configurable protection window (24h–30d) & PII-safe duplicate detection.
   * Competing broker sees ONLY "duplicate protected" message — NEVER the original customer's name/phone!
   */
  registerLeadWithProtection(input: {
    organizationId: string;
    brokerId: string;
    agencyId?: string;
    customerName: string;
    rawPhoneOrEmail: string;
    preferredArea: string;
    budgetMax: number;
    occupants: number;
    vehicles: number;
    roomId?: string;
    protectionHours: number; // clamped 24..720
    consentGranted: boolean;
    existingRegistrations: LeadRegistration[];
    nowIso?: string;
  }): {
    ok: boolean;
    duplicate?: boolean;
    conflictRegistrationId?: string;
    lead?: BrokerLead;
    registration?: LeadRegistration;
    error?: string;
  } {
    if (!input.consentGranted) {
      return { ok: false, error: "Cần xác nhận khách hàng đồng ý cung cấp thông tin liên hệ." };
    }
    if (!input.rawPhoneOrEmail.trim()) {
      return { ok: false, error: "Vui lòng nhập số điện thoại hoặc email khách hàng." };
    }

    const nowMs = input.nowIso ? new Date(input.nowIso).getTime() : Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const hash = hashContactPII(input.rawPhoneOrEmail);
    const clampedHours = Math.max(24, Math.min(720, Math.round(input.protectionHours || 72)));

    // Check active protection by ANY other broker
    const conflict = input.existingRegistrations.find(
      (reg) =>
        reg.organizationId === input.organizationId &&
        reg.customerHash === hash &&
        reg.status === "ACTIVE" &&
        reg.protectionExpiresAt > nowIso &&
        reg.brokerId !== input.brokerId
    );

    if (conflict) {
      return {
        ok: false,
        duplicate: true,
        conflictRegistrationId: conflict.id,
        error: "Khách hàng này đang trong thời hạn bảo hộ lead bởi môi giới khác. Bạn có thể mở tranh chấp nếu có bằng chứng giới thiệu trước.",
      };
    }

    const expiresAt = new Date(nowMs + clampedHours * 3600_000).toISOString();
    const leadId = `bld-${nowMs}-${Math.random().toString(36).slice(2, 5)}`;
    const lead: BrokerLead = {
      id: leadId,
      leadCode: `LD-${String(nowMs).slice(-6)}`,
      organizationId: input.organizationId,
      brokerId: input.brokerId,
      agencyId: input.agencyId,
      customerName: input.customerName.trim(),
      contactMasked: maskContactPhone(input.rawPhoneOrEmail),
      contactHash: hash,
      consentGranted: true,
      preferredArea: input.preferredArea,
      budgetMax: Math.max(0, Math.round(input.budgetMax)),
      occupants: Math.max(1, input.occupants),
      vehicles: Math.max(0, input.vehicles),
      source: "referral",
      status: "REGISTERED",
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const registration: LeadRegistration = {
      id: `lreg-${nowMs}-${Math.random().toString(36).slice(2, 5)}`,
      organizationId: input.organizationId,
      leadId,
      brokerId: input.brokerId,
      roomId: input.roomId,
      customerHash: hash,
      registeredAt: nowIso,
      protectionHours: clampedHours,
      protectionExpiresAt: expiresAt,
      status: "ACTIVE",
    };

    return { ok: true, lead, registration };
  },

  createLeadDispute(input: {
    organizationId: string;
    leadRegistrationId: string;
    claimantBrokerId: string;
    respondentBrokerId: string;
    reason: string;
  }): LeadDisputeCase {
    return {
      id: `ldisp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      organizationId: input.organizationId,
      leadRegistrationId: input.leadRegistrationId,
      claimantBrokerId: input.claimantBrokerId,
      respondentBrokerId: input.respondentBrokerId,
      reason: input.reason.trim() || "Tranh chấp quyền bảo hộ khách hàng",
      status: "OPEN",
      createdAt: new Date().toISOString(),
    };
  },

  /**
   * C08 — Builds Broker Deal record (commission calculated strictly via CommissionService).
   */
  createDealFromLead(input: {
    lead: BrokerLead;
    room: Room;
    rentalTermMonths: number;
    depositRequired: number;
    estimatedCommission: number;
    commissionPolicyId?: string;
    existingDealsCount: number;
  }): BrokerDeal {
    const seq = String(input.existingDealsCount + 1).padStart(3, "0");
    return {
      id: `deal-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      dealNumber: `DL-${new Date().getFullYear()}-${seq}`,
      organizationId: input.lead.organizationId,
      brokerId: input.lead.brokerId,
      agencyId: input.lead.agencyId,
      leadId: input.lead.id,
      buildingId: input.room.buildingId,
      roomId: input.room.id,
      monthlyRent: input.room.baseRent,
      rentalTermMonths: Math.max(1, input.rentalTermMonths),
      depositRequired: Math.max(0, Math.round(input.depositRequired)),
      depositReceived: 0,
      commissionPolicyId: input.commissionPolicyId,
      estimatedCommission: Math.max(0, Math.round(input.estimatedCommission)),
      eligibleCommission: 0,
      approvedCommission: 0,
      paidCommission: 0,
      stage: "NEGOTIATION",
      createdAt: new Date().toISOString(),
    };
  },
};
