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
      | "CONFLICT"
      | "FORBIDDEN"
      | "API_ERROR",
    message: string,
    public readonly status?: number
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

export interface RequestOptions {
  orgId?: string;
  signal?: AbortSignal;
}

export interface ProductionPortfolioSnapshot {
  loadedAt: string;
  organizations: Record<string, unknown>[];
  properties: Record<string, unknown>[];
  buildings: Record<string, unknown>[];
  rooms: Record<string, unknown>[];
  listings: Record<string, unknown>[];
  tenants: Record<string, unknown>[];
  contracts: Record<string, unknown>[];
  invoices: Record<string, unknown>[];
  payments: Record<string, unknown>[];
  maintenanceTickets: Record<string, unknown>[];
}

function mapStatusToErrorCode(status: number): ProductionRuntimeError["code"] {
  if (status === 401) return "AUTH_REQUIRED";
  if (status === 403) return "FORBIDDEN";
  if (status === 409) return "CONFLICT";
  if (status === 503) return "BACKEND_UNAVAILABLE";
  return "API_ERROR";
}

/**
 * Authenticated HTTP client talking to Cloud Core V2.1 (`/api/v1/*`).
 * Supports full CRUD (GET list / GET by id / POST / PATCH w/ expectedRevision / DELETE archive),
 * unified transactional commands (`/api/v1/commands`), PayOS intents, BI, SaaS, and AbortSignal.
 * Never falls back to IndexedDB demo data.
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
        "Vui lòng đăng nhập Supabase Auth để truy cập dữ liệu backend.",
        401
      );
    }
    return {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(orgId ? { "X-Organization-Id": orgId } : {}),
    };
  }

  private resolveUrl(pathWithQuery: string): string {
    const origin =
      typeof window !== "undefined" && window.location?.origin
        ? window.location.origin
        : "http://127.0.0.1:3000";
    return new URL(`${this.baseUrl}${pathWithQuery}`, origin).toString();
  }

  private async requestJson<T>(
    url: string,
    init: RequestInit,
    opts?: RequestOptions
  ): Promise<T> {
    const res = await this.fetchImpl(url, {
      ...init,
      headers: {
        ...this.buildHeaders(opts?.orgId),
        ...(init.headers || {}),
      },
      signal: opts?.signal,
    });
    const json = (await res.json()) as {
      success: boolean;
      data: T | null;
      error: { code: string; message: string } | null;
    };
    if (!res.ok || !json.success || json.data === null || json.data === undefined) {
      throw new ProductionRuntimeError(
        mapStatusToErrorCode(res.status),
        json.error?.message || `Backend error HTTP ${res.status}`,
        res.status
      );
    }
    return json.data;
  }

  async fetchAuthSession<T = Record<string, unknown>>(opts?: RequestOptions): Promise<T> {
    return this.requestJson<T>(this.resolveUrl("/api/v1/auth"), { method: "GET" }, opts);
  }

  async onboardOrganization<T = Record<string, unknown>>(
    input: { name: string; orgType: string; city: string; fullName?: string },
    opts?: RequestOptions
  ): Promise<T> {
    return this.requestJson<T>(
      this.resolveUrl("/api/v1/auth"),
      { method: "POST", body: JSON.stringify(input) },
      opts
    );
  }

  async fetchPaymentHistory<T = { payments: Record<string, unknown>[]; intents: Record<string, unknown>[] }>(
    invoiceId?: string,
    opts?: RequestOptions
  ): Promise<T> {
    return this.executeCommand<T>(
      "PAYMENT_HISTORY",
      invoiceId ? { invoiceId } : {},
      `ph-${Date.now()}`,
      opts
    );
  }

  async listResource<T>(
    resource: string,
    opts?: { page?: number; pageSize?: number; search?: string; sortBy?: string; sortDir?: "asc" | "desc" } & RequestOptions
  ): Promise<ApiListResponse<T>> {
    const url = new URL(this.resolveUrl("/api/v1/resource"));
    url.searchParams.set("resource", resource);
    if (opts?.page) url.searchParams.set("page", String(opts.page));
    if (opts?.pageSize) url.searchParams.set("pageSize", String(opts.pageSize));
    if (opts?.search) url.searchParams.set("search", opts.search);
    if (opts?.sortBy) url.searchParams.set("sortBy", opts.sortBy);
    if (opts?.sortDir) url.searchParams.set("sortDir", opts.sortDir);
    return this.requestJson<ApiListResponse<T>>(url.toString(), { method: "GET" }, opts);
  }

  async getResource<T>(resource: string, id: string, opts?: RequestOptions): Promise<T> {
    const url = new URL(this.resolveUrl("/api/v1/resource"));
    url.searchParams.set("resource", resource);
    url.searchParams.set("id", id);
    return this.requestJson<T>(url.toString(), { method: "GET" }, opts);
  }

  async createResource<T>(
    resource: string,
    payload: Record<string, unknown>,
    opts?: RequestOptions
  ): Promise<T> {
    const url = new URL(this.resolveUrl("/api/v1/resource"));
    url.searchParams.set("resource", resource);
    return this.requestJson<T>(
      url.toString(),
      { method: "POST", body: JSON.stringify(payload) },
      opts
    );
  }

  async updateResource<T>(
    resource: string,
    id: string,
    payload: Record<string, unknown> & { expectedRevision?: number },
    opts?: RequestOptions
  ): Promise<T> {
    const url = new URL(this.resolveUrl("/api/v1/resource"));
    url.searchParams.set("resource", resource);
    url.searchParams.set("id", id);
    return this.requestJson<T>(
      url.toString(),
      { method: "PATCH", body: JSON.stringify(payload) },
      opts
    );
  }

  async deleteResource<T = { id: string; archived: boolean }>(
    resource: string,
    id: string,
    opts?: RequestOptions
  ): Promise<T> {
    const url = new URL(this.resolveUrl("/api/v1/resource"));
    url.searchParams.set("resource", resource);
    url.searchParams.set("id", id);
    return this.requestJson<T>(url.toString(), { method: "DELETE" }, opts);
  }

  async executeCommand<T = Record<string, unknown>>(
    command: string,
    payload: Record<string, unknown>,
    idempotencyKey: string,
    opts?: RequestOptions
  ): Promise<T> {
    return this.requestJson<T>(
      this.resolveUrl("/api/v1/commands"),
      {
        method: "POST",
        body: JSON.stringify({ command, payload, idempotencyKey }),
      },
      opts
    );
  }

  async createPaymentIntent<T = Record<string, unknown>>(
    invoiceId: string,
    idempotencyKey: string,
    opts?: RequestOptions
  ): Promise<T> {
    return this.requestJson<T>(
      this.resolveUrl("/api/v1/payments/intents"),
      {
        method: "POST",
        body: JSON.stringify({ invoiceId, idempotencyKey }),
      },
      opts
    );
  }

  async fetchBIReport<T = Record<string, unknown>>(
    period?: string,
    opts?: RequestOptions
  ): Promise<T> {
    const url = new URL(this.resolveUrl("/api/v1/bi"));
    if (period) url.searchParams.set("period", period);
    return this.requestJson<T>(url.toString(), { method: "GET" }, opts);
  }

  async fetchSaaSStatus<T = Record<string, unknown>>(opts?: RequestOptions): Promise<T> {
    return this.requestJson<T>(this.resolveUrl("/api/v1/saas"), { method: "GET" }, opts);
  }
}

/**
 * Production repository adapter backed by Cloud Core V2.1 authenticated APIs.
 * NEVER falls back to IndexedDB or demo seed data when backend/auth is unavailable.
 */
