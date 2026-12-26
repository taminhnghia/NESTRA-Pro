import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ShieldCheck,
  KeyRound,
  LogOut,
  RefreshCw,
  Building2,
  Server,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  Plus,
} from "lucide-react";
import { PublicLayout } from "@/src/components/layout/PublicLayout";
import { useApp } from "@/src/contexts/AppContext";
import {
  ProductionApiClient,
  resolveClientRuntimeEnv,
} from "@/src/repositories/production/ProductionRepository";

interface HealthPayload {
  status?: string;
  version?: string;
  release?: string;
  cloudCoreVersion?: string;
  mode?: string;
  services?: Record<string, string>;
}

interface AuthMembership {
  organizationId: string;
  role: string;
  organizationName?: string;
}

const DRAFT_EMAIL_KEY = "nestra_auth_draft_email";

export function AuthPage() {
  const { language } = useApp();
  const isEn = language === "en";

  const supabaseUrl = String(import.meta.env.VITE_SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const supabaseAnonKey = String(import.meta.env.VITE_SUPABASE_ANON_KEY || "").trim();
  const runtimeEnv = resolveClientRuntimeEnv(import.meta.env.VITE_APP_MODE);
  const authConfigured = Boolean(supabaseUrl.startsWith("https://") && supabaseAnonKey.length > 10);

  const [mode, setMode] = useState<"signin" | "signup" | "reset">("signin");
  const [email, setEmail] = useState(() => {
    try {
      return sessionStorage.getItem(DRAFT_EMAIL_KEY) || "";
    } catch {
      return "";
    }
  });
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "err" | "warn"; text: string } | null>(null);

  // Kept in memory only (never persist service secrets; refresh token stays in memory/Supabase session)
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [refreshToken, setRefreshToken] = useState<string | null>(null);
  const [sessionEmail, setSessionEmail] = useState<string | null>(null);
  const [memberships, setMemberships] = useState<AuthMembership[]>([]);
  const [selectedOrgId, setSelectedOrgId] = useState<string>("");
  const [health, setHealth] = useState<HealthPayload | null>(null);
  const [workspaceSummary, setWorkspaceSummary] = useState<{
    buildings?: number;
    rooms?: number;
    contracts?: number;
  } | null>(null);
  const [showOnboard, setShowOnboard] = useState(false);
  const [orgName, setOrgName] = useState("");
  const [orgType, setOrgType] = useState("building_operator");
  const [orgCity, setOrgCity] = useState("TP.HCM");
  const [fullName, setFullName] = useState("");

  useEffect(() => {
    try {
      sessionStorage.setItem(DRAFT_EMAIL_KEY, email);
    } catch {
      // ignore storage quota errors
    }
  }, [email]);

  const loadHealth = async () => {
    try {
      const res = await fetch("/api/health", { cache: "no-store" });
      if (res.ok) {
        const json = (await res.json()) as { data?: HealthPayload } & HealthPayload;
        setHealth(json.data ?? json);
      }
    } catch {
      setHealth(null);
    }
  };

  useEffect(() => {
    loadHealth();
  }, []);

  const apiClient = useMemo(
    () => new ProductionApiClient("", () => accessToken),
    [accessToken]
  );

  const loadServerSession = async (orgId?: string) => {
    if (!accessToken) return;
    try {
      const data = await apiClient.fetchAuthSession<{
        email?: string;
        organizationId?: string;
        role?: string;
        memberships?: AuthMembership[];
      }>({ orgId });
      const list = Array.isArray(data.memberships) ? data.memberships : [];
      setMemberships(list);
      const activeOrg = orgId || data.organizationId || list[0]?.organizationId || "";
      setSelectedOrgId(activeOrg);

      if (activeOrg) {
        const [b, r, c] = await Promise.all([
          apiClient.listResource("buildings", { page: 1, pageSize: 1, orgId: activeOrg }),
          apiClient.listResource("rooms", { page: 1, pageSize: 1, orgId: activeOrg }),
          apiClient.listResource("contracts", { page: 1, pageSize: 1, orgId: activeOrg }),
        ]);
        setWorkspaceSummary({ buildings: b.total, rooms: r.total, contracts: c.total });
        setShowOnboard(false);
      } else {
        setShowOnboard(true);
      }
    } catch (err) {
      setWorkspaceSummary(null);
      setShowOnboard(true);
      setMessage({
        tone: "warn",
        text: err instanceof Error ? err.message : isEn ? "Failed to verify session." : "Không xác minh được phiên đăng nhập.",
      });
    }
  };

  const handleOnboardOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;
    setLoading(true);
    setMessage(null);
    try {
      const created = await apiClient.onboardOrganization<{
        organization: { id: string; name: string };
      }>({
        name: orgName.trim(),
        orgType,
        city: orgCity.trim(),
        fullName: fullName.trim() || undefined,
      });
      setOrgName("");
      setShowOnboard(false);
      setMessage({
        tone: "ok",
        text: isEn
          ? `Workspace "${created.organization.name}" created.`
          : `Đã tạo tổ chức "${created.organization.name}".`,
      });
      await loadServerSession(created.organization.id);
    } catch (err) {
      setMessage({
        tone: "err",
        text: err instanceof Error ? err.message : isEn ? "Could not create organization." : "Không thể tạo tổ chức.",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    if (!authConfigured) {
      setMessage({
        tone: "warn",
        text: isEn
          ? "Supabase Auth is not configured yet (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY). Demo mode remains fully usable."
          : "Supabase Auth chưa được cấu hình (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY). Chế độ DEMO vẫn hoạt động bình thường.",
      });
      return;
    }

    setLoading(true);
    try {
      if (mode === "reset") {
        const res = await fetch(`${supabaseUrl}/auth/v1/recover`, {
          method: "POST",
          headers: { "Content-Type": "application/json", apikey: supabaseAnonKey },
          body: JSON.stringify({ email: email.trim() }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        setMessage({
          tone: "ok",
          text: isEn ? "Password reset email requested." : "Đã gửi yêu cầu khôi phục mật khẩu.",
        });
        return;
      }

      const endpoint =
        mode === "signup"
          ? `${supabaseUrl}/auth/v1/signup`
          : `${supabaseUrl}/auth/v1/token?grant_type=password`;

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: supabaseAnonKey },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const json = (await res.json()) as {
        access_token?: string;
        refresh_token?: string;
        user?: { email?: string };
        error_description?: string;
        msg?: string;
      };
      if (!res.ok) {
        throw new Error(json.error_description || json.msg || `Auth HTTP ${res.status}`);
      }
      if (mode === "signup" && !json.access_token) {
        setMessage({
          tone: "ok",
          text: isEn
            ? "Account created. Please confirm your email before signing in."
            : "Đã tạo tài khoản. Vui lòng xác nhận email trước khi đăng nhập.",
        });
        return;
      }
      setAccessToken(json.access_token || null);
      setRefreshToken(json.refresh_token || null);
      setSessionEmail(json.user?.email || email.trim());
      setPassword("");
      setMessage({
        tone: "ok",
        text: isEn ? "Signed in to Supabase Auth." : "Đã đăng nhập Supabase Auth thành công.",
      });
    } catch (err) {
      setMessage({
        tone: "err",
        text: err instanceof Error ? err.message : isEn ? "Authentication failed." : "Xác thực thất bại.",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (accessToken) {
      loadServerSession();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken]);

  const handleRefreshSession = async () => {
    if (!authConfigured || !refreshToken) return;
    setLoading(true);
    try {
      const res = await fetch(`${supabaseUrl}/auth/v1/token?grant_type=refresh_token`, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: supabaseAnonKey },
        body: JSON.stringify({ refresh_token: refreshToken }),
      });
      const json = (await res.json()) as { access_token?: string; refresh_token?: string; error_description?: string };
      if (!res.ok || !json.access_token) {
        throw new Error(json.error_description || `HTTP ${res.status}`);
      }
      setAccessToken(json.access_token);
      setRefreshToken(json.refresh_token || refreshToken);
      setMessage({ tone: "ok", text: isEn ? "Session refreshed." : "Đã làm mới phiên đăng nhập." });
    } catch (err) {
      setAccessToken(null);
      setRefreshToken(null);
      setMessage({
        tone: "warn",
        text: err instanceof Error ? err.message : isEn ? "Session expired. Your email draft is preserved." : "Phiên hết hạn. Email nhập dở đã được giữ lại.",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = () => {
    setAccessToken(null);
    setRefreshToken(null);
    setSessionEmail(null);
    setMemberships([]);
    setSelectedOrgId("");
    setWorkspaceSummary(null);
    setMessage({ tone: "ok", text: isEn ? "Signed out." : "Đã đăng xuất." });
  };

  return (
    <PublicLayout>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Auth Form or Active Workspace */}
          <div className="lg:col-span-7 rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-sm space-y-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold text-[#102A43] dark:text-white flex items-center gap-2">
                  <ShieldCheck className="w-6 h-6 text-[#00A982]" />
                  {isEn ? "Production Account & Workspace" : "Tài khoản & Không gian Production"}
                </h1>
                <p className="text-xs text-[#64748B] dark:text-slate-400 mt-1">
                  {isEn
                    ? "Strictly isolated from Demo mode. Connects directly to Supabase Auth & Cloud Core V3.0."
                    : "Tách biệt hoàn toàn với chế độ DEMO. Kết nối trực tiếp Supabase Auth & Cloud Core V3.0."}
                </p>
              </div>
              <span className="font-mono text-xs font-semibold text-[#102A43] dark:text-emerald-300 shrink-0 tabular-nums">
                {runtimeEnv}
              </span>
            </div>

            {!authConfigured && (
              <div className="p-4 rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 text-xs flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-semibold">
                    {isEn ? "Cloud Auth Pending Activation" : "Chưa kích hoạt xác thực Cloud"}
                  </p>
                  <p>
                    {isEn
                      ? "Configure Supabase Auth environment variables during one-time setup. Demo portals remain fully usable without signing in."
                      : "Cấu hình biến môi trường Supabase Auth khi kích hoạt dịch vụ một lần. Các cổng DEMO vẫn hoạt động đầy đủ không cần đăng nhập."}
                  </p>
                </div>
              </div>
            )}

            {message && (
              <div
                className={`p-3 rounded-xl text-xs border flex items-center gap-2 ${
                  message.tone === "ok"
                    ? "bg-[#E5F8F2] border-[#00A982]/40 text-[#007F64]"
                    : message.tone === "warn"
                      ? "bg-amber-50 border-amber-200 text-amber-900"
                      : "bg-rose-50 border-rose-200 text-rose-800"
                }`}
              >
                {message.tone === "ok" ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                )}
                <span>{message.text}</span>
              </div>
            )}

            {accessToken ? (
              <div className="space-y-5">
                <div className="p-4 rounded-xl bg-[#F5F7FA] dark:bg-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] text-[#64748B]">{isEn ? "Signed in as" : "Đang đăng nhập"}</p>
                    <p className="font-mono text-sm font-bold text-[#102A43] dark:text-white">{sessionEmail}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleRefreshSession}
                      disabled={loading}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      {isEn ? "Refresh" : "Làm mới"}
                    </button>
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      {isEn ? "Sign out" : "Đăng xuất"}
                    </button>
                  </div>
                </div>

                {memberships.length > 0 && (
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-[#102A43] dark:text-white flex items-center gap-1.5">
                      <Building2 className="w-4 h-4 text-[#00A982]" />
                      {isEn ? "Active Organization" : "Tổ chức đang chọn"}
                    </label>
                    <select
                      value={selectedOrgId}
                      onChange={(e) => {
                        const nextOrg = e.target.value;
                        setSelectedOrgId(nextOrg);
                        loadServerSession(nextOrg);
                      }}
                      className="w-full px-3 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                    >
                      {memberships.map((m) => (
                        <option key={m.organizationId} value={m.organizationId}>
                          {m.organizationName || m.organizationId} ({m.role})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {workspaceSummary && (
                  <div className="grid grid-cols-3 gap-3 text-center">
                    <div className="p-3 rounded-xl border border-[#E2E8F0] dark:border-slate-700">
                      <p className="text-[11px] text-[#64748B]">{isEn ? "Buildings" : "Tòa nhà"}</p>
                      <p className="font-mono text-xl font-bold text-[#102A43] dark:text-white mt-0.5 tabular-nums">
                        {workspaceSummary.buildings ?? 0}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl border border-[#E2E8F0] dark:border-slate-700">
                      <p className="text-[11px] text-[#64748B]">{isEn ? "Rooms" : "Phòng"}</p>
                      <p className="font-mono text-xl font-bold text-[#102A43] dark:text-white mt-0.5 tabular-nums">
                        {workspaceSummary.rooms ?? 0}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl border border-[#E2E8F0] dark:border-slate-700">
                      <p className="text-[11px] text-[#64748B]">{isEn ? "Contracts" : "Hợp đồng"}</p>
                      <p className="font-mono text-xl font-bold text-[#102A43] dark:text-white mt-0.5 tabular-nums">
                        {workspaceSummary.contracts ?? 0}
                      </p>
                    </div>
                  </div>
                )}

                <div className="pt-2 border-t border-[#E2E8F0] dark:border-slate-800 space-y-3">
                  <button
                    type="button"
                    onClick={() => setShowOnboard((v) => !v)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#007F64] dark:text-emerald-400 hover:underline"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {isEn ? "Create new organization workspace" : "Tạo tổ chức / không gian làm việc mới"}
                  </button>

                  {(showOnboard || memberships.length === 0) && (
                    <form onSubmit={handleOnboardOrg} className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-slate-800/70 border border-[#E2E8F0] dark:border-slate-700 space-y-3">
                      <p className="text-xs font-semibold text-[#102A43] dark:text-white">
                        {isEn ? "Organization Onboarding" : "Khởi tạo tổ chức vận hành"}
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input
                          required
                          minLength={2}
                          value={orgName}
                          onChange={(e) => setOrgName(e.target.value)}
                          placeholder={isEn ? "Organization name" : "Tên tổ chức / hệ thống nhà trọ"}
                          className="px-3 py-2 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                        />
                        <input
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder={isEn ? "Owner full name" : "Họ tên người đại diện"}
                          className="px-3 py-2 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                        />
                        <select
                          value={orgType}
                          onChange={(e) => setOrgType(e.target.value)}
                          className="px-3 py-2 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                        >
                          <option value="landlord">{isEn ? "Landlord" : "Chủ nhà trực tiếp"}</option>
                          <option value="building_operator">{isEn ? "Building Operator" : "Đơn vị vận hành tòa nhà"}</option>
                          <option value="property_management">{isEn ? "Property Management" : "Quản lý bất động sản"}</option>
                          <option value="apartment_operator">{isEn ? "Serviced Apartment" : "Căn hộ dịch vụ"}</option>
                          <option value="master_lease_operator">{isEn ? "Master Lease" : "Thuê và cho thuê lại"}</option>
                          <option value="broker_agency">{isEn ? "Broker Agency" : "Sàn môi giới"}</option>
                        </select>
                        <input
                          required
                          value={orgCity}
                          onChange={(e) => setOrgCity(e.target.value)}
                          placeholder={isEn ? "City" : "Thành phố"}
                          className="px-3 py-2 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={loading}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#00A982] hover:bg-[#007F64] text-white text-xs font-semibold disabled:opacity-60"
                      >
                        <Building2 className="w-3.5 h-3.5" />
                        {isEn ? "Create Workspace" : "Khởi tạo tổ chức"}
                      </button>
                    </form>
                  )}
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="flex items-center gap-2 border-b border-[#E2E8F0] dark:border-slate-800 pb-3 text-xs font-semibold">
                  {(
                    [
                      { id: "signin", label: isEn ? "Sign In" : "Đăng nhập" },
                      { id: "signup", label: isEn ? "Create Account" : "Đăng ký" },
                      { id: "reset", label: isEn ? "Reset Password" : "Quên mật khẩu" },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setMode(tab.id)}
                      className={`px-3 py-1.5 rounded-lg transition-colors ${
                        mode === tab.id
                          ? "bg-[#102A43] text-white dark:bg-[#00A982] dark:text-[#0B1622]"
                          : "text-[#64748B] hover:bg-[#F1F5F9] dark:hover:bg-slate-800"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <label className="block space-y-1.5 text-xs">
                  <span className="font-semibold text-[#102A43] dark:text-slate-200">Email</span>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.vn"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                  />
                </label>

                {mode !== "reset" && (
                  <label className="block space-y-1.5 text-xs">
                    <span className="font-semibold text-[#102A43] dark:text-slate-200">
                      {isEn ? "Password" : "Mật khẩu"}
                    </span>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                    />
                  </label>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#102A43] hover:bg-[#007F64] text-white text-sm font-semibold transition-colors disabled:opacity-60"
                >
                  <KeyRound className="w-4 h-4" />
                  {loading
                    ? isEn ? "Processing..." : "Đang xử lý..."
                    : mode === "signin"
                      ? isEn ? "Sign In" : "Đăng nhập"
                      : mode === "signup"
                        ? isEn ? "Create Account" : "Tạo tài khoản"
                        : isEn ? "Send Reset Email" : "Gửi email khôi phục"}
                </button>
              </form>
            )}
          </div>

          {/* Right: Live Backend & Demo Cutover Status */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-900 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#102A43] dark:text-white flex items-center gap-2">
                  <Server className="w-4 h-4 text-[#00A982]" />
                  {isEn ? "Backend Runtime Status" : "Trạng thái Backend"}
                </h2>
                <button
                  type="button"
                  onClick={loadHealth}
                  className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-[#64748B]"
                  aria-label="Refresh health"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="space-y-1.5 text-xs font-mono">
                <div className="flex justify-between">
                  <span className="text-[#64748B]">status</span>
                  <span className="font-bold text-[#007F64]">{health?.status || "CHECKING"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64748B]">version</span>
                  <span>{health?.version || "—"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64748B]">cloudCore</span>
                  <span>{health?.cloudCoreVersion || "—"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64748B]">database</span>
                  <span>{health?.services?.database || "NOT_CONFIGURED"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64748B]">payments</span>
                  <span>{health?.services?.payments || "NOT_CONFIGURED"}</span>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h3 className="text-sm font-bold text-[#102A43] dark:text-white">
                {isEn ? "Explore Functional Demo" : "Khám phá bản Functional Demo"}
              </h3>
              <p className="text-xs text-[#64748B] leading-relaxed">
                {isEn
                  ? "No credentials required for the interactive pilot demo. All demo records stay strictly in your browser."
                  : "Không cần tài khoản để trải nghiệm bản Pilot Demo. Toàn bộ dữ liệu demo nằm tách biệt trong trình duyệt."}
              </p>
              <Link
                to="/demo"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#007F64] hover:underline"
              >
                {isEn ? "Open Demo Center" : "Mở Trung tâm Demo"}
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
