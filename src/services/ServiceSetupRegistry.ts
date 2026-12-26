/**
 * NESTRA PRO V2.1 (SMP 11 — Phase 17)
 * One-Time Service Setup Center Registry.
 *
 * SECURITY CONTRACT:
 * - Lists required environment variable NAMES only (NEVER secret values).
 * - NEVER writes secrets to localStorage, sessionStorage, or IndexedDB.
 * - Uses honest statuses reflecting verified Functional Demo vs Production readiness.
 */

export type ServiceSetupStatus =
  | "NOT_CONFIGURED"
  | "DEMO_ONLY"
  | "SANDBOX_READY"
  | "CONNECTED"
  | "ERROR"
  | "LIVE_VERIFIED";

export interface ServiceSetupEntry {
  id: string;
  nameVi: string;
  nameEn: string;
  category: string;
  purposeVi: string;
  purposeEn: string;
  requiredEnvVars: string[];
  environmentScope: "server" | "client" | "hybrid";
  defaultDemoStatus: ServiceSetupStatus;
  healthKey?: string;
  setupGuideVi: string;
  setupGuideEn: string;
  lastCheckedAt?: string;
  errorNote?: string;
}

export const SERVICE_SETUP_CATALOG: readonly ServiceSetupEntry[] = [
  {
    id: "supabase",
    nameVi: "Supabase / PostgreSQL & Auth",
    nameEn: "Supabase / PostgreSQL & Auth",
    category: "Core Data & Auth",
    purposeVi: "Cơ sở dữ liệu thương mại, RLS cô lập đa tổ chức và xác thực phía máy chủ.",
    purposeEn: "Production relational database, multi-tenant RLS, and server-side authentication.",
    requiredEnvVars: ["SUPABASE_URL", "SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY", "DATABASE_URL"],
    environmentScope: "hybrid",
    defaultDemoStatus: "DEMO_ONLY",
    healthKey: "database",
    setupGuideVi: "Tạo dự án Supabase, chạy database/schema.sql và khai báo biến môi trường server-side.",
    setupGuideEn: "Create a Supabase project, run database/schema.sql, and set server-side env vars.",
  },
  {
    id: "payos",
    nameVi: "Cổng thanh toán PayOS",
    nameEn: "PayOS Payment Gateway",
    category: "Payments",
    purposeVi: "Tạo mã VietQR, xác minh chữ ký webhook HMAC, đối soát và chống ghi nhận trùng.",
    purposeEn: "VietQR payment creation, HMAC webhook verification, reconciliation, and idempotency.",
    requiredEnvVars: ["PAYOS_CLIENT_ID", "PAYOS_API_KEY", "PAYOS_CHECKSUM_KEY"],
    environmentScope: "server",
    defaultDemoStatus: "DEMO_ONLY",
    healthKey: "payments",
    setupGuideVi: "Cấu hình khóa PayOS trên Vercel Environment Variables (không gắn tiền tố VITE_).",
    setupGuideEn: "Set PayOS keys as server-only Vercel env vars (never prefix with VITE_).",
  },
  {
    id: "email",
    nameVi: "Email SMTP / Email API",
    nameEn: "Email SMTP / Email API",
    category: "Messaging",
    purposeVi: "Gửi hóa đơn, hợp đồng, xác minh email và thông báo nhắc hạn.",
    purposeEn: "Send invoices, contracts, email verification, and payment reminders.",
    requiredEnvVars: ["EMAIL_PROVIDER_API_KEY", "EMAIL_FROM_ADDRESS"],
    environmentScope: "server",
    defaultDemoStatus: "NOT_CONFIGURED",
    healthKey: "email",
    setupGuideVi: "Khai báo API key dịch vụ email và địa chỉ người gửi đã xác thực tên miền.",
    setupGuideEn: "Configure email API key and domain-verified sender address.",
  },
  {
    id: "storage",
    nameVi: "Object Storage (Ảnh / Hợp đồng)",
    nameEn: "Object Storage (Media / Contracts)",
    category: "Storage",
    purposeVi: "Lưu trữ ảnh phòng, video ngắn và tài liệu hợp đồng có kiểm soát quyền.",
    purposeEn: "Store listing photos, short videos, and access-controlled contract documents.",
    requiredEnvVars: [
      "OBJECT_STORAGE_ENDPOINT",
      "OBJECT_STORAGE_BUCKET",
      "OBJECT_STORAGE_ACCESS_KEY",
      "OBJECT_STORAGE_SECRET_KEY",
    ],
    environmentScope: "server",
    defaultDemoStatus: "NOT_CONFIGURED",
    setupGuideVi: "Thiết lập bucket riêng tư cho hợp đồng và bucket công khai có giới hạn cho ảnh tin đăng.",
    setupGuideEn: "Create a private bucket for contracts and a public CDN bucket for listing media.",
  },
  {
    id: "gemini",
    nameVi: "NESTRA AI (Gemini Interactions API)",
    nameEn: "NESTRA AI (Gemini Interactions API)",
    category: "AI Intelligence",
    purposeVi: "Phân tích nhu cầu tìm phòng và hỗ trợ chủ nhà từ số liệu thật.",
    purposeEn: "Structured room search parsing and host insights grounded on real metrics.",
    requiredEnvVars: ["GEMINI_API_KEY"],
    environmentScope: "server",
    defaultDemoStatus: "DEMO_ONLY",
    healthKey: "geminiAI",
    setupGuideVi: "Thiết lập GEMINI_API_KEY phía server; khi chưa có, app tự dùng rule-based fallback.",
    setupGuideEn: "Set server-side GEMINI_API_KEY; falls back cleanly to local deterministic rules.",
  },
  {
    id: "map-tiles",
    nameVi: "Nhà cung cấp bản đồ nền (Tile Map)",
    nameEn: "Map Tile Provider",
    category: "GEO & Maps",
    purposeVi: "Hiển thị bản đồ đường phố tương tác với Smart Map V3.1 và cơ chế failover.",
    purposeEn: "Interactive street maps powered by Smart Map V3.1 with bounded provider failover.",
    requiredEnvVars: ["MAP_TILE_URL"],
    environmentScope: "client",
    defaultDemoStatus: "LIVE_VERIFIED",
    healthKey: "maps",
    setupGuideVi: "Demo dùng OSM/HOT/Esri miễn phí. Thương mại lưu lượng lớn cần provider trả phí/self-host.",
    setupGuideEn: "Demo uses free OSM/HOT/Esri tiles. High-traffic commercial use requires SLA tile hosting.",
  },
  {
    id: "geocoding",
    nameVi: "Geocoding & Reverse Geocoding",
    nameEn: "Geocoding & Reverse Geocoding",
    category: "GEO & Maps",
    purposeVi: "Chuyển đổi địa chỉ ↔ tọa độ chuẩn xác khi thêm tòa nhà mới.",
    purposeEn: "Convert street addresses to verified coordinates and back.",
    requiredEnvVars: ["MAP_GEOCODING_URL", "MAP_PROVIDER_API_KEY"],
    environmentScope: "server",
    defaultDemoStatus: "NOT_CONFIGURED",
    setupGuideVi: "Khai báo endpoint geocoding được phép dùng thương mại và khóa server-side.",
    setupGuideEn: "Configure a commercially licensed geocoding endpoint and server-side key.",
  },
  {
    id: "routing",
    nameVi: "Routing & Distance Matrix",
    nameEn: "Routing & Distance Matrix",
    category: "GEO & Maps",
    purposeVi: "Tính quãng đường và thời gian di chuyển thực tế thay vì đường chim bay.",
    purposeEn: "Real road travel distance and duration instead of straight-line estimates.",
    requiredEnvVars: ["MAP_ROUTING_URL", "MAP_PROVIDER_API_KEY"],
    environmentScope: "server",
    defaultDemoStatus: "NOT_CONFIGURED",
    setupGuideVi: "Chưa cấu hình: hệ thống chỉ hiển thị khoảng cách Haversine (đường chim bay) rõ ràng.",
    setupGuideEn: "Unconfigured: UI explicitly displays straight-line Haversine distance only.",
  },
  {
    id: "n8n",
    nameVi: "Tự động hóa n8n",
    nameEn: "n8n Automation",
    category: "Automation",
    purposeVi: "Nhắc lịch xem phòng, nhắc nợ và cảnh báo hợp đồng sắp hết hạn.",
    purposeEn: "Viewing reminders, invoice alerts, and expiring lease workflows.",
    requiredEnvVars: ["N8N_WEBHOOK_URL"],
    environmentScope: "server",
    defaultDemoStatus: "DEMO_ONLY",
    healthKey: "automation",
    setupGuideVi: "Cấu hình webhook HTTPS có chữ ký xác thực và giới hạn retry.",
    setupGuideEn: "Set an authenticated HTTPS webhook URL with bounded retries.",
  },
  {
    id: "nexo-erp",
    nameVi: "NEXO ERP / Kế toán",
    nameEn: "NEXO ERP / Accounting",
    category: "Ecosystem",
    purposeVi: "Đồng bộ sổ cái, hóa đơn và công nợ AP/AR hai chiều có kiểm soát.",
    purposeEn: "Controlled two-way ledger, invoice, and AP/AR synchronization.",
    requiredEnvVars: ["NEXO_ERP_BASE_URL"],
    environmentScope: "server",
    defaultDemoStatus: "DEMO_ONLY",
    healthKey: "erp",
    setupGuideVi: "Áp dụng outbox pattern và idempotency key trước khi bật đồng bộ thật.",
    setupGuideEn: "Enable outbox pattern and idempotency keys before activating live sync.",
  },
  {
    id: "smart-building",
    nameVi: "Smart Building & IoT Gateway",
    nameEn: "Smart Building & IoT Gateway",
    category: "IoT & Access",
    purposeVi: "Khóa thông minh, công tơ điện nước, kiểm soát bãi xe (không lưu sinh trắc học thô).",
    purposeEn: "Smart locks, utility meters, parking access (zero raw biometrics stored).",
    requiredEnvVars: ["SMART_BUILDING_GATEWAY_URL"],
    environmentScope: "server",
    defaultDemoStatus: "DEMO_ONLY",
    setupGuideVi: "Tuân thủ quy tắc an toàn: tuyệt đối không tự động khóa cửa/cắt điện nước do quá hạn.",
    setupGuideEn: "Safety rule enforced: never auto-lock doors or cut utilities for overdue rent.",
  },
  {
    id: "nestra-connect",
    nameVi: "NESTRA Connect (Marketplace Sync)",
    nameEn: "NESTRA Connect (Marketplace Sync)",
    category: "Ecosystem",
    purposeVi: "Đồng bộ tòa nhà, phòng trống, giá thuê và tọa độ công khai giữa PRO và Marketplace.",
    purposeEn: "Sync buildings, availability, rent, and public coordinates between PRO and Marketplace.",
    requiredEnvVars: ["NESTRA_CONNECT_BASE_URL", "NESTRA_CONNECT_WEBHOOK_SECRET"],
    environmentScope: "server",
    defaultDemoStatus: "DEMO_ONLY",
    setupGuideVi: "Chỉ chia sẻ DTO công khai — không bao giờ xuất hợp đồng, công nợ hoặc PII cư dân.",
    setupGuideEn: "Shares public DTOs only — never exports contracts, debt, or resident PII.",
  },
];

export function resolveServiceSetupStatus(
  entry: ServiceSetupEntry,
  healthServices?: Record<string, string> | null
): ServiceSetupStatus {
  if (!healthServices || !entry.healthKey) {
    return entry.defaultDemoStatus;
  }
  const value = healthServices[entry.healthKey];
  if (value === "connected" || value === "configured") {
    return "CONNECTED";
  }
  if (value === "error") {
    return "ERROR";
  }
  if (value === "not_configured") {
    return "NOT_CONFIGURED";
  }
  return entry.defaultDemoStatus;
}

/**
 * Masks any accidental secret value so credentials are never rendered in UI or logs.
 */
export function sanitizeEnvDisplay(rawValue?: string | null): string {
  if (!rawValue || !rawValue.trim()) return "NOT_SET";
  return "CONFIGURED (REDACTED)";
}
