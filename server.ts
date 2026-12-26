import express from "express";
import path from "path";
import fs from "fs";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";
import {
  applyHealthHeaders,
  buildApiNotFoundPayload,
  buildHealthPayload,
} from "./shared/health.ts";
import {
  applyApiHeaders,
  errorResponse,
  isEnvConfigured,
  resolveRuntimeMode,
} from "./shared/cloudCore.ts";
import {
  handleDiagnosticsRequest,
  handleStorageUploadValidation,
} from "./shared/cloudHandlers.ts";
import {
  handleAuthOnboardV3,
  handleAuthSessionV2,
  handleBIReportV2,
  handleBusinessResourceV2,
  handleCommandV2,
  handleConnectEventsV2,
  handleJobsCronV2,
  handlePayOSWebhookV2,
  handlePaymentIntentCreateV2,
  handleSaaSStatusV2,
} from "./shared/cloudHandlersV2.ts";

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || "0.0.0.0";
const isProd = process.env.NODE_ENV === "production";

app.use(
  express.json({
    limit: "2mb",
    verify: (req, _res, buf) => {
      (req as express.Request & { rawBody?: string }).rawBody = buf.toString("utf8");
    },
  })
);

// Consistent security headers aligned with vercel.json (Leaflet + OSM/HOT/Esri compatible)
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("X-XSS-Protection", "0");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=(self)");
  next();
});

const hasGeminiKey = isEnvConfigured("GEMINI_API_KEY", "MY_GEMINI_API_KEY");

