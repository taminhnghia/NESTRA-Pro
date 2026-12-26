/**
 * NESTRA PRO — Production Adapter Interfaces & Safe Local Mock Implementations (MEGA RELEASE 04).
 * Zero external network calls, zero paid services, zero API keys in client bundle.
 * Ready to swap with real backend/cloud adapters once commercial deployment is approved.
 */

export type AdapterMode = "LOCAL_MOCK" | "NOT_CONFIGURED";

export interface DatabaseAdapter {
  mode: AdapterMode;
  healthCheck(): Promise<{ ok: boolean; latencyMs: number; engine: string }>;
  saveSnapshot(key: string, payload: unknown, expectedRevision?: number): Promise<{ ok: boolean; revision?: number; error?: string }>;
}

export interface ServerAuthAdapter {
  mode: AdapterMode;
  verifySession(token: string): Promise<{ ok: boolean; userId?: string; role?: string; organizationId?: string }>;
}

export interface TenantIsolationAdapter {
  mode: AdapterMode;
  assertOrgScope(actorOrgId: string, resourceOrgId: string): { ok: boolean; error?: string };
}

export interface ObjectStorageAdapter {
  mode: AdapterMode;
  upload(path: string, contentType: string): Promise<{ ok: boolean; url?: string; error?: string }>;
}

export interface PaymentGatewayAdapter {
  mode: AdapterMode;
  createPaymentIntent(input: { amount: number; currency: "VND"; idempotencyKey: string }): Promise<{ ok: boolean; simulated: true; intentId?: string; error?: string }>;
}

export interface MessagingAdapter {
  mode: AdapterMode;
  send(channel: "EMAIL" | "SMS" | "ZALO_OA", to: string, subject: string): Promise<{ ok: boolean; simulated: true; error?: string }>;
}

export interface SmartLockAdapter {
  mode: AdapterMode;
  createTemporaryPin(deviceId: string, validUntilIso: string): Promise<{ ok: boolean; simulated: true; error?: string }>;
}

export interface CameraGatewayAdapter {
  mode: AdapterMode;
  getStreamUrl(cameraId: string, zone: string): Promise<{ ok: boolean; url?: string; error?: string }>;
}

export interface EInvoiceAdapter {
  mode: AdapterMode;
  issueDraft(invoiceId: string): Promise<{ ok: boolean; simulated: true; error?: string }>;
}

export interface MonitoringAdapter {
  mode: AdapterMode;
  reportError(errorName: string, context: Record<string, string>): void;
}

export interface BackgroundSchedulerAdapter {
  mode: AdapterMode;
  registerJob(name: string, cron: string): { ok: boolean; simulated: true };
}

export interface AIProviderAdapter {
  mode: AdapterMode;
  summarize(prompt: string): Promise<{ ok: boolean; provider: "LOCAL_RULE" | "GEMINI_PROXY"; text: string }>;
}

export interface NestraConnectApiAdapter {
  mode: AdapterMode;
  pushEvent(eventType: string, idempotencyKey: string): Promise<{ ok: boolean; simulated: true }>;
}

export interface ProductionAdapterRegistry {
  database: DatabaseAdapter;
  auth: ServerAuthAdapter;
  tenantIsolation: TenantIsolationAdapter;
  objectStorage: ObjectStorageAdapter;
  paymentGateway: PaymentGatewayAdapter;
  messaging: MessagingAdapter;
  smartLock: SmartLockAdapter;
  cameraGateway: CameraGatewayAdapter;
  eInvoice: EInvoiceAdapter;
  monitoring: MonitoringAdapter;
  scheduler: BackgroundSchedulerAdapter;
  aiProvider: AIProviderAdapter;
  connectApi: NestraConnectApiAdapter;
}

export function createDemoMockAdapters(): ProductionAdapterRegistry {
  return {
    database: {
      mode: "LOCAL_MOCK",
      async healthCheck() {
        return { ok: true, latencyMs: 1, engine: "IndexedDB (local)" };
      },
      async saveSnapshot() {
        return { ok: false, error: "Chế độ Demo sử dụng IndexedDBRepository trực tiếp — chưa cấu hình PostgreSQL/Supabase." };
      },
    },
    auth: {
      mode: "LOCAL_MOCK",
      async verifySession() {
        return { ok: false };
      },
    },
    tenantIsolation: {
      mode: "LOCAL_MOCK",
      assertOrgScope(actorOrgId, resourceOrgId) {
        if (!actorOrgId || actorOrgId !== resourceOrgId) {
          return { ok: false, error: "Từ chối truy cập chéo tổ chức (Tenant Isolation)." };
        }
        return { ok: true };
      },
    },
    objectStorage: {
      mode: "NOT_CONFIGURED",
      async upload() {
        return { ok: false, error: "Object Storage chưa được kích hoạt trong Functional Demo." };
      },
    },
    paymentGateway: {
      mode: "NOT_CONFIGURED",
      async createPaymentIntent() {
        return { ok: false, simulated: true, error: "Cổng thanh toán thật chưa kích hoạt — chỉ dùng xác nhận Demo." };
      },
    },
    messaging: {
      mode: "NOT_CONFIGURED",
      async send() {
        return { ok: false, simulated: true, error: "Email/SMS/Zalo OA thật bị khóa trong chế độ Demo." };
      },
    },
    smartLock: {
      mode: "NOT_CONFIGURED",
      async createTemporaryPin() {
        return { ok: false, simulated: true, error: "Khóa thông minh thật chưa được ghép nối." };
      },
    },
    cameraGateway: {
      mode: "NOT_CONFIGURED",
      async getStreamUrl(_cameraId, zone) {
        const lower = zone.toLowerCase();
        if (lower.includes("bedroom") || lower.includes("ngủ")) {
          return { ok: false, error: "Bị cấm theo chính sách riêng tư: không hỗ trợ camera trong phòng ngủ." };
        }
        return { ok: false, error: "Camera RTSP gateway chưa cấu hình trong Demo." };
      },
    },
    eInvoice: {
      mode: "NOT_CONFIGURED",
      async issueDraft() {
        return { ok: false, simulated: true, error: "Hóa đơn điện tử (e-Invoice) chưa kích hoạt." };
      },
    },
    monitoring: {
      mode: "LOCAL_MOCK",
      reportError() {
        // Silent local mock — no telemetry transmitted externally
      },
    },
    scheduler: {
      mode: "LOCAL_MOCK",
      registerJob() {
        return { ok: true, simulated: true };
      },
    },
    aiProvider: {
      mode: "LOCAL_MOCK",
      async summarize(prompt) {
        return {
          ok: true,
          provider: "LOCAL_RULE",
          text: `[LocalRuleProvider] Đã tiếp nhận phân tích cục bộ (${prompt.slice(0, 40)}...) — không cần API key.`,
        };
      },
    },
    connectApi: {
      mode: "LOCAL_MOCK",
      async pushEvent() {
        return { ok: true, simulated: true };
      },
    },
  };
}

