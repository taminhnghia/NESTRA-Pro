import { useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import {
  Home,
  Receipt,
  Wrench,
  Users,
  FileText,
  Shield,
  Zap,
  Link2,
  Bell,
  ShoppingBag,
} from "lucide-react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from "recharts";
import { PortalLayout, PortalNavItem } from "@/src/components/layout/PortalLayout";
import { useApp } from "@/src/contexts/AppContext";
import { TenantService } from "@/src/services/TenantService";
import { DepositService } from "@/src/services/DepositService";
import { TenantStoreSection } from "@/src/features/tenant/TenantStoreSection";
import {
  formatArea,
  formatDateVN,
  formatKwh,
  formatVND,
  getStatusLabelVi as getStatusLabel,
  getStatusToneClass,
} from "@/src/utils/format";
import { TRANSLATIONS } from "@/src/i18n/translations";

const TENANT_NAV: PortalNavItem[] = [
  { to: "/tenant/dashboard", label: "Tổng quan", icon: Home },
  { to: "/tenant/contracts", label: "Hợp đồng & Cọc", icon: FileText },
  { to: "/tenant/invoices", label: "Hóa đơn & Thanh toán", icon: Receipt },
  { to: "/tenant/store", label: "Cửa hàng Mini Mart", icon: ShoppingBag },
  { to: "/tenant/utilities", label: "Điện nước", icon: Zap },
  { to: "/tenant/maintenance", label: "Báo sự cố", icon: Wrench },
  { to: "/tenant/expenses", label: "Chi phí chung", icon: Users },
  { to: "/tenant/community", label: "Cộng đồng & Khách", icon: Users },
  { to: "/tenant/loyalty", label: "Điểm cư dân (Demo)", icon: Shield },
  { to: "/tenant/notifications", label: "Thông báo", icon: Bell },
];

const ISSUE_CATEGORY_EN: Record<string, string> = {
  "Máy lạnh": "Air conditioning",
  "Điện": "Electricity",
  "Nước": "Water",
  "Nội thất": "Furniture",
  "An ninh": "Security",
  "Khác": "Other",
};

const PAYMENT_METHOD_LABELS: Record<string, { vi: string; en: string }> = {
  qr_demo: { vi: "QR (Thử nghiệm)", en: "QR (Demo)" },
  bank_transfer: { vi: "Chuyển khoản", en: "Bank transfer" },
  cash: { vi: "Tiền mặt", en: "Cash" },
  card: { vi: "Thẻ", en: "Card" },
};

export function TenantPortal() {
  const { pathname } = useLocation();
  const {
    state,
    language,
    currentAccount,
    recordInvoicePayment,
    createMaintenanceTicket,
    addSharedExpense,
    toggleSharedExpenseSettled,
    requestTenantLink,
    mutateState,
    notify,
  } = useApp();
  const isEn = language === "en";
  const t = TRANSLATIONS[language];
  const localizedTenantNav = useMemo(
    () => TENANT_NAV.map((item) => ({ ...item, label: t.tenantNav[item.to] || item.label })),
    [t]
  );

  // Strict account-linked data resolution — ZERO fallback to state.tenants[0] or state.rooms[0]!
  const tenantProfile = useMemo(
    () => TenantService.getCurrentTenantProfile(state, currentAccount),
    [state, currentAccount]
  );
  const tenantIds = useMemo(
    () => TenantService.getMatchingTenantIds(state, currentAccount),
    [state, currentAccount]
  );
  const contracts = useMemo(
    () => TenantService.getTenantContracts(state, tenantIds),
    [state, tenantIds]
  );
  const rooms = useMemo(
    () => TenantService.getTenantRooms(state, tenantIds),
    [state, tenantIds]
  );

  const [selectedContractId, setSelectedContractId] = useState<string>("");
  const activeContract = useMemo(() => {
    if (contracts.length === 0) return null;
    return (
      contracts.find((c) => c.id === selectedContractId) ||
      contracts.find((c) => ["ACTIVE", "EXPIRING_SOON"].includes(c.status)) ||
      contracts[0]
    );
  }, [contracts, selectedContractId]);

  const activeRoom = activeContract
    ? rooms.find((r) => r.id === activeContract.roomId) || state.rooms.find((r) => r.id === activeContract.roomId) || null
    : null;

  const invoices = useMemo(
    () => TenantService.getTenantInvoices(state, tenantIds, activeContract?.id),
    [state, tenantIds, activeContract?.id]
  );
  const payments = useMemo(
    () => TenantService.getTenantPayments(state, tenantIds, activeContract?.id),
    [state, tenantIds, activeContract?.id]
  );
  const deposits = useMemo(
    () => TenantService.getTenantDeposits(state, tenantIds, activeContract?.id),
    [state, tenantIds, activeContract?.id]
  );
  const tickets = useMemo(
    () => TenantService.getTenantMaintenanceTickets(state, tenantIds, activeRoom?.id),
    [state, tenantIds, activeRoom?.id]
  );
  const notifications = useMemo(
    () => TenantService.getTenantNotifications(state, currentAccount, tenantIds),
    [state, currentAccount, tenantIds]
  );
  const rentalHistory = useMemo(
    () => TenantService.getTenantRentalHistory(state, tenantIds),
    [state, tenantIds]
  );

  // Real meter readings for the tenant's active room (no hardcoded chart data!)
  const roomMeterReadings = useMemo(() => {
    if (!activeRoom) return [];
    return state.meterReadings
      .filter((m) => m.roomId === activeRoom.id && m.status !== "CANCELLED")
      .sort((a, b) => a.period.localeCompare(b.period));
  }, [state.meterReadings, activeRoom]);

  const utilityChart = useMemo(() => {
    const periods = Array.from(new Set(roomMeterReadings.map((m) => m.period))).sort();
    return periods.map((period) => {
      const elec = roomMeterReadings.find((m) => m.period === period && m.type === "electricity");
      const water = roomMeterReadings.find((m) => m.period === period && m.type === "water");
      return {
        period,
        kwh: elec?.consumption ?? 0,
        m3: water?.consumption ?? 0,
      };
    });
  }, [roomMeterReadings]);

  const [issueTitle, setIssueTitle] = useState("");
  const [issueCat, setIssueCat] = useState<"Điện" | "Nước" | "Máy lạnh" | "Nội thất" | "An ninh" | "Khác">("Máy lạnh");
  const [expTitle, setExpTitle] = useState("");
  const [expAmount, setExpAmount] = useState(150000);

  // Contract linking request state for unlinked accounts
  const [linkCode, setLinkCode] = useState("");
  const [linkPhoneLast4, setLinkPhoneLast4] = useState("");
  const [linkMessage, setLinkMessage] = useState<string | null>(null);

  const pendingLinkRequests = (state.tenantLinkRequests || []).filter(
    (r) => r.accountId === currentAccount.id
  );

  const section = pathname.replace("/tenant/", "").split("/")[0] || "dashboard";

  // Empty state for unlinked tenant accounts
  if (!tenantProfile && contracts.length === 0) {
    return (
      <PortalLayout portalName={t.portal.tenantPortalName} sectionLabel={t.nav.tenants} navItems={localizedTenantNav}>
        <div className="max-w-xl mx-auto p-6 sm:p-8 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-5">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-[#E5F8F2] text-[#007F64]">
              <Link2 className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-[#102A43] dark:text-white">
                {isEn
                  ? "Account not yet linked to a lease"
                  : "Tài khoản chưa liên kết hợp đồng thuê"}
              </h1>
              <p className="text-xs text-[#64748B] mt-1 leading-relaxed">
                {isEn
                  ? "To protect privacy and isolate tenant records, other tenants' contracts or invoices are never shown automatically. Please submit your lease code so the host can confirm the link."
                  : "Để bảo vệ quyền riêng tư và cách ly dữ liệu, hệ thống không tự động hiển thị hồ sơ hoặc hóa đơn của người khác. Vui lòng gửi mã hợp đồng để chủ nhà xác nhận liên kết."}
              </p>
            </div>
          </div>

          <div className="space-y-3 pt-2">
            <label className="block">
              <span className="text-xs font-medium text-[#64748B] block mb-1">
                {isEn ? "Lease code (e.g. HD-2026-000003)" : "Mã hợp đồng (vd: HD-2026-000003)"}
              </span>
              <input
                value={linkCode}
                onChange={(e) => setLinkCode(e.target.value)}
                placeholder="HD-2026-..."
                className="w-full px-3 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-mono"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#64748B] block mb-1">
                {isEn ? "Last 4 digits of registered phone" : "4 số cuối điện thoại đăng ký"}
              </span>
              <input
                value={linkPhoneLast4}
                onChange={(e) => setLinkPhoneLast4(e.target.value)}
                maxLength={4}
                placeholder={isEn ? "e.g. 0805" : "Vd: 0805"}
                className="w-full px-3 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-mono"
              />
            </label>
            <button
              onClick={() => {
                const res = requestTenantLink(linkCode, linkPhoneLast4, currentAccount.name);
                if (res.ok) {
                  setLinkMessage(
                    isEn
                      ? "Link request sent — waiting for host confirmation."
                      : "Đã gửi yêu cầu liên kết — đang chờ chủ nhà xác nhận."
                  );
                  setLinkCode("");
                  setLinkPhoneLast4("");
                } else {
                  setLinkMessage(res.error || (isEn ? "Unable to send request." : "Không thể gửi yêu cầu."));
                }
              }}
              className="w-full py-2.5 rounded-xl bg-[#102A43] text-white text-sm font-semibold hover:bg-[#007F64]"
            >
              {isEn ? "Send lease link request" : "Gửi yêu cầu liên kết hợp đồng"}
            </button>
            {linkMessage && (
              <p className="text-xs text-[#007F64] font-medium">{linkMessage}</p>
            )}
          </div>

          {pendingLinkRequests.length > 0 && (
            <div className="pt-4 border-t border-[#E2E8F0] dark:border-slate-800 space-y-2">
              <p className="text-xs font-semibold text-[#102A43] dark:text-white">
                {isEn ? "Submitted requests" : "Yêu cầu đã gửi"}
              </p>
              {pendingLinkRequests.map((req) => (
                <div key={req.id} className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-slate-800 flex items-center justify-between text-xs">
                  <span className="font-mono font-semibold">{req.contractCode}</span>
                  <span className={getStatusToneClass(req.status)}>{getStatusLabel(req.status, language)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </PortalLayout>
    );
  }

  const activeDeposit = deposits[0] || null;
  const depositLedger = activeDeposit ? DepositService.computeLedger(activeDeposit) : null;
  const unpaidInvoices = invoices.filter((i) => !["PAID", "CANCELLED", "DRAFT"].includes(i.status));
  const totalOutstanding = unpaidInvoices.reduce((s, i) => s + Math.max(0, i.totalAmount - i.paidAmount), 0);
  const currentUnpaid = unpaidInvoices[0];

  return (
    <PortalLayout
      portalName={tenantProfile?.fullName || currentAccount.name}
      sectionLabel={t.portal.tenantSection}
      navItems={localizedTenantNav}
    >
      {/* Multi-contract switcher */}
      {contracts.length > 1 && (
        <div className="mb-5 p-3 rounded-xl bg-[#F5F7FA] dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 flex flex-wrap items-center gap-3 text-xs">
          <span className="font-semibold text-[#102A43] dark:text-white">
            {isEn ? "Active lease:" : "Hợp đồng đang xem:"}
          </span>
          <select
            value={activeContract?.id || ""}
            onChange={(e) => setSelectedContractId(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
          >
            {contracts.map((c) => {
              const r = state.rooms.find((rm) => rm.id === c.roomId);
              return (
                <option key={c.id} value={c.id}>
                  {c.code} · {isEn ? "Room" : "Phòng"} {r?.code || c.roomId} ({getStatusLabel(c.status, language)})
                </option>
              );
            })}
          </select>
        </div>
      )}

      {section === "dashboard" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
              <p className="text-xs text-[#64748B]">{isEn ? "Current room" : "Phòng đang thuê"}</p>
              <p className="font-mono text-2xl font-bold text-[#102A43] dark:text-white mt-1">
                {activeRoom?.code || "—"}
              </p>
              <p className="text-xs text-[#64748B] mt-1">
                {activeRoom
                  ? `${formatArea(activeRoom.area)} · ${isEn ? `Floor ${activeRoom.floor}` : `Tầng ${activeRoom.floor}`}`
                  : isEn ? "No room linked" : "Chưa gắn phòng"}
              </p>
            </div>
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
              <p className="text-xs text-[#64748B]">{isEn ? "Balance due" : "Còn phải thanh toán"}</p>
              <p className="font-mono text-2xl font-bold text-[#007F64] mt-1 tabular-nums">
                {formatVND(totalOutstanding, false, language)}
              </p>
              <p className="text-xs text-[#64748B] mt-1">
                {currentUnpaid
                  ? isEn
                    ? `Next due: ${formatDateVN(currentUnpaid.dueDate)}`
                    : `Hạn gần nhất: ${formatDateVN(currentUnpaid.dueDate)}`
                  : isEn ? "All paid up" : "Đã thanh toán đủ"}
              </p>
            </div>
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
              <p className="text-xs text-[#64748B]">{isEn ? "Deposit held" : "Tiền cọc đang giữ"}</p>
              <p className="font-mono text-2xl font-bold text-[#102A43] dark:text-white mt-1 tabular-nums">
                {formatVND(depositLedger?.currentBalance ?? 0, false, language)}
              </p>
              <p className="text-xs text-[#64748B] mt-1">
                {depositLedger
                  ? getStatusLabel(depositLedger.derivedStatus, language)
                  : isEn ? "No deposit record" : "Không có hồ sơ cọc"}
              </p>
            </div>
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
              <p className="text-xs text-[#64748B]">{isEn ? "Open issues" : "Sự cố đang mở"}</p>
              <p className="font-mono text-2xl font-bold text-[#102A43] dark:text-white mt-1 tabular-nums">
                {tickets.filter((tk) => !["RESOLVED", "CLOSED", "CANCELLED"].includes(tk.status)).length}
              </p>
              <p className="text-xs text-[#64748B] mt-1">
                {isEn ? "Lease ends:" : "Hợp đồng hết hạn:"} {activeContract ? formatDateVN(activeContract.endDate) : "—"}
              </p>
            </div>
          </div>

          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            <h2 className="text-base font-semibold text-[#102A43] dark:text-white mb-4">
              {isEn
                ? "Actual utility usage (from meter readings)"
                : "Biểu đồ tiêu thụ điện nước thực tế (từ chỉ số công tơ)"}
            </h2>
            {utilityChart.length === 0 ? (
              <p className="text-sm text-[#64748B]">
                {isEn
                  ? "No meter reading data recorded for this room yet."
                  : "Chưa có dữ liệu ghi chỉ số công tơ cho phòng này."}
              </p>
            ) : (
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={utilityChart}>
                    <XAxis dataKey="period" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="kwh" name={isEn ? "Electricity (kWh)" : "Điện (kWh)"} fill="#00A982" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="m3" name={isEn ? "Water (m³)" : "Nước (m³)"} fill="#102A43" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      )}

      {section === "contracts" && (
        <div className="space-y-6">
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-4">
            <h2 className="text-base font-semibold text-[#102A43] dark:text-white">
              {isEn ? `Lease history (${rentalHistory.length})` : `Lịch sử hợp đồng thuê (${rentalHistory.length})`}
            </h2>
            {rentalHistory.length === 0 ? (
              <p className="text-sm text-[#64748B]">
                {isEn ? "No leases found." : "Chưa có hợp đồng thuê nào."}
              </p>
            ) : (
              <div className="divide-y divide-[#F1F5F9] dark:divide-slate-800 text-sm">
                {rentalHistory.map(({ contract, room, buildingName }) => (
                  <div key={contract.id} className="py-3.5 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-mono font-bold text-[#102A43] dark:text-white">
                        {contract.code} · {room?.code || contract.roomId}
                      </p>
                      <p className="text-xs text-[#64748B]">
                        {buildingName || "—"} · {formatDateVN(contract.startDate)} → {formatDateVN(contract.endDate)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono font-semibold tabular-nums">
                        {formatVND(contract.monthlyRent, false, language)}/{isEn ? "mo" : "tháng"}
                      </p>
                      <p className={`text-xs font-semibold ${getStatusToneClass(contract.status)}`}>
                        {getStatusLabel(contract.status, language)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {activeDeposit && depositLedger && (
            <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-4">
              <h2 className="text-base font-semibold text-[#102A43] dark:text-white flex items-center gap-2">
                <Shield className="w-4 h-4 text-[#00A982]" />{" "}
                {isEn ? "Your security deposit ledger" : "Sổ tiền cọc của bạn"}
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-slate-800">
                  <p className="text-[#64748B]">{isEn ? "Required deposit" : "Cọc yêu cầu"}</p>
                  <p className="font-mono font-bold mt-1">{formatVND(activeDeposit.requiredAmount, false, language)}</p>
                </div>
                <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-slate-800">
                  <p className="text-[#64748B]">{isEn ? "Paid" : "Đã nộp"}</p>
                  <p className="font-mono font-bold text-[#007F64] mt-1">{formatVND(depositLedger.totalReceipts, false, language)}</p>
                </div>
                <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-slate-800">
                  <p className="text-[#64748B]">{isEn ? "Deducted / refunded" : "Đã khấu trừ/hoàn"}</p>
                  <p className="font-mono font-bold mt-1">{formatVND(depositLedger.totalDeductions + depositLedger.totalRefunds, false, language)}</p>
                </div>
                <div className="p-3 rounded-xl bg-[#E5F8F2] dark:bg-emerald-950/30">
                  <p className="text-[#007F64]">{isEn ? "Balance held" : "Số dư đang giữ"}</p>
                  <p className="font-mono font-bold text-[#007F64] mt-1">{formatVND(depositLedger.currentBalance, false, language)}</p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {section === "invoices" && (
        <div className="space-y-4">
          {invoices.length === 0 ? (
            <div className="p-8 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 text-center text-sm text-[#64748B]">
              {isEn ? "No invoices issued for this lease yet." : "Chưa có hóa đơn nào cho hợp đồng này."}
            </div>
          ) : (
            invoices.map((inv) => {
              const remain = Math.max(0, inv.totalAmount - inv.paidAmount);
              return (
                <div key={inv.id} className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-mono font-bold text-base">
                        {inv.code} · {isEn ? "Period" : "Kỳ"} {inv.period}
                      </p>
                      <p className="text-xs text-[#64748B]">
                        {isEn ? "Due date:" : "Hạn thanh toán:"} {formatDateVN(inv.dueDate)}
                      </p>
                    </div>
                    <span className={`text-xs font-semibold ${getStatusToneClass(inv.status)}`}>
                      {getStatusLabel(inv.status, language)}
                    </span>
                  </div>
                  <div className="divide-y divide-[#F1F5F9] dark:divide-slate-800 text-xs">
                    {inv.items.map((it, idx) => (
                      <div key={`${it.label}-${idx}`} className="py-1.5 flex justify-between gap-2">
                        <div>
                          <span className="text-[#0F172A] dark:text-slate-200">{it.label}</span>
                          {it.calculationDetails && (
                            <span className="text-[#64748B] ml-2">({it.calculationDetails})</span>
                          )}
                        </div>
                        <span className="font-mono tabular-nums">{formatVND(it.amount, false, language)}</span>
                      </div>
                    ))}
                  </div>
                  <div className="pt-2 border-t border-[#E2E8F0] dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                    <p className="font-mono text-sm font-bold tabular-nums">
                      {isEn ? "Remaining due:" : "Còn phải trả:"} {formatVND(remain, false, language)}
                    </p>
                    {remain > 0 && !["CANCELLED", "DRAFT", "PENDING_DATA"].includes(inv.status) && (
                      <div className="flex flex-wrap gap-2">
                        <button
                          onClick={() => recordInvoicePayment(inv.id, Math.round(remain / 2), "qr_demo")}
                          className="px-3 py-2 rounded-xl border border-[#00A982] text-[#007F64] text-xs font-semibold"
                        >
                          {isEn ? "Pay 50% (Demo)" : "Trả 50% (Thử nghiệm)"}
                        </button>
                        <button
                          onClick={() => recordInvoicePayment(inv.id, remain, "qr_demo")}
                          className="px-4 py-2 rounded-xl bg-[#00A982] text-white text-xs font-semibold hover:bg-[#007F64]"
                        >
                          {isEn ? "Pay in full via QR (Demo)" : "Thanh toán đủ QR (Thử nghiệm)"}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}

          {payments.length > 0 && (
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
              <h3 className="text-sm font-semibold mb-3">
                {isEn ? "Payment receipts" : "Lịch sử biên nhận thanh toán"}
              </h3>
              <div className="divide-y divide-[#F1F5F9] dark:divide-slate-800 text-xs">
                {payments.map((p) => (
                  <div key={p.id} className="py-2 flex justify-between items-center">
                    <span>
                      <strong className="font-mono">{p.reference}</strong> · {formatDateVN(p.paidAt)} ·{" "}
                      {PAYMENT_METHOD_LABELS[p.method]?.[language] || p.method}
                    </span>
                    <span className="font-mono font-semibold text-[#007F64]">
                      {formatVND(p.amount, false, language)} ({getStatusLabel(p.status || "CONFIRMED", language)})
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {section === "utilities" && (
        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-4">
          <h2 className="text-base font-semibold">
            {isEn ? "Recorded utility meter readings" : "Chỉ số điện nước đã ghi nhận"}
          </h2>
          {roomMeterReadings.length === 0 ? (
            <p className="text-sm text-[#64748B]">
              {isEn ? "No utility readings recorded yet." : "Chưa có chỉ số điện nước nào được ghi."}
            </p>
          ) : (
            <div className="divide-y divide-[#F1F5F9] dark:divide-slate-800 text-sm">
              {roomMeterReadings.map((m) => (
                <div key={m.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold">
                      {isEn ? "Period" : "Kỳ"} {m.period} ·{" "}
                      {m.type === "electricity"
                        ? isEn ? "Electricity" : "Điện"
                        : isEn ? "Water" : "Nước"}
                    </p>
                    <p className="text-xs text-[#64748B] font-mono">
                      {m.previousReading} → {m.currentReading} ({m.type === "electricity" ? formatKwh(m.consumption) : `${m.consumption} m³`})
                    </p>
                  </div>
                  <span className="font-mono font-bold tabular-nums">{formatVND(m.amount, false, language)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {section === "maintenance" && (
        <div className="space-y-6">
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 flex flex-wrap gap-2.5">
            <select value={issueCat} onChange={(e) => setIssueCat(e.target.value as typeof issueCat)} className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm">
              {(["Máy lạnh", "Điện", "Nước", "Nội thất", "An ninh", "Khác"] as const).map((cat) => (
                <option key={cat} value={cat}>
                  {isEn ? ISSUE_CATEGORY_EN[cat] : cat}
                </option>
              ))}
            </select>
            <input value={issueTitle} onChange={(e) => setIssueTitle(e.target.value)} placeholder={isEn ? "Describe the issue in your room..." : "Mô tả sự cố trong phòng..."} className="flex-1 min-w-[200px] px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
            <button
              disabled={!activeRoom || !tenantProfile}
              onClick={() => {
                if (!issueTitle.trim() || !activeRoom || !tenantProfile) return;
                createMaintenanceTicket({
                  organizationId: activeRoom.organizationId,
                  roomId: activeRoom.id,
                  tenantId: tenantProfile.id,
                  reporterName: tenantProfile.fullName,
                  category: issueCat,
                  priority: "medium",
                  title: issueTitle.trim(),
                  description: issueTitle.trim(),
                  assignedTo: isEn ? "Pending assignment" : "Chờ phân công",
                  estimatedCost: 0,
                });
                setIssueTitle("");
              }}
              className="px-4 py-2 rounded-xl bg-[#102A43] text-white text-sm font-semibold disabled:opacity-50"
            >
              {isEn ? "Submit request" : "Gửi yêu cầu"}
            </button>
          </div>
          <div className="divide-y divide-[#E2E8F0] dark:divide-slate-800 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            {tickets.length === 0 ? (
              <p className="p-6 text-sm text-[#64748B]">
                {isEn ? "No maintenance requests yet." : "Không có yêu cầu bảo trì nào."}
              </p>
            ) : (
              tickets.map((tk) => (
                <div key={tk.id} className="p-4 flex items-center justify-between gap-3 text-sm">
                  <div>
                    <p className="font-semibold">{tk.title}</p>
                    <p className="text-xs text-[#64748B]">
                      {isEn ? ISSUE_CATEGORY_EN[tk.category] || tk.category : tk.category} · {tk.assignedTo} · {formatDateVN(tk.createdAt)}
                    </p>
                  </div>
                  <span className={`text-xs font-semibold ${getStatusToneClass(tk.status)}`}>{getStatusLabel(tk.status, language)}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {section === "expenses" && (
        <div className="space-y-6">
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 flex flex-wrap gap-2.5">
            <input value={expTitle} onChange={(e) => setExpTitle(e.target.value)} placeholder={isEn ? "Shared expense description..." : "Khoản chi chung..."} className="flex-1 min-w-[200px] px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
            <input type="number" step={10000} value={expAmount} onChange={(e) => setExpAmount(Number(e.target.value))} className="w-32 px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-sm" />
            <button
              onClick={() => {
                if (!expTitle.trim()) return;
                addSharedExpense(expTitle.trim(), expAmount, tenantProfile?.fullName || currentAccount.name, 2);
                setExpTitle("");
              }}
              className="px-4 py-2 rounded-xl bg-[#102A43] text-white text-sm font-semibold"
            >
              {isEn ? "Split expense" : "Chia chi phí"}
            </button>
          </div>
          <div className="divide-y divide-[#E2E8F0] dark:divide-slate-800 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            {state.sharedExpenses.map((e) => (
              <div key={e.id} className="p-4 flex items-center justify-between gap-3 text-sm">
                <div>
                  <p className="font-semibold">{e.title}</p>
                  <p className="text-xs text-[#64748B]">
                    {isEn
                      ? `Paid by ${e.paidBy} · Split ${e.splitCount} ways (${formatVND(Math.round(e.amount / e.splitCount), false, language)}/person)`
                      : `Trả bởi ${e.paidBy} · Chia ${e.splitCount} người (${formatVND(Math.round(e.amount / e.splitCount), false, language)}/người)`}
                  </p>
                </div>
                <button
                  onClick={() => toggleSharedExpenseSettled(e.id)}
                  className={`text-xs font-semibold px-3 py-1 rounded-lg ${e.settled ? "bg-[#E5F8F2] text-[#007F64]" : "bg-amber-50 text-amber-700"}`}
                >
                  {e.settled
                    ? isEn ? "Settled" : "Đã thanh toán"
                    : isEn ? "Mark settled" : "Đánh dấu đã chia"}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {section === "community" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-3">
              <h2 className="font-bold text-sm text-[#102A43] dark:text-white">
                {isEn ? "Building Notices & Surveys" : "Thông báo & Khảo sát cư dân"}
              </h2>
              {(state.communityPosts || []).map((post) => (
                <div key={post.id} className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#102A43] dark:text-white">{post.title}</span>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-[#E5F8F2] text-[#007F64]">{post.type}</span>
                  </div>
                  <p className="text-[#64748B]">{post.content}</p>
                  {post.type === "SURVEY" && (
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          mutateState((prev) => ({
                            ...prev,
                            communityPosts: (prev.communityPosts || []).map((p) =>
                              p.id === post.id ? { ...p, votesYes: (p.votesYes || 0) + 1 } : p
                            ),
                          }));
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#00A982] text-white text-[11px] font-semibold"
                      >
                        {isEn ? "Agree" : "Đồng ý"} ({post.votesYes || 0})
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          mutateState((prev) => ({
                            ...prev,
                            communityPosts: (prev.communityPosts || []).map((p) =>
                              p.id === post.id ? { ...p, votesNo: (p.votesNo || 0) + 1 } : p
                            ),
                          }));
                        }}
                        className="px-2.5 py-1 rounded-lg border border-[#CBD5E1] text-[11px] font-semibold"
                      >
                        {isEn ? "Disagree" : "Không đồng ý"} ({post.votesNo || 0})
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-3">
              <h2 className="font-bold text-sm text-[#102A43] dark:text-white">
                {isEn ? "Visitor Registration & Services" : "Đăng ký khách thăm & Đặt dịch vụ"}
              </h2>
              <button
                type="button"
                onClick={() => {
                  const visOrgId = activeContract?.organizationId || activeRoom?.organizationId || currentAccount.organizationId;
                  if (!visOrgId || !activeRoom) {
                    notify(isEn ? "No active room assigned." : "Chưa có phòng thuê đang hoạt động.", "warning");
                    return;
                  }
                  const rec = {
                    id: `vis-${Date.now()}`,
                    organizationId: visOrgId,
                    buildingId: activeRoom.buildingId,
                    roomId: activeRoom.id,
                    tenantId: tenantProfile?.id || currentAccount.id,
                    visitorName: isEn ? "Registered Guest (Demo)" : "Khách đến thăm (Demo)",
                    visitDate: new Date().toISOString().slice(0, 10),
                    purpose: isEn ? "Social visit (Demo)" : "Thăm thân (Demo)",
                    status: "REGISTERED" as const,
                  };
                  mutateState((prev) => ({
                    ...prev,
                    visitorRegistrations: [rec, ...(prev.visitorRegistrations || [])],
                  }));
                  notify(isEn ? "Visitor registered (demo)." : "Đã đăng ký khách đến thăm (demo).", "success");
                }}
                className="px-4 py-2 rounded-xl bg-[#102A43] text-white text-xs font-semibold"
              >
                {isEn ? "+ Quick Register Visitor" : "+ Đăng ký nhanh khách đến thăm"}
              </button>
              <div className="space-y-2 text-xs">
                {(state.visitorRegistrations || []).slice(0, 5).map((v) => (
                  <div key={v.id} className="p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 flex items-center justify-between">
                    <span>{v.visitorName} · {formatDateVN(v.visitDate)}</span>
                    <span className="font-semibold text-[#007F64]">{v.status}</span>
                  </div>
                ))}
              </div>
              <p className="text-[11px] text-[#64748B] pt-2 border-t border-[#F1F5F9] dark:border-slate-800">
                {isEn
                  ? "Service bookings registered:"
                  : "Đơn dịch vụ cư dân đã ghi nhận:"}{" "}
                <strong>{(state.serviceBookings || []).length}</strong>
              </p>
            </div>
          </div>
        </div>
      )}

      {(section === "store" || section === "cart" || section === "orders") && (
        <TenantStoreSection
          mode={section}
          activeRoom={activeRoom || null}
          activeContract={activeContract || null}
          tenantId={tenantProfile?.id || currentAccount.id}
        />
      )}

      {section === "loyalty" && (() => {
        const myPoints = (state.loyaltyPoints || [])
          .filter((lp) => lp.tenantId === (tenantProfile?.id || currentAccount.id))
          .reduce((s, lp) => s + lp.pointsDelta, 0);
        const vouchers = state.residentVouchers || [];
        return (
          <div className="space-y-4">
            <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-2">
              <p className="text-xs font-semibold text-[#007F64]">V3.2 Resident Super App (DEMO)</p>
              <h2 className="text-xl font-bold text-[#102A43] dark:text-white">
                {isEn ? "Resident Loyalty Points" : "Điểm thưởng cư dân"}
              </h2>
              <p className="font-mono text-3xl font-bold text-[#00A982]">{myPoints} {isEn ? "pts" : "điểm"}</p>
              <p className="text-xs text-[#64748B]">
                {isEn
                  ? "Demo points earned from on-time rent, Mini Mart, and services. No real cash redemption or financial liability."
                  : "Điểm thưởng minh họa từ thanh toán đúng hạn, Mini Mart và dịch vụ nội khu. Không quy đổi tiền mặt thật."}
              </p>
            </div>
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-2">
              <h3 className="text-sm font-bold text-[#102A43] dark:text-white">
                {isEn ? "Available demo vouchers" : "Ưu đãi voucher nội khu (Demo)"}
              </h3>
              {vouchers.length === 0 ? (
                <p className="text-xs text-[#64748B]">
                  {isEn ? "No demo vouchers issued yet." : "Chưa có voucher ưu đãi demo nào được phát hành."}
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {vouchers.map((v) => (
                    <div key={v.id} className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700">
                      <p className="font-bold">{v.title}</p>
                      <p className="font-mono text-[#007F64] mt-1">-{formatVND(v.discountAmount, false, language)} · {v.pointsCost} pts</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {section === "notifications" && (
        <div className="divide-y divide-[#E2E8F0] dark:divide-slate-800 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
          {notifications.length === 0 ? (
            <p className="p-6 text-sm text-[#64748B]">
              {isEn
                ? "No personal notifications for this account."
                : "Không có thông báo riêng nào cho tài khoản này."}
            </p>
          ) : (
            notifications.map((n) => (
              <div key={n.id} className="p-4 text-sm">
                <p className="font-semibold text-[#102A43] dark:text-white">{n.title}</p>
                <p className="text-xs text-[#64748B] mt-0.5">{n.body}</p>
              </div>
            ))
          )}
        </div>
      )}
    </PortalLayout>
  );
}
