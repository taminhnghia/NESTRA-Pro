import { AppStateData, Listing, OccupancyStatus } from "@/src/types/domain";
import { AvailabilityService, RoomAvailabilitySnapshot } from "./AvailabilityService";
import { haversineKm } from "@/src/utils/format";

export interface EnrichedListing {
  listing: Listing;
  availability: RoomAvailabilitySnapshot | null;
  effectiveStatus: OccupancyStatus;
  isPubliclyListable: boolean;
  isConfirmedAvailable: boolean;
  isAIEligible: boolean;
  isBookable: boolean;
}

const HIDDEN_LISTING_LIFECYCLE = new Set(["DRAFT", "REJECTED", "EXPIRED", "ARCHIVED", "PAUSED"]);

/**
 * V1.2 A02 — Unified Marketplace Query Service.
 * Single source of truth for ALL public screens (Homepage, Search, Map, Detail, AI, Reels,
 * Favorites, Compare, Host Mini Site, Area pages, Market Insights).
 *
 * Guarantees:
 * - OCCUPIED / MAINTENANCE / INACTIVE / RESERVED / UNCONFIRMED are never advertised as available now.
 * - DRAFT / REJECTED / EXPIRED / ARCHIVED / PAUSED listings never appear in public active feeds.
 * - Building/City lowest price is calculated strictly from available units.
 */
