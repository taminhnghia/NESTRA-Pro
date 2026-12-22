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
