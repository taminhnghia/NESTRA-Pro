import { AppStateData } from "@/src/types/domain";

export interface DataRepository {
  readonly mode: "demo" | "indexeddb" | "production";
  load(): Promise<AppStateData | null>;
  save(state: AppStateData): Promise<boolean>;
}

export interface IntegrationStatusItem {
  id: string;
  name: string;
  status: "Demo" | "Not Configured" | "Configured" | "Connected" | "Error" | "Disabled";
  description: string;
  envKeys: string[];
}

/**
 * Production Supabase repository interface & adapter stub.
 * NEVER falls back to Demo data when production authentication fails.
 */
export class SupabaseProductionAdapter implements DataRepository {
  readonly mode = "production" as const;
  constructor(private readonly supabaseUrl?: string) {}

  isConfigured(): boolean {
    return Boolean(this.supabaseUrl && this.supabaseUrl.trim().startsWith("https://"));
  }

  async load(): Promise<AppStateData | null> {
    if (!this.isConfigured()) {
      throw new Error("PRODUCTION_NOT_CONFIGURED: SUPABASE_URL chưa được thiết lập.");
    }
    throw new Error("AUTH_REQUIRED: Vui lòng xác thực máy chủ Supabase trước khi tải dữ liệu.");
  }

  async save(_state: AppStateData): Promise<boolean> {
    if (!this.isConfigured()) {
      throw new Error("PRODUCTION_NOT_CONFIGURED: Không thể lưu vào database production.");
    }
    throw new Error("AUTH_REQUIRED: Phiên xác thực production không hợp lệ.");
  }
}

export function isProductionAuthEnforced(envMode?: string): boolean {
  return envMode === "production_strict";
}