export class SupabaseProductionAdapter implements DataRepository {
  readonly mode = "production" as const;
  private readonly api: ProductionApiClient;

  constructor(
    private readonly supabaseUrl?: string,
    private readonly getAccessToken: () => string | null = () => null,
    baseUrl = "",
    fetchImpl?: typeof fetch
  ) {
    this.api = new ProductionApiClient(baseUrl, getAccessToken, fetchImpl);
  }

  isConfigured(): boolean {
    return Boolean(this.supabaseUrl && this.supabaseUrl.trim().startsWith("https://"));
  }

  /**
   * Loads a typed, real PostgreSQL-backed portfolio snapshot for the authenticated org.
   * Never returns null placeholders or demo seed data.
   */
  async loadPortfolio(opts?: RequestOptions): Promise<ProductionPortfolioSnapshot> {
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
    const pageOpts = { page: 1, pageSize: 100, orgId: opts?.orgId, signal: opts?.signal };
    const [
      organizations,
      properties,
      buildings,
      rooms,
      listings,
      tenants,
      contracts,
      invoices,
      payments,
      maintenanceTickets,
    ] = await Promise.all([
      this.api.listResource<Record<string, unknown>>("organizations", pageOpts),
      this.api.listResource<Record<string, unknown>>("properties", pageOpts),
      this.api.listResource<Record<string, unknown>>("buildings", pageOpts),
      this.api.listResource<Record<string, unknown>>("rooms", pageOpts),
      this.api.listResource<Record<string, unknown>>("listings", pageOpts),
      this.api.listResource<Record<string, unknown>>("tenants", pageOpts),
      this.api.listResource<Record<string, unknown>>("contracts", pageOpts),
      this.api.listResource<Record<string, unknown>>("invoices", pageOpts),
      this.api.listResource<Record<string, unknown>>("payments", pageOpts),
      this.api.listResource<Record<string, unknown>>("maintenance_tickets", pageOpts),
    ]);

    return {
      loadedAt: new Date().toISOString(),
      organizations: organizations.items,
      properties: properties.items,
      buildings: buildings.items,
      rooms: rooms.items,
      listings: listings.items,
      tenants: tenants.items,
      contracts: contracts.items,
      invoices: invoices.items,
      payments: payments.items,
      maintenanceTickets: maintenanceTickets.items,
    };
  }

  async load(): Promise<AppStateData | null> {
    await this.loadPortfolio();
    throw new ProductionRuntimeError(
      "API_ERROR",
      "Chế độ Production sử dụng loadPortfolio() theo từng resource PostgreSQL, không nạp blob AppStateData cục bộ."
    );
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
      "Chế độ Production ghi từng nghiệp vụ trực tiếp qua /api/v1/resource và /api/v1/commands (không ghi đè blob JSON toàn hệ thống)."
    );
  }

  get client(): ProductionApiClient {
    return this.api;
  }
}

export function isProductionAuthEnforced(envMode?: string): boolean {
  const mode = resolveClientRuntimeEnv(envMode);
  return mode === "PRODUCTION" || mode === "STAGING";
}
