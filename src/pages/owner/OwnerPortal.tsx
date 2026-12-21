import { useMemo } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import {
  Building2,
  CalendarClock,
  FileText,
  LayoutDashboard,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { PortalLayout, PortalNavItem } from "@/src/components/layout/PortalLayout";
import { useApp } from "@/src/contexts/AppContext";
import { RentalBusinessService } from "@/src/services/RentalBusinessService";
import { formatDateVN, formatVND } from "@/src/utils/format";

const OWNER_NAV_VI: PortalNavItem[] = [
  { to: "/owner/dashboard", label: "Tổng quan tài sản", icon: LayoutDashboard },
  { to: "/owner/properties", label: "BĐS & Tỷ lệ lấp đầy", icon: Building2 },
  { to: "/owner/leases", label: "Hợp đồng thuê tổng", icon: FileText },
  { to: "/owner/payments", label: "Lịch thanh toán", icon: CalendarClock },
  { to: "/owner/deposits", label: "Cọc chủ nhà", icon: ShieldCheck },
  { to: "/owner/statements", label: "Sao kê thu chi", icon: Wallet },
];

const OWNER_NAV_EN: PortalNavItem[] = [
  { to: "/owner/dashboard", label: "Asset Overview", icon: LayoutDashboard },
  { to: "/owner/properties", label: "Properties & Occupancy", icon: Building2 },
  { to: "/owner/leases", label: "Master Leases", icon: FileText },
  { to: "/owner/payments", label: "Payment Schedule", icon: CalendarClock },
  { to: "/owner/deposits", label: "Owner Deposits", icon: ShieldCheck },
  { to: "/owner/statements", label: "Owner Statements", icon: Wallet },
];

const STATUS_LABELS: Record<string, { vi: string; en: string }> = {
  PAID: { vi: "Đã thanh toán", en: "Paid" },
  UNPAID: { vi: "Chưa thanh toán", en: "Unpaid" },
  PARTIAL: { vi: "Thanh toán một phần", en: "Partial" },
  SCHEDULED: { vi: "Đã lên lịch", en: "Scheduled" },
  OVERDUE: { vi: "Quá hạn", en: "Overdue" },
  ACTIVE: { vi: "Đang hiệu lực", en: "Active" },
  DRAFT: { vi: "Nháp", en: "Draft" },
  ENDED: { vi: "Đã kết thúc", en: "Ended" },
  HELD: { vi: "Đang giữ", en: "Held" },
  PENDING: { vi: "Chờ xử lý", en: "Pending" },
  OCCUPIED: { vi: "Đang ở", en: "Occupied" },
  AVAILABLE: { vi: "Trống", en: "Available" },
  VACANT: { vi: "Trống", en: "Vacant" },
  RESERVED: { vi: "Đã giữ chỗ", en: "Reserved" },
  MAINTENANCE: { vi: "Bảo trì", en: "Maintenance" },
  MONTHLY: { vi: "Hàng tháng", en: "Monthly" },
  QUARTERLY: { vi: "Hàng quý", en: "Quarterly" },
  SEMI_ANNUAL: { vi: "Nửa năm", en: "Semi-annual" },
  ANNUAL: { vi: "Hàng năm", en: "Annual" },
};

function labelStatus(status: string, isEn: boolean): string {
  const m = STATUS_LABELS[status.toUpperCase()];
  if (m) return isEn ? m.en : m.vi;
  return status;
}

export function OwnerPortal() {
  const { state, currentAccount, language } = useApp();
  const isEn = language === "en";
  const activeOwnerId = currentAccount.ownerId || (state.propertyOwners?.[0]?.id ?? "own-1");

  const scoped = useMemo(
    () =>
      RentalBusinessService.getOwnerScopedView({
        ownerId: activeOwnerId,
        owners: state.propertyOwners || [],
        properties: state.properties || [],
        buildings: state.buildings,
        rooms: state.rooms,
        contracts: state.contracts,
        invoices: state.invoices,
        payments: state.payments,
        expenses: state.expenses || [],
        masterLeases: state.masterLeases || [],
        masterLeaseSchedules: state.masterLeaseSchedules || [],
        ownerDeposits: state.ownerDeposits || [],
        agreements: state.managementAgreements || [],
        revenueSharingRules: state.revenueSharingRules || [],
      }),
    [state, activeOwnerId]
  );

  const navItems = isEn ? OWNER_NAV_EN : OWNER_NAV_VI;

  const totalDepositHeld = scoped.ownerDeposits.reduce(
    (s, d) => s + RentalBusinessService.computeOwnerDepositLedger(d).recoverableBalance,
    0
  );

  return (
    <PortalLayout
      portalName={isEn ? "Owner Portal" : "Cổng Chủ sở hữu"}
      sectionLabel={isEn ? "Isolated Owner View" : "Báo cáo chủ sở hữu"}
      navItems={navItems}
    >
      <div className="space-y-6">
        <div className="p-4 rounded-2xl bg-[#E5F8F2]/60 dark:bg-emerald-950/30 border border-[#00A982]/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-[#007F64]">
              {isEn ? "Strict Owner Data Isolation" : "Cách ly dữ liệu chủ sở hữu"}
            </p>
            <p className="text-sm font-bold text-[#102A43] dark:text-white">
              {scoped.owner?.name || (isEn ? "Property Owner (Demo)" : "Chủ sở hữu (Thử nghiệm)")} ·{" "}
              {scoped.owner?.ownerCode || "CSH-001"}
            </p>
          </div>
          <span className="text-xs text-[#64748B]">
            {isEn
              ? "Internal operator profits, broker commissions, and tenant personal data are hidden."
              : "Ẩn lợi nhuận nội bộ vận hành, hoa hồng môi giới và dữ liệu cá nhân khách thuê."}
          </span>
        </div>

        <Routes>
          <Route index element={<Navigate to="/owner/dashboard" replace />} />
          <Route
            path="dashboard"
            element={
              <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
                    <p className="text-xs text-[#64748B]">{isEn ? "Owned properties" : "Bất động sản sở hữu"}</p>
                    <p className="font-mono text-2xl font-bold text-[#102A43] dark:text-white mt-1 tabular-nums">{scoped.properties.length}</p>
                  </div>
                  <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
                    <p className="text-xs text-[#64748B]">{isEn ? "Occupancy rate (anonymized)" : "Tỷ lệ lấp đầy (ẩn danh)"}</p>
                    <p className="font-mono text-2xl font-bold text-[#007F64] mt-1 tabular-nums">{scoped.occupancyRate}% ({scoped.occupiedCount}/{scoped.totalRooms})</p>
                  </div>
                  <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
                    <p className="text-xs text-[#64748B]">{isEn ? "Received from operator" : "Đã nhận từ đơn vị vận hành"}</p>
                    <p className="font-mono text-2xl font-bold text-[#102A43] dark:text-white mt-1 tabular-nums">{formatVND(scoped.totalReceivedFromOperator, false, language)}</p>
                  </div>
                  <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
                    <p className="text-xs text-[#64748B]">{isEn ? "Security deposit held" : "Số dư cọc đang giữ"}</p>
                    <p className="font-mono text-2xl font-bold text-[#102A43] dark:text-white mt-1 tabular-nums">{formatVND(totalDepositHeld, false, language)}</p>
                  </div>
                </div>
                <div className="overflow-x-auto rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
                  <div className="p-4 border-b border-[#E2E8F0] dark:border-slate-800 font-bold text-sm text-[#102A43] dark:text-white">
                    {isEn ? "Upcoming master lease payments" : "Kỳ thanh toán thuê tổng sắp tới"}
                  </div>
                  <table className="w-full text-sm">
                    <thead className="text-xs text-[#64748B] border-b border-[#E2E8F0] dark:border-slate-800">
                      <tr>
                        <th className="text-left p-4">{isEn ? "Period" : "Kỳ"}</th>
                        <th className="text-left p-4">{isEn ? "Due date" : "Hạn thanh toán"}</th>
                        <th className="text-right p-4">{isEn ? "Amount due" : "Phải trả"}</th>
                        <th className="text-right p-4">{isEn ? "Received" : "Đã nhận"}</th>
                        <th className="text-left p-4">{isEn ? "Status" : "Trạng thái"}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
                      {scoped.paymentSchedules.slice(0, 6).map((s) => (
                        <tr key={s.id}>
                          <td className="p-4 font-mono text-xs">{s.periodStart} → {s.periodEnd}</td>
                          <td className="p-4 text-xs tabular-nums">{formatDateVN(s.dueDate)}</td>
                          <td className="p-4 text-right font-mono tabular-nums">{formatVND(s.totalPayable, false, language)}</td>
                          <td className="p-4 text-right font-mono tabular-nums">{formatVND(s.paidAmount, false, language)}</td>
                          <td className="p-4 text-xs font-semibold text-[#007F64]">{labelStatus(s.status, isEn)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            }
          />
          <Route
            path="properties"
            element={
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {scoped.properties.map((p) => (
                  <div key={p.id} className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-2">
                    <p className="font-mono text-xs text-[#007F64]">{p.code}</p>
                    <p className="font-bold text-[#102A43] dark:text-white">{p.name}</p>
                    <p className="text-xs text-[#64748B]">{p.addressDisplay}</p>
                    <div className="flex flex-wrap gap-2 pt-2">
                      {scoped.roomSummaries.slice(0, 8).map((r) => (
                        <span key={r.roomId} className="px-2.5 py-1 rounded-lg bg-[#F5F7FA] dark:bg-slate-800 text-xs font-mono">
                          {r.code} · {labelStatus(r.status, isEn)}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            }
          />
          <Route
            path="leases"
            element={
              <div className="space-y-4">
                {scoped.masterLeases.map((ml) => (
                  <div key={ml.id} className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
                    <div>
                      <p className="font-mono text-xs text-[#007F64]">{ml.contractNumber}</p>
                      <p className="font-bold text-[#102A43] dark:text-white mt-0.5">{ml.startDate} → {ml.endDate}</p>
                      <p className="text-xs text-[#64748B]">
                        {isEn ? "Frequency:" : "Tần suất:"} {labelStatus(ml.paymentFrequency, isEn)} ·{" "}
                        {isEn ? "Due day:" : "Ngày hạn:"} {ml.paymentDueDay}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-[#64748B]">{isEn ? "Master lease rent / month" : "Giá thuê tổng / tháng"}</p>
                      <p className="font-mono font-bold text-[#102A43] dark:text-white tabular-nums">{formatVND(ml.baseMonthlyRent, false, language)}</p>
                      <p className="text-xs text-[#64748B]">
                        {isEn ? `Rent-free: ${ml.rentFreeMonths} month(s)` : `Miễn thuê: ${ml.rentFreeMonths} tháng`}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-[#64748B]">{isEn ? "Sublease permission" : "Quyền cho thuê lại"}</p>
                      <p className={`text-xs font-bold ${ml.subleaseAllowed ? "text-[#007F64]" : "text-[#FF6846]"}`}>
                        {ml.subleaseAllowed
                          ? isEn ? "ALLOWED" : "ĐÃ CHO PHÉP"
                          : isEn ? "NOT AUTHORIZED" : "CHƯA CẤP QUYỀN"}
                      </p>
                      <p className="text-xs text-[#64748B] mt-1">
                        {isEn ? "Status:" : "Trạng thái:"} {labelStatus(ml.status, isEn)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            }
          />
          <Route
            path="payments"
            element={
              <div className="overflow-x-auto rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
                <table className="w-full text-sm">
                  <thead className="text-xs text-[#64748B] border-b border-[#E2E8F0] dark:border-slate-800">
                    <tr>
                      <th className="text-left p-4">{isEn ? "Period" : "Kỳ"}</th>
                      <th className="text-left p-4">{isEn ? "Due" : "Hạn"}</th>
                      <th className="text-right p-4">{isEn ? "Base rent" : "Tiền gốc"}</th>
                      <th className="text-right p-4">{isEn ? "Escalation" : "Tăng giá"}</th>
                      <th className="text-right p-4">{isEn ? "Rent-free" : "Miễn thuê"}</th>
                      <th className="text-right p-4">{isEn ? "Payable" : "Phải trả"}</th>
                      <th className="text-left p-4">{isEn ? "Status" : "Trạng thái"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
                    {scoped.paymentSchedules.map((s) => (
                      <tr key={s.id}>
                        <td className="p-4 font-mono text-xs">{s.periodStart} → {s.periodEnd}</td>
                        <td className="p-4 text-xs tabular-nums">{formatDateVN(s.dueDate)}</td>
                        <td className="p-4 text-right font-mono tabular-nums">{formatVND(s.baseRent, false, language)}</td>
                        <td className="p-4 text-right font-mono tabular-nums">{formatVND(s.escalationAdjustment, false, language)}</td>
                        <td className="p-4 text-right font-mono tabular-nums text-[#FF6846]">{formatVND(s.rentFreeAdjustment, false, language)}</td>
                        <td className="p-4 text-right font-mono font-bold tabular-nums">{formatVND(s.totalPayable, false, language)}</td>
                        <td className="p-4 text-xs font-semibold text-[#007F64]">{labelStatus(s.status, isEn)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            }
          />
          <Route
            path="deposits"
            element={
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {scoped.ownerDeposits.map((od) => {
                  const ledger = RentalBusinessService.computeOwnerDepositLedger(od);
                  return (
                    <div key={od.id} className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-2 text-sm">
                      <p className="font-mono text-xs text-[#007F64]">{od.masterLeaseId} · {labelStatus(od.status, isEn)}</p>
                      <div className="flex justify-between"><span className="text-[#64748B]">{isEn ? "Required deposit" : "Yêu cầu đặt cọc"}</span><span className="font-mono">{formatVND(od.requiredAmount, false, language)}</span></div>
                      <div className="flex justify-between"><span className="text-[#64748B]">{isEn ? "Received" : "Đã nhận"}</span><span className="font-mono font-semibold text-[#007F64]">{formatVND(ledger.paid, false, language)}</span></div>
                      <div className="flex justify-between"><span className="text-[#64748B]">{isEn ? "Recoverable balance" : "Số dư đang giữ"}</span><span className="font-mono font-bold">{formatVND(ledger.recoverableBalance, false, language)}</span></div>
                    </div>
                  );
                })}
              </div>
            }
          />
          <Route
            path="statements"
            element={
              <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-3 text-sm">
                <h2 className="font-bold text-[#102A43] dark:text-white">
                  {isEn ? "Independent Owner Statement" : "Sao kê chủ sở hữu (Độc lập)"}
                </h2>
                <div className="flex justify-between py-2 border-b border-[#F1F5F9] dark:border-slate-800">
                  <span className="text-[#64748B]">{isEn ? "Total rent received from operator" : "Tổng tiền thuê đã nhận từ đơn vị vận hành"}</span>
                  <span className="font-mono font-bold text-[#007F64]">{formatVND(scoped.totalReceivedFromOperator, false, language)}</span>
                </div>
                <div className="flex justify-between py-2 border-b border-[#F1F5F9] dark:border-slate-800">
                  <span className="text-[#64748B]">{isEn ? "Total remaining expected rent (scheduled)" : "Tổng tiền dự kiến nhận còn lại (theo lịch)"}</span>
                  <span className="font-mono font-bold">{formatVND(scoped.totalExpectedFromOperator, false, language)}</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-[#64748B]">{isEn ? "Total master lease deposit balance" : "Số dư cọc thuê tổng"}</span>
                  <span className="font-mono font-bold">{formatVND(totalDepositHeld, false, language)}</span>
                </div>
              </div>
            }
          />
        </Routes>
      </div>
    </PortalLayout>
  );
}
