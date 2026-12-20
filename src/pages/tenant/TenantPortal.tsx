import { useState } from "react";
import { useLocation } from "react-router-dom";
import { Home, Receipt, Wrench, Users } from "lucide-react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from "recharts";
import { PortalLayout, PortalNavItem } from "@/src/components/layout/PortalLayout";
import { useApp } from "@/src/contexts/AppContext";
import { formatDateVN, formatVND, getStatusLabelVi, getStatusToneClass } from "@/src/utils/format";

const TENANT_NAV: PortalNavItem[] = [
  { to: "/tenant/dashboard", label: "Phòng của tôi", icon: Home },
  { to: "/tenant/invoices", label: "Hóa đơn & Cọc", icon: Receipt },
  { to: "/tenant/maintenance", label: "Báo sự cố", icon: Wrench },
  { to: "/tenant/expenses", label: "Chi phí chung", icon: Users },
];

export function TenantPortal() {
  const { pathname } = useLocation();
  const { state, recordInvoicePayment, createMaintenanceTicket, addSharedExpense, toggleSharedExpenseSettled } = useApp();

  const tenant = state.tenants[0];
  const room = state.rooms.find((r) => r.id === tenant.roomId) || state.rooms[0];
  const contract = state.contracts.find((c) => c.tenantId === tenant.id);
  const invoices = state.invoices.filter((i) => i.tenantId === tenant.id);
  const deposit = state.deposits.find((d) => d.tenantId === tenant.id);
  const tickets = state.maintenanceTickets.filter((t) => t.roomId === room.id);

  const [issueTitle, setIssueTitle] = useState("");
  const [issueCat, setIssueCat] = useState<"Điện" | "Nước" | "Máy lạnh" | "Nội thất" | "An ninh" | "Khác">("Máy lạnh");

  const [expTitle, setExpTitle] = useState("");
  const [expAmount, setExpAmount] = useState(150000);

  const utilityChart = [
    { month: "09/2026", kwh: 78 },
    { month: "10/2026", kwh: 92 },
    { month: "11/2026", kwh: 72 },
    { month: "12/2026", kwh: 82 },
  ];

  const section = pathname.replace("/tenant/", "").split("/")[0] || "dashboard";
  const currentUnpaid = invoices.find((i) => i.status !== "PAID");

  return (
    <PortalLayout portalName="Cổng Cư dân" sectionLabel="Người thuê" navItems={TENANT_NAV}>
      {section === "dashboard" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
              <p className="text-xs text-[#64748B]">Phòng đang thuê</p>
              <p className="font-mono text-2xl font-bold text-[#102A43] dark:text-white mt-1">{room.code}</p>
              <p className="text-xs text-[#64748B] mt-1">{room.area} m² · Tầng {room.floor}</p>
            </div>
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
              <p className="text-xs text-[#64748B]">Hóa đơn cần thanh toán</p>
              <p className="font-mono text-2xl font-bold text-[#007F64] mt-1 tabular-nums">
                {currentUnpaid ? formatVND(currentUnpaid.totalAmount - currentUnpaid.paidAmount) : "0 đ"}
              </p>
              <p className="text-xs text-[#64748B] mt-1">{currentUnpaid ? `Hạn: ${formatDateVN(currentUnpaid.dueDate)}` : "Đã thanh toán đủ"}</p>
            </div>
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
              <p className="text-xs text-[#64748B]">Tiền cọc đang giữ</p>
              <p className="font-mono text-2xl font-bold text-[#102A43] dark:text-white mt-1 tabular-nums">
                {formatVND(deposit?.receivedAmount || 0)}
              </p>
              <p className="text-xs text-[#64748B] mt-1">HĐ hết hạn: {contract ? formatDateVN(contract.endDate) : "—"}</p>
            </div>
          </div>

          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            <h2 className="text-base font-semibold text-[#102A43] dark:text-white mb-4">Biểu đồ tiêu thụ điện (kWh/tháng)</h2>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={utilityChart}>
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="kwh" name="kWh điện" fill="#00A982" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {section === "invoices" && (
        <div className="space-y-4">
          {invoices.map((inv) => {
            const remain = Math.max(0, inv.totalAmount - inv.paidAmount);
            return (
              <div key={inv.id} className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-mono font-bold text-base">{inv.code} · Kỳ {inv.period}</p>
                    <p className="text-xs text-[#64748B]">Hạn thanh toán: {formatDateVN(inv.dueDate)}</p>
                  </div>
                  <span className={`text-xs font-semibold ${getStatusToneClass(inv.status)}`}>{getStatusLabelVi(inv.status)}</span>
                </div>
                <div className="divide-y divide-[#F1F5F9] dark:divide-slate-800 text-xs">
                  {inv.items.map((it) => (
                    <div key={it.label} className="py-1.5 flex justify-between">
                      <span className="text-[#64748B]">{it.label}</span>
                      <span className="font-mono tabular-nums">{formatVND(it.amount)}</span>
                    </div>
                  ))}
                </div>
                <div className="pt-2 border-t border-[#E2E8F0] dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <p className="font-mono text-sm font-bold tabular-nums">Còn phải trả: {formatVND(remain)}</p>
                  {remain > 0 && (
                    <button
                      onClick={() => recordInvoicePayment(inv.id, remain, "qr_demo")}
                      className="px-4 py-2 rounded-xl bg-[#00A982] text-white text-xs font-semibold hover:bg-[#007F64]"
                    >
                      Thanh toán QR (Demo)
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {section === "maintenance" && (
        <div className="space-y-6">
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 flex flex-wrap gap-2.5">
            <select value={issueCat} onChange={(e) => setIssueCat(e.target.value as typeof issueCat)} className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm">
              <option>Máy lạnh</option>
              <option>Điện</option>
              <option>Nước</option>
              <option>Nội thất</option>
              <option>An ninh</option>
              <option>Khác</option>
            </select>
            <input value={issueTitle} onChange={(e) => setIssueTitle(e.target.value)} placeholder="Mô tả sự cố trong phòng..." className="flex-1 min-w-[200px] px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
            <button
              onClick={() => {
                if (!issueTitle.trim()) return;
                createMaintenanceTicket({
                  organizationId: room.organizationId,
                  roomId: room.id,
                  reporterName: tenant.fullName,
                  category: issueCat,
                  priority: "medium",
                  title: issueTitle.trim(),
                  description: issueTitle.trim(),
                  assignedTo: "Chờ phân công",
                  estimatedCost: 0,
                });
                setIssueTitle("");
              }}
              className="px-4 py-2 rounded-xl bg-[#102A43] text-white text-sm font-semibold"
            >
              Gửi yêu cầu
            </button>
          </div>
          <div className="divide-y divide-[#E2E8F0] dark:divide-slate-800 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            {tickets.map((t) => (
              <div key={t.id} className="p-4 flex items-center justify-between gap-3 text-sm">
                <div>
                  <p className="font-semibold">{t.title}</p>
                  <p className="text-xs text-[#64748B]">{t.category} · {t.assignedTo} · {formatDateVN(t.createdAt)}</p>
                </div>
                <span className={`text-xs font-semibold ${getStatusToneClass(t.status)}`}>{getStatusLabelVi(t.status)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {section === "expenses" && (
        <div className="space-y-6">
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 flex flex-wrap gap-2.5">
            <input value={expTitle} onChange={(e) => setExpTitle(e.target.value)} placeholder="Khoản chi chung..." className="flex-1 min-w-[200px] px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
            <input type="number" step={10000} value={expAmount} onChange={(e) => setExpAmount(Number(e.target.value))} className="w-32 px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-sm" />
            <button
              onClick={() => {
                if (!expTitle.trim()) return;
                addSharedExpense(expTitle.trim(), expAmount, "Thu Hà", 2);
                setExpTitle("");
              }}
              className="px-4 py-2 rounded-xl bg-[#102A43] text-white text-sm font-semibold"
            >
              Chia chi phí
            </button>
          </div>
          <div className="divide-y divide-[#E2E8F0] dark:divide-slate-800 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            {state.sharedExpenses.map((e) => (
              <div key={e.id} className="p-4 flex items-center justify-between gap-3 text-sm">
                <div>
                  <p className="font-semibold">{e.title}</p>
                  <p className="text-xs text-[#64748B]">Trả bởi {e.paidBy} · Chia {e.splitCount} người ({formatVND(Math.round(e.amount / e.splitCount))}/người)</p>
                </div>
                <button
                  onClick={() => toggleSharedExpenseSettled(e.id)}
                  className={`text-xs font-semibold px-3 py-1 rounded-lg ${e.settled ? "bg-[#E5F8F2] text-[#007F64]" : "bg-amber-50 text-amber-700"}`}
                >
                  {e.settled ? "Đã thanh toán" : "Đánh dấu đã chia"}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </PortalLayout>
  );
}
