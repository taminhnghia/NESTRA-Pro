import type {
  BrokerProfile,
  DemoAccount,
  OrganizationMembership,
  PermissionAction,
  PropertyOwner,
} from "@/src/types/domain";
import { GLOBAL_ADMIN_ROLES, PermissionService } from "./PermissionService";

export interface ScopeCheckResult {
  allowed: boolean;
  reason?: string;
  code?:
    | "UNAUTHENTICATED"
    | "MISSING_OWNER_LINK"
    | "MISSING_BROKER_LINK"
    | "ORG_FORBIDDEN"
    | "BRANCH_FORBIDDEN"
    | "PROPERTY_FORBIDDEN"
    | "PERMISSION_DENIED";
}

/**
 * V2.0 Phase 0 — Strict Multi-Tenant & Identity Isolation Guard.
 * NEVER falls back to propertyOwners[0], brokers[0], tenants[0], or "own-1".
 */
export const AccessScopeService = {
  /**
   * Resolves the strictly authorized PropertyOwner for an account.
   * Returns undefined if unlinked or mismatched org (never falls back!).
   */
  resolveAuthorizedOwner(
    account: DemoAccount | undefined,
    owners: PropertyOwner[],
    explicitAdminOwnerId?: string
  ): { owner?: PropertyOwner; check: ScopeCheckResult } {
    if (!account) {
      return { check: { allowed: false, code: "UNAUTHENTICATED", reason: "Chưa đăng nhập tài khoản hợp lệ." } };
    }

    if (GLOBAL_ADMIN_ROLES.includes(account.role)) {
      if (!explicitAdminOwnerId) {
        return {
          check: {
            allowed: false,
            code: "MISSING_OWNER_LINK",
            reason: "Quản trị viên cần chọn rõ một hồ sơ chủ sở hữu cụ thể để xem báo cáo cách ly.",
          },
        };
      }
      const found = owners.find((o) => o.id === explicitAdminOwnerId);
      if (!found) {
        return {
          check: { allowed: false, code: "MISSING_OWNER_LINK", reason: "Không tìm thấy hồ sơ chủ sở hữu được chọn." },
        };
      }
      return { owner: found, check: { allowed: true } };
    }

    const byAccount = owners.find((o) => o.accountId && o.accountId === account.id);
    const byOwnerId = account.ownerId ? owners.find((o) => o.id === account.ownerId) : undefined;
    const resolved = byOwnerId || byAccount;

    if (!resolved) {
      return {
        check: {
          allowed: false,
          code: "MISSING_OWNER_LINK",
          reason:
            "Tài khoản chưa được liên kết với hồ sơ Chủ sở hữu nào. Hệ thống chặn tự động hiển thị dữ liệu của chủ sở hữu khác.",
        },
      };
    }

    if (account.organizationId && resolved.organizationId !== account.organizationId) {
      return {
        check: {
          allowed: false,
          code: "ORG_FORBIDDEN",
          reason: "Hồ sơ chủ sở hữu không thuộc tổ chức được cấp quyền của tài khoản này.",
        },
      };
    }

    return { owner: resolved, check: { allowed: true } };
  },

  /**
   * Resolves the strictly authorized BrokerProfile for an account.
   * Returns undefined if unlinked (never falls back to brokers[0]!).
   */
  resolveAuthorizedBroker(
    account: DemoAccount | undefined,
    brokers: BrokerProfile[],
    explicitAdminBrokerId?: string
  ): { broker?: BrokerProfile; check: ScopeCheckResult } {
    if (!account) {
      return { check: { allowed: false, code: "UNAUTHENTICATED", reason: "Chưa đăng nhập tài khoản hợp lệ." } };
    }

    if (GLOBAL_ADMIN_ROLES.includes(account.role)) {
      if (!explicitAdminBrokerId) {
        return {
          check: {
            allowed: false,
            code: "MISSING_BROKER_LINK",
            reason: "Quản trị viên cần chọn rõ một hồ sơ môi giới để xem cổng môi giới.",
          },
        };
      }
      const found = brokers.find((b) => b.id === explicitAdminBrokerId);
      if (!found) {
        return {
          check: { allowed: false, code: "MISSING_BROKER_LINK", reason: "Không tìm thấy hồ sơ môi giới được chọn." },
        };
      }
      return { broker: found, check: { allowed: true } };
    }

    const byBrokerId = account.brokerId ? brokers.find((b) => b.id === account.brokerId) : undefined;
    const byAccount = brokers.find((b) => b.accountId && b.accountId === account.id);
    const resolved = byBrokerId || byAccount;

    if (!resolved) {
      return {
        check: {
          allowed: false,
          code: "MISSING_BROKER_LINK",
          reason:
            "Tài khoản chưa được liên kết với hồ sơ Môi giới hợp lệ. Hệ thống không tự động hiển thị khách hàng hoặc hoa hồng của người khác.",
        },
      };
    }

    return { broker: resolved, check: { allowed: true } };
  },

  /**
   * V2.1 — Resolves the strictly authorized ServiceProviderProfile for an account.
   * NEVER falls back to providers[0] or "prv-1"!
   */
  resolveAuthorizedProvider(
    account: DemoAccount | undefined,
    providers: import("@/src/types/domain").ServiceProviderProfile[],
    explicitAdminProviderId?: string
  ): { provider?: import("@/src/types/domain").ServiceProviderProfile; check: ScopeCheckResult } {
    if (!account) {
      return { check: { allowed: false, code: "UNAUTHENTICATED", reason: "Chưa đăng nhập tài khoản hợp lệ." } };
    }

    if (GLOBAL_ADMIN_ROLES.includes(account.role)) {
      if (!explicitAdminProviderId) {
        return {
          check: {
            allowed: false,
            code: "PERMISSION_DENIED",
            reason: "Quản trị viên cần chọn rõ một nhà cung cấp cụ thể để xem cổng đối tác dịch vụ.",
          },
        };
      }
      const found = providers.find((p) => p.id === explicitAdminProviderId);
      if (!found) {
        return {
          check: { allowed: false, code: "PERMISSION_DENIED", reason: "Không tìm thấy hồ sơ nhà cung cấp đã chọn." },
        };
      }
      return { provider: found, check: { allowed: true } };
    }

    const byProviderId = account.providerId ? providers.find((p) => p.id === account.providerId) : undefined;
    const byLinkedAccount = providers.find((p) => p.linkedAccountId && p.linkedAccountId === account.id);
    const resolved = byProviderId || byLinkedAccount;

    if (!resolved) {
      return {
        check: {
          allowed: false,
          code: "PERMISSION_DENIED",
          reason:
            "Tài khoản chưa được liên kết với hồ sơ Nhà cung cấp dịch vụ. Hệ thống không tự động hiển thị đơn của nhà cung cấp khác.",
        },
      };
    }

    if (account.organizationId && resolved.organizationId !== account.organizationId) {
      return {
        check: {
          allowed: false,
          code: "ORG_FORBIDDEN",
          reason: "Nhà cung cấp không thuộc tổ chức được cấp quyền của tài khoản này.",
        },
      };
    }

    return { provider: resolved, check: { allowed: true } };
  },

  /**
   * Comprehensive scope check across Account -> Organization -> Branch -> Property -> Permission.
   */
  checkFullScope(input: {
    account: DemoAccount | undefined;
    organizationId: string;
    branchId?: string;
    propertyId?: string;
    action: PermissionAction;
    memberships?: OrganizationMembership[];
  }): ScopeCheckResult {
    const { account, organizationId, branchId, propertyId, action, memberships = [] } = input;
    if (!account) {
      return { allowed: false, code: "UNAUTHENTICATED", reason: "Chưa xác thực tài khoản." };
    }
    if (GLOBAL_ADMIN_ROLES.includes(account.role)) {
      return { allowed: true };
    }
    if (!PermissionService.canAccessOrganization(account, organizationId, memberships)) {
      return { allowed: false, code: "ORG_FORBIDDEN", reason: "Không có quyền truy cập tổ chức này." };
    }
    if (branchId && account.branchId && account.branchId !== branchId) {
      return { allowed: false, code: "BRANCH_FORBIDDEN", reason: "Không có quyền truy cập chi nhánh này." };
    }
    if (
      propertyId &&
      account.assignedPropertyIds &&
      account.assignedPropertyIds.length > 0 &&
      !account.assignedPropertyIds.includes(propertyId)
    ) {
      return { allowed: false, code: "PROPERTY_FORBIDDEN", reason: "Không có quyền truy cập tài sản này." };
    }
    if (!PermissionService.hasPermission(account, action, { organizationId, memberships })) {
      return { allowed: false, code: "PERMISSION_DENIED", reason: `Tài khoản không có quyền thực hiện thao tác ${action}.` };
    }
    return { allowed: true };
  },
};
