export type DomainEventType =
  | "ROOM_CREATED"
  | "ROOM_UPDATED"
  | "ROOM_AVAILABLE"
  | "ROOM_OCCUPIED"
  | "ROOM_MAINTENANCE"
  | "LISTING_CREATED"
  | "LISTING_PUBLISHED"
  | "LISTING_PAUSED"
  | "PRICE_CHANGED"
  | "BOOKING_CREATED"
  | "BOOKING_CONFIRMED"
  | "BOOKING_CANCELLED"
  | "CONTRACT_CREATED"
  | "CONTRACT_SIGNED"
  | "CONTRACT_ACTIVATED"
  | "CONTRACT_EXPIRED"
  | "TENANT_MOVED_IN"
  | "TENANT_MOVED_OUT"
  | "DEPOSIT_RECEIVED"
  | "DEPOSIT_REFUNDED"
  | "METER_READING_CREATED"
  | "INVOICE_CREATED"
  | "INVOICE_ISSUED"
  | "PAYMENT_CONFIRMED"
  | "PAYMENT_REVERSED"
  | "MAINTENANCE_CREATED"
  | "MAINTENANCE_RESOLVED"
  | "STATE_SYNCED";

export interface DomainEvent<TPayload = Record<string, unknown>> {
  id: string;
  type: DomainEventType;
  organizationId?: string;
  entityId?: string;
  payload?: TPayload;
  timestamp: string;
  sourceTabId: string;
}

type EventHandler = (event: DomainEvent) => void;

const CHANNEL_NAME = "nestra_domain_events_v1";
const TAB_ID = `tab-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

class DomainEventBus {
  private listeners = new Map<DomainEventType | "*", Set<EventHandler>>();
  private channel: BroadcastChannel | null = null;
  private history: DomainEvent[] = [];

  constructor() {
    if (typeof window !== "undefined" && "BroadcastChannel" in window) {
      try {
        this.channel = new BroadcastChannel(CHANNEL_NAME);
        this.channel.onmessage = (msg) => {
          const ev = msg.data as DomainEvent;
          if (ev && ev.sourceTabId !== TAB_ID) {
            this.dispatchLocal(ev);
          }
        };
      } catch {
        this.channel = null;
      }
    }
  }

  private dispatchLocal(event: DomainEvent) {
    this.history = [event, ...this.history.slice(0, 99)];
    this.listeners.get(event.type)?.forEach((fn) => fn(event));
    this.listeners.get("*")?.forEach((fn) => fn(event));
  }

  emit<TPayload = Record<string, unknown>>(
    type: DomainEventType,
    meta?: { organizationId?: string; entityId?: string; payload?: TPayload }
  ): DomainEvent<TPayload> {
    const event: DomainEvent<TPayload> = {
      id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type,
      organizationId: meta?.organizationId,
      entityId: meta?.entityId,
      payload: meta?.payload,
      timestamp: new Date().toISOString(),
      sourceTabId: TAB_ID,
    };
    this.dispatchLocal(event as DomainEvent);
    try {
      this.channel?.postMessage(event);
    } catch {
      // Ignore postMessage failures in restricted contexts
    }
    return event;
  }

  subscribe(type: DomainEventType | "*", handler: EventHandler): () => void {
    if (!this.listeners.has(type)) {
      this.listeners.set(type, new Set());
    }
    this.listeners.get(type)!.add(handler);
    return () => {
      this.listeners.get(type)?.delete(handler);
    };
  }

  getRecentEvents(limit = 30): DomainEvent[] {
    return this.history.slice(0, limit);
  }
}

export const eventBus = new DomainEventBus();
