import type { UserRole } from "@/src/types/domain";

/**
 * NESTRA PRO — Centralized Domain Policy Registry (MEGA RELEASE 06).
 *
 * NOTE: This is DEMO AUTHORIZATION enforced against client-side IndexedDB authoritative state.
 * It is NOT a replacement for server-side RBAC/RLS in commercial production.
 */

export const ALL_TRANSACTION_DOMAINS = [
  "PAYMENT_RECEIPT",
  "MULTI_INVOICE_PAYMENT",
  "PAYMENT_REVERSAL",
  "EXPENSE_PAYMENT",
  "CASH_TRANSACTION",
  "DEPOSIT_RECEIPT",
  "DEPOSIT_REFUND",
  "DEPOSIT_TRANSFER",
  "DEPOSIT_ADJUSTMENT",
  "OWNER_PAYOUT",
  "OWNER_DEPOSIT",
  "BROKER_COMMISSION",
  "COMMISSION_REVERSAL",
  "COMMISSION_CLAWBACK_REFUND",
  "INTERNAL_TRANSFER",
  "RETAIL_SALE",
  "RETAIL_FULFILL",
  "RETAIL_RETURN",
  "RETAIL_REFUND",
  "PROCUREMENT_RECEIPT",
  "WAREHOUSE_TRANSFER",
  "STOCK_ADJUSTMENT",
  "STOCK_VALUATION_ADJUSTMENT",
  "CONTAINER_DELIVERY",
  "CONTAINER_RETURN",
  "CONTAINER_DEPOSIT",
  "CONTAINER_REFUND",
  "SUPPLIER_PAYMENT",
  "MASTER_LEASE_PAYMENT",
  "INVOICE_ISSUE",
  "INVOICE_ADJUSTMENT",
  "INVOICE_CANCEL",
  "MOVE_IN",
  "MOVE_OUT",
  "ROOM_TRANSFER",
  "CONTRACT_RENEWAL",
  "CONTRACT_TERMINATION",
  "PERIOD_CLOSE",
  "POST_LOCK_ADJUSTMENT",
  "POSTING_REVERSAL",
  "BUILDING_LOCATION_UPDATE",
] as const;

export type RegisteredTransactionDomain = (typeof ALL_TRANSACTION_DOMAINS)[number];

export interface DomainPolicy {
  domain: RegisteredTransactionDomain;
  allowedRoles: readonly UserRole[];
  requiredPermission: string;
  isFinancial: boolean;
  requiresMembership: boolean;
  requireResourceOwnership: boolean;
  requiresAccountingPeriod: boolean;
  requiresAudit: boolean;
  requiresIdempotency: boolean;
}

const FINANCE_ROLES: readonly UserRole[] = [
  "landlord",
  "org_owner",
  "property_manager",
  "accountant",
  "admin",
  "super_admin",
];

const OPS_ROLES: readonly UserRole[] = [
  "landlord",
  "org_owner",
  "property_manager",
  "building_manager",
  "receptionist",
  "accountant",
  "admin",
  "super_admin",
];

const RETAIL_ROLES: readonly UserRole[] = [
  "landlord",
  "org_owner",
  "property_manager",
  "building_manager",
  "receptionist",
  "sales_staff",
  "accountant",
  "admin",
  "super_admin",
];

const EXECUTIVE_ROLES: readonly UserRole[] = [
  "org_owner",
  "landlord",
  "accountant",
  "admin",
  "super_admin",
];

const REOPEN_ROLES: readonly UserRole[] = ["org_owner", "admin", "super_admin"];

