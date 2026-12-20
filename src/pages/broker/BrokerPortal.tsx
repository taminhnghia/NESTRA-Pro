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
import { BrokerNetworkService } from "@/src/services/BrokerNetworkService";
import { CommissionService } from "@/src/services/CommissionService";
import { formatDateVN, formatVND } from "@/src/utils/format";

export function BrokerPortal() {
  const { state, currentAccount, registerBrokerLead, createLeadDispute, language } = useApp();
  const broker = useMemo(
    () =>
      (state.brokers || []).find((b) => b.id === currentAccount.brokerId) ||
      (state.brokers || []).find((b) => b.accountId === currentAccount.id) ||
      state.brokers?.[0],
    [state.brokers, currentAccount]
  );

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

  const myLeads = useMemo(
    () =>
      (state.brokerLeads || []).filter(
        (l) => !broker || l.brokerId === broker.id || (broker.brokerType === "AGENCY_OWNER" && l.agencyId === broker.agencyId)
      ),
    [state.brokerLeads, broker]
  );

  const myDeals = useMemo(
    () =>
      (state.brokerDeals || []).filter(
        (d) => !broker || d.brokerId === broker.id || (broker.brokerType === "AGENCY_OWNER" && d.agencyId === broker.agencyId)
      ),
    [state.brokerDeals, broker]
  );

  const myCommissions = useMemo(
    () =>
      (state.commissionEntitlements || []).filter(
        (c) => !broker || c.brokerId === broker.id || (broker.brokerType === "AGENCY_OWNER" && c.agencyId === broker.agencyId)
      ),
    [state.commissionEntitlements, broker]
  );

  const [leadForm, setLeadForm] = useState({
    customerName: "",
    phone: "",
    preferredArea: "Quận 3",
    budgetMax: 5000000,
    protectionHours: 72,
    consentGranted: true,
  });
  const [lastConflictId, setLastConflictId] = useState<string | null>(null);
  const [calcRent, setCalcRent] = useState(5000000);
  const [calcTerm, setCalcTerm] = useState(12);

  const navItems: PortalNavItem[] =
    language === "en"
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
          { to: "/broker/leads", label: "CRM & Bảo hộ Lead", icon: UserPlus },
          { to: "/broker/deals", label: "Giao dịch (Deals)", icon: Handshake },
          { to: "/broker/calculator", label: "Tính nhanh hoa hồng", icon: Calculator },
          { to: "/broker/commissions", label: "Hoa hồng & Quyết toán", icon: Wallet },
        ];

  const handleRegisterLead = (e: React.FormEvent) => {
    e.preventDefault();
    if (!broker || !leadForm.customerName.trim() || !leadForm.phone.trim()) return;
    const res = registerBrokerLead({
      organizationId: "org-1",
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

  const simPolicy = CommissionService.resolvePolicy(state.commissionPolicies || [], {
    organizationId: "org-1",
    commissionType: "RENTAL_COMMISSION",
    monthlyRent: calcRent,
    rentalTermMonths: calcTerm,
    buildingId: "bld-1",
  });
  const simCalc = simPolicy
    ? CommissionService.calculate(simPolicy, {
        organizationId: "org-1",
        commissionType: "RENTAL_COMMISSION",
        monthlyRent: calcRent,
        rentalTermMonths: calcTerm,
        buildingId: "bld-1",
      })
    : null;

  return (
    <PortalLayout
      portalName={language === "en" ? "Broker Portal" : "Cổng Môi giới"}
      sectionLabel={broker ? `${broker.brokerCode} · ${broker.referralCode}` : "Broker Network"}
      navItems={navItems}
    >
      <div className="space-y-6">
        <Routes>
          <Route index element={<Navigate to="/broker/dashboard" replace />} />
          <Route
            path="dashboard"
            element={
              <div className="space-y-6">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
                    <p className="text-xs text-[#64748B]">Phòng được giao</p>
                    <p className="font-mono text-2xl font-bold text-[#102A43] dark:text-white mt-1 tabular-nums">{inventory.length}</p>
                  </div>
                  <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
                    <p className="text-xs text-[#64748B]">Lead đang bảo hộ</p>
                    <p className="font-mono text-2xl font-bold text-[#102A43] dark:text-white mt-1 tabular-nums">{myLeads.length}</p>
                  </div>
                  <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
                    <p className="text-xs text-[#64748B]">Hoa hồng dự kiến</p>
                    <p className="font-mono text-2xl font-bold text-[#007F64] mt-1 tabular-nums">
                      {formatVND(myDeals.reduce((s, d) => s + d.estimatedCommission, 0), false, language)}
                    </p>
                  </div>
                  <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
                    <p className="text-xs text-[#64748B]">Hoa hồng đã duyệt</p>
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
                        {broker?.fullName} ({broker?.brokerType})
                      </p>
                      <p className="text-xs text-[#64748B]">Mã giới thiệu: <span className="font-mono font-semibold">{broker?.referralCode}</span> · Khu vực: {broker?.workingAreas.join(", ")}</p>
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
                        {assignment.exclusivity}
                      </span>
                    </div>
                    <p className="font-bold text-sm text-[#102A43] dark:text-white">{listing?.title || `Phòng ${room.code}`}</p>
                    <p className="font-mono text-base font-bold text-[#007F64] tabular-nums">{formatVND(room.baseRent, false, language)}/tháng</p>
                    <p className="text-xs text-[#64748B]">Trạng thái thật: {room.status} · Diện tích: {room.area}m²</p>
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
                  <h2 className="font-bold text-[#102A43] dark:text-white">Đăng ký bảo hộ Lead (PII-Safe)</h2>
                  <input required placeholder="Tên khách hàng" value={leadForm.customerName} onChange={(e) => setLeadForm({ ...leadForm, customerName: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent" />
                  <input required placeholder="Số điện thoại (vd: 0908555312 để test trùng)" value={leadForm.phone} onChange={(e) => setLeadForm({ ...leadForm, phone: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent font-mono" />
                  <div className="grid grid-cols-2 gap-2">
                    <input placeholder="Khu vực" value={leadForm.preferredArea} onChange={(e) => setLeadForm({ ...leadForm, preferredArea: e.target.value })} className="px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent" />
                    <select value={leadForm.protectionHours} onChange={(e) => setLeadForm({ ...leadForm, protectionHours: Number(e.target.value) })} className="px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent">
                      <option value={24}>Bảo hộ 24 giờ</option>
                      <option value={48}>Bảo hộ 48 giờ</option>
                      <option value={72}>Bảo hộ 72 giờ</option>
                      <option value={168}>Bảo hộ 7 ngày</option>
                      <option value={360}>Bảo hộ 15 ngày</option>
                      <option value={720}>Bảo hộ 30 ngày</option>
                    </select>
                  </div>
                  <label className="flex items-center gap-2 text-xs text-[#64748B]">
                    <input type="checkbox" checked={leadForm.consentGranted} onChange={(e) => setLeadForm({ ...leadForm, consentGranted: e.target.checked })} />
                    Khách hàng đã đồng ý chia sẻ thông tin liên hệ
                  </label>
                  <button type="submit" className="w-full py-2.5 rounded-xl bg-[#00A982] hover:bg-[#007F64] text-white font-semibold">
                    Đăng ký & Bảo hộ khách
                  </button>
                  {lastConflictId && broker && (
                    <button
                      type="button"
                      onClick={() => {
                        createLeadDispute(lastConflictId, broker.id, "brk-1", "Yêu cầu kiểm tra bằng chứng giới thiệu trước.");
                        setLastConflictId(null);
                      }}
                      className="w-full py-2 rounded-xl bg-[#FFF1EE] text-[#FF6846] text-xs font-semibold flex items-center justify-center gap-1.5"
                    >
                      <ShieldAlert className="w-4 h-4" /> Mở tranh chấp quyền bảo hộ
                    </button>
                  )}
                </form>
                <div className="lg:col-span-7 overflow-x-auto rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
                  <table className="w-full text-sm">
                    <thead className="text-xs text-[#64748B] border-b border-[#E2E8F0] dark:border-slate-800">
                      <tr>
                        <th className="text-left p-4">Mã</th>
                        <th className="text-left p-4">Khách hàng</th>
                        <th className="text-left p-4">Liên hệ (ẩn)</th>
                        <th className="text-left p-4">Khu vực</th>
                        <th className="text-left p-4">Trạng thái</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
                      {myLeads.map((l) => (
                        <tr key={l.id}>
                          <td className="p-4 font-mono text-xs">{l.leadCode}</td>
                          <td className="p-4 font-medium">{l.customerName}</td>
                          <td className="p-4 font-mono text-xs">{l.contactMasked}</td>
                          <td className="p-4 text-xs">{l.preferredArea}</td>
                          <td className="p-4 text-xs font-semibold text-[#007F64]">{l.status}</td>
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
                      <th className="text-left p-4">Mã deal</th>
                      <th className="text-left p-4">Ngày tạo</th>
                      <th className="text-right p-4">Giá thuê</th>
                      <th className="text-right p-4">Kỳ hạn</th>
                      <th className="text-right p-4">HH dự kiến</th>
                      <th className="text-left p-4">Giai đoạn</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
                    {myDeals.map((d) => (
                      <tr key={d.id}>
                        <td className="p-4 font-mono text-xs">{d.dealNumber}</td>
                        <td className="p-4 text-xs">{formatDateVN(d.createdAt)}</td>
                        <td className="p-4 text-right font-mono tabular-nums">{formatVND(d.monthlyRent, false, language)}</td>
                        <td className="p-4 text-right font-mono">{d.rentalTermMonths}T</td>
                        <td className="p-4 text-right font-mono font-bold text-[#007F64] tabular-nums">{formatVND(d.estimatedCommission, false, language)}</td>
                        <td className="p-4 text-xs font-semibold">{d.stage}</td>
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
                <h2 className="font-bold text-[#102A43] dark:text-white">Tính nhanh hoa hồng thuê phòng (theo chính sách)</h2>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <label className="space-y-1">
                    <span className="text-xs text-[#64748B]">Giá thuê / tháng</span>
                    <input type="number" step={100000} value={calcRent} onChange={(e) => setCalcRent(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent font-mono" />
                  </label>
                  <label className="space-y-1">
                    <span className="text-xs text-[#64748B]">Kỳ hạn hợp đồng (tháng)</span>
                    <input type="number" min={1} max={36} value={calcTerm} onChange={(e) => setCalcTerm(Number(e.target.value) || 1)} className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent font-mono" />
                  </label>
                </div>
                {simCalc && (
                  <div className="p-4 rounded-xl bg-[#E5F8F2]/60 dark:bg-emerald-950/30 space-y-1">
                    <p className="text-xs text-[#007F64] font-semibold">Chính sách áp dụng: {simCalc.policySnapshot.name}</p>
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
                      <span className="font-mono text-xs text-[#007F64]">{c.policySnapshot.code} · {c.commissionType}</span>
                      <span className="text-xs font-bold">{c.status}</span>
                    </div>
                    <p className="font-mono text-xl font-bold text-[#102A43] dark:text-white tabular-nums">{formatVND(c.grossAmount, false, language)}</p>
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
