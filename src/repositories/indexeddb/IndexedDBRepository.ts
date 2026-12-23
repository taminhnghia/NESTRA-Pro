import { AppStateData } from "@/src/types/domain";
import { DEFAULT_BRAND_CONFIG } from "@/src/config/brand";
import { DEFAULT_AVAILABILITY_CONFIG } from "@/src/services/AvailabilityService";
import { generateSeedV13 } from "@/src/data/seed/seedV13";
import { generateDefaultV2Collections } from "@/src/data/seed/masterDemoV2";
import { generateExtraAssetsV28, generateSeedV28 } from "@/src/data/seed/seedV28";
import {
  APP_DATA_VERSION,
  APP_DB_VERSION,
  APP_MIGRATION_VERSION,
  APP_SCHEMA_VERSION,
  APP_SEED_VERSION,
} from "@/shared/appMeta";

export const SCHEMA_VERSION = APP_SCHEMA_VERSION;
export const SEED_VERSION = APP_SEED_VERSION;
export const DATA_VERSION = APP_DATA_VERSION;
export const MIGRATION_VERSION = APP_MIGRATION_VERSION;

const DB_NAME = "nestra_pro_db";
const DB_VERSION = APP_DB_VERSION;
const STORE_NAME = "app_state";
const STATE_RECORD_KEY = "primary_state";

export const STORAGE_KEY = "nestra_demo_state_v1";
export const LEGACY_STORAGE_KEY = "nesta_demo_state_v1";
export const BACKUP_KEY = "nestra_backup_pre_v1_2";

export function migrateBrandString(val: string | undefined): string {
  if (!val) return "";
  return val
    .replace(/NESTA/g, "NESTRA")
    .replace(/Nesta/g, "Nestra")
    .replace(/nesta/g, "nestra");
}

export interface MigrationReport {
  fromVersion: string;
  toVersion: string;
  migratedAt: string;
  recordCounts: {
    organizations: number;
    properties: number;
    buildings: number;
    rooms: number;
    tenants: number;
    contracts: number;
    invoices: number;
    payments: number;
    deposits: number;
  };
  warnings: string[];
}

export interface SaveStateResult {
  ok: boolean;
  revision: number;
  persistedAt?: string;
  conflict?: boolean;
  error?: string;
  quotaExceeded?: boolean;
}

/**
 * Idempotent migration from V1.0 / V1.1 (or legacy nesta_*) to V1.2 schema.
 * NEVER loses existing records, NEVER duplicates items, and NEVER treats lastMigratedAt as business updatedAt.
 */
export function migrateStateToV11(raw: AppStateData): { state: AppStateData; report: MigrationReport } {
  return migrateStateToV12(raw);
}

