import type { AppStateData } from "@/src/types/domain";

export type AppRuntimeEnvironment = "DEMO" | "STAGING" | "PRODUCTION";

export interface DataRepository {
  readonly mode: "demo" | "indexeddb" | "production";
  load(): Promise<AppStateData | null>;
  save(state: AppStateData): Promise<boolean>;
}

export class ProductionRuntimeError extends Error {
  constructor(
    public readonly code:
      | "PRODUCTION_NOT_CONFIGURED"
      | "AUTH_REQUIRED"
      | "DEMO_FALLBACK_FORBIDDEN"
      | "BACKEND_UNAVAILABLE"
      | "API_ERROR",
    message: string
  ) {
    super(message);
  }
}

export function resolveClientRuntimeEnv(raw?: string | null): AppRuntimeEnvironment {
  const val = String(raw || "DEMO").trim().toUpperCase();
  if (val === "PRODUCTION" || val === "PRODUCTION_STRICT") return "PRODUCTION";
  if (val === "STAGING") return "STAGING";
  return "DEMO";
}

/**
 * Explicit repository selector enforcing strict environment separation.
 * NEVER falls back to IndexedDB or demo data in STAGING or PRODUCTION.
 */
export function selectActiveRepository(options: {
  runtimeEnv: AppRuntimeEnvironment;
  demoRepo: DataRepository;
  productionRepo: DataRepository;
}): DataRepository {
  if (options.runtimeEnv === "DEMO") {
    return options.demoRepo;
  }
  if (options.productionRepo.mode !== "production") {
    throw new ProductionRuntimeError(
      "DEMO_FALLBACK_FORBIDDEN",
      `Môi trường ${options.runtimeEnv} tuyệt đối không được phép dùng repository cục bộ/demo.`
    );
  }
  return options.productionRepo;
}

export interface ApiListResponse<T> {
  resource: string;
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

/**
 * Authenticated HTTP client talking to Cloud Core V2 (`/api/v1/*`).
 * Always surfaces actionable backend errors and never falls back to IndexedDB demo data.
 */
export class ProductionApiClient {
  constructor(
    private readonly baseUrl = "",
    private readonly getAccessToken: () => string | null = () => null,
    private readonly fetchImpl: typeof fetch = (...args) => fetch(...args)
  ) {}

  private buildHeaders(orgId?: string): Record<string, string> {
    const token = this.getAccessToken();
    if (!token) {
      throw new ProductionRuntimeError(
        "AUTH_REQUIRED",
        "Vui lòng đăng nhập Supabase Auth để truy cập dữ liệu backend."
      );
    }
    return {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(orgId ? { "X-Organization-Id": orgId } : {}),
    };
  }

  async listResource<T>(
    resource: string,
    opts?: { page?: number; pageSize?: number; search?: string; orgId?: string }
  ): Promise<ApiListResponse<T>> {
    const url = new URL(`${this.baseUrl}/api/v1/resource`, window.location.origin);
    url.searchParams.set("resource", resource);
    if (opts?.page) url.searchParams.set("page", String(opts.page));
    if (opts?.pageSize) url.searchParams.set("pageSize", String(opts.pageSize));
    if (opts?.search) url.searchParams.set("search", opts.search);

    const res = await this.fetchImpl(url.toString(), {
      method: "GET",
      headers: this.buildHeaders(opts?.orgId),
    });
    const json = (await res.json()) as {
      success: boolean;
      data: ApiListResponse<T> | null;
      error: { code: string; message: string } | null;
    };
    if (!res.ok || !json.success || !json.data) {
      throw new ProductionRuntimeError(
        res.status === 401 ? "AUTH_REQUIRED" : res.status === 503 ? "BACKEND_UNAVAILABLE" : "API_ERROR",
        json.error?.message || `Backend error HTTP ${res.status}`
      );
    }
    return json.data;
  }

  async createResource<T>(
    resource: string,
    payload: Record<string, unknown>,
    orgId?: string
  ): Promise<T> {
    const res = await this.fetchImpl(
      `${this.baseUrl}/api/v1/resource?resource=${encodeURIComponent(resource)}`,
      {
        method: "POST",
        headers: this.buildHeaders(orgId),
        body: JSON.stringify(payload),
      }
    );
    const json = (await res.json()) as {
      success: boolean;
      data: T | null;
      error: { code: string; message: string } | null;
    };
    if (!res.ok || !json.success || !json.data) {
      throw new ProductionRuntimeError(
        res.status === 401 ? "AUTH_REQUIRED" : res.status === 503 ? "BACKEND_UNAVAILABLE" : "API_ERROR",
        json.error?.message || `Backend error HTTP ${res.status}`
      );
    }
    return json.data;
  }
}

/**
 * Production repository adapter backed by Cloud Core V2 authenticated APIs.
 * NEVER falls back to IndexedDB or demo seed data when backend/auth is unavailable.
 */
export class SupabaseProductionAdapter implements DataRepository {
  readonly mode = "production" as const;
  constructor(
    private readonly supabaseUrl?: string,
    private readonly getAccessToken: () => string | null = () => null
  ) {}

  isConfigured(): boolean {
    return Boolean(this.supabaseUrl && this.supabaseUrl.trim().startsWith("https://"));
  }

  async load(): Promise<AppStateData | null> {
    if (!this.isConfigured()) {
      throw new ProductionRuntimeError(
        "PRODUCTION_NOT_CONFIGURED",
        "PRODUCTION_NOT_CONFIGURED: SUPABASE_URL chưa được thiết lập."
      );
    }
    if (!this.getAccessToken()) {
      throw new ProductionRuntimeError(
        "AUTH_REQUIRED",
        "AUTH_REQUIRED: Vui lòng xác thực Supabase Auth trước khi tải dữ liệu."
      );
    }
    const client = new ProductionApiClient("", this.getAccessToken);
    // Verifies live session & org membership against server (never returns demo seed)
    await client.listResource("organizations", { page: 1, pageSize: 1 });
    return null;
  }

  async save(_state: AppStateData): Promise<boolean> {
    if (!this.isConfigured()) {
      throw new ProductionRuntimeError(
        "PRODUCTION_NOT_CONFIGURED",
        "PRODUCTION_NOT_CONFIGURED: Không thể lưu vào database production."
      );
    }
    throw new ProductionRuntimeError(
      "API_ERROR",
      "Chế độ Production ghi từng nghiệp vụ trực tiếp qua /api/v1/resource và Transaction Engine V4 (không ghi đè blob JSON toàn hệ thống)."
    );
  }
}

export function isProductionAuthEnforced(envMode?: string): boolean {
  const mode = resolveClientRuntimeEnv(envMode);
  return mode === "PRODUCTION" || mode === "STAGING";
}
