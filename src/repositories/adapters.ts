import type { AppStateData, WebhookDeliveryLog } from "@/src/types/domain";
import { IndexedDBRepository } from "./indexeddb/IndexedDBRepository";

/**
 * V2.0 Phase 7.1 — Production Adapter Interfaces & Safe Local Demo Implementations.
 * Zero external API calls are executed without explicit configuration.
 */

export interface CloudRepositoryInterface {
  readonly mode: "local_indexeddb" | "cloud_sql" | "supabase";
  isConfigured(): boolean;
  load(): Promise<AppStateData | null>;
  save(state: AppStateData, expectedRevision?: number): Promise<{ ok: boolean; revision: number; error?: string }>;
}

export class LocalIndexedDBAdapter implements CloudRepositoryInterface {
  readonly mode = "local_indexeddb" as const;
  isConfigured(): boolean {
    return IndexedDBRepository.isAvailable();
  }
  async load(): Promise<AppStateData | null> {
    return IndexedDBRepository.loadState();
  }
  async save(state: AppStateData, expectedRevision?: number) {
    return IndexedDBRepository.saveStateWithRevision(state, expectedRevision);
  }
}

export interface AdapterDescriptor {
  id: string;
  name: string;
  kind:
    | "DATABASE"
    | "AUTH"
    | "STORAGE"
    | "NOTIFICATION"
    | "PAYMENT"
    | "AI"
    | "MAPS"
    | "IOT"
    | "ESIGN"
    | "OCR";
  mode: "LOCAL_DEMO" | "NOT_CONFIGURED" | "CONFIGURED";
  envKeys: string[];
  description: string;
}

export const INTEGRATION_ADAPTER_CATALOG: AdapterDescriptor[] = [
  {
    id: "db-local",
    name: "LocalIndexedDBAdapter",
    kind: "DATABASE",
    mode: "LOCAL_DEMO",
    envKeys: [],
    description: "Cơ sở dữ liệu cục bộ trên trình duyệt, hỗ trợ revision chống xung đột đa tab.",
  },
  {
    id: "db-cloud",
    name: "CloudRepositoryInterface (PostgreSQL / Supabase)",
    kind: "DATABASE",
    mode: "NOT_CONFIGURED",
    envKeys: ["DATABASE_URL", "SUPABASE_URL"],
    description: "Sẵn sàng schema SQL tại database/schema.sql. Chưa kết nối môi trường cloud.",
  },
  {
    id: "auth-adapter",
    name: "AuthenticationAdapter (Email / OAuth / MFA)",
    kind: "AUTH",
    mode: "LOCAL_DEMO",
    envKeys: ["AUTH_PROVIDER", "GOOGLE_CLIENT_ID"],
    description: "Chế độ Demo Account Switcher đang bật. Production bắt buộc tắt chuyển đổi danh tính.",
  },
  {
    id: "storage-adapter",
    name: "StorageAdapter (File & Ảnh hồ sơ)",
    kind: "STORAGE",
    mode: "NOT_CONFIGURED",
    envKeys: ["S3_BUCKET", "GCS_BUCKET"],
    description: "Lưu tham chiếu cục bộ trong demo; chưa upload lên kho đối tượng bên ngoài.",
  },
  {
    id: "notify-adapter",
    name: "NotificationAdapter (In-app / Email / SMS / Zalo)",
    kind: "NOTIFICATION",
    mode: "LOCAL_DEMO",
    envKeys: ["SMTP_HOST", "SMS_API_KEY", "ZALO_OA_TOKEN"],
    description: "Mặc định chỉ tạo thông báo In-app nội bộ; không gửi SMS/Email/Zalo thật.",
  },
  {
    id: "payment-adapter",
    name: "PaymentAdapter (SIMULATION)",
    kind: "PAYMENT",
    mode: "LOCAL_DEMO",
    envKeys: ["PAYMENT_GATEWAY_KEY", "WEBHOOK_SECRET"],
    description: "Mặc định chế độ mô phỏng SIMULATION — tuyệt đối không phát sinh giao dịch tiền thật.",
  },
  {
    id: "ai-adapter",
    name: "AIAdapter (Local Rule-Based / Gemini Backend)",
    kind: "AI",
    mode: "LOCAL_DEMO",
    envKeys: ["GEMINI_API_KEY"],
    description: "Hoạt động đầy đủ bằng rule-based fallback khi không có API key.",
  },
  {
    id: "map-adapter",
    name: "MapAdapter",
    kind: "MAPS",
    mode: "LOCAL_DEMO",
    envKeys: ["GOOGLE_MAPS_API_KEY"],
    description: "Bản đồ SVG nội bộ / tọa độ tham khảo khi chưa cấu hình provider bên ngoài.",
  },
  {
    id: "iot-adapter",
    name: "IoTAdapter (Smart Lock / Meter / Gateway)",
    kind: "IOT",
    mode: "LOCAL_DEMO",
    envKeys: ["IOT_BROKER_URL", "IOT_DEVICE_TOKEN"],
    description: "Device Registry mô phỏng; tuyệt đối không điều khiển khóa thật hay khóa cửa vì nợ.",
  },
  {
    id: "esign-adapter",
    name: "E-Signature Adapter",
    kind: "ESIGN",
    mode: "NOT_CONFIGURED",
    envKeys: ["ESIGN_PROVIDER_KEY"],
    description: "Xác nhận biên bản/hợp đồng demo nội bộ được phân biệt rõ với chữ ký điện tử pháp lý.",
  },
  {
    id: "ocr-adapter",
    name: "Meter OCR Adapter",
    kind: "OCR",
    mode: "NOT_CONFIGURED",
    envKeys: ["OCR_ENDPOINT"],
    description: "Cho phép nhập chỉ số đồng hồ thủ công đầy đủ khi chưa bật OCR.",
  },
];