export function migrateStateToV12(raw: AppStateData): { state: AppStateData; report: MigrationReport } {
  const fromVersion = raw.schemaVersion || "1.0.0";
  const warnings: string[] = [];
  const nowISO = new Date().toISOString();
  const bc = raw.brandConfig || DEFAULT_BRAND_CONFIG;
  const upgradedBrand =
    bc.brandName === "NESTA"
      ? { ...DEFAULT_BRAND_CONFIG }
      : {
          ...DEFAULT_BRAND_CONFIG,
          ...bc,
          supportEmail: migrateBrandString(bc.supportEmail),
          companyName: migrateBrandString(bc.companyName),
          domain: migrateBrandString(bc.domain),
        };

  const rooms = (raw.rooms || []).map((r) => ({
    ...r,
    operationalStatus:
      r.operationalStatus ??
      (r.status === "MAINTENANCE" ? "MAINTENANCE" : r.status === "INACTIVE" ? "INACTIVE" : "ACTIVE"),
    occupancyState:
      r.occupancyState ??
      (r.status === "OCCUPIED"
        ? "OCCUPIED"
        : r.status === "AVAILABLE_SOON"
          ? "MOVE_OUT_PENDING"
          : "VACANT"),
    reservationStatus: r.reservationStatus ?? (r.status === "RESERVED" ? "RESERVED" : "NONE"),
    rentalMode: r.rentalMode ?? (r.roomType === "ky-tuc-xa" ? "per_bed" : "whole_room"),
  }));

  const tenants = (raw.tenants || []).map((t) => ({
    ...t,
    email: migrateBrandString(t.email),
    linkStatus: t.linkStatus ?? (t.accountId ? "LINKED" : "UNLINKED"),
  }));

  const deposits = (raw.deposits || []).map((d) => ({
    ...d,
    currentBalance:
      d.currentBalance ??
      Math.max(0, (d.receivedAmount || 0) - (d.refundedAmount || 0) - (d.deductionAmount || 0)),
    outstandingAmount:
      d.outstandingAmount ?? Math.max(0, (d.requiredAmount || 0) - (d.receivedAmount || 0)),
    transactions: d.transactions ?? [],
  }));

  const organizations = (raw.organizations || []).map((o) => ({
    ...o,
    emailPublic: migrateBrandString(o.emailPublic),
  }));

  // Derive default PropertyRecords from existing Buildings if missing (non-destructive)
  const existingProps = raw.properties ?? [];
  const derivedProps =
    existingProps.length > 0
      ? existingProps
      : (raw.buildings || []).map((b, idx) => ({
          id: `prop-${b.id}`,
          code: `BDS-${String(idx + 1).padStart(3, "0")}`,
          name: b.name,
          propertyType: "boarding_house",
          organizationId: b.organizationId,
          managementType: "owned_operated" as const,
          province: b.city,
          ward: b.ward,
          addressDisplay: b.streetAddress,
          legacyAddress: b.legacyArea,
          lat: b.lat,
          lng: b.lng,
          images: b.image ? [b.image] : [],
          status: "ACTIVE" as const,
          createdAt: nowISO.slice(0, 10),
        }));

  // Derive FloorRecords from existing rooms if missing
  const existingFloors = raw.floors ?? [];
  const derivedFloors = existingFloors.length > 0 ? existingFloors : (() => {
    const seen = new Set<string>();
    const list: NonNullable<AppStateData["floors"]> = [];
    for (const r of rooms) {
      const key = `${r.buildingId}-F${r.floor}`;
      if (seen.has(key)) continue;
      seen.add(key);
      list.push({
        id: `flr-${r.buildingId}-${r.floor}`,
        code: r.floor === 0 ? "G" : `F${r.floor}`,
        name: r.floor === 0 ? "Tầng trệt" : `Tầng ${r.floor}`,
        buildingId: r.buildingId,
        organizationId: r.organizationId,
        floorType: r.floor === 0 ? "ground" : "standard",
        sortOrder: r.floor,
        status: "ACTIVE",
      });
    }
    return list;
  })();

  // Ensure default cash accounts per organization if missing
  const existingCashAcc = raw.cashAccounts ?? [];
  const cashAccounts =
    existingCashAcc.length > 0
      ? existingCashAcc
      : organizations.flatMap((o) => [
          {
            id: `ca-cash-${o.id}`,
            organizationId: o.id,
            name: "Quỹ tiền mặt",
            type: "cash" as const,
            openingBalance: 0,
          },
          {
            id: `ca-bank-${o.id}`,
            organizationId: o.id,
            name: "Tài khoản ngân hàng (Demo)",
            type: "bank" as const,
            accountNumberMasked: "****8888",
            openingBalance: 0,
          },
        ]);

  const migrated: AppStateData = {
    ...raw,
    schemaVersion: "1.2.0",
    dataVersion: 2,
    revision: typeof raw.revision === "number" && raw.revision > 0 ? raw.revision : 1,
    seedVersion: raw.seedVersion || SEED_VERSION,
    updatedAt: raw.updatedAt || nowISO,
    lastPersistedAt: raw.lastPersistedAt,
    migrationVersion: "1.2.0",
    migrationCompletedAt: fromVersion !== SCHEMA_VERSION ? nowISO : raw.migrationCompletedAt || nowISO,
    lastMigratedAt: fromVersion !== SCHEMA_VERSION ? nowISO : raw.lastMigratedAt || nowISO,
    brandConfig: upgradedBrand,
    organizations,
    organizationMemberships: raw.organizationMemberships ?? [],
    branches: raw.branches ?? [],
    properties: derivedProps,
    buildings: raw.buildings ?? [],
    floors: derivedFloors,
    roomTypeTemplates: raw.roomTypeTemplates ?? [],
    beds: raw.beds ?? [],
    rooms,
    reservations: raw.reservations ?? [],
    occupancies: raw.occupancies ?? [],
    tenants,
    tenantLinkRequests: raw.tenantLinkRequests ?? [],
    pricingRules: raw.pricingRules ?? [],
    priceHistory: raw.priceHistory ?? [],
    cashAccounts,
    cashTransactions: raw.cashTransactions ?? [],
    expenses: raw.expenses ?? [],
    debtPromises: raw.debtPromises ?? [],
    assets: raw.assets ?? [],
    staffMembers: raw.staffMembers ?? [],
    handovers: raw.handovers ?? [],
    qrCodes: raw.qrCodes ?? [],
    masterDataItems: raw.masterDataItems ?? [],
    availabilityConfig: raw.availabilityConfig ?? DEFAULT_AVAILABILITY_CONFIG,
    deposits,
  };

  if (migrated.invoices?.some((i) => i.paidAmount > i.totalAmount)) {
    warnings.push("Phát hiện hóa đơn có số đã thu vượt tổng phải thu — kiểm tra trong Data Quality Center.");
  }

  return {
    state: migrated,
    report: {
      fromVersion,
      toVersion: SCHEMA_VERSION,
      migratedAt: migrated.migrationCompletedAt!,
      recordCounts: {
        organizations: migrated.organizations.length,
        properties: migrated.properties?.length ?? 0,
        buildings: migrated.buildings.length,
        rooms: migrated.rooms.length,
        tenants: migrated.tenants.length,
        contracts: migrated.contracts.length,
        invoices: migrated.invoices.length,
        payments: migrated.payments.length,
        deposits: migrated.deposits.length,
      },
      warnings,
    },
  };
}