export const TRANSACTION_DOMAIN_POLICIES: Record<RegisteredTransactionDomain, DomainPolicy> = {
  PAYMENT_RECEIPT: { domain: "PAYMENT_RECEIPT", allowedRoles: FINANCE_ROLES, requiredPermission: "FINANCE_COLLECT", isFinancial: true, requiresMembership: true, requireResourceOwnership: true, requiresAccountingPeriod: true, requiresAudit: true, requiresIdempotency: true },
  MULTI_INVOICE_PAYMENT: { domain: "MULTI_INVOICE_PAYMENT", allowedRoles: FINANCE_ROLES, requiredPermission: "FINANCE_COLLECT", isFinancial: true, requiresMembership: true, requireResourceOwnership: true, requiresAccountingPeriod: true, requiresAudit: true, requiresIdempotency: true },
  PAYMENT_REVERSAL: { domain: "PAYMENT_REVERSAL", allowedRoles: EXECUTIVE_ROLES, requiredPermission: "FINANCE_REVERSE", isFinancial: true, requiresMembership: true, requireResourceOwnership: true, requiresAccountingPeriod: true, requiresAudit: true, requiresIdempotency: true },
  EXPENSE_PAYMENT: { domain: "EXPENSE_PAYMENT", allowedRoles: FINANCE_ROLES, requiredPermission: "FINANCE_EXPENSE", isFinancial: true, requiresMembership: true, requireResourceOwnership: true, requiresAccountingPeriod: true, requiresAudit: true, requiresIdempotency: true },
  CASH_TRANSACTION: { domain: "CASH_TRANSACTION", allowedRoles: FINANCE_ROLES, requiredPermission: "FINANCE_CASHBOOK", isFinancial: true, requiresMembership: true, requireResourceOwnership: true, requiresAccountingPeriod: true, requiresAudit: true, requiresIdempotency: true },
  DEPOSIT_RECEIPT: { domain: "DEPOSIT_RECEIPT", allowedRoles: FINANCE_ROLES, requiredPermission: "DEPOSIT_MANAGE", isFinancial: true, requiresMembership: true, requireResourceOwnership: true, requiresAccountingPeriod: true, requiresAudit: true, requiresIdempotency: true },
  DEPOSIT_REFUND: { domain: "DEPOSIT_REFUND", allowedRoles: FINANCE_ROLES, requiredPermission: "DEPOSIT_REFUND", isFinancial: true, requiresMembership: true, requireResourceOwnership: true, requiresAccountingPeriod: true, requiresAudit: true, requiresIdempotency: true },
  DEPOSIT_TRANSFER: { domain: "DEPOSIT_TRANSFER", allowedRoles: FINANCE_ROLES, requiredPermission: "DEPOSIT_TRANSFER", isFinancial: true, requiresMembership: true, requireResourceOwnership: true, requiresAccountingPeriod: true, requiresAudit: true, requiresIdempotency: true },
  DEPOSIT_ADJUSTMENT: { domain: "DEPOSIT_ADJUSTMENT", allowedRoles: FINANCE_ROLES, requiredPermission: "DEPOSIT_ADJUST", isFinancial: true, requiresMembership: true, requireResourceOwnership: true, requiresAccountingPeriod: true, requiresAudit: true, requiresIdempotency: true },
  OWNER_PAYOUT: { domain: "OWNER_PAYOUT", allowedRoles: FINANCE_ROLES, requiredPermission: "OWNER_PAYOUT", isFinancial: true, requiresMembership: true, requireResourceOwnership: true, requiresAccountingPeriod: true, requiresAudit: true, requiresIdempotency: true },
  OWNER_DEPOSIT: { domain: "OWNER_DEPOSIT", allowedRoles: FINANCE_ROLES, requiredPermission: "OWNER_DEPOSIT", isFinancial: true, requiresMembership: true, requireResourceOwnership: true, requiresAccountingPeriod: true, requiresAudit: true, requiresIdempotency: true },
  BROKER_COMMISSION: { domain: "BROKER_COMMISSION", allowedRoles: FINANCE_ROLES, requiredPermission: "COMMISSION_PAY", isFinancial: true, requiresMembership: true, requireResourceOwnership: true, requiresAccountingPeriod: true, requiresAudit: true, requiresIdempotency: true },
  COMMISSION_REVERSAL: { domain: "COMMISSION_REVERSAL", allowedRoles: EXECUTIVE_ROLES, requiredPermission: "COMMISSION_REVERSE", isFinancial: true, requiresMembership: true, requireResourceOwnership: true, requiresAccountingPeriod: true, requiresAudit: true, requiresIdempotency: true },
  COMMISSION_CLAWBACK_REFUND: { domain: "COMMISSION_CLAWBACK_REFUND", allowedRoles: FINANCE_ROLES, requiredPermission: "COMMISSION_CLAWBACK", isFinancial: true, requiresMembership: true, requireResourceOwnership: true, requiresAccountingPeriod: true, requiresAudit: true, requiresIdempotency: true },
  INTERNAL_TRANSFER: { domain: "INTERNAL_TRANSFER", allowedRoles: FINANCE_ROLES, requiredPermission: "CASH_TRANSFER", isFinancial: true, requiresMembership: true, requireResourceOwnership: true, requiresAccountingPeriod: true, requiresAudit: true, requiresIdempotency: true },
  RETAIL_SALE: { domain: "RETAIL_SALE", allowedRoles: RETAIL_ROLES, requiredPermission: "RETAIL_POS", isFinancial: true, requiresMembership: true, requireResourceOwnership: true, requiresAccountingPeriod: true, requiresAudit: true, requiresIdempotency: true },
  RETAIL_FULFILL: { domain: "RETAIL_FULFILL", allowedRoles: RETAIL_ROLES, requiredPermission: "RETAIL_FULFILL", isFinancial: true, requiresMembership: true, requireResourceOwnership: true, requiresAccountingPeriod: true, requiresAudit: true, requiresIdempotency: true },
  RETAIL_RETURN: { domain: "RETAIL_RETURN", allowedRoles: RETAIL_ROLES, requiredPermission: "RETAIL_RETURN", isFinancial: true, requiresMembership: true, requireResourceOwnership: true, requiresAccountingPeriod: true, requiresAudit: true, requiresIdempotency: true },
  RETAIL_REFUND: { domain: "RETAIL_REFUND", allowedRoles: FINANCE_ROLES, requiredPermission: "RETAIL_REFUND", isFinancial: true, requiresMembership: true, requireResourceOwnership: true, requiresAccountingPeriod: true, requiresAudit: true, requiresIdempotency: true },
  PROCUREMENT_RECEIPT: { domain: "PROCUREMENT_RECEIPT", allowedRoles: OPS_ROLES, requiredPermission: "PROCUREMENT_GRN", isFinancial: true, requiresMembership: true, requireResourceOwnership: true, requiresAccountingPeriod: true, requiresAudit: true, requiresIdempotency: true },
  WAREHOUSE_TRANSFER: { domain: "WAREHOUSE_TRANSFER", allowedRoles: OPS_ROLES, requiredPermission: "INVENTORY_TRANSFER", isFinancial: true, requiresMembership: true, requireResourceOwnership: true, requiresAccountingPeriod: true, requiresAudit: true, requiresIdempotency: true },
  STOCK_ADJUSTMENT: { domain: "STOCK_ADJUSTMENT", allowedRoles: RETAIL_ROLES, requiredPermission: "INVENTORY_ADJUST", isFinancial: false, requiresMembership: true, requireResourceOwnership: true, requiresAccountingPeriod: false, requiresAudit: true, requiresIdempotency: true },
  STOCK_VALUATION_ADJUSTMENT: { domain: "STOCK_VALUATION_ADJUSTMENT", allowedRoles: FINANCE_ROLES, requiredPermission: "INVENTORY_VALUATION", isFinancial: true, requiresMembership: true, requireResourceOwnership: true, requiresAccountingPeriod: true, requiresAudit: true, requiresIdempotency: true },
  CONTAINER_DELIVERY: { domain: "CONTAINER_DELIVERY", allowedRoles: RETAIL_ROLES, requiredPermission: "CONTAINER_MANAGE", isFinancial: false, requiresMembership: true, requireResourceOwnership: true, requiresAccountingPeriod: false, requiresAudit: true, requiresIdempotency: true },
  CONTAINER_RETURN: { domain: "CONTAINER_RETURN", allowedRoles: RETAIL_ROLES, requiredPermission: "CONTAINER_MANAGE", isFinancial: false, requiresMembership: true, requireResourceOwnership: true, requiresAccountingPeriod: false, requiresAudit: true, requiresIdempotency: true },
  CONTAINER_DEPOSIT: { domain: "CONTAINER_DEPOSIT", allowedRoles: RETAIL_ROLES, requiredPermission: "CONTAINER_DEPOSIT", isFinancial: true, requiresMembership: true, requireResourceOwnership: true, requiresAccountingPeriod: true, requiresAudit: true, requiresIdempotency: true },
  CONTAINER_REFUND: { domain: "CONTAINER_REFUND", allowedRoles: FINANCE_ROLES, requiredPermission: "CONTAINER_REFUND", isFinancial: true, requiresMembership: true, requireResourceOwnership: true, requiresAccountingPeriod: true, requiresAudit: true, requiresIdempotency: true },
  SUPPLIER_PAYMENT: { domain: "SUPPLIER_PAYMENT", allowedRoles: FINANCE_ROLES, requiredPermission: "AP_PAY", isFinancial: true, requiresMembership: true, requireResourceOwnership: true, requiresAccountingPeriod: true, requiresAudit: true, requiresIdempotency: true },
  MASTER_LEASE_PAYMENT: { domain: "MASTER_LEASE_PAYMENT", allowedRoles: FINANCE_ROLES, requiredPermission: "MASTER_LEASE_PAY", isFinancial: true, requiresMembership: true, requireResourceOwnership: true, requiresAccountingPeriod: true, requiresAudit: true, requiresIdempotency: true },
  INVOICE_ISSUE: { domain: "INVOICE_ISSUE", allowedRoles: FINANCE_ROLES, requiredPermission: "INVOICE_ISSUE", isFinancial: true, requiresMembership: true, requireResourceOwnership: true, requiresAccountingPeriod: true, requiresAudit: true, requiresIdempotency: true },
  INVOICE_ADJUSTMENT: { domain: "INVOICE_ADJUSTMENT", allowedRoles: FINANCE_ROLES, requiredPermission: "INVOICE_ADJUST", isFinancial: true, requiresMembership: true, requireResourceOwnership: true, requiresAccountingPeriod: true, requiresAudit: true, requiresIdempotency: true },
  INVOICE_CANCEL: { domain: "INVOICE_CANCEL", allowedRoles: EXECUTIVE_ROLES, requiredPermission: "INVOICE_CANCEL", isFinancial: true, requiresMembership: true, requireResourceOwnership: true, requiresAccountingPeriod: true, requiresAudit: true, requiresIdempotency: true },
  MOVE_IN: { domain: "MOVE_IN", allowedRoles: OPS_ROLES, requiredPermission: "TENANCY_MOVE_IN", isFinancial: true, requiresMembership: true, requireResourceOwnership: true, requiresAccountingPeriod: true, requiresAudit: true, requiresIdempotency: true },
  MOVE_OUT: { domain: "MOVE_OUT", allowedRoles: OPS_ROLES, requiredPermission: "TENANCY_MOVE_OUT", isFinancial: true, requiresMembership: true, requireResourceOwnership: true, requiresAccountingPeriod: true, requiresAudit: true, requiresIdempotency: true },
  ROOM_TRANSFER: { domain: "ROOM_TRANSFER", allowedRoles: OPS_ROLES, requiredPermission: "TENANCY_TRANSFER", isFinancial: true, requiresMembership: true, requireResourceOwnership: true, requiresAccountingPeriod: true, requiresAudit: true, requiresIdempotency: true },
  CONTRACT_RENEWAL: { domain: "CONTRACT_RENEWAL", allowedRoles: OPS_ROLES, requiredPermission: "CONTRACT_RENEW", isFinancial: true, requiresMembership: true, requireResourceOwnership: true, requiresAccountingPeriod: true, requiresAudit: true, requiresIdempotency: true },
  CONTRACT_TERMINATION: { domain: "CONTRACT_TERMINATION", allowedRoles: EXECUTIVE_ROLES, requiredPermission: "CONTRACT_TERMINATE", isFinancial: true, requiresMembership: true, requireResourceOwnership: true, requiresAccountingPeriod: true, requiresAudit: true, requiresIdempotency: true },
  PERIOD_CLOSE: { domain: "PERIOD_CLOSE", allowedRoles: EXECUTIVE_ROLES, requiredPermission: "PERIOD_CLOSE", isFinancial: true, requiresMembership: true, requireResourceOwnership: true, requiresAccountingPeriod: true, requiresAudit: true, requiresIdempotency: true },
  POST_LOCK_ADJUSTMENT: { domain: "POST_LOCK_ADJUSTMENT", allowedRoles: REOPEN_ROLES, requiredPermission: "PERIOD_REOPEN", isFinancial: true, requiresMembership: true, requireResourceOwnership: true, requiresAccountingPeriod: true, requiresAudit: true, requiresIdempotency: true },
  POSTING_REVERSAL: { domain: "POSTING_REVERSAL", allowedRoles: EXECUTIVE_ROLES, requiredPermission: "FINANCE_REVERSE", isFinancial: true, requiresMembership: true, requireResourceOwnership: true, requiresAccountingPeriod: true, requiresAudit: true, requiresIdempotency: true },
  BUILDING_LOCATION_UPDATE: { domain: "BUILDING_LOCATION_UPDATE", allowedRoles: OPS_ROLES, requiredPermission: "PROPERTY_UPDATE", isFinancial: false, requiresMembership: true, requireResourceOwnership: true, requiresAccountingPeriod: false, requiresAudit: true, requiresIdempotency: true },
};