function getGeminiClient(): GoogleGenAI | null {
  if (!hasGeminiKey) return null;
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

// Public minimal health & integration status endpoint (shared contract, zero secrets or env var names)
app.get("/api/health", (_req, res) => {
  applyHealthHeaders(res);
  const mode = resolveRuntimeMode(process.env.APP_RUNTIME_MODE || process.env.VITE_APP_MODE).toLowerCase() as
    | "demo"
    | "staging"
    | "production";
  res.status(200).json(
    buildHealthPayload({
      runtimeMode: mode,
      hasGeminiKey,
      hasDatabaseConfig: isEnvConfigured("SUPABASE_URL"),
      hasMapTileUrl: isEnvConfigured("MAP_TILE_URL"),
      hasPaymentConfig:
        isEnvConfigured("PAYOS_CHECKSUM_KEY") || isEnvConfigured("PAYMENT_GATEWAY_WEBHOOK_SECRET"),
      hasEmailConfig: isEnvConfigured("EMAIL_PROVIDER_API_KEY"),
      hasSmsConfig: isEnvConfigured("SMS_PROVIDER_API_KEY"),
      hasAutomationConfig: isEnvConfigured("N8N_WEBHOOK_URL"),
      hasErpConfig: isEnvConfigured("NEXO_ERP_BASE_URL"),
      hasConnectConfig: isEnvConfigured("NESTRA_CONNECT_BASE_URL") && isEnvConfigured("NESTRA_CONNECT_WEBHOOK_SECRET"),
    })
  );
});

// Cloud Core v1 — Authenticated detailed diagnostics (fails closed without bearer token)
app.get("/api/v1/diagnostics", (req, res) => {
  const result = handleDiagnosticsRequest(req.headers.authorization);
  applyApiHeaders(res, result.requestId);
  res.status(result.status).json(result.body);
});

// Cloud Core V3 — Authenticated session & authoritative org memberships
app.get("/api/v1/auth", async (req, res) => {
  const result = await handleAuthSessionV2({
    authHeader: req.headers.authorization,
    requestedOrgId: typeof req.headers["x-organization-id"] === "string" ? req.headers["x-organization-id"] : null,
    sourceIp: req.ip || String(req.headers["x-forwarded-for"] || ""),
  });
  applyApiHeaders(res, result.requestId);
  res.status(result.status).json(result.body);
});

// Cloud Core V3 — Customer Zero Organization Onboarding (atomic org + org_owner membership)
app.post("/api/v1/auth", async (req, res) => {
  const result = await handleAuthOnboardV3({
    authHeader: req.headers.authorization,
    body: req.body,
    sourceIp: req.ip || String(req.headers["x-forwarded-for"] || ""),
  });
  applyApiHeaders(res, result.requestId);
  res.status(result.status).json(result.body);
});

// Cloud Core V2 — Authenticated Business CRUD API (27 PostgreSQL resource collections)
app.all("/api/v1/resource", async (req, res) => {
  const resource = String(req.query.resource || "");
  const result = await handleBusinessResourceV2({
    method: req.method,
    resource,
    authHeader: req.headers.authorization,
    requestedOrgId: typeof req.headers["x-organization-id"] === "string" ? req.headers["x-organization-id"] : null,
    query: req.query as Record<string, unknown>,
    body: req.body,
    sourceIp: req.ip || String(req.headers["x-forwarded-for"] || ""),
  });
  applyApiHeaders(res, result.requestId);
  res.status(result.status).json(result.body);
});

// Cloud Core V2.1 — Unified Transaction Engine V4 & PayOS command dispatcher
app.post("/api/v1/commands", async (req, res) => {
  const result = await handleCommandV2({
    authHeader: req.headers.authorization,
    requestedOrgId: typeof req.headers["x-organization-id"] === "string" ? req.headers["x-organization-id"] : null,
    body: req.body,
    sourceIp: req.ip || String(req.headers["x-forwarded-for"] || ""),
  });
  applyApiHeaders(res, result.requestId);
  res.status(result.status).json(result.body);
});

// Cloud Core V2 — PayOS durable payment intent creation
app.post("/api/v1/payments/intents", async (req, res) => {
  const result = await handlePaymentIntentCreateV2({
    authHeader: req.headers.authorization,
    requestedOrgId: typeof req.headers["x-organization-id"] === "string" ? req.headers["x-organization-id"] : null,
    body: req.body,
    sourceIp: req.ip || String(req.headers["x-forwarded-for"] || ""),
  });
  applyApiHeaders(res, result.requestId);
  res.status(result.status).json(result.body);
});

// Cloud Core V2 — Real SQL-backed BI reporting endpoint
app.get("/api/v1/bi", async (req, res) => {
  const result = await handleBIReportV2({
    authHeader: req.headers.authorization,
    requestedOrgId: typeof req.headers["x-organization-id"] === "string" ? req.headers["x-organization-id"] : null,
    period: typeof req.query.period === "string" ? req.query.period : null,
    sourceIp: req.ip || String(req.headers["x-forwarded-for"] || ""),
  });
  applyApiHeaders(res, result.requestId);
  res.status(result.status).json(result.body);
});

// Cloud Core V2 — SaaS subscription & server-side quota status
app.get("/api/v1/saas", async (req, res) => {
  const result = await handleSaaSStatusV2({
    authHeader: req.headers.authorization,
    requestedOrgId: typeof req.headers["x-organization-id"] === "string" ? req.headers["x-organization-id"] : null,
    sourceIp: req.ip || String(req.headers["x-forwarded-for"] || ""),
  });
  applyApiHeaders(res, result.requestId);
  res.status(result.status).json(result.body);
});

// Cloud Core V2 — CRON-secret-protected notification/outbox processor
app.post("/api/v1/jobs", async (req, res) => {
  const result = await handleJobsCronV2({ authHeader: req.headers.authorization });
  applyApiHeaders(res, result.requestId);
  res.status(result.status).json(result.body);
});

// Cloud Core V2 — PayOS durable server-side webhook (HMAC-SHA256 + DB inbox + ACID reconciliation)
app.post("/api/v1/webhooks/payos", async (req, res) => {
  const result = await handlePayOSWebhookV2({
    body: req.body,
    clientIp: req.ip || String(req.headers["x-forwarded-for"] || ""),
  });
  applyApiHeaders(res, result.requestId);
  res.status(result.status).json(result.body);
});

// Cloud Core V2 — NESTRA Connect V3 signed durable event ingestion
app.post("/api/v1/connect/events", async (req, res) => {
  const rawBody =
    (req as express.Request & { rawBody?: string }).rawBody ?? JSON.stringify(req.body ?? {});
  const result = await handleConnectEventsV2({
    rawBody,
    body: req.body,
    signatureHeader: req.headers["x-nestra-signature"],
    timestampHeader: req.headers["x-nestra-timestamp"],
    clientIp: req.ip || String(req.headers["x-forwarded-for"] || ""),
  });
  applyApiHeaders(res, result.requestId);
  res.status(result.status).json(result.body);
});

// Cloud Core V2 — Secure upload policy validator
app.post("/api/v1/storage/validate-upload", (req, res) => {
  const result = handleStorageUploadValidation(req.body);
  applyApiHeaders(res, result.requestId);
  res.status(result.status).json(result.body);
});

app.use((err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (err && typeof err === "object" && "type" in err && (err as { type?: string }).type === "entity.parse.failed") {
    applyApiHeaders(res);
    res.status(400).json(errorResponse("INVALID_JSON", "Payload JSON không hợp lệ."));
    return;
  }
  next(err);
});

// Deterministic rule-based Vietnamese search parser fallback
function parseVietnameseQueryRuleBased(query: string) {
  const normalized = query
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");

  let maxTotalMonthlyCost: number | null = null;
  const priceMatch = normalized.match(/(\d+(?:[.,]\d+)?)\s*(?:trieu|tr|m)\b/);
  if (priceMatch) {
    maxTotalMonthlyCost = Math.round(parseFloat(priceMatch[1].replace(",", ".")) * 1_000_000);
  }

  let occupants: number | null = null;
  if (/\b(2 nguoi|hai nguoi|couple|cap doi)\b/.test(normalized)) occupants = 2;
  else if (/\b(3 nguoi|ba nguoi)\b/.test(normalized)) occupants = 3;
  else if (/\b(4 nguoi|bon nguoi)\b/.test(normalized)) occupants = 4;
  else if (/\b(1 nguoi|mot nguoi|o mot minh)\b/.test(normalized)) occupants = 1;

  const destinationMap: Array<{ keys: string[]; label: string }> = [
    { keys: ["ueh", "kinh te"], label: "UEH" },
    { keys: ["hutech"], label: "HUTECH" },
    { keys: ["van lang", "vlu"], label: "Đại học Văn Lang" },
    { keys: ["bach khoa", "hcmut"], label: "Đại học Bách Khoa" },
    { keys: ["metro", "ben thanh", "suoi tien"], label: "Tuyến Metro số 1" },
    { keys: ["quan 1", "q1", "trung tam"], label: "Quận 1" },
    { keys: ["binh thanh"], label: "Bình Thạnh" },
    { keys: ["phu nhuan"], label: "Phú Nhuận" },
    { keys: ["thu duc", "thao dien"], label: "TP. Thủ Đức" },
    { keys: ["quan 7", "q7", "phu my hung"], label: "Quận 7" },
    { keys: ["quan 3", "q3"], label: "Quận 3" },
    { keys: ["go vap"], label: "Gò Vấp" },
    { keys: ["ha noi", "cau giay", "dong da"], label: "Hà Nội" },
    { keys: ["da nang", "hai chau"], label: "Đà Nẵng" },
    { keys: ["can tho", "ninh kieu"], label: "Cần Thơ" },
    { keys: ["khu cong nghiep", "kcn", "tan binh"], label: "Khu công nghiệp" },
  ];

  let destination: string | null = null;
  for (const item of destinationMap) {
    if (item.keys.some((k) => normalized.includes(k))) {
      destination = item.label;
      break;
    }
  }

  const amenityMap: Array<{ keys: string[]; code: string }> = [
    { keys: ["may lanh", "dieu hoa", "ac"], code: "air_conditioner" },
    { keys: ["ban cong"], code: "balcony" },
    { keys: ["cua so"], code: "window" },
    { keys: ["thu cung", "nuoi meo", "nuoi cho", "pet"], code: "pet_allowed" },
    { keys: ["gac", "gac lung"], code: "mezzanine" },
    { keys: ["may giat"], code: "washing_machine" },
    { keys: ["tu lanh"], code: "fridge" },
    { keys: ["bep", "nau an"], code: "kitchen" },
    { keys: ["thang may"], code: "elevator" },
    { keys: ["khong chung chu", "gio tu do"], code: "independent_access" },
    { keys: ["o to", "xe hoi"], code: "car_parking" },
    { keys: ["sac xe dien", "vinfast"], code: "ev_charging" },
  ];

  const requiredAmenities: string[] = [];
  for (const item of amenityMap) {
    if (item.keys.some((k) => normalized.includes(k))) {
      requiredAmenities.push(item.code);
    }
  }

  let category: string | null = null;
  if (normalized.includes("studio")) category = "studio";
  else if (normalized.includes("duplex")) category = "duplex";
  else if (normalized.includes("ky tuc xa") || normalized.includes("ktx")) category = "ky-tuc-xa";
  else if (normalized.includes("co-living") || normalized.includes("coliving")) category = "co-living";
  else if (normalized.includes("can ho")) category = "can-ho";
  else if (normalized.includes("nha nguyen can")) category = "nha-nguyen-can";
  else if (normalized.includes("o ghep")) category = "o-ghep";
  else if (normalized.includes("phong tro")) category = "phong-tro";

  let maxTravelMinutes: number | null = null;
  const timeMatch = normalized.match(/(\d+)\s*(?:phut|p)\b/);
  if (timeMatch) maxTravelMinutes = Number(timeMatch[1]);

  return {
    occupants,
    destination,
    maxTotalMonthlyCost,
    requiredAmenities,
    category,
    travelMode: "motorcycle",
    maxTravelMinutes,
  };
}

// POST /api/ai/search — Gemini-powered structured rental search with safe rule-based fallback
app.post("/api/ai/search", async (req, res) => {
  try {
    const query = String(req.body?.query || "").trim();
    const candidates = Array.isArray(req.body?.listings) ? req.body.listings.slice(0, 40) : [];

    if (!query) {
      return res.status(400).json({
        success: false,
        data: null,
        error: { code: "INVALID_QUERY", message: "Vui lòng nhập nhu cầu tìm phòng." },
      });
    }

    const ai = getGeminiClient();
    if (!ai) {
      const filters = parseVietnameseQueryRuleBased(query);
      return res.json({
        success: true,
        data: {
          engine: "rule_based_fallback",
          filters,
          summary: `Đã phân tích bằng bộ quy tắc nội bộ (chế độ DEMO chưa có Gemini API Key). ${
            filters.destination ? `Khu vực gợi ý: ${filters.destination}. ` : ""
          }${
            filters.maxTotalMonthlyCost
              ? `Ngân sách tối đa: ${filters.maxTotalMonthlyCost.toLocaleString("vi-VN")} đ/tháng. `
              : ""
          }${filters.occupants ? `Số người ở: ${filters.occupants}. ` : ""}`,
          recommendedIds: candidates.map((c: { id: string }) => c.id),
          checklist: [
            "Xác minh tình trạng phòng trống và ngày bàn giao thực tế",
            "Kiểm tra cách tính điện, nước, internet, phí gửi xe và rác",
            "Đọc kỹ điều kiện đặt cọc, hoàn cọc và báo trước khi trả phòng",
            "Kiểm tra áp lực nước, ổ cắm, sóng di động và ánh sáng ban ngày",
          ],
        },
        error: null,
      });
    }

    const compactCatalog = candidates.map((c: Record<string, unknown>) => ({
      id: c.id,
      title: c.title,
      city: c.city,
      ward: c.ward,
      category: c.category,
      baseRent: c.baseRent,
      estimatedTotal: c.estimatedTotal,
      area: c.area,
      maxOccupants: c.maxOccupants,
      amenities: c.amenities,
      landmarks: c.nearbyLandmarks,
      verified: c.isVerified,
    }));

    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      store: false,
      system_instruction:
        "Bạn là NESTRA AI, trợ lý tìm nhà thuê minh bạch tại Việt Nam. CHỈ phân tích yêu cầu người dùng thành bộ lọc có cấu trúc và chọn ID phòng CÓ THẬT trong danh sách JSON được cung cấp. TUYỆT ĐỐI KHÔNG bịa thêm phòng, giá thuê, khoảng cách hay đánh giá không có trong danh sách. Trả về JSON đúng schema.",
      input: JSON.stringify({ query, catalog: compactCatalog }),
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            summary: { type: "string" },
            filters: {
              type: "object",
              properties: {
                occupants: { type: ["number", "null"] },
                destination: { type: ["string", "null"] },
                maxTotalMonthlyCost: { type: ["number", "null"] },
                requiredAmenities: { type: "array", items: { type: "string" } },
                category: { type: ["string", "null"] },
                travelMode: { type: "string" },
                maxTravelMinutes: { type: ["number", "null"] },
              },
              required: ["requiredAmenities"],
            },
            recommendedIds: { type: "array", items: { type: "string" } },
            checklist: { type: "array", items: { type: "string" } },
          },
          required: ["summary", "filters", "recommendedIds", "checklist"],
        },
      },
    });

    const rawText = interaction.output_text?.trim() || "{}";
    const parsed = JSON.parse(rawText);
    const validIdSet = new Set(compactCatalog.map((c: { id: unknown }) => String(c.id)));
    const groundedIds = Array.isArray(parsed.recommendedIds)
      ? parsed.recommendedIds.filter((id: string) => validIdSet.has(String(id)))
      : [];

    return res.json({
      success: true,
      data: {
        engine: "gemini_helium",
        summary: parsed.summary || "Đã phân tích yêu cầu thuê phòng.",
        filters: parsed.filters || parseVietnameseQueryRuleBased(query),
        recommendedIds: groundedIds,
        checklist: Array.isArray(parsed.checklist) ? parsed.checklist : [],
      },
      error: null,
    });
  } catch (err) {
    console.error("AI search error:", err);
    const fallbackFilters = parseVietnameseQueryRuleBased(String(req.body?.query || ""));
    return res.json({
      success: true,
      data: {
        engine: "rule_based_fallback",
        filters: fallbackFilters,
        summary:
          "Đang sử dụng bộ phân tích quy tắc nội bộ do kết nối AI tạm thời gián đoạn. Kết quả vẫn dựa hoàn toàn trên dữ liệu thật trong hệ thống.",
        recommendedIds: [],
        checklist: [
          "Xác nhận ngày chuyển vào và tiền cọc thực tế",
          "So sánh tổng chi phí bao gồm điện nước và phí dịch vụ",
          "Chụp hiện trạng phòng trước khi bàn giao chìa khóa",
        ],
      },
      error: null,
    });
  }
});

