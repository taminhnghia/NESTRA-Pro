import type {
  ConnectChannelStatus,
  ConnectEventEnvelope,
  ConnectEventType,
  ConnectLeadRecord,
  ConnectListingLink,
  ConnectQueueItem,
  Listing,
  Room,
} from "@/src/types/domain";

export const NESTRA_CONNECT_API_VERSION = "1.0.0";

export interface NestraConnectAdapter {
  mode: ConnectChannelStatus;
  publishListing(dto: ConnectListingLink): { ok: boolean; externalListingId: string; error?: string };
  updateAvailability(externalListingId: string, status: ConnectListingLink["availabilityStatus"]): { ok: boolean; error?: string };
  sendEvent(event: ConnectEventEnvelope): { ok: boolean; error?: string };
}

/**
 * LocalMockAdapter — Safe local simulation adapter for NESTRA <-> NESTRA Pro.
 * Never performs external network calls or writes to production repos.
 */
export function createLocalMockAdapter(): NestraConnectAdapter {
  return {
    mode: "MOCK_LOCAL",
    publishListing(dto) {
      if (!dto.roomId || dto.publicPrice <= 0) {
        return { ok: false, externalListingId: "", error: "Thiếu mã phòng hoặc giá công khai không hợp lệ." };
      }
      return { ok: true, externalListingId: dto.externalListingId || `nestra-ext-${dto.roomId}` };
    },
    updateAvailability(externalListingId) {
      if (!externalListingId) return { ok: false, error: "Thiếu externalListingId." };
      return { ok: true };
    },
    sendEvent(event) {
      if (!event.idempotencyKey) return { ok: false, error: "Sự kiện thiếu idempotencyKey." };
      return { ok: true };
    },
  };
}

/**
 * Strips ALL private tenant data, internal contract terms, cost prices, deposits held, and owner financials
 * before creating a public ConnectListingLink DTO.
 */
export function buildPublicListingDTO(room: Room, listing?: Listing): ConnectListingLink {
  const mappedAvailability: ConnectListingLink["availabilityStatus"] =
    room.status === "AVAILABLE" ||
    room.status === "AVAILABLE_SOON" ||
    room.status === "RESERVED" ||
    room.status === "OCCUPIED" ||
    room.status === "MAINTENANCE"
      ? room.status
      : "OCCUPIED";

  return {
    id: `clink-${room.id}`,
    organizationId: room.organizationId,
    propertyId: room.buildingId,
    buildingId: room.buildingId,
    roomId: room.id,
    externalListingId: `nestra-ext-${room.id}`,
    publicTitle: listing?.title || `Phòng ${room.code} (${room.area}m²)`,
    publicPrice: listing?.baseRent ?? room.baseRent,
    availabilityStatus: mappedAvailability,
    syncStatus: mappedAvailability === "OCCUPIED" ? "PAUSED" : "PUBLISHED",
    amenities: listing?.amenities ? [...listing.amenities] : [],
    publicImages: listing?.images ? [...listing.images] : [],
    promotions: [],
    lastSyncedAt: new Date().toISOString(),
  };
}

