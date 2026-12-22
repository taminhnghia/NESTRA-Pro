import { useMemo, useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import {
  Briefcase,
  Building2,
  Calculator,
  Handshake,
  LayoutDashboard,
  ShieldAlert,
  UserPlus,
  Wallet,
} from "lucide-react";
import { PortalLayout, PortalNavItem } from "@/src/components/layout/PortalLayout";
import { useApp } from "@/src/contexts/AppContext";
import { AccessScopeService } from "@/src/services/AccessScopeService";
import { BrokerNetworkService } from "@/src/services/BrokerNetworkService";
import { CommissionService } from "@/src/services/CommissionService";
import { GLOBAL_ADMIN_ROLES } from "@/src/services/PermissionService";
import { formatDateVN, formatVND } from "@/src/utils/format";
import { localizeAddress, localizeListingTitle } from "@/src/i18n/contentLocalizer";
import { COMMISSION_TYPE_LABELS } from "@/src/i18n/adminTranslations";

const BROKER_STATUS_MAP: Record<string, { vi: string; en: string }> = {
  PROTECTED: { vi: "Đang bảo hộ", en: "Protected" },
  CONFLICT: { vi: "Trùng lặp", en: "Conflict" },
  EXPIRED: { vi: "Hết hạn", en: "Expired" },
  CONVERTED: { vi: "Đã chuyển đổi", en: "Converted" },
  PENDING: { vi: "Chờ duyệt", en: "Pending" },
  PENDING_ELIGIBILITY: { vi: "Chờ đủ điều kiện", en: "Pending eligibility" },
  ELIGIBLE: { vi: "Đủ điều kiện", en: "Eligible" },
  APPROVED: { vi: "Đã duyệt", en: "Approved" },
  PARTIALLY_PAID: { vi: "Đã chi một phần", en: "Partially paid" },
  PAID: { vi: "Đã chi trả", en: "Paid" },
  DISPUTED: { vi: "Đang tranh chấp", en: "Disputed" },
  REVERSED: { vi: "Đã đảo/thu hồi", en: "Reversed" },
  AVAILABLE: { vi: "Còn trống", en: "Available" },
  OCCUPIED: { vi: "Đang ở", en: "Occupied" },
  RESERVED: { vi: "Đã giữ chỗ", en: "Reserved" },
  MAINTENANCE: { vi: "Bảo trì", en: "Maintenance" },
  EXCLUSIVE: { vi: "Độc quyền", en: "Exclusive" },
  NON_EXCLUSIVE: { vi: "Không độc quyền", en: "Non-exclusive" },
  AGENCY_OWNER: { vi: "Chủ sàn liên kết", en: "Agency owner" },
  INDEPENDENT: { vi: "Môi giới độc lập", en: "Independent broker" },
  INDEPENDENT_BROKER: { vi: "Môi giới độc lập", en: "Independent broker" },
  NEW: { vi: "Mới", en: "New" },
  VIEWING: { vi: "Đã xem phòng", en: "Viewing" },
  DEPOSIT: { vi: "Đặt cọc", en: "Deposit" },
  SIGNED: { vi: "Đã ký hợp đồng", en: "Signed" },
  WON: { vi: "Thành công", en: "Won" },
  LOST: { vi: "Thất bại", en: "Lost" },
};

function labelBrokerToken(val: string, isEn: boolean): string {
  const m = BROKER_STATUS_MAP[val.toUpperCase()];
  if (m) return isEn ? m.en : m.vi;
  return val;
}

export function BrokerPortal() {
  const { state, currentAccount, registerBrokerLead, createLeadDispute, language } = useApp();
  const isEn = language === "en";
  const isAdmin = GLOBAL_ADMIN_ROLES.includes(currentAccount.role);
  const [adminSelectedBrokerId, setAdminSelectedBrokerId] = useState<string>("");

  const auth = useMemo(
    () =>
      AccessScopeService.resolveAuthorizedBroker(
        currentAccount,
        state.brokers || [],
        isAdmin ? adminSelectedBrokerId || undefined : undefined
      ),
    [currentAccount, state.brokers, isAdmin, adminSelectedBrokerId]
  );

  const broker = auth.broker;

  const inventory = useMemo(
    () =>
      broker
        ? BrokerNetworkService.getAssignedInventory({
            broker,
            assignments: state.brokerAssignments || [],
            rooms: state.rooms,
            listings: state.listings,
          })
        : [],
    [broker, state.brokerAssignments, state.rooms, state.listings]
  );

  const myLeads = useMemo(() => {
    if (!broker) return [];
    return (state.brokerLeads || []).filter(
      (l) =>
        l.brokerId === broker.id ||
        (broker.brokerType === "AGENCY_OWNER" && Boolean(broker.agencyId) && l.agencyId === broker.agencyId)
    );
  }, [state.brokerLeads, broker]);

  const myDeals = useMemo(() => {
    if (!broker) return [];
    return (state.brokerDeals || []).filter(
      (d) =>
        d.brokerId === broker.id ||
        (broker.brokerType === "AGENCY_OWNER" && Boolean(broker.agencyId) && d.agencyId === broker.agencyId)
    );
  }, [state.brokerDeals, broker]);

  const myCommissions = useMemo(() => {
    if (!broker) return [];
    return (state.commissionEntitlements || []).filter(
      (c) =>
        c.brokerId === broker.id ||
        (broker.brokerType === "AGENCY_OWNER" && Boolean(broker.agencyId) && c.agencyId === broker.agencyId)
    );
  }, [state.commissionEntitlements, broker]);

  const [leadForm, setLeadForm] = useState({
    customerName: "",
    phone: "",
    preferredArea: "Quận 3",
    budgetMax: 5000000,
    protectionHours: 72,
    consentGranted: true,
  });
  const [lastConflictId, setLastConflictId] = useState<string | null>(null);
  const [disputeReason, setDisputeReason] = useState("");
  const [calcRent, setCalcRent] = useState(5000000);
  const [calcTerm, setCalcTerm] = useState(12);

  const navItems: PortalNavItem[] = isEn
    ? [
        { to: "/broker/dashboard", label: "Broker Overview", icon: LayoutDashboard },
        { to: "/broker/inventory", label: "Assigned Rooms", icon: Building2 },
        { to: "/broker/leads", label: "Lead Protection", icon: UserPlus },
        { to: "/broker/deals", label: "Deals Pipeline", icon: Handshake },
        { to: "/broker/calculator", label: "Commission Calc", icon: Calculator },
        { to: "/broker/commissions", label: "Earnings", icon: Wallet },
      ]
    : [
        { to: "/broker/dashboard", label: "Tổng quan môi giới", icon: LayoutDashboard },
        { to: "/broker/inventory", label: "Kho phòng được giao", icon: Building2 },
        { to: "/broker/leads", label: "Bảo hộ khách hàng", icon: UserPlus },
        { to: "/broker/deals", label: "Giao dịch", icon: Handshake },
        { to: "/broker/calculator", label: "Tính nhanh hoa hồng", icon: Calculator },
        { to: "/broker/commissions", label: "Hoa hồng & Quyết toán", icon: Wallet },
      ];

  if (!broker) {
    return (
      <PortalLayout
        portalName={isEn ? "Broker Portal" : "Cổng Môi giới"}
        sectionLabel={isEn ? "Strict Broker Isolation" : "Cách ly môi giới"}
        navItems={navItems}
      >
        <div className="max-w-xl mx-auto p-6 rounded-2xl bg-white dark:bg-slate-900 border border-[#FF6846]/30 space-y-4">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-6 h-6 text-[#FF6846] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h2 className="font-bold text-[#102A43] dark:text-white">
                {isEn ? "No Linked Broker Profile" : "Chưa liên kết hồ sơ Môi giới"}
              </h2>
              <p className="text-sm text-[#64748B]">{auth.check.reason}</p>
            </div>
          </div>

          {isAdmin && (state.brokers || []).length > 0 && (
            <div className="pt-3 border-t border-[#E2E8F0] dark:border-slate-800 space-y-2">
              <label className="text-xs font-semibold text-[#102A43] dark:text-slate-200 block">
                {isEn ? "Admin explicit broker selection" : "Quản trị viên chọn rõ một hồ sơ môi giới"}
              </label>
              <select
                value={adminSelectedBrokerId}
                onChange={(e) => setAdminSelectedBrokerId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent text-sm"
              >
                <option value="">{isEn ? "-- Select Broker --" : "-- Chọn hồ sơ môi giới --"}</option>
                {(state.brokers || []).map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.brokerCode} · {b.fullName}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </PortalLayout>
    );
  }

  const handleRegisterLead = (e: React.FormEvent) => {
    e.preventDefault();
    if (!leadForm.customerName.trim() || !leadForm.phone.trim()) return;
    const orgId = currentAccount.organizationId || "";
    if (!orgId) return;
    const res = registerBrokerLead({
      organizationId: orgId,
      brokerId: broker.id,
      agencyId: broker.agencyId,
      customerName: leadForm.customerName,
      rawPhoneOrEmail: leadForm.phone,
      preferredArea: leadForm.preferredArea,
      budgetMax: leadForm.budgetMax,
      occupants: 1,
      vehicles: 1,
      protectionHours: leadForm.protectionHours,
      consentGranted: leadForm.consentGranted,
    });
    if (res.ok) {
      setLeadForm((f) => ({ ...f, customerName: "", phone: "" }));
      setLastConflictId(null);
    } else if (res.duplicate && res.conflictRegistrationId) {
      setLastConflictId(res.conflictRegistrationId);
    }
  };

  const simOrgId = currentAccount.organizationId || "";
  const simBuildingId = state.buildings.find((b) => b.organizationId === simOrgId)?.id || "";
  const simPolicy = CommissionService.resolvePolicy(state.commissionPolicies || [], {
    organizationId: simOrgId,
    commissionType: "RENTAL_COMMISSION",
    monthlyRent: calcRent,
    rentalTermMonths: calcTerm,
    buildingId: simBuildingId,
  });
  const simCalc = simPolicy
    ? CommissionService.calculate(simPolicy, {
        organizationId: simOrgId,
        commissionType: "RENTAL_COMMISSION",
        monthlyRent: calcRent,
        rentalTermMonths: calcTerm,
        buildingId: simBuildingId,
      })
    : null;

  return (
    <PortalLayout
      portalName={isEn ? "Broker Portal" : "Cổng Môi giới"}
      sectionLabel={`${broker.brokerCode} · ${broker.referralCode}`}
      navItems={navItems}
    >
      <div className="space-y-6">
        {isAdmin && (
          <div className="flex justify-end">
            <select
              value={adminSelectedBrokerId}
              onChange={(e) => setAdminSelectedBrokerId(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            >
              {(state.brokers || []).map((b) => (
                <option key={b.id} value={b.id}>
                  {b.brokerCode} · {b.fullName}
                </option>
              ))}
            </select>
          </div>
        )}

        <Routes>
          <Route index element={<Navigate to="/broker/dashboard" replace />} />
          <Route
            path="dashboard"
            element={
              <div className="space-y-6">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
                    <p className="text-xs text-[#64748B]">{isEn ? "Assigned rooms" : "Phòng được giao"}</p>
                    <p className="font-mono text-2xl font-bold text-[#102A43] dark:text-white mt-1 tabular-nums">{inventory.length}</p>
                  </div>
                  <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
                    <p className="text-xs text-[#64748B]">{isEn ? "Protected leads" : "Khách đang bảo hộ"}</p>
                    <p className="font-mono text-2xl font-bold text-[#102A43] dark:text-white mt-1 tabular-nums">{myLeads.length}</p>
                  </div>
                  <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
                    <p className="text-xs text-[#64748B]">{isEn ? "Estimated commission" : "Hoa hồng dự kiến"}</p>
                    <p className="font-mono text-2xl font-bold text-[#007F64] mt-1 tabular-nums">
                      {formatVND(myDeals.reduce((s, d) => s + d.estimatedCommission, 0), false, language)}
                    </p>
                  </div>
                  <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
                    <p className="text-xs text-[#64748B]">{isEn ? "Approved / Paid commission" : "Hoa hồng đã duyệt / nhận"}</p>
                    <p className="font-mono text-2xl font-bold text-[#102A43] dark:text-white mt-1 tabular-nums">
                      {formatVND(myCommissions.reduce((s, c) => s + c.grossAmount, 0), false, language)}
                    </p>
                  </div>
                </div>
                <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Briefcase className="w-5 h-5 text-[#00A982]" />
                    <div>
                      <p className="font-bold text-sm text-[#102A43] dark:text-white">
                        {broker.fullName} ({labelBrokerToken(broker.brokerType, isEn)})
                      </p>
                      <p className="text-xs text-[#64748B]">
                        {isEn ? "Referral code:" : "Mã giới thiệu:"}{" "}
                        <span className="font-mono font-semibold">{broker.referralCode}</span> ·{" "}
                        {isEn ? "Areas:" : "Khu vực:"}{" "}
                        {broker.workingAreas.map((a) => localizeAddress(a, language)).join(", ")}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            }
          />
          <Route
            path="inventory"
            element={
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {inventory.map(({ assignment, room, listing }) => (
                  <div key={assignment.id} className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold text-[#007F64]">{room.code}</span>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#E5F8F2] text-[#007F64]">
                        {labelBrokerToken(assignment.exclusivity, isEn)}
                      </span>
                    </div>
                    <p className="font-bold text-sm text-[#102A43] dark:text-white">
                      {listing ? localizeListingTitle(listing, language) : isEn ? `Room ${room.code}` : `Phòng ${room.code}`}
                    </p>
                    <p className="font-mono text-base font-bold text-[#007F64] tabular-nums">
                      {formatVND(room.baseRent, false, language)}/{isEn ? "mo" : "tháng"}
                    </p>
                    <p className="text-xs text-[#64748B]">
                      {isEn ? "Live status:" : "Trạng thái thật:"} {labelBrokerToken(room.status, isEn)} ·{" "}
                      {isEn ? "Area:" : "Diện tích:"} {room.area}m²
                    </p>
                  </div>
                ))}
              </div>
            }
          />
          <Route
            path="leads"
            element={
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <form onSubmit={handleRegisterLead} className="lg:col-span-5 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-3 text-sm">
                  <h2 className="font-bold text-[#102A43] dark:text-white">
                    {isEn ? "Register Lead Protection (Privacy-safe)" : "Đăng ký bảo hộ khách hàng (Ẩn thông tin nhạy cảm)"}
                  </h2>
                  <input required placeholder={isEn ? "Customer name" : "Tên khách hàng"} value={leadForm.customerName} onChange={(e) => setLeadForm({ ...leadForm, customerName: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent" />
                  <input required placeholder={isEn ? "Phone number (e.g. 0908555312 to test duplicate)" : "Số điện thoại (vd: 0908555312 để kiểm tra trùng)"} value={leadForm.phone} onChange={(e) => setLeadForm({ ...leadForm, phone: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent font-mono" />
                  <div className="grid grid-cols-2 gap-2">
                    <input placeholder={isEn ? "Preferred area" : "Khu vực"} value={leadForm.preferredArea} onChange={(e) => setLeadForm({ ...leadForm, preferredArea: e.target.value })} className="px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent" />
                    <select value={leadForm.protectionHours} onChange={(e) => setLeadForm({ ...leadForm, protectionHours: Number(e.target.value) })} className="px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent">
                      <option value={24}>{isEn ? "24 hours" : "Bảo hộ 24 giờ"}</option>
                      <option value={48}>{isEn ? "48 hours" : "Bảo hộ 48 giờ"}</option>
                      <option value={72}>{isEn ? "72 hours" : "Bảo hộ 72 giờ"}</option>
                      <option value={168}>{isEn ? "7 days" : "Bảo hộ 7 ngày"}</option>
                      <option value={360}>{isEn ? "15 days" : "Bảo hộ 15 ngày"}</option>
                      <option value={720}>{isEn ? "30 days" : "Bảo hộ 30 ngày"}</option>
                    </select>
                  </div>
                  <label className="flex items-center gap-2 text-xs text-[#64748B]">
                    <input type="checkbox" checked={leadForm.consentGranted} onChange={(e) => setLeadForm({ ...leadForm, consentGranted: e.target.checked })} />
                    {isEn ? "Customer consented to share contact details" : "Khách hàng đã đồng ý chia sẻ thông tin liên hệ"}
                  </label>
                  <button type="submit" className="w-full py-2.5 rounded-xl bg-[#00A982] hover:bg-[#007F64] text-white font-semibold">
                    {isEn ? "Register & Protect Lead" : "Đăng ký & Bảo hộ khách"}
                  </button>
                  {lastConflictId && (
                    <div className="space-y-2 pt-2 border-t border-[#E2E8F0] dark:border-slate-800">
                      <input
                        placeholder={isEn ? "Enter dispute reason / proof..." : "Nhập lý do / bằng chứng tranh chấp..."}
                        value={disputeReason}
                        onChange={(e) => setDisputeReason(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-[#FF6846]/40 bg-transparent text-xs"
                      />
                      <button
                        type="button"
                        disabled={!disputeReason.trim()}
                        onClick={() => {
                          if (!disputeReason.trim()) return;
                          createLeadDispute(lastConflictId, broker.id, "brk-1", disputeReason.trim());
                          setLastConflictId(null);
                          setDisputeReason("");
                        }}
                        className="w-full py-2 rounded-xl bg-[#FFF1EE] text-[#FF6846] disabled:opacity-50 text-xs font-semibold flex items-center justify-center gap-1.5"
                      >
                        <ShieldAlert className="w-4 h-4" /> {isEn ? "Open protection dispute" : "Mở tranh chấp quyền bảo hộ"}
                      </button>
                    </div>
                  )}
                </form>
                <div className="lg:col-span-7 overflow-x-auto rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
                  <table className="w-full text-sm">
                    <thead className="text-xs text-[#64748B] border-b border-[#E2E8F0] dark:border-slate-800">
                      <tr>
                        <th className="text-left p-4">{isEn ? "Code" : "Mã"}</th>
                        <th className="text-left p-4">{isEn ? "Customer" : "Khách hàng"}</th>
                        <th className="text-left p-4">{isEn ? "Contact (masked)" : "Liên hệ (ẩn)"}</th>
                        <th className="text-left p-4">{isEn ? "Area" : "Khu vực"}</th>
                        <th className="text-left p-4">{isEn ? "Status" : "Trạng thái"}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
                      {myLeads.map((l) => (
                        <tr key={l.id}>
                          <td className="p-4 font-mono text-xs">{l.leadCode}</td>
                          <td className="p-4 font-medium">{l.customerName}</td>
                          <td className="p-4 font-mono text-xs">{l.contactMasked}</td>
                          <td className="p-4 text-xs">{localizeAddress(l.preferredArea, language)}</td>
                          <td className="p-4 text-xs font-semibold text-[#007F64]">{labelBrokerToken(l.status, isEn)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            }
          />
          <Route
            path="deals"
            element={
              <div className="overflow-x-auto rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
                <table className="w-full text-sm">
                  <thead className="text-xs text-[#64748B] border-b border-[#E2E8F0] dark:border-slate-800">
                    <tr>
                      <th className="text-left p-4">{isEn ? "Deal code" : "Mã giao dịch"}</th>
                      <th className="text-left p-4">{isEn ? "Created" : "Ngày tạo"}</th>
                      <th className="text-right p-4">{isEn ? "Rent" : "Giá thuê"}</th>
                      <th className="text-right p-4">{isEn ? "Term" : "Kỳ hạn"}</th>
                      <th className="text-right p-4">{isEn ? "Est. commission" : "Hoa hồng dự kiến"}</th>
                      <th className="text-left p-4">{isEn ? "Stage" : "Giai đoạn"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
                    {myDeals.map((d) => (
                      <tr key={d.id}>
                        <td className="p-4 font-mono text-xs">{d.dealNumber}</td>
                        <td className="p-4 text-xs">{formatDateVN(d.createdAt)}</td>
                        <td className="p-4 text-right font-mono tabular-nums">{formatVND(d.monthlyRent, false, language)}</td>
                        <td className="p-4 text-right font-mono">{d.rentalTermMonths}{isEn ? "m" : "T"}</td>
                        <td className="p-4 text-right font-mono font-bold text-[#007F64] tabular-nums">{formatVND(d.estimatedCommission, false, language)}</td>
                        <td className="p-4 text-xs font-semibold">{labelBrokerToken(d.stage, isEn)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            }
          />
          <Route
            path="calculator"
            element={
              <div className="max-w-xl p-6 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-4">
                <h2 className="font-bold text-[#102A43] dark:text-white">
                  {isEn ? "Quick Commission Calculator (Policy-based)" : "Tính nhanh hoa hồng thuê phòng (theo chính sách)"}
                </h2>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <label className="space-y-1">
                    <span className="text-xs text-[#64748B]">{isEn ? "Monthly rent" : "Giá thuê / tháng"}</span>
                    <input type="number" step={100000} value={calcRent} onChange={(e) => setCalcRent(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent font-mono" />
                  </label>
                  <label className="space-y-1">
                    <span className="text-xs text-[#64748B]">{isEn ? "Lease term (months)" : "Kỳ hạn hợp đồng (tháng)"}</span>
                    <input type="number" min={1} max={36} value={calcTerm} onChange={(e) => setCalcTerm(Number(e.target.value) || 1)} className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent font-mono" />
                  </label>
                </div>
                {simCalc && (
                  <div className="p-4 rounded-xl bg-[#E5F8F2]/60 dark:bg-emerald-950/30 space-y-1">
                    <p className="text-xs text-[#007F64] font-semibold">
                      {isEn ? "Applied policy:" : "Chính sách áp dụng:"} {simCalc.policySnapshot.name}
                    </p>
                    <p className="font-mono text-2xl font-bold text-[#007F64] tabular-nums">{formatVND(simCalc.grossAmount, false, language)}</p>
                    <p className="text-xs text-[#64748B]">{simCalc.explanation}</p>
                  </div>
                )}
              </div>
            }
          />
          <Route
            path="commissions"
            element={
              <div className="space-y-4">
                {myCommissions.map((c) => (
                  <div key={c.id} className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-2 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs text-[#007F64]">
                        {c.policySnapshot.code} · {COMMISSION_TYPE_LABELS[c.commissionType]?.[language] || c.commissionType}
                      </span>
                      <span className="text-xs font-bold">{labelBrokerToken(c.status, isEn)}</span>
                    </div>
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="font-mono text-xl font-bold text-[#102A43] dark:text-white tabular-nums">{formatVND(c.grossAmount, false, language)}</p>
                      <p className="text-xs text-[#64748B]">
                        {isEn ? "Paid:" : "Đã nhận:"} <span className="font-mono text-[#007F64] font-semibold">{formatVND(c.paidAmount, false, language)}</span> ·{" "}
                        {isEn ? "Remaining:" : "Còn lại:"} <span className="font-mono font-semibold">{formatVND(c.remainingAmount, false, language)}</span>
                      </p>
                    </div>
                    <p className="text-xs text-[#64748B]">{c.explanation}</p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      {c.splits.map((s) => (
                        <span key={s.recipientId} className="px-2.5 py-1 rounded-lg bg-[#F5F7FA] dark:bg-slate-800 text-xs">
                          {s.recipientName} ({s.percent}%): <strong className="font-mono">{formatVND(s.amount, false, language)}</strong>
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            }
          />
        </Routes>
      </div>
    </PortalLayout>
  );
}