export const MarketplaceQueryService = {
  enrichListing(
    state: Pick<AppStateData, "rooms" | "contracts" | "reservations" | "organizations" | "availabilityConfig">,
    listing: Listing
  ): EnrichedListing {
    const org = state.organizations.find((o) => o.id === listing.organizationId);
    const room = state.rooms.find((r) => r.id === listing.roomId);

    // If listing lifecycle is non-public, hide from active marketplace
    if (listing.listingStatus && HIDDEN_LISTING_LIFECYCLE.has(listing.listingStatus)) {
      return {
        listing,
        availability: null,
        effectiveStatus: "INACTIVE",
        isPubliclyListable: false,
        isConfirmedAvailable: false,
        isAIEligible: false,
        isBookable: false,
      };
    }

    if (!room) {
      const effectiveStatus = listing.status;
      return {
        listing,
        availability: null,
        effectiveStatus,
        isPubliclyListable: effectiveStatus !== "INACTIVE" && effectiveStatus !== "MAINTENANCE",
        isConfirmedAvailable: effectiveStatus === "AVAILABLE",
        isAIEligible: effectiveStatus === "AVAILABLE" || effectiveStatus === "AVAILABLE_SOON",
        isBookable: effectiveStatus === "AVAILABLE" || effectiveStatus === "AVAILABLE_SOON",
      };
    }

    const availability = AvailabilityService.getRoomAvailability(room, {
      contracts: state.contracts,
      reservations: state.reservations || [],
      listing,
      config: state.availabilityConfig,
    });

    const orgActive = org ? true : true;
    const isPubliclyListable =
      orgActive &&
      availability.operationalStatus !== "INACTIVE" &&
      availability.isPubliclyVisible;

    const isConfirmedAvailable =
      isPubliclyListable &&
      availability.displayStatus === "AVAILABLE" &&
      availability.confirmationStatus !== "UNCONFIRMED";

    const isAIEligible =
      isPubliclyListable &&
      (availability.displayStatus === "AVAILABLE" || availability.displayStatus === "AVAILABLE_SOON") &&
      availability.confirmationStatus !== "UNCONFIRMED";

    const isBookable =
      isPubliclyListable &&
      availability.isViewable &&
      availability.displayStatus !== "MAINTENANCE" &&
      availability.displayStatus !== "INACTIVE" &&
      availability.displayStatus !== "OCCUPIED" &&
      availability.displayStatus !== "RESERVED";

    return {
      listing: {
        ...listing,
        status: availability.displayStatus,
        availableFrom: availability.nextAvailableDate || listing.availableFrom,
      },
      availability,
      effectiveStatus: availability.displayStatus,
      isPubliclyListable,
      isConfirmedAvailable,
      isAIEligible,
      isBookable,
    };
  },

  getPublicListings(state: AppStateData): Listing[] {
    return state.listings
      .map((l) => this.enrichListing(state, l))
      .filter((e) => e.isPubliclyListable)
      .map((e) => e.listing);
  },

  /** Returns ONLY confirmed AVAILABLE listings (excludes UNCONFIRMED, OCCUPIED, RESERVED, MAINTENANCE, INACTIVE) */
  getAvailableListings(state: AppStateData): Listing[] {
    return state.listings
      .map((l) => this.enrichListing(state, l))
      .filter((e) => e.isConfirmedAvailable)
      .map((e) => e.listing);
  },

  getAvailableSoonListings(state: AppStateData): Listing[] {
    return state.listings
      .map((l) => this.enrichListing(state, l))
      .filter((e) => e.isPubliclyListable && e.effectiveStatus === "AVAILABLE_SOON")
      .map((e) => e.listing);
  },

  getVerifiedListings(state: AppStateData): Listing[] {
    return this.getPublicListings(state).filter((l) => l.isVerified);
  },

  getRecommendedListings(state: AppStateData, limit = 8): Listing[] {
    const avail = this.getAvailableListings(state);
    const soon = this.getAvailableSoonListings(state);
    return [...avail, ...soon]
      .sort((a, b) => Number(b.isVerified) - Number(a.isVerified) || (b.rating ?? 0) - (a.rating ?? 0))
      .slice(0, limit);
  },

  getFeaturedListings(state: AppStateData, limit = 6): Listing[] {
    return this.getAvailableListings(state)
      .sort((a, b) => Number(b.isVerified) - Number(a.isVerified) || (b.reviewCount || 0) - (a.reviewCount || 0))
      .slice(0, limit);
  },

  getMapListings(state: AppStateData): Listing[] {
    return state.listings
      .map((l) => this.enrichListing(state, l))
      .filter(
        (e) =>
          e.isPubliclyListable &&
          e.effectiveStatus !== "INACTIVE" &&
          e.effectiveStatus !== "MAINTENANCE"
      )
      .map((e) => e.listing);
  },

  getAIEligibleListings(state: AppStateData): Listing[] {
    return state.listings
      .map((l) => this.enrichListing(state, l))
      .filter((e) => e.isAIEligible)
      .map((e) => e.listing);
  },

  getNearbyListings(state: AppStateData, lat: number, lng: number, radiusKm = 5, limit = 10): Listing[] {
    return this.getAvailableListings(state)
      .map((l) => ({ listing: l, dist: haversineKm(lat, lng, l.lat, l.lng) }))
      .filter((x) => x.dist <= radiusKm)
      .sort((a, b) => a.dist - b.dist)
      .slice(0, limit)
      .map((x) => x.listing);
  },

  /** Saved/Favorite listings keep their REAL status so users can inspect unavailable saved rooms honestly */
  getComparableListings(state: AppStateData, ids: string[]): Listing[] {
    return ids
      .map((id) => state.listings.find((l) => l.id === id))
      .filter((l): l is Listing => Boolean(l))
      .map((l) => this.enrichListing(state, l).listing);
  },

  getPublicListingBySlug(state: AppStateData, slug: string): EnrichedListing | null {
    const found = state.listings.find((l) => l.slug === slug);
    if (!found) return null;
    return this.enrichListing(state, found);
  },

  /** Computes effective lowest price strictly from currently AVAILABLE / AVAILABLE_SOON units */
  getEffectiveListingPrice(
    state: AppStateData,
    filter: { buildingId?: string; city?: string; category?: string; organizationId?: string }
  ): number | null {
    const eligible = state.listings
      .map((l) => this.enrichListing(state, l))
      .filter((e) => {
        if (!e.isAIEligible) return false;
        if (filter.buildingId && e.listing.buildingId !== filter.buildingId) return false;
        if (filter.city && e.listing.city !== filter.city) return false;
        if (filter.category && e.listing.category !== filter.category) return false;
        if (filter.organizationId && e.listing.organizationId !== filter.organizationId) return false;
        return true;
      })
      .map((e) => e.listing.baseRent);

    if (eligible.length === 0) return null;
    return Math.min(...eligible);
  },
};