/**
 * Safe webhook dispatcher — NEVER sends outbound HTTP calls unless explicitly configured.
 */
export function recordWebhookDryRun(input: {
  organizationId: string;
  eventType: string;
  targetUrl?: string;
  idempotencyKey: string;
}): WebhookDeliveryLog {
  const configured = Boolean(input.targetUrl && input.targetUrl.trim().startsWith("https://"));
  return {
    id: `wh-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    organizationId: input.organizationId,
    eventType: input.eventType,
    targetUrl: input.targetUrl || "(chưa cấu hình)",
    idempotencyKey: input.idempotencyKey,
    attempt: 1,
    status: configured ? "LOCAL_DRY_RUN" : "SKIPPED_NOT_CONFIGURED",
    message: configured
      ? "Demo mode: đã ghi nhận dry-run webhook nội bộ (không gửi dữ liệu ra ngoài)."
      : "Chưa cấu hình endpoint webhook hợp lệ — bỏ qua gửi.",
    createdAt: new Date().toISOString(),
  };
}

/**
 * Validates & previews JSON backup/import before committing any state change.
 */
export function previewImportJson(
  jsonText: string,
  existingRoomCodes: Set<string>
): {
  ok: boolean;
  error?: string;
  summary?: {
    organizations: number;
    properties: number;
    rooms: number;
    duplicateRoomCodes: string[];
    warnings: string[];
  };
  parsed?: AppStateData;
} {
  try {
    const parsed = JSON.parse(jsonText) as Partial<AppStateData>;
    if (!parsed || typeof parsed !== "object") {
      return { ok: false, error: "File import không đúng định dạng JSON object." };
    }
    const warnings: string[] = [];
    if (!Array.isArray(parsed.organizations)) warnings.push("Thiếu mảng organizations.");
    if (!Array.isArray(parsed.rooms)) warnings.push("Thiếu mảng rooms.");
    if (!Array.isArray(parsed.listings)) warnings.push("Thiếu mảng listings.");

    const duplicateRoomCodes = (parsed.rooms || [])
      .map((r) => r.code)
      .filter((code) => Boolean(code && existingRoomCodes.has(code)));

    return {
      ok: warnings.length === 0,
      error: warnings.length > 0 ? warnings.join(" ") : undefined,
      summary: {
        organizations: parsed.organizations?.length || 0,
        properties: parsed.properties?.length || 0,
        rooms: parsed.rooms?.length || 0,
        duplicateRoomCodes,
        warnings,
      },
      parsed: warnings.length === 0 ? (parsed as AppStateData) : undefined,
    };
  } catch {
    return { ok: false, error: "Không thể giải mã nội dung JSON — tệp bị lỗi cú pháp." };
  }
}