// =========================================================================
// SMP 11 — PayOS Server-Side Contract & Production Fail-Closed Guards
// =========================================================================

export interface PayOSWebhookPayload {
  orderCode: number | string;
  amount: number;
  reference: string;
  signature: string;
  timestampIso?: string;
}

export interface PayOSValidationResult {
  ok: boolean;
  code:
    | "VALID"
    | "INVALID_AMOUNT"
    | "AMOUNT_MISMATCH"
    | "INVALID_REFERENCE"
    | "MISSING_SIGNATURE"
    | "DUPLICATE_REFERENCE"
    | "PRODUCTION_NOT_CONFIGURED";
  message: string;
}

export function buildPayOSIdempotencyKey(organizationId: string, orderCode: string | number, reference: string): string {
  return `payos:${organizationId.trim()}:${String(orderCode).trim()}:${reference.trim()}`;
}

export function validatePayOSOrderAmount(expectedVnd: number, actualVnd: number): boolean {
  if (!Number.isFinite(expectedVnd) || !Number.isFinite(actualVnd)) return false;
  if (expectedVnd <= 0 || actualVnd <= 0) return false;
  return Math.round(expectedVnd) === Math.round(actualVnd);
}

/**
 * Pure server-side contract validator for PayOS webhooks.
 * Production must ALSO verify HMAC-SHA256 signature on the backend using PAYOS_CHECKSUM_KEY.
 * Browser redirect URLs MUST NEVER be trusted as proof of payment.
 */
export function verifyPayOSWebhookContract(input: {
  payload: PayOSWebhookPayload;
  expectedAmountVnd: number;
  seenReferences: Set<string>;
  hasServerChecksumKey: boolean;
  isProductionStrict: boolean;
}): PayOSValidationResult {
  if (input.isProductionStrict && !input.hasServerChecksumKey) {
    return {
      ok: false,
      code: "PRODUCTION_NOT_CONFIGURED",
      message: "PAYOS_CHECKSUM_KEY chưa được cấu hình — fail closed ở chế độ production.",
    };
  }
  const ref = String(input.payload.reference || "").trim();
  if (!ref || ref.length < 4) {
    return {
      ok: false,
      code: "INVALID_REFERENCE",
      message: "Thiếu mã tham chiếu giao dịch PayOS hợp lệ.",
    };
  }
  if (input.seenReferences.has(ref)) {
    return {
      ok: false,
      code: "DUPLICATE_REFERENCE",
      message: `Giao dịch ${ref} đã được xử lý trước đó (idempotent skip).`,
    };
  }
  if (!Number.isFinite(input.payload.amount) || input.payload.amount <= 0) {
    return {
      ok: false,
      code: "INVALID_AMOUNT",
      message: "Số tiền thanh toán không hợp lệ.",
    };
  }
  if (!validatePayOSOrderAmount(input.expectedAmountVnd, input.payload.amount)) {
    return {
      ok: false,
      code: "AMOUNT_MISMATCH",
      message: "Số tiền webhook không khớp giá trị hóa đơn cần thu.",
    };
  }
  if (!String(input.payload.signature || "").trim()) {
    return {
      ok: false,
      code: "MISSING_SIGNATURE",
      message: "Thiếu chữ ký xác thực webhook (HMAC).",
    };
  }
  return {
    ok: true,
    code: "VALID",
    message: "Hợp đồng webhook PayOS hợp lệ (chờ đối soát chữ ký HMAC phía server).",
  };
}

/**
 * Ensures production strict mode NEVER silently falls back to IndexedDB demo data or demo auth switching.
 */
export function assertProductionFailClosed(options: {
  appMode: string;
  allowDemoSwitch: boolean;
  hasDatabaseConfig: boolean;
  hasServerAuth: boolean;
}): { ok: boolean; error?: string } {
  const strictProd = options.appMode === "production" || options.appMode === "production_strict";
  if (!strictProd) return { ok: true };
  if (options.allowDemoSwitch) {
    return {
      ok: false,
      error: "Bị chặn: Không được phép bật chuyển tài khoản Demo trong môi trường Production.",
    };
  }
  if (!options.hasDatabaseConfig || !options.hasServerAuth) {
    return {
      ok: false,
      error: "Bị chặn: Thiếu cấu hình Database/Server Auth bắt buộc cho chế độ Production.",
    };
  }
  return { ok: true };
}

