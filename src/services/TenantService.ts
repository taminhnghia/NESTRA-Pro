import {
  AppNotification,
  AppStateData,
  Contract,
  DemoAccount,
  DepositRecord,
  Invoice,
  MaintenanceTicket,
  OccupancyRecord,
  PaymentRecord,
  Room,
  Tenant,
} from "@/src/types/domain";

/**
 * Strict account-linked TenantService.
 * NEVER falls back to state.tenants[0] or state.rooms[0].
 */
export const TenantService = {
  getTenantsByAccountId(state: Pick<AppStateData, "tenants">, accountId: string): Tenant[] {
    if (!accountId) return [];
    return state.tenants.filter((t) => t.accountId === accountId || t.userId === accountId);
  },

  getTenantByAccountId(
    state: Pick<AppStateData, "tenants">,
    accountId: string,
    explicitTenantId?: string
  ): Tenant | null {
    if (explicitTenantId) {
      const byId = state.tenants.find((t) => t.id === explicitTenantId);
      if (byId && (!byId.accountId || byId.accountId === accountId || !accountId)) {
        return byId;
      }
      // Do not return another user's tenant profile
      if (byId && byId.accountId && byId.accountId !== accountId) {
        return null;
      }
    }
    if (!accountId) return null;
    return state.tenants.find((t) => t.accountId === accountId || t.userId === accountId) ?? null;
  },

  getCurrentTenantProfile(
    state: Pick<AppStateData, "tenants">,
    account: DemoAccount
  ): Tenant | null {
    return this.getTenantByAccountId(state, account.id, account.tenantId);
  },

  getMatchingTenantIds(state: Pick<AppStateData, "tenants">, account: DemoAccount): Set<string> {
    const ids = new Set<string>();
    const linked = this.getTenantsByAccountId(state, account.id);
    for (const t of linked) ids.add(t.id);
    if (account.tenantId) {
      const explicit = state.tenants.find((t) => t.id === account.tenantId);
      if (explicit && (!explicit.accountId || explicit.accountId === account.id)) {
        ids.add(explicit.id);
      }
    }
    return ids;
  },

  getActiveOccupancies(
    state: Pick<AppStateData, "occupancies" | "tenants">,
    tenantIds: string | Set<string>
  ): OccupancyRecord[] {
    const set = typeof tenantIds === "string" ? new Set([tenantIds]) : tenantIds;
    if (set.size === 0) return [];
    return (state.occupancies || []).filter(
      (o) => set.has(o.tenantId) && ["ACTIVE", "MOVE_OUT_PENDING", "SCHEDULED"].includes(o.status)
    );
  },

  getTenantContracts(
    state: Pick<AppStateData, "contracts">,
    tenantIds: string | Set<string>
  ): Contract[] {
    const set = typeof tenantIds === "string" ? new Set([tenantIds]) : tenantIds;
    if (set.size === 0) return [];
    return state.contracts.filter((c) => set.has(c.tenantId));
  },

  getTenantRooms(
    state: Pick<AppStateData, "rooms" | "contracts" | "tenants">,
    tenantIds: string | Set<string>
  ): Room[] {
    const set = typeof tenantIds === "string" ? new Set([tenantIds]) : tenantIds;
    if (set.size === 0) return [];
    const roomIds = new Set<string>();
    state.tenants.forEach((t) => {
      if (set.has(t.id) && t.roomId) roomIds.add(t.roomId);
    });
    state.contracts.forEach((c) => {
      if (set.has(c.tenantId) && c.roomId && ["ACTIVE", "EXPIRING_SOON", "SCHEDULED", "SIGNED"].includes(c.status)) {
        roomIds.add(c.roomId);
      }
    });
    return state.rooms.filter((r) => roomIds.has(r.id));
  },

  getTenantInvoices(
    state: Pick<AppStateData, "invoices">,
    tenantIds: string | Set<string>,
    contractId?: string
  ): Invoice[] {
    const set = typeof tenantIds === "string" ? new Set([tenantIds]) : tenantIds;
    if (set.size === 0) return [];
    return state.invoices.filter((i) => {
      if (!set.has(i.tenantId)) return false;
      if (contractId && i.contractId !== contractId) return false;
      return true;
    });
  },

  getTenantPayments(
    state: Pick<AppStateData, "payments" | "invoices">,
    tenantIds: string | Set<string>,
    contractId?: string
  ): PaymentRecord[] {
    const set = typeof tenantIds === "string" ? new Set([tenantIds]) : tenantIds;
    if (set.size === 0) return [];
    const tenantInvIds = new Set(this.getTenantInvoices(state, set, contractId).map((i) => i.id));
    return state.payments.filter(
      (p) => (p.tenantId && set.has(p.tenantId)) || tenantInvIds.has(p.invoiceId)
    );
  },

  getTenantDeposits(
    state: Pick<AppStateData, "deposits">,
    tenantIds: string | Set<string>,
    contractId?: string
  ): DepositRecord[] {
    const set = typeof tenantIds === "string" ? new Set([tenantIds]) : tenantIds;
    if (set.size === 0) return [];
    return state.deposits.filter((d) => {
      if (!set.has(d.tenantId)) return false;
      if (contractId && d.contractId && d.contractId !== contractId) return false;
      return true;
    });
  },

  getTenantMaintenanceTickets(
    state: Pick<AppStateData, "maintenanceTickets" | "rooms" | "contracts" | "tenants">,
    tenantIds: string | Set<string>,
    roomId?: string
  ): MaintenanceTicket[] {
    const set = typeof tenantIds === "string" ? new Set([tenantIds]) : tenantIds;
    if (set.size === 0) return [];
    const allowedRooms = new Set(this.getTenantRooms(state, set).map((r) => r.id));
    return state.maintenanceTickets.filter((t) => {
      if (t.tenantId && set.has(t.tenantId)) return roomId ? t.roomId === roomId : true;
      if (roomId) return t.roomId === roomId && allowedRooms.has(t.roomId);
      return allowedRooms.has(t.roomId);
    });
  },

  getTenantRentalHistory(
    state: Pick<AppStateData, "contracts" | "rooms" | "buildings">,
    tenantIds: string | Set<string>
  ): Array<{ contract: Contract; room?: Room; buildingName?: string }> {
    const contracts = this.getTenantContracts(state, tenantIds);
    return contracts
      .slice()
      .sort((a, b) => (b.startDate || "").localeCompare(a.startDate || ""))
      .map((contract) => {
        const room = state.rooms.find((r) => r.id === contract.roomId);
        const building = room ? state.buildings.find((b) => b.id === room.buildingId) : undefined;
        return { contract, room, buildingName: building?.name };
      });
  },

  getTenantNotifications(
    state: Pick<AppStateData, "notifications">,
    account: DemoAccount,
    tenantIds: Set<string>
  ): AppNotification[] {
    return state.notifications.filter((n) => {
      if (n.recipientAccountId) return n.recipientAccountId === account.id;
      if (n.recipientTenantId) return tenantIds.has(n.recipientTenantId);
      return false;
    });
  },
};
