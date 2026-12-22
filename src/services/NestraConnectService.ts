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

function hashContentFingerprint(parts: {
  publicTitle: string;
  publicPrice: number;
  publicImages: string[];
  amenities: string[];
  availabilityStatus: string;
  promotions: string[];
}): string {
  const canonical = JSON.stringify({
    availabilityStatus: parts.availabilityStatus,
    amenities: [...parts.amenities].sort(),
    promotions: [...parts.promotions].sort(),
    publicImages: parts.publicImages,
    publicPrice: parts.publicPrice,
    publicTitle: parts.publicTitle,
  });
  let hash = 0x811c9dc5;
  for (let i = 0; i < canonical.length; i++) {
    hash ^= canonical.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `cf-${canonical.length}-${(hash >>> 0).toString(16).padStart(8, "0")}`;
}

/**
 * Strips ALL private tenant data, internal contract terms, cost prices, deposits held, and owner financials
 * before creating a public ConnectListingLink DTO.
 */
export function buildPublicListingDTO(
  room: Room,
  listing?: Listing,
  options?: { propertyId?: string; promotions?: string[] }
): ConnectListingLink {
  const mappedAvailability: ConnectListingLink["availabilityStatus"] =
    room.status === "AVAILABLE" ||
    room.status === "AVAILABLE_SOON" ||
    room.status === "RESERVED" ||
    room.status === "OCCUPIED" ||
    room.status === "MAINTENANCE"
      ? room.status
      : "OCCUPIED";

  const publicTitle = listing?.title || `Phòng ${room.code} (${room.area}m²)`;
  const publicPrice = listing?.baseRent ?? room.baseRent;
  const amenities = listing?.amenities ? [...listing.amenities] : [];
  const publicImages = listing?.images ? [...listing.images] : [];
  const promotions = options?.promotions ? [...options.promotions] : [];
  const contentFingerprint = hashContentFingerprint({
    publicTitle,
    publicPrice,
    publicImages,
    amenities,
    availabilityStatus: mappedAvailability,
    promotions,
  });

  return {
    id: `clink-${room.id}`,
    organizationId: room.organizationId,
    propertyId: options?.propertyId || room.buildingId,
    buildingId: room.buildingId,
    roomId: room.id,
    externalListingId: `nestra-ext-${room.id}`,
    publicTitle,
    publicPrice,
    availabilityStatus: mappedAvailability,
    syncStatus: mappedAvailability === "OCCUPIED" ? "PAUSED" : "PUBLISHED",
    amenities,
    publicImages,
    promotions,
    version: 1,
    contentFingerprint,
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
    propertyId?: string;
    promotions?: string[];
    occurredAt?: string;
    existingLinks: ConnectListingLink[];
    existingQueue: ConnectQueueItem[];
    adapter?: NestraConnectAdapter;
  }): {
    ok: boolean;
    error?: string;
    unchanged?: boolean;
    staleIgnored?: boolean;
    updatedLinks?: ConnectListingLink[];
    updatedQueue?: ConnectQueueItem[];
  } {
    const adapter = input.adapter || createLocalMockAdapter();
    const dto = buildPublicListingDTO(input.room, input.listing, {
      propertyId: input.propertyId,
      promotions: input.promotions,
    });
    const prevLink = input.existingLinks.find((l) => l.roomId === input.room.id);
    const now = input.occurredAt || new Date().toISOString();

    // Guard out-of-order stale publish event
    if (
      prevLink?.lastEventOccurredAt &&
      new Date(now).getTime() < new Date(prevLink.lastEventOccurredAt).getTime()
    ) {
      return {
        ok: true,
        staleIgnored: true,
        updatedLinks: input.existingLinks,
        updatedQueue: input.existingQueue,
      };
    }

    // Content-fingerprint versioning (image/title/amenity change bumps version even when price is unchanged!)
    const prevVersion = prevLink?.version ?? 0;
    const isContentChanged = !prevLink || prevLink.contentFingerprint !== dto.contentFingerprint;
    const nextVersion = isContentChanged ? prevVersion + 1 : Math.max(1, prevVersion);

    if (prevLink && !isContentChanged) {
      return {
        ok: true,
        unchanged: true,
        updatedLinks: input.existingLinks,
        updatedQueue: input.existingQueue,
      };
    }

    const versionedDto: ConnectListingLink = {
      ...dto,
      version: nextVersion,
      lastEventOccurredAt: now,
    };

    const pubRes = adapter.publishListing(versionedDto);
    const event: ConnectEventEnvelope = {
      eventId: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      version: NESTRA_CONNECT_API_VERSION,
      type: prevLink ? "ListingUpdated" : "ListingPublished",
      source: "NESTRA_PRO",
      organizationId: input.room.organizationId,
      occurredAt: now,
      idempotencyKey: `pub:${input.room.organizationId}:${input.room.id}:v${nextVersion}:${dto.contentFingerprint}`,
      payload: {
        externalListingId: versionedDto.externalListingId,
        roomId: versionedDto.roomId,
        listingVersion: nextVersion,
        contentFingerprint: versionedDto.contentFingerprint,
        publicTitle: versionedDto.publicTitle,
        publicPrice: versionedDto.publicPrice,
        publicImagesCount: versionedDto.publicImages.length,
        availabilityStatus: versionedDto.availabilityStatus,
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
      ...versionedDto,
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
    occurredAt?: string;
    eventVersion?: number;
    existingLinks: ConnectListingLink[];
    existingQueue: ConnectQueueItem[];
    adapter?: NestraConnectAdapter;
  }): {
    ok: boolean;
    staleIgnored?: boolean;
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
    const now = input.occurredAt || new Date().toISOString();

    const targetLink = input.existingLinks.find(
      (l) => l.organizationId === input.organizationId && l.roomId === input.roomId
    );

    // Event ordering guard: older event or lower version MUST NOT overwrite a newer link state!
    if (targetLink) {
      const incomingTime = new Date(now).getTime();
      const currentTime = targetLink.lastEventOccurredAt ? new Date(targetLink.lastEventOccurredAt).getTime() : -Infinity;
      const isOlderTimestamp = Number.isFinite(incomingTime) && Number.isFinite(currentTime) && incomingTime < currentTime;
      const isLowerVersion =
        input.eventVersion !== undefined &&
        targetLink.version !== undefined &&
        input.eventVersion < targetLink.version;

      if (isOlderTimestamp || isLowerVersion) {
        const staleItem: ConnectQueueItem = {
          id: `cq-stale-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          direction: "OUTBOX",
          event: {
            eventId: `evt-stale-${Date.now()}`,
            version: NESTRA_CONNECT_API_VERSION,
            type: input.type,
            source: "NESTRA_PRO",
            organizationId: input.organizationId,
            occurredAt: now,
            idempotencyKey: `stale:${input.type}:${input.organizationId}:${input.roomId}:${now}`,
            payload: { roomId: input.roomId, availabilityStatus: targetAvailability, ignoredReason: "OUT_OF_ORDER_STALE" },
          },
          status: "PROCESSED",
          attempts: 1,
          lastError: "Ignored older/out-of-order event to protect newer listing version.",
          updatedAt: new Date().toISOString(),
        };
        return {
          ok: true,
          staleIgnored: true,
          updatedLinks: input.existingLinks,
          updatedQueue: [staleItem, ...input.existingQueue],
        };
      }
    }

    const extId = targetLink?.externalListingId || `nestra-ext-${input.roomId}`;
    const res = adapter.updateAvailability(extId, targetAvailability);
    const nextVersion = Math.max(targetLink?.version ?? 0, input.eventVersion ?? 0) + 1;

    const event: ConnectEventEnvelope = {
      eventId: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      version: NESTRA_CONNECT_API_VERSION,
      type: input.type,
      source: "NESTRA_PRO",
      organizationId: input.organizationId,
      occurredAt: now,
      idempotencyKey: `avail:${input.type}:${input.organizationId}:${input.roomId}:v${nextVersion}`,
      payload: {
        externalListingId: extId,
        roomId: input.roomId,
        availabilityStatus: targetAvailability,
        listingVersion: nextVersion,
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
                version: nextVersion,
                lastEventOccurredAt: now,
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
