import {
  AppStateData,
  Branch,
  DemoAccount,
  Organization,
  OrganizationMembership,
  UserRole,
} from "@/src/types/domain";
import { slugifyVi } from "@/src/utils/format";
import { GLOBAL_ADMIN_ROLES } from "./PermissionService";

export const OrganizationService = {
  /**
   * Returns ONLY organizations the account is explicitly authorized to access.
   * NEVER falls back to organizations[0] or "org-1".
   */
  getAccessibleOrganizations(
    state: Pick<AppStateData, "organizations" | "organizationMemberships">,
    account: DemoAccount
  ): Organization[] {
    if (GLOBAL_ADMIN_ROLES.includes(account.role)) {
      return state.organizations;
    }
    const memberships = state.organizationMemberships || [];
    const memberOrgIds = new Set(
      memberships
        .filter((m) => m.accountId === account.id && m.status === "ACTIVE")
        .map((m) => m.organizationId)
    );
    if (memberOrgIds.size > 0) {
      return state.organizations.filter((o) => memberOrgIds.has(o.id));
    }
    // Only return account's explicit organizationId if no memberships exist yet
    if (account.organizationId && account.role !== "tenant" && account.role !== "seeker" && account.role !== "guest") {
      return state.organizations.filter((o) => o.id === account.organizationId);
    }
    return [];
  },

  /**
   * Resolves the active organization strictly within the user's authorized scope.
   * Returns null if unauthorized or the user has no organization.
   */
  resolveActiveOrganization(
    state: Pick<AppStateData, "organizations" | "organizationMemberships">,
    account: DemoAccount,
    requestedOrgId?: string | null
  ): Organization | null {
    const allowed = this.getAccessibleOrganizations(state, account);
    if (allowed.length === 0) return null;
    if (requestedOrgId) {
      const matched = allowed.find((o) => o.id === requestedOrgId);
      if (matched) return matched;
      // Do NOT leak another org when an unauthorized orgId is requested
      return null;
    }
    if (account.organizationId) {
      const matchOwn = allowed.find((o) => o.id === account.organizationId);
      if (matchOwn) return matchOwn;
    }
    return allowed[0];
  },

  getMembershipRole(
    state: Pick<AppStateData, "organizationMemberships">,
    accountId: string,
    organizationId: string
  ): UserRole | null {
    const found = (state.organizationMemberships || []).find(
      (m) => m.accountId === accountId && m.organizationId === organizationId && m.status === "ACTIVE"
    );
    return found?.role ?? null;
  },

  getOrganizationMembers(
    state: Pick<AppStateData, "organizationMemberships">,
    organizationId: string
  ): OrganizationMembership[] {
    return (state.organizationMemberships || []).filter((m) => m.organizationId === organizationId);
  },

  getOrganizationBranches(
    state: Pick<AppStateData, "branches">,
    organizationId: string
  ): Branch[] {
    return (state.branches || []).filter((b) => b.organizationId === organizationId);
  },

  createOrganization(
    state: AppStateData,
    ownerAccount: DemoAccount,
    input: {
      name: string;
      type: Organization["type"];
      city: string;
      phonePublic: string;
      emailPublic: string;
      description?: string;
    }
  ): { organization: Organization; membership: OrganizationMembership } {
    const now = new Date().toISOString().slice(0, 10);
    const id = `org-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const baseSlug = slugifyVi(input.name) || id;
    const slugExists = state.organizations.some((o) => o.slug === baseSlug);
    const organization: Organization = {
      id,
      name: input.name.trim(),
      slug: slugExists ? `${baseSlug}-${id.slice(-4)}` : baseSlug,
      type: input.type,
      city: input.city.trim() || "TP.HCM",
      verified: false,
      planId: "host-starter",
      phonePublic: input.phonePublic.trim(),
      emailPublic: input.emailPublic.trim(),
      description: input.description?.trim() || "",
      joinedAt: now,
      branchCount: 1,
      settings: { defaultPaymentDay: 5, currency: "VND", prorationPolicy: "daily_actual" },
    };
    const membership: OrganizationMembership = {
      id: `mem-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      accountId: ownerAccount.id,
      organizationId: id,
      role: "org_owner",
      status: "ACTIVE",
      joinedAt: now,
    };
    return { organization, membership };
  },

  inviteMember(input: {
    organizationId: string;
    accountId: string;
    role: UserRole;
    invitedBy: string;
    assignedBuildingIds?: string[];
  }): OrganizationMembership {
    return {
      id: `mem-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      accountId: input.accountId,
      organizationId: input.organizationId,
      role: input.role,
      assignedBuildingIds: input.assignedBuildingIds,
      status: "ACTIVE",
      joinedAt: new Date().toISOString().slice(0, 10),
      invitedBy: input.invitedBy,
    };
  },
};
