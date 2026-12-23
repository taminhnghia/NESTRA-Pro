import React, { useMemo, useState } from "react";
import { Wallet, Receipt, AlertTriangle, Calendar, Copy, Plus } from "lucide-react";
import { useApp } from "@/src/contexts/AppContext";
import { OperationsService } from "@/src/services/OperationsService";
import { DebtService } from "@/src/services/PaymentService";
import { formatVND } from "@/src/utils/format";

export function CashbookPage() {
  const { state, activeOrganization, addCashTransaction } = useApp();
  const orgId = activeOrganization?.id || state.organizations[0]?.id || "";
  const accounts = (state.cashAccounts || []).filter((a) => a.organizationId === orgId);
  const transactions = (state.cashTransactions || []).filter((t) => t.organizationId === orgId);

  const summary = useMemo(
    () => OperationsService.computeCashbookSummary(accounts, transactions),
    [accounts, transactions]
  );

  const [type, setType] = useState<"RECEIPT" | "PAYMENT">("RECEIPT");
  const [accountId, setAccountId] = useState(accounts[0]?.id || "");
  const [amount, setAmount] = useState(500000);
  const [category, setCategory] = useState("Thu dịch vụ phát sinh");
  const [desc, setDesc] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accountId || amount <= 0 || submitting) return;
    setSubmitting(true);
    try {
      const res = await addCashTransaction({
        organizationId: orgId,
        accountId,
        type,
        amount,
        category,
        counterparty: "Khách / Nhà cung cấp Demo",
        paymentMethod: "cash",
        status: "CONFIRMED",
        description: desc.trim() || category,
        date: new Date().toISOString().slice(0, 10),
      });
      if (res.ok) setDesc("");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#102A43] dark:text-white flex items-center gap-2">
          <Wallet className="w-5 h-5 text-[#00A982]" /> Sổ quỹ Thu Chi (C09)
        </h2>
        <p className="text-sm text-[#64748B]">Tách biệt tiền mặt, tài khoản ngân hàng và ví thanh toán — không gộp lẫn tiền cọc.</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
          <p className="text-xs text-[#64748B]">Tổng số dư quỹ</p>
          <p className="font-mono text-lg font-bold text-[#102A43] dark:text-white">{formatVND(summary.closingBalance)}</p>
        </div>
        <div className="p-4 rounded-2xl bg-[#E5F8F2] dark:bg-emerald-950/30">
          <p className="text-xs text-[#007F64]">Tổng phiếu thu</p>
          <p className="font-mono text-lg font-bold text-[#007F64]">{formatVND(summary.confirmedReceipts)}</p>
        </div>
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30">
          <p className="text-xs text-rose-700">Tổng phiếu chi</p>
          <p className="font-mono text-lg font-bold text-rose-700">{formatVND(summary.confirmedPayments)}</p>
        </div>
        <div className="p-4 rounded-2xl bg-sky-50 dark:bg-sky-950/30">
          <p className="text-xs text-sky-700">Dòng tiền ròng</p>
          <p className="font-mono text-lg font-bold text-sky-700">{formatVND(summary.confirmedReceipts - summary.confirmedPayments)}</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 grid grid-cols-2 sm:grid-cols-6 gap-2.5 text-xs">
        <select value={type} onChange={(e) => setType(e.target.value as "RECEIPT" | "PAYMENT")} className="px-2.5 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 font-semibold">
          <option value="RECEIPT">Phiếu thu</option>
          <option value="PAYMENT">Phiếu chi</option>
        </select>
        <select value={accountId} onChange={(e) => setAccountId(e.target.value)} className="px-2.5 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800">
          {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
        <input type="number" step={50000} value={amount} onChange={(e) => setAmount(Number(e.target.value) || 0)} className="px-2.5 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 font-mono" />
        <input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Hạng mục" className="px-2.5 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800" />
        <input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Diễn giải" className="px-2.5 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800" />
        <button type="submit" disabled={submitting} className="px-3 py-2 rounded-xl bg-[#00A982] disabled:opacity-50 text-white font-semibold inline-flex items-center justify-center gap-1">
          <Plus className="w-3.5 h-3.5" /> {submitting ? "Đang lưu..." : "Ghi sổ"}
        </button>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900">
        <table className="w-full min-w-[640px] text-xs">
          <thead className="bg-[#F5F7FA] dark:bg-slate-800/70 text-[#64748B]">
            <tr>
              <th className="p-3 text-left">Số phiếu</th>
              <th className="p-3 text-left">Ngày</th>
              <th className="p-3 text-left">Loại</th>
              <th className="p-3 text-left">Hạng mục / Diễn giải</th>
              <th className="p-3 text-right">Số tiền</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0] dark:divide-slate-800">
            {transactions.map((t) => (
              <tr key={t.id}>
                <td className="p-3 font-mono font-semibold">{t.voucherNumber}</td>
                <td className="p-3">{t.date}</td>
                <td className="p-3 font-semibold">{t.type === "RECEIPT" ? "Thu" : "Chi"}</td>
                <td className="p-3">{t.category} — {t.description}</td>
                <td className={`p-3 text-right font-mono font-bold ${t.type === "RECEIPT" ? "text-[#007F64]" : "text-rose-600"}`}>
                  {t.type === "RECEIPT" ? "+" : "-"}{formatVND(t.amount)}
                </td>
              </tr>
            ))}
            {transactions.length === 0 && (
              <tr><td colSpan={5} className="p-6 text-center text-[#64748B]">Chưa có phiếu thu/chi riêng.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ExpensesPage() {
  const { state, activeOrganization, addExpense } = useApp();
  const orgId = activeOrganization?.id || state.organizations[0]?.id || "";
  const expenses = (state.expenses || []).filter((e) => e.organizationId === orgId);

  const [category, setCategory] = useState<"maintenance" | "utility_common" | "cleaning" | "internet" | "staff">("maintenance");
  const [amount, setAmount] = useState(450000);
  const [description, setDescription] = useState("");
  const [vendorName, setVendorName] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (amount <= 0 || submitting) return;
    setSubmitting(true);
    try {
      const res = await addExpense({
        organizationId: orgId,
        category,
        amount,
        date: new Date().toISOString().slice(0, 10),
        description: description.trim() || category,
        vendorName: vendorName.trim() || undefined,
        expenseClass: "OPEX",
      });
      if (res.ok) {
        setDescription("");
        setVendorName("");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#102A43] dark:text-white flex items-center gap-2">
          <Receipt className="w-5 h-5 text-[#00A982]" /> Quản lý Chi phí vận hành (C10)
        </h2>
        <p className="text-sm text-[#64748B]">Ghi nhận chi phí cố định, biến đổi, nhà cung cấp và tổng hợp lợi nhuận ròng.</p>
      </div>

      <form onSubmit={handleSubmit} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 grid grid-cols-1 sm:grid-cols-5 gap-3 text-xs">
        <select value={category} onChange={(e) => setCategory(e.target.value as typeof category)} className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800">
          <option value="maintenance">Sửa chữa / Bảo trì</option>
          <option value="utility_common">Điện nước chung</option>
          <option value="cleaning">Vệ sinh / Rác</option>
          <option value="internet">Internet / Bảo vệ</option>
          <option value="staff">Nhân sự / Quản lý</option>
        </select>
        <input type="number" step={50000} value={amount} onChange={(e) => setAmount(Number(e.target.value) || 0)} className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 font-mono" />
        <input value={vendorName} onChange={(e) => setVendorName(e.target.value)} placeholder="Nhà cung cấp" className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800" />
        <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Mô tả khoản chi" className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800" />
        <button type="submit" className="px-4 py-2 rounded-xl bg-[#00A982] text-white font-semibold">Thêm khoản chi</button>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900">
        <table className="w-full min-w-[600px] text-xs">
          <thead className="bg-[#F5F7FA] dark:bg-slate-800/70 text-[#64748B]">
            <tr>
              <th className="p-3 text-left">Ngày</th>
              <th className="p-3 text-left">Hạng mục</th>
              <th className="p-3 text-left">Diễn giải</th>
              <th className="p-3 text-right">Số tiền</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0] dark:divide-slate-800">
            {expenses.map((e) => (
              <tr key={e.id}>
                <td className="p-3">{e.date}</td>
                <td className="p-3 font-semibold">{e.category}</td>
                <td className="p-3">{e.description}{e.vendorName ? ` (${e.vendorName})` : ""}</td>
                <td className="p-3 text-right font-mono font-bold text-rose-600">{formatVND(e.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function DebtCollectionPage() {
  const { state, activeOrganization, addDebtPromise, notify } = useApp();
  const orgId = activeOrganization?.id || state.organizations[0]?.id || "";
  const orgInvoices = state.invoices.filter((i) => i.organizationId === orgId);
  const aging = useMemo(() => DebtService.computeAgingReport(orgInvoices), [orgInvoices]);
  const unpaid = orgInvoices.filter((i) => ["ISSUED", "PARTIALLY_PAID", "OVERDUE"].includes(i.status) && i.totalAmount > i.paidAmount);

  const copyReminder = (code: string, tenantName: string, amount: number, dueDate: string) => {
    const msg = `Chào ${tenantName}, NESTRA nhắc nhẹ hóa đơn ${code} còn lại ${formatVND(amount)} (hạn ${dueDate}). Anh/chị vui lòng kiểm tra và phản hồi khi thanh toán. Cảm ơn anh/chị!`;
    navigator.clipboard?.writeText(msg).catch(() => {});
    notify("Đã sao chép mẫu tin nhắc nợ lịch sự.", "info");
  };

  const buckets = [
    { label: "Chưa đến hạn", value: aging.notDue, color: "text-slate-600" },
    { label: "Đến hạn hôm nay", value: aging.dueToday, color: "text-amber-600" },
    { label: "1–7 ngày", value: aging.days1To7, color: "text-amber-700" },
    { label: "8–15 ngày", value: aging.days8To15, color: "text-orange-600" },
    { label: "16–30 ngày", value: aging.days16To30, color: "text-orange-700" },
    { label: "31–60 ngày", value: aging.days31To60, color: "text-rose-600" },
    { label: "61–90 ngày", value: aging.days61To90, color: "text-rose-700" },
    { label: "> 90 ngày", value: aging.over90Days, color: "text-rose-900" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#102A43] dark:text-white flex items-center gap-2">
          <AlertTriangle className="w-5 h-5 text-amber-500" /> Thu hồi Công nợ & Tuổi nợ 8 nhóm (C11)
        </h2>
        <p className="text-sm text-[#64748B]">Phân tích tuổi nợ chi tiết, ghi nhận lịch hẹn trả và sao chép tin nhắn nhắc thanh toán lịch sự.</p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {buckets.map((b) => (
          <div key={b.label} className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            <p className="text-[11px] text-[#64748B]">{b.label}</p>
            <p className={`font-mono text-base font-bold mt-0.5 tabular-nums ${b.color}`}>{formatVND(b.value)}</p>
          </div>
        ))}
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900">
        <table className="w-full min-w-[700px] text-xs">
          <thead className="bg-[#F5F7FA] dark:bg-slate-800/70 text-[#64748B]">
            <tr>
              <th className="p-3 text-left">Mã HĐ</th>
              <th className="p-3 text-left">Khách thuê</th>
              <th className="p-3 text-left">Hạn TT</th>
              <th className="p-3 text-right">Còn nợ</th>
              <th className="p-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0] dark:divide-slate-800">
            {unpaid.map((inv) => {
              const tenant = state.tenants.find((t) => t.id === inv.tenantId);
              const remain = inv.totalAmount - inv.paidAmount;
              return (
                <tr key={inv.id}>
                  <td className="p-3 font-mono font-bold">{inv.code}</td>
                  <td className="p-3">{tenant?.fullName || "—"}</td>
                  <td className="p-3 font-mono">{inv.dueDate}</td>
                  <td className="p-3 text-right font-mono font-bold text-rose-600">{formatVND(remain)}</td>
                  <td className="p-3 text-right space-x-2">
                    <button
                      onClick={() => copyReminder(inv.code, tenant?.fullName || "Anh/chị", remain, inv.dueDate)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E2E8F0] dark:border-slate-700 font-semibold"
                    >
                      <Copy className="w-3 h-3" /> Mẫu nhắc
                    </button>
                    <button
                      onClick={() =>
                        addDebtPromise({
                          organizationId: orgId,
                          invoiceId: inv.id,
                          tenantId: inv.tenantId,
                          promisedDate: new Date(Date.now() + 3 * 86400_000).toISOString().slice(0, 10),
                          promisedAmount: remain,
                          note: "Hẹn thanh toán sau 3 ngày",
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#102A43] text-white font-semibold"
                    >
                      Hẹn trả +3 ngày
                    </button>
                  </td>
                </tr>
              );
            })}
            {unpaid.length === 0 && (
              <tr><td colSpan={5} className="p-6 text-center text-[#64748B]">Không có hóa đơn quá hạn hoặc còn dư nợ.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function MaintenanceCalendarPage() {
  const { state, activeOrganization } = useApp();
  const orgId = activeOrganization?.id || state.organizations[0]?.id || "";
  const tickets = state.maintenanceTickets.filter((t) => t.organizationId === orgId);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#102A43] dark:text-white flex items-center gap-2">
          <Calendar className="w-5 h-5 text-[#00A982]" /> Lịch Bảo trì & Sự cố (C12)
        </h2>
        <p className="text-sm text-[#64748B]">Theo dõi tiến độ xử lý, phòng liên quan và chi phí dự kiến theo mức độ ưu tiên.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {tickets.map((t) => {
          const room = state.rooms.find((r) => r.id === t.roomId);
          return (
            <div key={t.id} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono font-bold text-[#102A43] dark:text-white">{t.code} · {room?.code || "Chung"}</span>
                <span className={`font-semibold uppercase ${t.priority === "high" ? "text-rose-600" : "text-amber-600"}`}>{t.priority}</span>
              </div>
              <p className="font-semibold text-sm">{t.title}</p>
              <p className="text-[#64748B]">Trạng thái: <strong>{t.status}</strong> · Ngày tạo: {t.createdAt}</p>
              <p className="font-mono">Dự kiến: {formatVND(t.estimatedCost)}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