// POST /api/ai/host-assistant — Landlord AI grounded strictly on passed KPI metrics
app.post("/api/ai/host-assistant", async (req, res) => {
  try {
    const prompt = String(req.body?.prompt || "").trim();
    const metrics = req.body?.metrics || {};
    const task = String(req.body?.task || "qa");

    if (!prompt) {
      return res.status(400).json({
        success: false,
        data: null,
        error: { code: "INVALID_PROMPT", message: "Vui lòng nhập câu hỏi hoặc yêu cầu." },
      });
    }

    const ai = getGeminiClient();
    if (!ai) {
      const m = metrics as Record<string, number | string>;
      let reply = `Tổng hợp từ số liệu danh mục thực tế của bạn:\n`;
      if (task === "listing_copy") {
        reply = `Tiêu đề gợi ý: ${prompt}\n\n• Không gian sạch sẽ, ánh sáng tự nhiên, vị trí thuận tiện đi lại.\n• Chi phí sinh hoạt minh bạch theo chỉ số công tơ thực tế.\n• Lịch xem phòng linh hoạt, ưu tiên khách thuê ở ổn định lâu dài.\n\n(Gợi ý mẫu nội bộ — vui lòng kiểm tra lại đúng diện tích, giá thuê và tiện nghi trước khi đăng.)`;
      } else {
        reply += `• Tỷ lệ lấp đầy hiện tại: ${m.occupancyRate ?? 0}% (${m.occupiedRooms ?? 0}/${m.totalRooms ?? 0} phòng đang thuê).\n• Doanh thu đã thu kỳ này: ${Number(m.collectedRevenue ?? 0).toLocaleString("vi-VN")} đ.\n• Công nợ chưa thu: ${Number(m.outstandingDebt ?? 0).toLocaleString("vi-VN")} đ.\n• Hợp đồng sắp hết hạn (30 ngày): ${m.expiringContracts ?? 0}.\n• Phòng cần xác nhận lại tình trạng trống: ${m.unconfirmedRooms ?? 0}.\n\nLưu ý: Đang chạy bằng bộ phân tích nội bộ (chưa cấu hình Gemini API Key). Mọi con số được tính trực tiếp từ sổ dữ liệu nghiệp vụ.`;
      }
      return res.json({
        success: true,
        data: { engine: "rule_based_fallback", reply },
        error: null,
      });
    }

    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      store: false,
      system_instruction:
        "Bạn là NESTRA AI dành cho chủ nhà và quản lý tòa nhà tại Việt Nam. Chỉ diễn giải và tư vấn dựa trên số liệu metrics được cung cấp. KHÔNG tự bịa số liệu tài chính, KHÔNG coi tiền cọc là doanh thu thuê phòng, và trả lời ngắn gọn, súc tích bằng tiếng Việt chuyên nghiệp.",
      input: JSON.stringify({ task, prompt, metrics }),
    });

    return res.json({
      success: true,
      data: {
        engine: "gemini_helium",
        reply: interaction.output_text?.trim() || "Không có phản hồi.",
      },
      error: null,
    });
  } catch (err) {
    console.error("Host AI error:", err);
    return res.status(500).json({
      success: false,
      data: null,
      error: { code: "AI_ERROR", message: "Không thể kết nối NESTRA AI lúc này." },
    });
  }
});

// Unknown API routes must always return JSON 404 (never fall through to SPA HTML)
app.all("/api/*", (req, res) => {
  applyHealthHeaders(res);
  res.status(404).json(buildApiNotFoundPayload(req.path));
});

function isLikelyStaticAssetRequest(reqPath: string): boolean {
  if (reqPath.startsWith("/assets/")) return true;
  const ext = path.extname(reqPath);
  return Boolean(ext && ext.length <= 12);
}

async function startServer() {
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), "dist");
    if (!fs.existsSync(distPath)) {
      throw new Error(`Production dist directory not found at ${distPath}. Run "npm run build" first.`);
    }
    app.use(express.static(distPath, { index: false }));
    app.get("*", (req, res) => {
      if (isLikelyStaticAssetRequest(req.path)) {
        res.status(404).type("text/plain; charset=utf-8").send("Static asset not found");
        return;
      }
      res.status(200).sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(
      `NESTRA server listening on http://${HOST}:${PORT} (mode: ${isProd ? "production" : "development"}, AI: ${hasGeminiKey ? "Gemini" : "Fallback"})`
    );
  });
}

startServer();
