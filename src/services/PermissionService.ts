import {
  Contract,
  DemoAccount,
  Invoice,
  OrganizationMembership,
  PermissionAction,
  Room,
  UserRole,
} from "@/src/types/domain";

export const ALL_ROLES: UserRole[] = [
  "guest",
  "seeker",
  "tenant",
  "landlord",
  "org_owner",
  "property_manager",
  "building_manager",
  "receptionist",
  "accountant",
  "maintenance",
  "sales_staff",
  "broker",
  "service_provider",
  "verification_staff",
  "customer_support",
  "admin",
  "super_admin",
  "property_owner",
  "rental_operator",
  "agency_owner",
  "agency_manager",
  "referrer",
];

export const ALL_PERMISSION_ACTIONS: PermissionAction[] = [
  "VIEW",
  "CREATE",
  "UPDATE",
  "DELETE",
  "APPROVE",
  "CANCEL",
  "ASSIGN",
  "EXPORT",
  "PUBLISH",
  "COLLECT_PAYMENT",
  "REFUND",
  "MANAGE_DEPOSIT",
  "MANAGE_STAFF",
  "MANAGE_SETTINGS",
  "MANAGE_ORGANIZATION",
  "VIEW_FINANCIAL_REPORTS",
];

export const ROLE_LABELS_VI: Record<UserRole, string> = {
  guest: "Khách vãng lai",
  seeker: "Người tìm nhà",
  tenant: "Người thuê",
  landlord: "Chủ nhà",
  org_owner: "Chủ tổ chức",
  property_manager: "Quản lý tài sản",
  building_manager: "Quản lý tòa nhà",
  receptionist: "Lễ tân",
  accountant: "Kế toán",
  maintenance: "Kỹ thuật bảo trì",
  sales_staff: "Nhân viên kinh doanh",
  broker: "Môi giới",
  service_provider: "Đối tác dịch vụ",
  verification_staff: "Kiểm duyệt xác thực",
  customer_support: "Hỗ trợ khách hàng",
  admin: "Quản trị viên",
  super_admin: "Super Admin",
  property_owner: "Chủ sở hữu bất động sản",
  rental_operator: "Đơn vị vận hành thuê - cho thuê lại",
  agency_owner: "Chủ sàn môi giới",
  agency_manager: "Quản lý nhóm môi giới",
  referrer: "Cộng tác viên giới thiệu",
};

const ALL_ACTIONS_SET: PermissionAction[] = [...ALL_PERMISSION_ACTIONS];