/**
 * Idempotent migration to V1.3.0.
 * Preserves ALL existing V1.0/V1.1/V1.2 records and seeds V1.3 collections ONLY when undefined.
 */
export function migrateStateToV13(raw: AppStateData): { state: AppStateData; report: MigrationReport } {
  const { state: v12, report } = migrateStateToV12(raw);
  const seed13 = generateSeedV13();
  const upgraded: AppStateData = {
    ...v12,
    schemaVersion: SCHEMA_VERSION,
    dataVersion: DATA_VERSION,
    migrationVersion: MIGRATION_VERSION,
    roomTransferOrders: raw.roomTransferOrders ?? seed13.roomTransferOrders,
    depositTransfers: raw.depositTransfers ?? seed13.depositTransfers,
    financialPostings: raw.financialPostings ?? seed13.financialPostings,
    qrResolutionEvents: raw.qrResolutionEvents ?? seed13.qrResolutionEvents,
    propertyOwners: raw.propertyOwners ?? seed13.propertyOwners,
    ownershipShares: raw.ownershipShares ?? seed13.ownershipShares,
    businessModels: raw.businessModels ?? seed13.businessModels,
    masterLeases: raw.masterLeases ?? seed13.masterLeases,
    subleasePermissions: raw.subleasePermissions ?? seed13.subleasePermissions,
    ownerDeposits: raw.ownerDeposits ?? seed13.ownerDeposits,
    masterLeaseSchedules: raw.masterLeaseSchedules ?? seed13.masterLeaseSchedules,
    managementAgreements: raw.managementAgreements ?? seed13.managementAgreements,
    revenueSharingRules: raw.revenueSharingRules ?? seed13.revenueSharingRules,
    propertyInvestments: raw.propertyInvestments ?? seed13.propertyInvestments,
    brokerAgencies: raw.brokerAgencies ?? seed13.brokerAgencies,
    brokers: raw.brokers ?? seed13.brokers,
    brokerAssignments: raw.brokerAssignments ?? seed13.brokerAssignments,
    brokerLeads: raw.brokerLeads ?? seed13.brokerLeads,
    leadRegistrations: raw.leadRegistrations ?? seed13.leadRegistrations,
    brokerDeals: raw.brokerDeals ?? seed13.brokerDeals,
    leadDisputes: raw.leadDisputes ?? seed13.leadDisputes,
    commissionPolicies: raw.commissionPolicies ?? seed13.commissionPolicies,
    commissionEntitlements: raw.commissionEntitlements ?? seed13.commissionEntitlements,
    commissionSettlements: raw.commissionSettlements ?? seed13.commissionSettlements,
    commissionDisputes: raw.commissionDisputes ?? seed13.commissionDisputes,
    suppliers: raw.suppliers ?? seed13.suppliers,
    payables: raw.payables ?? seed13.payables,
    recurringBills: raw.recurringBills ?? seed13.recurringBills,
    utilityMeterNodes: raw.utilityMeterNodes ?? seed13.utilityMeterNodes,
    iotDevices: raw.iotDevices ?? seed13.iotDevices,
    accessGrants: raw.accessGrants ?? seed13.accessGrants,
    vehicleRegistrations: raw.vehicleRegistrations ?? seed13.vehicleRegistrations,
    storeProducts: raw.storeProducts ?? seed13.storeProducts,
    containerLedgers: raw.containerLedgers ?? seed13.containerLedgers,
    automationRules: raw.automationRules ?? seed13.automationRules,
  };
  return { state: upgraded, report };
}

