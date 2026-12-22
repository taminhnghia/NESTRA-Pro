import { useMemo, useState } from "react";
import { Activity, Blocks, CheckCircle2, ShieldAlert } from "lucide-react";
import { createDemoMockAdapters, type AdapterMode } from "@/src/services/adapters/ProductionAdapters";

interface IntegrationCatalogEntry {
  id: string;
  name: string;
  category: string;
  mode: AdapterMode;
  capabilities: string[];
  policyGuard: string;
  check: () => Promise<{ ok: boolean; detail: string }>;
}

export function EcosystemIntegrationHubPage() {
  const adapters = useMemo(() => createDemoMockAdapters(), []);
  const [healthResults, setHealthResults] = useState<Record<string, { ok: boolean; detail: string }>>({});
  const [checkingId, setCheckingId] = useState<string | null>(null);

  const catalog = useMemo<IntegrationCatalogEntry[]>(
    () => [
      {
        id: "nestra-marketplace",
        name: "NESTRA Marketplace",
        category: "Hệ sinh thái nội bộ",
        mode: adapters.connectApi.mode,
        capabilities: ["Sync phòng trống", "Push content fingerprint", "Chặn event cũ (stale)"],
        policyGuard: "Không tự sửa giá/hợp đồng — giữ cách ly dữ liệu tenant.",
        check: async () => {
          const r = await adapters.connectApi.pushEvent("HEALTH_PING", `ping-${Date.now()}`);
          return { ok: r.ok, detail: r.simulated ? "Mock queue sẵn sàng (không gọi mạng ngoài)." : "OK" };
        },
      },
      {
        id: "database",
        name: "Cơ sở dữ liệu (PostgreSQL / Supabase)",
        category: "Hạ tầng lõi",
        mode: adapters.database.mode,
        capabilities: ["Health check", "Snapshot có expectedRevision"],
        policyGuard: "Hiện dùng IndexedDB cục bộ — chưa cấu hình DB server.",
        check: async () => {
          const r = await adapters.database.healthCheck();
          return { ok: r.ok, detail: `${r.engine} · ${r.latencyMs}ms` };
        },
      },
      {
        id: "auth",
        name: "Xác thực máy chủ (Server Auth / SSO)",
        category: "Bảo mật",
        mode: adapters.auth.mode,
        capabilities: ["Verify session token", "Tenant scoping"],
        policyGuard: "Demo dùng local account switcher; Production bắt buộc Auth thật.",
        check: async () => {
          const r = await adapters.auth.verifySession("demo-token");
          return { ok: r.ok, detail: r.ok ? "Session hợp lệ" : "Chưa bật Server Auth (Demo mode)." };
        },
      },
      {
        id: "tenant-isolation",
        name: "Cô lập dữ liệu đa tổ chức (Tenant Isolation)",
        category: "Bảo mật",
        mode: adapters.tenantIsolation.mode,
        capabilities: ["Assert org scope", "Deny cross-org access"],
        policyGuard: "Transaction Engine V3 chặn mọi request thiếu resource ownership.",
        check: async () => {
          const blocked = adapters.tenantIsolation.assertOrgScope("org-a", "org-b");
          return {
            ok: !blocked.ok,
            detail: !blocked.ok ? "Đã chặn truy cập chéo org-a → org-b đúng policy." : "Lỗi policy!",
          };
        },
      },
      {
        id: "nexo-erp",
        name: "NEXO ERP / Kế toán",
        category: "Hệ sinh thái mở rộng",
        mode: "NOT_CONFIGURED",
        capabilities: ["Xuất bút toán đối soát", "Đồng bộ AP/AR"],
        policyGuard: "Chưa cấu hình endpoint — không gửi dữ liệu ra ngoài.",
        check: async () => ({ ok: false, detail: "NOT_CONFIGURED — chưa bật kết nối NEXO ERP." }),
      },
      {
        id: "vinaoffice",
        name: "VinaOffice (Coworking / Văn phòng)",
        category: "Hệ sinh thái mở rộng",
        mode: "NOT_CONFIGURED",
        capabilities: ["Liên kết hợp đồng mặt bằng", "Chia sẻ tiện ích"],
        policyGuard: "Adapter chờ phê duyệt thương mại.",
        check: async () => ({ ok: false, detail: "NOT_CONFIGURED — chưa cấu hình endpoint." }),
      },
      {
        id: "ntrip",
        name: "NTrip (Lưu trú ngắn hạn)",
        category: "Hệ sinh thái mở rộng",
        mode: "NOT_CONFIGURED",
        capabilities: ["Đồng bộ lịch trống", "Check-in QR"],
        policyGuard: "Adapter chờ phê duyệt thương mại.",
        check: async () => ({ ok: false, detail: "NOT_CONFIGURED — chưa cấu hình endpoint." }),
      },
      {
        id: "roar-coffee",
        name: "ROAR Coffee / F&B Nội khu",
        category: "Hệ sinh thái mở rộng",
        mode: "NOT_CONFIGURED",
        capabilities: ["Đơn hàng cư dân", "Ghi nợ phòng theo hạn mức"],
        policyGuard: "Chưa kích hoạt API bên thứ ba.",
        check: async () => ({ ok: false, detail: "NOT_CONFIGURED — chưa cấu hình endpoint." }),
      },
      {
        id: "n8n",
        name: "n8n / Automation Webhook",
        category: "Tự động hóa",
        mode: adapters.scheduler.mode,
        capabilities: ["Đăng ký job định kỳ", "Webhook giả lập"],
        policyGuard: "Không tự thực thi thanh toán hay sửa hợp đồng.",
        check: async () => {
          const r = adapters.scheduler.registerJob("health_check", "0 * * * *");
          return { ok: r.ok, detail: "Job mô phỏng cục bộ (0 cuộc gọi mạng ngoài)." };
        },
      },
      {
        id: "payment-gateway",
        name: "Cổng thanh toán (VNPay / MoMo / VietQR)",
        category: "Tài chính",
        mode: adapters.paymentGateway.mode,
        capabilities: ["Create payment intent", "Idempotency key"],
        policyGuard: "Bị khóa trong Demo — không thu tiền thật.",
        check: async () => {
          const r = await adapters.paymentGateway.createPaymentIntent({
            amount: 100000,
            currency: "VND",
            idempotencyKey: `hc-${Date.now()}`,
          });
          return { ok: r.ok, detail: r.error || "OK" };
        },
      },
      {
        id: "messaging",
        name: "Email / SMS / Zalo OA",
        category: "Thông báo",
        mode: adapters.messaging.mode,
        capabilities: ["Gửi hóa đơn", "Nhắc lịch xem", "Cảnh báo sự cố"],
        policyGuard: "Đã khóa gửi tin nhắn thật trong môi trường Demo.",
        check: async () => {
          const r = await adapters.messaging.send("ZALO_OA", "demo", "Health Check");
          return { ok: r.ok, detail: r.error || "OK" };
        },
      },
      {
        id: "smart-lock",
        name: "Khóa thông minh (IoT Smart Lock)",
        category: "Smart Building",
        mode: adapters.smartLock.mode,
        capabilities: ["Tạo mã PIN tạm", "Thu hồi quyền truy cập"],
        policyGuard: "Tuyệt đối cấm tự khóa cửa vì công nợ.",
        check: async () => {
          const r = await adapters.smartLock.createTemporaryPin("dev-demo", new Date().toISOString());
          return { ok: r.ok, detail: r.error || "OK" };
        },
      },
      {
        id: "camera-gateway",
        name: "Camera Gateway (RTSP)",
        category: "Smart Building",
        mode: adapters.cameraGateway.mode,
        capabilities: ["Xem khu vực chung", "Chặn phòng ngủ"],
        policyGuard: "Bắt buộc chặn tuyệt đối camera phòng ngủ theo policy quyền riêng tư.",
        check: async () => {
          const blocked = await adapters.cameraGateway.getStreamUrl("cam-test", "bedroom");
          return {
            ok: !blocked.ok && Boolean(blocked.error?.includes("phòng ngủ")),
            detail: blocked.error || "Lỗi kiểm tra policy!",
          };
        },
      },
      {
        id: "object-storage",
        name: "Cloud Object Storage (S3 / R2)",
        category: "Hạ tầng lõi",
        mode: adapters.objectStorage.mode,
        capabilities: ["Upload ảnh phòng", "Lưu trữ hợp đồng PDF"],
        policyGuard: "Chưa cấu hình bucket/secrets — không lưu secret ở client.",
        check: async () => {
          const r = await adapters.objectStorage.upload("test/ping.txt", "text/plain");
          return { ok: r.ok, detail: r.error || "OK" };
        },
      },
      {
        id: "einvoice",
        name: "Hóa đơn điện tử (e-Invoice)",
        category: "Tài chính",
        mode: adapters.eInvoice.mode,
        capabilities: ["Phát hành nháp", "Đồng bộ mã cơ quan thuế"],
        policyGuard: "Chưa kích hoạt nhà cung cấp hóa đơn điện tử thật.",
        check: async () => {
          const r = await adapters.eInvoice.issueDraft("inv-demo");
          return { ok: r.ok, detail: r.error || "OK" };
        },
      },
      {
        id: "ai-provider",
        name: "Local Rule AI Provider",
        category: "Trí tuệ vận hành",
        mode: adapters.aiProvider.mode,
        capabilities: ["Phân tích chỉ số cục bộ", "Zero API key"],
        policyGuard: "Chế độ Demo chỉ chạy logic cục bộ, không gọi LLM trả phí.",
        check: async () => {
          const r = await adapters.aiProvider.summarize("health check");
          return { ok: r.ok, detail: r.provider };
        },
      },
    ],
    [adapters]
  );

  const runCheck = async (entry: IntegrationCatalogEntry) => {
    setCheckingId(entry.id);
    try {
      const res = await entry.check();
      setHealthResults((prev) => ({ ...prev, [entry.id]: res }));
    } finally {
      setCheckingId(null);
    }
  };

  const mockCount = catalog.filter((c) => c.mode === "LOCAL_MOCK").length;
  const notConfiguredCount = catalog.filter((c) => c.mode === "NOT_CONFIGURED").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#102A43] dark:text-white flex items-center gap-2">
            <Blocks className="w-5 h-5 text-[#00A982]" />
            Ecosystem Integration Hub (Adapter Registry)
          </h1>
          <p className="text-xs text-[#64748B] mt-0.5">
            Trạng thái trung thực của 16 cổng tích hợp — không hardcode endpoint ngoài, không chứa API key/secret ở trình duyệt.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs font-mono">
          <span className="px-3 py-1.5 rounded-xl bg-[#E5F8F2] text-[#007F64] font-semibold">
            LOCAL_MOCK: {mockCount}
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-[#64748B] font-semibold">
            NOT_CONFIGURED: {notConfiguredCount}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {catalog.map((item) => {
          const result = healthResults[item.id];
          return (
            <div
              key={item.id}
              className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-3 flex flex-col justify-between text-xs"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[10px] font-semibold text-[#64748B] uppercase tracking-wider">{item.category}</p>
                    <h2 className="text-sm font-bold text-[#102A43] dark:text-white mt-0.5">{item.name}</h2>
                  </div>
                  <span
                    className={`shrink-0 px-2 py-0.5 rounded font-mono text-[10px] font-bold ${
                      item.mode === "LOCAL_MOCK"
                        ? "bg-[#E5F8F2] text-[#007F64]"
                        : "bg-slate-100 dark:bg-slate-800 text-[#64748B]"
                    }`}
                  >
                    {item.mode}
                  </span>
                </div>

                <ul className="space-y-1 text-[#475569] dark:text-slate-300">
                  {item.capabilities.map((cap) => (
                    <li key={cap} className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-3 h-3 text-[#00A982] shrink-0" />
                      <span>{cap}</span>
                    </li>
                  ))}
                </ul>

                <p className="p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800/60 text-[11px] text-[#64748B] flex items-start gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                  <span>{item.policyGuard}</span>
                </p>
              </div>

              <div className="space-y-2 pt-2 border-t border-[#F1F5F9] dark:border-slate-800">
                <button
                  type="button"
                  disabled={checkingId === item.id}
                  onClick={() => runCheck(item)}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#102A43] hover:bg-[#007F64] text-white font-semibold disabled:opacity-50"
                >
                  <Activity className="w-3.5 h-3.5" />
                  {checkingId === item.id ? "Đang kiểm tra..." : "Kiểm tra Policy / Health"}
                </button>
                {result && (
                  <p
                    className={`text-[11px] font-medium px-2.5 py-1.5 rounded-lg ${
                      result.ok
                        ? "bg-[#E5F8F2] text-[#007F64]"
                        : "bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300"
                    }`}
                  >
                    {result.detail}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