export function getDomainPolicy(domain: RegisteredTransactionDomain): DomainPolicy {
  return TRANSACTION_DOMAIN_POLICIES[domain];
}

const YYYY_MM_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const YYYY_MM_DD_RE = /^(\d{4})-(0[1-9]|1[0-2])-(\d{2})$/;

const VN_PERIOD_FORMATTER = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Ho_Chi_Minh",
  year: "numeric",
  month: "2-digit",
});

/**
 * Resolves accounting period (YYYY-MM) strictly in Asia/Ho_Chi_Minh timezone.
 * - Accepts explicit YYYY-MM
 * - Accepts calendar date YYYY-MM-DD (interpreted as local VN date, never shifted by UTC)
 * - Accepts ISO timestamp string or Date (converted via Asia/Ho_Chi_Minh)
 * - Returns null when input is invalid or unparseable (never silently falls back to UTC!)
 */
export function resolveAccountingPeriodVN(input?: string | Date | null): string | null {
  if (input === undefined || input === null) {
    return formatDateInVNPeriod(new Date());
  }
  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) return null;
    return formatDateInVNPeriod(input);
  }
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (YYYY_MM_RE.test(trimmed)) return trimmed;
  const ymd = YYYY_MM_DD_RE.exec(trimmed);
  if (ymd) {
    const year = Number(ymd[1]);
    const month = Number(ymd[2]);
    const day = Number(ymd[3]);
    const check = new Date(Date.UTC(year, month - 1, day));
    if (
      check.getUTCFullYear() !== year ||
      check.getUTCMonth() + 1 !== month ||
      check.getUTCDate() !== day
    ) {
      return null;
    }
    return `${ymd[1]}-${ymd[2]}`;
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return formatDateInVNPeriod(parsed);
}

function formatDateInVNPeriod(date: Date): string {
  const parts = VN_PERIOD_FORMATTER.formatToParts(date);
  const year = parts.find((p) => p.type === "year")?.value;
  const month = parts.find((p) => p.type === "month")?.value;
  return `${year}-${month}`;
}