/**
 * Idempotent migration to V2.0.0 (Phases 0–10).
 * Strictly additive: preserves ALL existing user records and populates missing V2 collections only when undefined.
 */
export function migrateStateToV20(raw: AppStateData): { state: AppStateData; report: MigrationReport } {
  const { state: v13, report } = migrateStateToV13(raw);
  const v2 = generateDefaultV2Collections();
  const v28 = generateSeedV28();
  const extra = generateExtraAssetsV28();
  const mergeById = <T extends { id: string }>(base: T[], added: T[]): T[] => {
    const seen = new Set(base.map((x) => x.id));
    return [...base, ...added.filter((x) => !seen.has(x.id))];
  };
  const upgraded: AppStateData = {
    ...v13,
    schemaVersion: SCHEMA_VERSION,
    dataVersion: DATA_VERSION,
    migrationVersion: MIGRATION_VERSION,
    commissionPayments: raw.commissionPayments ?? v2.commissionPayments,
    commissionClawbacks: raw.commissionClawbacks ?? v2.commissionClawbacks,
    commissionWorkflowEvents: raw.commissionWorkflowEvents ?? v2.commissionWorkflowEvents,
    ownerSettlements: raw.ownerSettlements ?? v2.ownerSettlements,
    companies: raw.companies ?? v2.companies,
    interCompanyTransactions: raw.interCompanyTransactions ?? v2.interCompanyTransactions,
    employees: raw.employees ?? v2.employees,
    approvalRequests: raw.approvalRequests ?? v2.approvalRequests,
    tasks: raw.tasks ?? v2.tasks,
    managedDocuments: raw.managedDocuments ?? v2.managedDocuments,
    subscriptions: raw.subscriptions ?? v2.subscriptions,
    platformRevenues: raw.platformRevenues ?? v2.platformRevenues,
    serviceBookings: raw.serviceBookings ?? mergeById(v2.serviceBookings || [], extra.serviceBookings),
    communityPosts: raw.communityPosts ?? v2.communityPosts,
    visitorRegistrations: raw.visitorRegistrations ?? v2.visitorRegistrations,
    referrals: raw.referrals ?? v2.referrals,
    webhookLogs: raw.webhookLogs ?? v2.webhookLogs,
    supportTickets: raw.supportTickets ?? v2.supportTickets,
    savedSimScenarios: raw.savedSimScenarios ?? v2.savedSimScenarios,
    // V2.8 additive collections (strictly preserved if already present)
    ownerPayments: raw.ownerPayments ?? v28.ownerPayments,
    serviceProviders: raw.serviceProviders ?? v28.serviceProviders,
    roomOccupants: raw.roomOccupants ?? v28.roomOccupants,
    warehouses: raw.warehouses ?? v28.warehouses,
    inventoryMovements: raw.inventoryMovements ?? v28.inventoryMovements,
    retailOrders: raw.retailOrders ?? v28.retailOrders,
    containerTransactions: raw.containerTransactions ?? v28.containerTransactions,
    cameras: raw.cameras ?? v28.cameras,
    parkingLogs: raw.parkingLogs ?? v28.parkingLogs,
    emergencyIncidents: raw.emergencyIncidents ?? v28.emergencyIncidents,
    procurementOrders: raw.procurementOrders ?? v28.procurementOrders,
    cashTransfers: raw.cashTransfers ?? v28.cashTransfers,
    monthEndClosings: raw.monthEndClosings ?? v28.monthEndClosings,
    budgetLines: raw.budgetLines ?? v28.budgetLines,
  };
  return { state: upgraded, report };
}

