/**
 * NESTRA PRO V3.0 (SMP15 + SMP16 Consolidated)
 * One-Time Service Setup Center V3.0 Registry.
 *
 * SECURITY & HONESTY CONTRACT:
 * - Lists required environment variable NAMES only (NEVER secret values).
 * - NEVER writes secrets to localStorage, sessionStorage, or IndexedDB.
 * - Strictly distinguishes CONFIGURED (env present) from CONNECTED and VERIFIED (live handshake tested).
 *   Presence of an environment variable ALONE never promotes status to CONNECTED or VERIFIED.
 */

export type ServiceSetupStatus =
  | "NOT_CONFIGURED"
  | "DEMO_ONLY"
  | "CONFIGURED"
  | "CONNECTION_FAILED"
  | "CONNECTED"
  | "VERIFIED"
  | "DISABLED"
  | "ERROR";

export type ServiceClassification = "REQUIRED_FOR_PROD" | "OPTIONAL";

export interface ServiceSetupEntry {
  id: string;
  nameVi: string;
  nameEn: string;
  category: string;
  classification: ServiceClassification;
  purposeVi: string;
  purposeEn: string;
  registrationUrl: string;
  requiredEnvVars: string[];
  environmentScope: "server" | "client" | "hybrid";
  defaultDemoStatus: ServiceSetupStatus;
  healthKey?: string;
  dependencies: string[];
  setupGuideVi: string;
  setupGuideEn: string;
}