export const NestraConnectService = {
  apiVersion: NESTRA_CONNECT_API_VERSION,
  createLocalMockAdapter,
  buildPublicListingDTO,

  /**
   * Publishes or updates a room listing to the mock Demand platform (stripping private PII/financials).
   */
  publishListing(input: {
    room: Room;
    listing?: Listing;
    existingLinks: ConnectListingLink[];
    existingQueue: ConnectQueueItem[];
    adapter?: NestraConnectAdapter;
  }): {
    ok: boolean;
    error?: string;
    updatedLinks?: ConnectListingLink[];
    updatedQueue?: ConnectQueueItem[];
  } {
    const adapter = input.adapter || createLocalMockAdapter();
    const dto = buildPublicListingDTO(input.room, input.listing);
    const pubRes = adapter.publishListing(dto);
    const now = new Date().toISOString();

    const event: ConnectEventEnvelope = {
      eventId: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      version: NESTRA_CONNECT_API_VERSION,
      type: input.existingLinks.some((l) => l.roomId === input.room.id) ? "ListingUpdated" : "ListingPublished",
      source: "NESTRA_PRO",
      organizationId: input.room.organizationId,
      occurredAt: now,
      idempotencyKey: `pub:${input.room.organizationId}:${input.room.id}:${dto.publicPrice}:${dto.availabilityStatus}`,
      payload: {
        externalListingId: dto.externalListingId,
        roomId: dto.roomId,
        publicTitle: dto.publicTitle,
        publicPrice: dto.publicPrice,
        availabilityStatus: dto.availabilityStatus,
      },
    };

    const queueItem: ConnectQueueItem = {
      id: `cq-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      direction: "OUTBOX",
      event,
      status: pubRes.ok ? "PROCESSED" : "RETRYING",
      attempts: 1,
      lastError: pubRes.error,
      updatedAt: now,
    };

    if (!pubRes.ok) {
      return {
        ok: false,
        error: pubRes.error,
        updatedQueue: [queueItem, ...input.existingQueue],
      };
    }

    const updatedDto: ConnectListingLink = {
      ...dto,
      externalListingId: pubRes.externalListingId,
      lastSyncedAt: now,
    };
    const nextLinks = [
      updatedDto,
      ...input.existingLinks.filter((l) => l.roomId !== input.room.id),
    ];

    return {
      ok: true,
      updatedLinks: nextLinks,
      updatedQueue: [queueItem, ...input.existingQueue],
    };
  },

  /**
   * Handles incoming LeadCreated event idempotently:
   * Sending the same event / idempotencyKey 3 times creates ONLY 1 lead record.
   */
  ingestLeadCreatedEvent(input: {
    event: ConnectEventEnvelope<{
      externalLeadId: string;
      listingId?: string;
      roomId?: string;
      customerName: string;
      phoneMasked: string;
      sourceChannel: ConnectLeadRecord["sourceChannel"];
      brokerId?: string;
    }>;
    existingLeads: ConnectLeadRecord[];
    existingQueue: ConnectQueueItem[];
  }): {
    ok: boolean;
    duplicate?: boolean;
    error?: string;
    lead?: ConnectLeadRecord;
    updatedLeads: ConnectLeadRecord[];
    updatedQueue: ConnectQueueItem[];
  } {
    const { event, existingLeads, existingQueue } = input;
    if (event.type !== "LeadCreated") {
      return {
        ok: false,
        error: `Loại sự kiện không hợp lệ (${event.type}).`,
        updatedLeads: existingLeads,
        updatedQueue: existingQueue,
      };
    }
    if (!event.idempotencyKey || !event.payload.externalLeadId) {
      return {
        ok: false,
        error: "Sự kiện LeadCreated thiếu idempotencyKey hoặc externalLeadId.",
        updatedLeads: existingLeads,
        updatedQueue: existingQueue,
      };
    }

    const dup = existingLeads.find(
      (l) =>
        l.idempotencyKey === event.idempotencyKey ||
        (l.organizationId === event.organizationId && l.externalLeadId === event.payload.externalLeadId)
    );
    const now = new Date().toISOString();

    if (dup) {
      const ackItem: ConnectQueueItem = {
        id: `cq-in-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        direction: "INBOX",
        event,
        status: "PROCESSED",
        attempts: 1,
        lastError: "Idempotent duplicate skipped",
        updatedAt: now,
      };
      return {
        ok: true,
        duplicate: true,
        lead: dup,
        updatedLeads: existingLeads,
        updatedQueue: [ackItem, ...existingQueue],
      };
    }

    const isBroker = event.payload.sourceChannel === "BROKER" || event.payload.sourceChannel === "AGENCY";
    const lead: ConnectLeadRecord = {
      id: `clead-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      idempotencyKey: event.idempotencyKey,
      organizationId: event.organizationId,
      externalLeadId: event.payload.externalLeadId,
      listingId: event.payload.listingId,
      roomId: event.payload.roomId,
      customerName: event.payload.customerName,
      phoneMasked: event.payload.phoneMasked,
      sourceChannel: event.payload.sourceChannel,
      brokerId: event.payload.brokerId,
      commissionEligible: isBroker,
      status: "NEW",
      createdAt: now,
    };

    const queueItem: ConnectQueueItem = {
      id: `cq-in-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      direction: "INBOX",
      event,
      status: "PROCESSED",
      attempts: 1,
      updatedAt: now,
    };

    return {
      ok: true,
      lead,
      updatedLeads: [lead, ...existingLeads],
      updatedQueue: [queueItem, ...existingQueue],
    };
  },

  /**
   * Synchronizes ContractActivated / RoomVacated event back to listing availability in the mock adapter.
   */
  syncAvailabilityEvent(input: {
    type: Extract<ConnectEventType, "ContractActivated" | "RoomVacated" | "ReservationConfirmed">;
    organizationId: string;
    roomId: string;
    existingLinks: ConnectListingLink[];
    existingQueue: ConnectQueueItem[];
    adapter?: NestraConnectAdapter;
  }): {
    ok: boolean;
    updatedLinks: ConnectListingLink[];
    updatedQueue: ConnectQueueItem[];
    error?: string;
  } {
    const adapter = input.adapter || createLocalMockAdapter();
    const targetAvailability: ConnectListingLink["availabilityStatus"] =
      input.type === "ContractActivated"
        ? "OCCUPIED"
        : input.type === "ReservationConfirmed"
          ? "RESERVED"
          : "AVAILABLE";
    const now = new Date().toISOString();

    const targetLink = input.existingLinks.find(
      (l) => l.organizationId === input.organizationId && l.roomId === input.roomId
    );
    const extId = targetLink?.externalListingId || `nestra-ext-${input.roomId}`;
    const res = adapter.updateAvailability(extId, targetAvailability);

    const event: ConnectEventEnvelope = {
      eventId: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      version: NESTRA_CONNECT_API_VERSION,
      type: input.type,
      source: "NESTRA_PRO",
      organizationId: input.organizationId,
      occurredAt: now,
      idempotencyKey: `avail:${input.type}:${input.organizationId}:${input.roomId}:${now.slice(0, 10)}`,
      payload: {
        externalListingId: extId,
        roomId: input.roomId,
        availabilityStatus: targetAvailability,
      },
    };

    const queueItem: ConnectQueueItem = {
      id: `cq-out-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      direction: "OUTBOX",
      event,
      status: res.ok ? "PROCESSED" : "DEAD_LETTER",
      attempts: res.ok ? 1 : 3,
      lastError: res.error,
      updatedAt: now,
    };

    const updatedLinks = targetLink
      ? input.existingLinks.map((l) =>
          l.id === targetLink.id
            ? {
                ...l,
                availabilityStatus: targetAvailability,
                syncStatus: targetAvailability === "OCCUPIED" ? ("PAUSED" as const) : ("PUBLISHED" as const),
                lastSyncedAt: now,
              }
            : l
        )
      : input.existingLinks;

    return {
      ok: res.ok,
      error: res.error,
      updatedLinks,
      updatedQueue: [queueItem, ...input.existingQueue],
    };
  },

  /**
   * Simulates retrying a FAILED/RETRYING/DEAD_LETTER queue item.
   */
  retryQueueItem(queue: ConnectQueueItem[], itemId: string): ConnectQueueItem[] {
    const now = new Date().toISOString();
    return queue.map((q) => {
      if (q.id !== itemId) return q;
      const nextAttempts = q.attempts + 1;
      return {
        ...q,
        attempts: nextAttempts,
        status: "PROCESSED",
        lastError: undefined,
        updatedAt: now,
      };
    });
  },
};