export const PERMISSION_MATRIX: Record<UserRole, PermissionAction[]> = {
  guest: ["VIEW"],
  seeker: ["VIEW", "CREATE"],
  tenant: ["VIEW", "CREATE", "EXPORT"],
  landlord: [
    "VIEW",
    "CREATE",
    "UPDATE",
    "DELETE",
    "APPROVE",
    "CANCEL",
    "ASSIGN",
    "EXPORT",
    "PUBLISH",
    "COLLECT_PAYMENT",
    "REFUND",
    "MANAGE_DEPOSIT",
    "MANAGE_STAFF",
    "MANAGE_SETTINGS",
    "MANAGE_ORGANIZATION",
    "VIEW_FINANCIAL_REPORTS",
  ],
  org_owner: [...ALL_ACTIONS_SET],
  property_manager: [
    "VIEW",
    "CREATE",
    "UPDATE",
    "APPROVE",
    "CANCEL",
    "ASSIGN",
    "EXPORT",
    "PUBLISH",
    "COLLECT_PAYMENT",
    "MANAGE_DEPOSIT",
    "MANAGE_STAFF",
    "VIEW_FINANCIAL_REPORTS",
  ],
  building_manager: [
    "VIEW",
    "CREATE",
    "UPDATE",
    "APPROVE",
    "CANCEL",
    "ASSIGN",
    "EXPORT",
    "PUBLISH",
    "COLLECT_PAYMENT",
  ],
  receptionist: ["VIEW", "CREATE", "UPDATE", "ASSIGN"],
  accountant: [
    "VIEW",
    "CREATE",
    "UPDATE",
    "APPROVE",
    "EXPORT",
    "COLLECT_PAYMENT",
    "REFUND",
    "MANAGE_DEPOSIT",
    "VIEW_FINANCIAL_REPORTS",
  ],
  maintenance: ["VIEW", "UPDATE"],
  sales_staff: ["VIEW", "CREATE", "UPDATE", "PUBLISH"],
  broker: ["VIEW", "CREATE", "UPDATE", "PUBLISH"],
  service_provider: ["VIEW", "UPDATE", "EXPORT"],
  verification_staff: ["VIEW", "APPROVE", "CANCEL", "UPDATE"],
  customer_support: ["VIEW", "UPDATE", "ASSIGN"],
  admin: [...ALL_ACTIONS_SET],
  super_admin: [...ALL_ACTIONS_SET],
  property_owner: ["VIEW", "EXPORT", "VIEW_FINANCIAL_REPORTS", "APPROVE"],
  rental_operator: [...ALL_ACTIONS_SET],
  agency_owner: ["VIEW", "CREATE", "UPDATE", "ASSIGN", "EXPORT", "PUBLISH", "VIEW_FINANCIAL_REPORTS"],
  agency_manager: ["VIEW", "CREATE", "UPDATE", "ASSIGN", "EXPORT", "PUBLISH"],
  referrer: ["VIEW", "CREATE"],
};

export const GLOBAL_ADMIN_ROLES: UserRole[] = ["admin", "super_admin"];
export const HOST_PORTAL_ROLES: UserRole[] = [
  "landlord",
  "org_owner",
  "rental_operator",
  "property_manager",
  "building_manager",
  "receptionist",
  "accountant",
  "maintenance",
  "sales_staff",
  "admin",
  "super_admin",
];
export const OWNER_PORTAL_ROLES: UserRole[] = [
  "property_owner",
  "landlord",
  "admin",
  "super_admin",
];
export const BROKER_PORTAL_ROLES: UserRole[] = [
  "broker",
  "agency_owner",
  "agency_manager",
  "referrer",
  "sales_staff",
  "admin",
  "super_admin",
];

function getEffectiveOrgRole(
  account: DemoAccount,
  organizationId?: string,
  memberships: OrganizationMembership[] = []
): UserRole {
  if (GLOBAL_ADMIN_ROLES.includes(account.role)) return account.role;
  if (organizationId) {
    const active = memberships.find(
      (m) =>
        m.accountId === account.id &&
        m.organizationId === organizationId &&
        m.status === "ACTIVE"
    );
    if (active) return active.role;
  }
  return account.role;
}