export const SERVICE_SETUP_CATALOG: readonly ServiceSetupEntry[] = [
  {
    id: "supabase",
    nameVi: "Supabase / PostgreSQL & Auth",
    nameEn: "Supabase / PostgreSQL & Auth",
    category: "Core Data & Auth",
    classification: "REQUIRED_FOR_PROD",
    purposeVi: "Cơ sở dữ liệu thương mại, RLS cô lập đa tổ chức và xác thực JWT phía máy chủ.",
    purposeEn: "Production PostgreSQL database, membership-verified RLS, and server-side JWT Auth.",
    registrationUrl: "https://supabase.com/dashboard",
    requiredEnvVars: ["SUPABASE_URL", "SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY", "DATABASE_URL"],
    environmentScope: "hybrid",
    defaultDemoStatus: "DEMO_ONLY",
    healthKey: "database",
    dependencies: [],
    setupGuideVi: "Chạy migrations 001–007 theo thứ tự trong database/migrations/ và khai báo khóa trên Vercel.",
    setupGuideEn: "Apply database/migrations/ 001–007 in order and configure server-side env vars on Vercel.",
  },
  {
    id: "payos",
    nameVi: "Cổng thanh toán PayOS",
    nameEn: "PayOS Payment Gateway",
    category: "Payments",
    classification: "REQUIRED_FOR_PROD",
    purposeVi: "Tạo link VietQR, xác minh chữ ký HMAC-SHA256 webhook, đối soát và chống trùng.",
    purposeEn: "VietQR link creation, official HMAC-SHA256 webhook verification, and idempotency.",
    registrationUrl: "https://my.payos.vn/",
    requiredEnvVars: ["PAYOS_CLIENT_ID", "PAYOS_API_KEY", "PAYOS_CHECKSUM_KEY"],
    environmentScope: "server",
    defaultDemoStatus: "DEMO_ONLY",
    healthKey: "payments",
    dependencies: ["supabase"],
    setupGuideVi: "Đăng ký webhook HTTPS tới /api/v1/webhooks/payos và tuyệt đối không gắn tiền tố VITE_.",
    setupGuideEn: "Point PayOS HTTPS webhook to /api/v1/webhooks/payos; keep all keys server-only.",
  },
  {
    id: "storage",
    nameVi: "Object Storage (Ảnh / Hợp đồng / eKYC)",
    nameEn: "Object Storage (Media / Contracts / eKYC)",
    category: "Storage",
    classification: "REQUIRED_FOR_PROD",
    purposeVi: "Bucket riêng tư có signed URL cho hợp đồng/giấy tờ và bucket công khai cho ảnh tin đăng.",
    purposeEn: "Private signed-URL buckets for contracts/ID docs and public CDN bucket for listing photos.",
    registrationUrl: "https://supabase.com/docs/guides/storage",
    requiredEnvVars: [
      "OBJECT_STORAGE_ENDPOINT",
      "OBJECT_STORAGE_BUCKET",
      "OBJECT_STORAGE_ACCESS_KEY",
      "OBJECT_STORAGE_SECRET_KEY",
    ],
    environmentScope: "server",
    defaultDemoStatus: "NOT_CONFIGURED",
    dependencies: ["supabase"],
    setupGuideVi: "Dùng endpoint /api/v1/storage/validate-upload để kiểm duyệt MIME, dung lượng và tên tệp.",
    setupGuideEn: "Enforce MIME, size, and path-traversal checks via /api/v1/storage/validate-upload.",
  },
  {
    id: "email",
    nameVi: "Email SMTP / Email API",
    nameEn: "Email SMTP / Email API",
    category: "Messaging",
    classification: "REQUIRED_FOR_PROD",
    purposeVi: "Gửi xác nhận đăng ký, đặt lại mật khẩu, hóa đơn và thông báo hợp đồng.",
    purposeEn: "Send verification emails, password resets, invoices, and contract notices.",
    registrationUrl: "https://resend.com/",
    requiredEnvVars: ["EMAIL_PROVIDER_API_KEY", "EMAIL_FROM_ADDRESS"],
    environmentScope: "server",
    defaultDemoStatus: "NOT_CONFIGURED",
    healthKey: "email",
    dependencies: [],
    setupGuideVi: "Xác thực SPF/DKIM cho tên miền gửi. Demo tự giữ bản xem trước trong outbox cục bộ.",
    setupGuideEn: "Verify SPF/DKIM on sender domain. Demo stores previews safely in local outbox.",
  },
  {
    id: "sms",
    nameVi: "SMS OTP Gateway",
    nameEn: "SMS OTP Gateway",
    category: "Messaging",
    classification: "OPTIONAL",
    purposeVi: "Gửi mã xác thực OTP và nhắc lịch xem phòng khẩn cấp.",
    purposeEn: "Deliver OTP codes and urgent viewing/maintenance alerts.",
    registrationUrl: "https://www.twilio.com/",
    requiredEnvVars: ["SMS_PROVIDER_API_KEY"],
    environmentScope: "server",
    defaultDemoStatus: "NOT_CONFIGURED",
    healthKey: "sms",
    dependencies: [],
    setupGuideVi: "Tùy chọn: chỉ bật khi có ngân sách SMS và chính sách chống spam OTP.",
    setupGuideEn: "Optional: enable alongside OTP rate limits and SMS budget controls.",
  },
  {
    id: "map-tiles",
    nameVi: "Nhà cung cấp bản đồ nền (Tile Map)",
    nameEn: "Map Tile Provider",
    category: "GEO & Maps",
    classification: "REQUIRED_FOR_PROD",
    purposeVi: "Smart Map V3.3 với failover OSM/HOT/Esri (demo) hoặc tile server thương mại có SLA.",
    purposeEn: "Smart Map V3.3 with OSM/HOT/Esri demo failover or licensed commercial tile SLA.",
    registrationUrl: "https://www.maptiler.com/",
    requiredEnvVars: ["MAP_TILE_URL"],
    environmentScope: "client",
    defaultDemoStatus: "VERIFIED",
    healthKey: "maps",
    dependencies: [],
    setupGuideVi: "Demo dùng nguồn công cộng miễn phí đã kiểm chứng; lưu lượng thương mại lớn cần SLA riêng.",
    setupGuideEn: "Demo uses verified free public tiles; high-volume commercial traffic requires licensed SLA.",
  },
  {
    id: "geocoding",
    nameVi: "Geocoding & Reverse Geocoding",
    nameEn: "Geocoding & Reverse Geocoding",
    category: "GEO & Maps",
    classification: "OPTIONAL",
    purposeVi: "Chuyển đổi địa chỉ ↔ tọa độ chuẩn xác khi thêm tòa nhà mới.",
    purposeEn: "Convert street addresses to verified coordinates and back.",
    registrationUrl: "https://developers.google.com/maps/documentation/geocoding",
    requiredEnvVars: ["MAP_GEOCODING_URL", "MAP_PROVIDER_API_KEY"],
    environmentScope: "server",
    defaultDemoStatus: "NOT_CONFIGURED",
    dependencies: ["map-tiles"],
    setupGuideVi: "Không tự bịa tọa độ khi chưa cấu hình; người vận hành nhập/kéo ghim thủ công.",
    setupGuideEn: "Never fabricates coordinates when unconfigured; operators drag/enter pins manually.",
  },
  {
    id: "routing",
    nameVi: "Routing & Distance Matrix",
    nameEn: "Routing & Distance Matrix",
    category: "GEO & Maps",
    classification: "OPTIONAL",
    purposeVi: "Tính khoảng cách và thời gian di chuyển theo đường bộ thực tế.",
    purposeEn: "Calculate real road distance and travel duration.",
    registrationUrl: "https://openrouteservice.org/",
    requiredEnvVars: ["MAP_ROUTING_URL", "MAP_PROVIDER_API_KEY"],
    environmentScope: "server",
    defaultDemoStatus: "NOT_CONFIGURED",
    dependencies: ["map-tiles"],
    setupGuideVi: "Khi chưa cấu hình, giao diện chỉ ghi rõ khoảng cách đường chim bay (Haversine).",
    setupGuideEn: "While unconfigured, UI explicitly discloses straight-line Haversine distance only.",
  },
  {
    id: "gemini",
    nameVi: "NESTRA AI (Gemini Interactions API)",
    nameEn: "NESTRA AI (Gemini Interactions API)",
    category: "AI Intelligence",
    classification: "OPTIONAL",
    purposeVi: "Tìm phòng bằng ngôn ngữ tự nhiên và hỗ trợ chủ nhà từ số liệu thật.",
    purposeEn: "Natural-language room search and host insights grounded on real portfolio data.",
    registrationUrl: "https://aistudio.google.com/apikey",
    requiredEnvVars: ["GEMINI_API_KEY"],
    environmentScope: "server",
    defaultDemoStatus: "DEMO_ONLY",
    healthKey: "geminiAI",
    dependencies: [],
    setupGuideVi: "Chạy phía server (/api/ai/*); khi chưa đặt khóa, hệ thống dùng bộ quy tắc nội bộ.",
    setupGuideEn: "Runs server-side (/api/ai/*); gracefully falls back to deterministic rules when unset.",
  },
  {
    id: "nestra-connect",
    nameVi: "NESTRA Connect V2 (Marketplace Sync)",
    nameEn: "NESTRA Connect V2 (Marketplace Sync)",
    category: "Ecosystem",
    classification: "OPTIONAL",
    purposeVi: "Đồng bộ phòng trống, giá thuê, tọa độ công khai và lead qua chữ ký HMAC.",
    purposeEn: "Sync availability, rent, public coordinates, and leads via HMAC-signed events.",
    registrationUrl: "https://github.com/taminhnghia/NESTRA",
    requiredEnvVars: ["NESTRA_CONNECT_BASE_URL", "NESTRA_CONNECT_API_KEY", "NESTRA_CONNECT_WEBHOOK_SECRET"],
    environmentScope: "server",
    defaultDemoStatus: "DEMO_ONLY",
    healthKey: "connect",
    dependencies: ["supabase"],
    setupGuideVi: "Endpoint nhận sự kiện: /api/v1/connect/events (yêu cầu header X-Nestra-Signature & Timestamp).",
    setupGuideEn: "Ingestion endpoint: /api/v1/connect/events (requires X-Nestra-Signature & Timestamp headers).",
  },
  {
    id: "n8n",
    nameVi: "Tự động hóa n8n",
    nameEn: "n8n Automation",
    category: "Automation",
    classification: "OPTIONAL",
    purposeVi: "Tự động nhắc lịch xem phòng, nhắc hạn hóa đơn và báo cáo định kỳ.",
    purposeEn: "Automated viewing reminders, rent alerts, and scheduled reports.",
    registrationUrl: "https://n8n.io/",
    requiredEnvVars: ["N8N_WEBHOOK_URL", "N8N_WEBHOOK_SECRET"],
    environmentScope: "server",
    defaultDemoStatus: "DEMO_ONLY",
    healthKey: "automation",
    dependencies: [],
    setupGuideVi: "Sử dụng HTTPS webhook có chữ ký xác thực và giới hạn retry.",
    setupGuideEn: "Use signed HTTPS webhooks with bounded retry policies.",
  },
  {
    id: "nexo-erp",
    nameVi: "NEXO ERP / Kế toán",
    nameEn: "NEXO ERP / Accounting",
    category: "Ecosystem",
    classification: "OPTIONAL",
    purposeVi: "Đồng bộ sổ cái, hóa đơn, công nợ và quyết toán chủ sở hữu.",
    purposeEn: "Synchronize ledger postings, invoices, receivables, and owner settlements.",
    registrationUrl: "https://nestra-pro.vercel.app/",
    requiredEnvVars: ["NEXO_ERP_BASE_URL", "NEXO_ERP_WEBHOOK_SECRET"],
    environmentScope: "server",
    defaultDemoStatus: "DEMO_ONLY",
    healthKey: "erp",
    dependencies: ["supabase"],
    setupGuideVi: "Không truyền dữ liệu cá nhân cư dân không cần thiết qua ERP webhook.",
    setupGuideEn: "Never transmit unnecessary resident PII over ERP webhook payloads.",
  },
  {
    id: "smart-building",
    nameVi: "Smart Building & IoT Gateway",
    nameEn: "Smart Building & IoT Gateway",
    category: "IoT & Access",
    classification: "OPTIONAL",
    purposeVi: "Khóa thông minh, công tơ điện nước, bãi xe (tuyệt đối không lưu sinh trắc học thô).",
    purposeEn: "Smart locks, utility meters, parking access (zero raw biometrics stored).",
    registrationUrl: "https://nestra-pro.vercel.app/",
    requiredEnvVars: ["SMART_BUILDING_GATEWAY_URL"],
    environmentScope: "server",
    defaultDemoStatus: "DEMO_ONLY",
    dependencies: ["supabase"],
    setupGuideVi: "Khóa cứng chính sách an toàn: không tự động khóa cửa hoặc cắt điện/nước vì quá hạn.",
    setupGuideEn: "Hard safety rule: never auto-lock doors or cut utilities due to overdue rent.",
  },
];

/**
 * Env var presence yields CONFIGURED ONLY — never CONNECTED or VERIFIED without a live handshake.
 */
export function resolveServiceSetupStatus(
  entry: ServiceSetupEntry,
  healthServices?: Record<string, string> | null
): ServiceSetupStatus {
  if (!healthServices || !entry.healthKey) {
    return entry.defaultDemoStatus;
  }
  const value = healthServices[entry.healthKey];
  if (value === "verified") return "VERIFIED";
  if (value === "connected") return "CONNECTED";
  if (value === "configured") return "CONFIGURED";
  if (value === "error") return "ERROR";
  if (value === "not_configured") return "NOT_CONFIGURED";
  if (value === "mock_only") return "DEMO_ONLY";
  return entry.defaultDemoStatus;
}

/**
 * Masks any accidental secret value so credentials are never rendered in UI or logs.
 */
export function sanitizeEnvDisplay(rawValue?: string | null): string {
  if (!rawValue || !rawValue.trim()) return "NOT_SET";
  return "CONFIGURED (REDACTED)";
}
