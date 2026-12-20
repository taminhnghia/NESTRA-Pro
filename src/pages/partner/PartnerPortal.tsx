import { Briefcase, PackageCheck, Wallet } from "lucide-react";
import { PortalLayout, PortalNavItem } from "@/src/components/layout/PortalLayout";
import { useApp } from "@/src/contexts/AppContext";
import { formatDateVN, formatVND } from "@/src/utils/format";

const PARTNER_NAV: PortalNavItem[] = [
  { to: "/partner/dashboard", label: "Tổng quan đối tác", icon: Briefcase },
  { to: "/partner/orders", label: "Đơn dịch vụ", icon: PackageCheck },
  { to: "/partner/commissions", label: "Hoa hồng", icon: Wallet },
];

export function PartnerPortal() {
  const { state } = useApp();
  const totalOrdersValue = state.serviceOrders.reduce((s, o) => s + o.amount, 0);
  const estCommission = Math.round(totalOrdersValue * 0.12);

  return (
    <PortalLayout portalName="Đối tác & Môi giới" sectionLabel="Cổng Đối tác" navItems={PARTNER_NAV}>
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            <p className="text-xs text-[#64748B]">Đơn dịch vụ đang quản lý</p>
            <p className="font-mono text-2xl font-bold text-[#102A43] dark:text-white mt-1 tabular-nums">{state.serviceOrders.length}</p>
          </div>
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            <p className="text-xs text-[#64748B]">Tổng giá trị đơn hàng</p>
            <p className="font-mono text-2xl font-bold text-[#102A43] dark:text-white mt-1 tabular-nums">{formatVND(totalOrdersValue)}</p>
          </div>
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            <p className="text-xs text-[#64748B]">Hoa hồng dự kiến (12% Demo)</p>
            <p className="font-mono text-2xl font-bold text-[#007F64] mt-1 tabular-nums">{formatVND(estCommission)}</p>
          </div>
        </div>

        <div className="overflow-x-auto rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
          <table className="w-full text-sm">
            <thead className="border-b border-[#E2E8F0] dark:border-slate-800 text-xs text-[#64748B]">
              <tr>
                <th className="text-left p-4">Mã đơn</th>
                <th className="text-left p-4">Dịch vụ</th>
                <th className="text-left p-4">Khách hàng</th>
                <th className="text-left p-4">Ngày hẹn</th>
                <th className="text-right p-4">Giá trị</th>
                <th className="text-left p-4">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
              {state.serviceOrders.map((o) => (
                <tr key={o.id}>
                  <td className="p-4 font-mono text-xs">{o.id}</td>
                  <td className="p-4 font-medium">{o.title}</td>
                  <td className="p-4">{o.customerName}</td>
                  <td className="p-4 text-xs tabular-nums">{formatDateVN(o.scheduledDate)}</td>
                  <td className="p-4 text-right font-mono tabular-nums">{formatVND(o.amount)}</td>
                  <td className="p-4 text-xs font-semibold text-[#007F64]">{o.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </PortalLayout>
  );
}