export const PermissionService = {
  hasPermission(
    roleOrAccount: UserRole | DemoAccount,
    action: PermissionAction,
    options?: {
      organizationId?: string;
      memberships?: OrganizationMembership[];
    }
  ): boolean {
    const role =
      typeof roleOrAccount === "string"
        ? roleOrAccount
        : getEffectiveOrgRole(roleOrAccount, options?.organizationId, options?.memberships);
    return PERMISSION_MATRIX[role]?.includes(action) ?? false;
  },

  isGlobalAdmin(account: DemoAccount): boolean {
    return GLOBAL_ADMIN_ROLES.includes(account.role);
  },

  canAccessHostPortal(account: DemoAccount, memberships: OrganizationMembership[] = []): boolean {
    if (HOST_PORTAL_ROLES.includes(account.role)) return true;
    return memberships.some(
      (m) =>
        m.accountId === account.id &&
        m.status === "ACTIVE" &&
        HOST_PORTAL_ROLES.includes(m.role)
    );
  },

  canAccessOwnerPortal(account: DemoAccount): boolean {
    return OWNER_PORTAL_ROLES.includes(account.role) || Boolean(account.ownerId);
  },

  canAccessBrokerPortal(account: DemoAccount): boolean {
    return BROKER_PORTAL_ROLES.includes(account.role) || Boolean(account.brokerId);
  },

  canAccessOrganization(
    account: DemoAccount,
    organizationId: string,
    memberships: OrganizationMembership[] = []
  ): boolean {
    if (!organizationId) return false;
    if (GLOBAL_ADMIN_ROLES.includes(account.role)) return true;
    const hasMembership = memberships.some(
      (m) =>
        m.accountId === account.id &&
        m.organizationId === organizationId &&
        m.status === "ACTIVE"
    );
    if (hasMembership) return true;
    // Direct org match ONLY if explicitly assigned on the account and no conflicting membership list denies it
    if (memberships.length === 0 && account.organizationId === organizationId) {
      return true;
    }
    return false;
  },

  canAccessBuilding(
    account: DemoAccount,
    organizationId: string,
    buildingId: string,
    memberships: OrganizationMembership[] = []
  ): boolean {
    if (GLOBAL_ADMIN_ROLES.includes(account.role)) return true;
    if (!this.canAccessOrganization(account, organizationId, memberships)) return false;
    const membership = memberships.find(
      (m) =>
        m.accountId === account.id &&
        m.organizationId === organizationId &&
        m.status === "ACTIVE"
    );
    if (!membership || !membership.assignedBuildingIds || membership.assignedBuildingIds.length === 0) {
      return true;
    }
    return membership.assignedBuildingIds.includes(buildingId);
  },

  canAccessRoom(
    account: DemoAccount,
    room: Pick<Room, "organizationId" | "buildingId" | "currentTenantId">,
    memberships: OrganizationMembership[] = []
  ): boolean {
    if (GLOBAL_ADMIN_ROLES.includes(account.role)) return true;
    if (account.role === "tenant" && account.tenantId && room.currentTenantId === account.tenantId) {
      return true;
    }
    return this.canAccessBuilding(account, room.organizationId, room.buildingId, memberships);
  },

  canAccessContract(
    account: DemoAccount,
    contract: Pick<Contract, "organizationId" | "tenantId" | "buildingId">,
    memberships: OrganizationMembership[] = []
  ): boolean {
    if (GLOBAL_ADMIN_ROLES.includes(account.role)) return true;
    if (account.role === "tenant") {
      return Boolean(account.tenantId && contract.tenantId === account.tenantId);
    }
    if (contract.buildingId) {
      return this.canAccessBuilding(account, contract.organizationId, contract.buildingId, memberships);
    }
    return this.canAccessOrganization(account, contract.organizationId, memberships);
  },

  canAccessInvoice(
    account: DemoAccount,
    invoice: Pick<Invoice, "organizationId" | "tenantId" | "buildingId">,
    memberships: OrganizationMembership[] = []
  ): boolean {
    if (GLOBAL_ADMIN_ROLES.includes(account.role)) return true;
    if (account.role === "tenant") {
      return Boolean(account.tenantId && invoice.tenantId === account.tenantId);
    }
    if (invoice.buildingId) {
      return this.canAccessBuilding(account, invoice.organizationId, invoice.buildingId, memberships);
    }
    return this.canAccessOrganization(account, invoice.organizationId, memberships);
  },

  canPerformFinancialAction(
    account: DemoAccount,
    organizationId: string,
    action: "COLLECT_PAYMENT" | "REFUND" | "MANAGE_DEPOSIT" | "VIEW_FINANCIAL_REPORTS",
    memberships: OrganizationMembership[] = []
  ): boolean {
    if (GLOBAL_ADMIN_ROLES.includes(account.role)) return true;
    if (!this.canAccessOrganization(account, organizationId, memberships)) return false;
    return this.hasPermission(account, action, { organizationId, memberships });
  },

  /** Returns role for production mode enforcement check */
  isRoleSwitchAllowed(isDemoMode: boolean): boolean {
    return isDemoMode;
  },
};