/**
 * Idempotent migration to V3.0.0 (MEGA RELEASE 03).
 * - Physical IndexedDB DB_VERSION remains 4 (zero destructive schema wipe).
 * - For states already at logical schemaVersion >= "2.0.0", missing V3.5 arrays are initialized to []
 *   so deleted demo records are NEVER re-injected into user operational data.
 * - Safe to run 3+ times in a row with identical counts and zero duplicates.
 */
export function migrateStateToV30(raw: AppStateData): { state: AppStateData; report: MigrationReport } {
  const fromVersion = raw.schemaVersion || "1.0.0";
  const alreadyV2OrHigher = fromVersion >= "2.0.0";
  const nowISO = new Date().toISOString();

  // For states already at >= 2.0.0, preserve existing collections directly without re-seeding
  const baseResult = alreadyV2OrHigher
    ? {
        state: {
          ...raw,
          revision: typeof raw.revision === "number" && raw.revision > 0 ? raw.revision : 1,
          updatedAt: raw.updatedAt || nowISO,
        } as AppStateData,
        report: {
          fromVersion,
          toVersion: SCHEMA_VERSION,
          migratedAt: raw.migrationCompletedAt || nowISO,
          recordCounts: {
            organizations: (raw.organizations || []).length,
            properties: (raw.properties || []).length,
            buildings: (raw.buildings || []).length,
            rooms: (raw.rooms || []).length,
            tenants: (raw.tenants || []).length,
            contracts: (raw.contracts || []).length,
            invoices: (raw.invoices || []).length,
            payments: (raw.payments || []).length,
            deposits: (raw.deposits || []).length,
          },
          warnings: [] as string[],
        },
      }
    : migrateStateToV20(raw);

  const upgraded: AppStateData = {
    ...baseResult.state,
    schemaVersion: SCHEMA_VERSION,
    dataVersion: DATA_VERSION,
    migrationVersion: MIGRATION_VERSION,
    migrationCompletedAt: fromVersion !== SCHEMA_VERSION ? nowISO : baseResult.state.migrationCompletedAt || nowISO,
    lastMigratedAt: fromVersion !== SCHEMA_VERSION ? nowISO : baseResult.state.lastMigratedAt || nowISO,
    // Strictly empty defaults — never inject fake operational data into user state on migration
    connectListings: baseResult.state.connectListings ?? [],
    connectQueue: baseResult.state.connectQueue ?? [],
    connectLeads: baseResult.state.connectLeads ?? [],
    loyaltyPoints: baseResult.state.loyaltyPoints ?? [],
    residentVouchers: baseResult.state.residentVouchers ?? [],
    automationWorkflows: baseResult.state.automationWorkflows ?? [],
    automationLogs: baseResult.state.automationLogs ?? [],
    saasPackageConfigs: baseResult.state.saasPackageConfigs ?? [],
    idempotencyRegistry: baseResult.state.idempotencyRegistry ?? [],
  };

  return {
    state: upgraded,
    report: {
      ...baseResult.report,
      fromVersion,
      toVersion: SCHEMA_VERSION,
    },
  };
}

function openDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export const IndexedDBRepository = {
  isAvailable(): boolean {
    return typeof indexedDB !== "undefined";
  },

  /**
   * V1.2 A04 — Saves state with optimistic concurrency revision check.
   * Never reports ok:true if IndexedDB fails or encounters a newer revision.
   */
  async saveStateWithRevision(
    state: AppStateData,
    expectedRevision?: number
  ): Promise<SaveStateResult> {
    const db = await openDB();
    if (!db) {
      return {
        ok: false,
        revision: state.revision ?? 1,
        error: "IndexedDB không khả dụng trên trình duyệt này (chế độ tạm thời).",
      };
    }
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, "readwrite");
        const store = tx.objectStore(STORE_NAME);
        const getReq = store.get(STATE_RECORD_KEY);

        getReq.onsuccess = () => {
          const current = getReq.result as AppStateData | undefined;
          const currentRev = current?.revision ?? 0;

          if (
            expectedRevision !== undefined &&
            current &&
            currentRev > expectedRevision
          ) {
            tx.abort();
            resolve({
              ok: false,
              revision: currentRev,
              conflict: true,
              error: `Xung đột phiên bản dữ liệu (tab khác đang ở revision ${currentRev}). Đã đồng bộ lại.`,
            });
            return;
          }

          const persistedAt = new Date().toISOString();
          const nextRev = Math.max(currentRev, expectedRevision ?? 0, state.revision ?? 0) + 1;
          const toStore: AppStateData = {
            ...state,
            revision: nextRev,
            lastPersistedAt: persistedAt,
          };
          store.put(toStore, STATE_RECORD_KEY);

          tx.oncomplete = () => resolve({ ok: true, revision: nextRev, persistedAt });
          tx.onerror = () => {
            const errName = tx.error?.name || "";
            resolve({
              ok: false,
              revision: currentRev,
              quotaExceeded: errName === "QuotaExceededError",
              error:
                errName === "QuotaExceededError"
                  ? "Bộ nhớ trình duyệt đã đầy — không thể lưu dữ liệu mới."
                  : "Lỗi ghi transaction vào IndexedDB.",
            });
          };
        };

        getReq.onerror = () => {
          resolve({ ok: false, revision: state.revision ?? 1, error: "Không đọc được revision hiện tại." });
        };
      } catch {
        resolve({ ok: false, revision: state.revision ?? 1, error: "Không thể mở transaction IndexedDB." });
      }
    });
  },

  async saveState(state: AppStateData): Promise<boolean> {
    const res = await this.saveStateWithRevision(state);
    return res.ok;
  },

  /**
   * V3 Atomic Transaction Commit inside a single IndexedDB readwrite transaction.
   * Verifies BOTH optimistic revision AND persisted idempotencyRegistry namespaceKey,
   * then stamps the exact committed revision onto BOTH state.revision and the stored IdempotencyRecord.
   */
  async saveTransactionAtomically(
    state: AppStateData,
    expectedRevision: number | undefined,
    meta: {
      auditLog: import("@/src/types/domain").AuditLog;
      idempotencyRecord: import("@/src/types/domain").IdempotencyRecord;
    }
  ): Promise<SaveStateResult & { duplicate?: boolean; idempotencyConflict?: boolean }> {
    const db = await openDB();
    if (!db) {
      return {
        ok: false,
        revision: state.revision ?? 1,
        error: "IndexedDB không khả dụng trên trình duyệt này (chế độ tạm thời).",
      };
    }
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, "readwrite");
        const store = tx.objectStore(STORE_NAME);
        const getReq = store.get(STATE_RECORD_KEY);

        getReq.onsuccess = () => {
          const current = getReq.result as AppStateData | undefined;
          const currentRev = current?.revision ?? 0;

          if (current && current.idempotencyRegistry) {
            const ns = meta.idempotencyRecord.namespaceKey;
            const existing = current.idempotencyRegistry.find(
              (r) =>
                (ns && r.namespaceKey === ns) ||
                r.requestId === meta.idempotencyRecord.requestId
            );
            if (existing) {
              if (
                existing.organizationId !== meta.idempotencyRecord.organizationId ||
                existing.domain !== meta.idempotencyRecord.domain ||
                existing.actorId !== meta.idempotencyRecord.actorId ||
                existing.payloadFingerprint !== meta.idempotencyRecord.payloadFingerprint
              ) {
                tx.abort();
                resolve({
                  ok: false,
                  revision: currentRev,
                  conflict: true,
                  idempotencyConflict: true,
                  error: `Xung đột idempotency trong IndexedDB cho requestId "${meta.idempotencyRecord.requestId}".`,
                });
                return;
              }
              tx.abort();
              resolve({
                ok: true,
                duplicate: true,
                revision: existing.commitRevision,
                persistedAt: current.lastPersistedAt,
              });
              return;
            }
          }

          if (expectedRevision !== undefined && current && currentRev > expectedRevision) {
            tx.abort();
            resolve({
              ok: false,
              revision: currentRev,
              conflict: true,
              error: `Xung đột phiên bản dữ liệu (tab khác đang ở revision ${currentRev}).`,
            });
            return;
          }

          const persistedAt = new Date().toISOString();
          const nextRev = Math.max(currentRev, expectedRevision ?? 0, state.revision ?? 0) + 1;
          const syncedIdemp = { ...meta.idempotencyRecord, commitRevision: nextRev };
          const existingAudit = state.auditLogs || [];
          const hasAudit = existingAudit.some((a) => a.id === meta.auditLog.id);
          const existingReg = state.idempotencyRegistry || [];
          const filteredReg = existingReg.filter(
            (r) =>
              !(
                (syncedIdemp.namespaceKey && r.namespaceKey === syncedIdemp.namespaceKey) ||
                r.requestId === syncedIdemp.requestId
              )
          );

          const toStore: AppStateData = {
            ...state,
            revision: nextRev,
            lastPersistedAt: persistedAt,
            auditLogs: hasAudit ? existingAudit : [meta.auditLog, ...existingAudit],
            idempotencyRegistry: [syncedIdemp, ...filteredReg],
          };
          store.put(toStore, STATE_RECORD_KEY);

          tx.oncomplete = () => resolve({ ok: true, revision: nextRev, persistedAt });
          tx.onerror = () => {
            const errName = tx.error?.name || "";
            resolve({
              ok: false,
              revision: currentRev,
              quotaExceeded: errName === "QuotaExceededError",
              error:
                errName === "QuotaExceededError"
                  ? "Bộ nhớ trình duyệt đã đầy — không thể lưu dữ liệu mới."
                  : "Lỗi ghi transaction nguyên tử vào IndexedDB.",
            });
          };
        };

        getReq.onerror = () => {
          resolve({ ok: false, revision: state.revision ?? 1, error: "Không đọc được revision hiện tại." });
        };
      } catch {
        resolve({ ok: false, revision: state.revision ?? 1, error: "Không thể mở transaction IndexedDB." });
      }
    });
  },

  async loadState(): Promise<AppStateData | null> {
    const db = await openDB();
    if (!db) return null;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, "readonly");
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(STATE_RECORD_KEY);
        req.onsuccess = () => {
          const raw = req.result as AppStateData | undefined;
          if (!raw) return resolve(null);
          resolve(migrateStateToV30(raw).state);
        };
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  },

  async clear(): Promise<void> {
    const db = await openDB();
    if (!db) return;
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).delete(STATE_RECORD_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  },

  saveLocalBackup(rawJson: string): void {
    try {
      localStorage.setItem(BACKUP_KEY, rawJson);
    } catch {
      // Non-critical backup copy
    }
  },

  /**
   * Used ONLY for one-time migration from legacy localStorage (V1.0/V1.1) into IndexedDB.
   * LocalStorage is NOT the authoritative primary store in V1.2.
   */
  loadLegacyFromLocalStorage(): AppStateData | null {
    if (typeof localStorage === "undefined") return null;
    try {
      const raw = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as AppStateData;
      if (parsed && Array.isArray(parsed.listings) && Array.isArray(parsed.rooms)) {
        if (!parsed.schemaVersion || parsed.schemaVersion < SCHEMA_VERSION) {
          this.saveLocalBackup(raw);
        }
        return migrateStateToV30(parsed).state;
      }
    } catch {
      return null;
    }
    return null;
  },

  loadLegacyOrCurrentSync(): AppStateData | null {
    return this.loadLegacyFromLocalStorage();
  },

  estimateStorageUsageKB(): number {
    if (typeof localStorage === "undefined") return 0;
    let total = 0;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && (k.startsWith("nestra_") || k.startsWith("nesta_"))) {
          total += (localStorage.getItem(k) || "").length * 2;
        }
      }
    } catch {
      return 0;
    }
    return Math.round(total / 1024);
  },

  validateBackupJson(jsonText: string): { ok: boolean; data?: AppStateData; error?: string } {
    try {
      const parsed = JSON.parse(jsonText) as Partial<AppStateData>;
      if (!parsed || typeof parsed !== "object") {
        return { ok: false, error: "File JSON không đúng định dạng đối tượng." };
      }
      if (!Array.isArray(parsed.organizations) || !Array.isArray(parsed.rooms) || !Array.isArray(parsed.listings)) {
        return { ok: false, error: "Thiếu dữ liệu bắt buộc (organizations, rooms, listings)." };
      }
      return { ok: true, data: migrateStateToV30(parsed as AppStateData).state };
    } catch {
      return { ok: false, error: "Không thể giải mã JSON — file backup bị lỗi." };
    }
  },
};
