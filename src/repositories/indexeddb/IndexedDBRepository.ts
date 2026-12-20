import { AppStateData } from "@/src/types/domain";
import { DEFAULT_BRAND_CONFIG } from "@/src/config/brand";
import { DEFAULT_AVAILABILITY_CONFIG } from "@/src/services/AvailabilityService";

export const SCHEMA_VERSION = "1.1.0";
export const SEED_VERSION = "1.1.0";

const DB_NAME = "nestra_pro_db";
const DB_VERSION = 1;
const STORE_NAME = "app_state";
const STATE_RECORD_KEY = "primary_state";

export const STORAGE_KEY = "nestra_demo_state_v1";
export const LEGACY_STORAGE_KEY = "nesta_demo_state_v1";
export const BACKUP_KEY = "nestra_backup_pre_v1_1";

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
    rooms: number;
    tenants: number;
    contracts: number;
    invoices: number;
    payments: number;
    deposits: number;
  };
  warnings: string[];
}

/**
 * Idempotent migration from V1.0 (or legacy nesta_*) to V1.1 schema.
 * NEVER loses existing records or duplicates items on re-run.
 */
export function migrateStateToV11(raw: AppStateData): { state: AppStateData; report: MigrationReport } {
  const fromVersion = raw.schemaVersion || "1.0.0";
  const warnings: string[] = [];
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

  const migrated: AppStateData = {
    ...raw,
    schemaVersion: SCHEMA_VERSION,
    seedVersion: raw.seedVersion || SEED_VERSION,
    lastMigratedAt: new Date().toISOString(),
    brandConfig: upgradedBrand,
    organizations,
    organizationMemberships: raw.organizationMemberships ?? [],
    branches: raw.branches ?? [],
    beds: raw.beds ?? [],
    rooms,
    reservations: raw.reservations ?? [],
    occupancies: raw.occupancies ?? [],
    tenants,
    tenantLinkRequests: raw.tenantLinkRequests ?? [],
    pricingRules: raw.pricingRules ?? [],
    expenses: raw.expenses ?? [],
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
      migratedAt: migrated.lastMigratedAt!,
      recordCounts: {
        organizations: migrated.organizations.length,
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
  async saveState(state: AppStateData): Promise<boolean> {
    const db = await openDB();
    if (!db) return false;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, "readwrite");
        const store = tx.objectStore(STORE_NAME);
        store.put(state, STATE_RECORD_KEY);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch {
        resolve(false);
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
        req.onsuccess = () => resolve((req.result as AppStateData) ?? null);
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
      // Ignore quota errors on backup copy
    }
  },

  loadLegacyOrCurrentSync(): AppStateData | null {
    if (typeof localStorage === "undefined") return null;
    try {
      const raw =
        localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as AppStateData;
      if (parsed && Array.isArray(parsed.listings) && Array.isArray(parsed.rooms)) {
        if (!parsed.schemaVersion || parsed.schemaVersion < SCHEMA_VERSION) {
          this.saveLocalBackup(raw);
        }
        return migrateStateToV11(parsed).state;
      }
    } catch {
      return null;
    }
    return null;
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
      return { ok: true, data: migrateStateToV11(parsed as AppStateData).state };
    } catch {
      return { ok: false, error: "Không thể giải mã JSON — file backup bị lỗi." };
    }
  },
};
