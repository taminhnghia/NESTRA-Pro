import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDownToLine,
  Package,
  Plus,
  RotateCcw,
  ShoppingCart,
  Store,
  Truck,
  Warehouse,
} from "lucide-react";
import { useApp } from "@/src/contexts/AppContext";
import { MiniMartService } from "@/src/services/MiniMartService";
import { runAppTransaction } from "@/src/services/TransactionRunner";
import { resolveAccountingPeriodVN } from "@/src/services/TransactionPolicyRegistry";
import type { RetailPaymentMethod, StoreProductRecord } from "@/src/types/domain";
import { formatDateVN, formatVND } from "@/src/utils/format";

export function MiniMartHubPage() {
  const { state, activeOrganization, currentAccount, mutateState, applyCommittedTransactionState, language, notify } = useApp();
  const orgId = activeOrganization?.id || "";

  const [tab, setTab] = useState<"dashboard" | "products" | "pos" | "orders" | "inventory" | "containers">("dashboard");
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Filters & drafts
  const [catFilter, setCatFilter] = useState("ALL");
  const [searchTerm, setSearchTerm] = useState("");
  const [posCart, setPosCart] = useState<Array<{ productId: string; quantity: number }>>([]);
  const [posRoomId, setPosRoomId] = useState("");
  const [posCustomer, setPosCustomer] = useState("");
  const [posMethod, setPosMethod] = useState<RetailPaymentMethod>("ROOM_DEBT");
  const [posRequestId, setPosRequestId] = useState(() => `pos-${Date.now()}`);

  // New stock-in product form
  const [newSku, setNewSku] = useState("");
  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState("Nước uống");
  const [newCost, setNewCost] = useState(5000);
  const [newPrice, setNewPrice] = useState(8000);
  const [newQty, setNewQty] = useState(20);
  const [stockInQty, setStockInQty] = useState<Record<string, string>>({});

  const warehouses = useMemo(
    () => (state.warehouses || []).filter((w) => w.organizationId === orgId),
    [state.warehouses, orgId]
  );
  const products = useMemo(
    () => (state.storeProducts || []).filter((p) => p.organizationId === orgId),
    [state.storeProducts, orgId]
  );
  const orders = useMemo(
    () => (state.retailOrders || []).filter((o) => o.organizationId === orgId),
    [state.retailOrders, orgId]
  );
  const movements = useMemo(
    () => (state.inventoryMovements || []).filter((m) => m.organizationId === orgId),
    [state.inventoryMovements, orgId]
  );
  const containers = useMemo(
    () => (state.containerLedgers || []).filter((c) => c.organizationId === orgId),
    [state.containerLedgers, orgId]
  );
  const containerTxs = useMemo(
    () => (state.containerTransactions || []).filter((t) => t.organizationId === orgId),
    [state.containerTransactions, orgId]
  );
  const rooms = useMemo(
    () => state.rooms.filter((r) => r.organizationId === orgId),
    [state.rooms, orgId]
  );
  const contracts = useMemo(
    () => state.contracts.filter((c) => c.organizationId === orgId),
    [state.contracts, orgId]
  );

  const kpis = useMemo(
    () => MiniMartService.summarizeRetailKPIs(orders, products, containers),
    [orders, products, containers]
  );

  const categories = useMemo(
    () => Array.from(new Set(products.map((p) => p.category))).sort(),
    [products]
  );

  const filteredProducts = useMemo(
    () =>
      products.filter((p) => {
        if (catFilter !== "ALL" && p.category !== catFilter) return false;
        if (searchTerm.trim()) {
          const q = searchTerm.toLowerCase();
          return p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
        }
        return true;
      }),
    [products, catFilter, searchTerm]
  );

  const soonDate = useMemo(() => new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10), []);

  const addToPosCart = (productId: string) => {
    setPosCart((prev) => {
      const existing = prev.find((i) => i.productId === productId);
      if (existing) {
        return prev.map((i) => (i.productId === productId ? { ...i, quantity: i.quantity + 1 } : i));
      }
      return [...prev, { productId, quantity: 1 }];
    });
  };

  const posPreview = useMemo(() => {
    let rev = 0;
    let cogs = 0;
    let deposit = 0;
    for (const line of posCart) {
      const p = products.find((x) => x.id === line.productId);
      if (!p) continue;
      rev += p.salePrice * line.quantity;
      cogs += p.costPrice * line.quantity;
      if (p.isReturnableContainer) deposit += (p.depositAmount || 0) * line.quantity;
    }
    return { rev, cogs, gp: rev - cogs, deposit };
  }, [posCart, products]);

  const handleCreatePosOrder = async () => {
    if (!orgId) return;
    const currentPeriod = new Date().toISOString().slice(0, 7);
    const cartSnapshot = posCart.map((l) => ({ ...l }));
    const customerInput = posCustomer.trim();
    let orderSummaryMsg = "";

    const txRes = await runAppTransaction({
      requestId: posRequestId,
      domain: "RETAIL_SALE",
      account: currentAccount,
      organizationId: orgId,
      allowedRoles: ["landlord", "org_owner", "property_manager", "building_manager", "receptionist", "sales_staff", "accountant", "admin", "super_admin"],
      accountingPeriod: currentPeriod,
      requireResourceOwnership: Boolean(posRoomId),
      resolveResourceOrgId: (auth) =>
        posRoomId ? auth.rooms.find((r) => r.id === posRoomId)?.organizationId : orgId,
      payload: { cart: cartSnapshot, roomId: posRoomId, paymentMethod: posMethod, customerName: customerInput },
      fallbackState: state,
      execute: (auth) => {
        const authProducts = (auth.storeProducts || []).filter((p) => p.organizationId === orgId);
        const authRooms = auth.rooms.filter((r) => r.organizationId === orgId);
        const authContracts = auth.contracts.filter((c) => c.organizationId === orgId);
        const authOrders = (auth.retailOrders || []).filter((o) => o.organizationId === orgId);
        const authWarehouses = (auth.warehouses || []).filter((w) => w.organizationId === orgId);

        const lines = cartSnapshot
          .map((line) => ({
            product: authProducts.find((p) => p.id === line.productId)!,
            quantity: line.quantity,
          }))
          .filter((l) => Boolean(l.product));

        const selectedRoom = authRooms.find((r) => r.id === posRoomId);
        const activeContract = selectedRoom
          ? authContracts.find((c) => c.roomId === selectedRoom.id && ["ACTIVE", "CHECKED_IN"].includes(c.status))
          : null;
        const existingRoomDebt = selectedRoom
          ? authOrders
              .filter(
                (o) =>
                  o.roomId === selectedRoom.id &&
                  o.paymentMethod === "ROOM_DEBT" &&
                  !o.billedOnInvoiceId &&
                  o.status !== "CANCELLED" &&
                  o.status !== "RETURNED"
              )
              .reduce((s, o) => s + o.netRevenue + o.containerDepositTotal, 0)
          : 0;

        const createRes = MiniMartService.createOrder({
          requestId: posRequestId,
          organizationId: orgId,
          warehouseId: authWarehouses[0]?.id || "wh-default",
          buildingId: selectedRoom?.buildingId,
          roomId: selectedRoom?.id,
          tenantId: activeContract?.tenantId,
          customerName: customerInput || (selectedRoom ? `Phòng ${selectedRoom.code}` : "Khách lẻ tại quầy"),
          channel: "POS",
          paymentMethod: posMethod,
          lines,
          existingOrders: auth.retailOrders || [],
          activeContract,
          existingRoomDebt,
          actor: currentAccount.name,
          actorRole: currentAccount.role,
        });

        if (!createRes.ok || !createRes.order) {
          return { ok: false, error: createRes.error || "Không tạo được đơn POS." };
        }
        if (createRes.duplicate) {
          return { ok: false, error: `Mã yêu cầu ${posRequestId} đã tồn tại — chặn tạo đơn trùng.` };
        }

        const fulfillRes = MiniMartService.fulfillAndPostOrder({
          order: createRes.order,
          products: auth.storeProducts || [],
          containerLedgers: auth.containerLedgers || [],
          existingPostings: auth.financialPostings || [],
          monthEndClosings: auth.monthEndClosings,
          actor: currentAccount.name,
          actorRole: currentAccount.role,
        });

        if (!fulfillRes.ok || !fulfillRes.updatedOrder) {
          return { ok: false, error: fulfillRes.error || "Không xuất kho & hạch toán được đơn POS." };
        }

        orderSummaryMsg = `Đã xuất kho & hạch toán ${fulfillRes.updatedOrder.orderCode}: Doanh thu ${formatVND(fulfillRes.updatedOrder.netRevenue, false, language)} · Lãi gộp ${formatVND(fulfillRes.updatedOrder.grossProfit, false, language)}${fulfillRes.updatedOrder.containerDepositTotal > 0 ? ` · Cọc vỏ (riêng) ${formatVND(fulfillRes.updatedOrder.containerDepositTotal, false, language)}` : ""}`;

        return {
          ok: true,
          resultRef: fulfillRes.updatedOrder.id,
          summary: orderSummaryMsg,
          nextState: {
            ...auth,
            retailOrders: [fulfillRes.updatedOrder, ...(auth.retailOrders || [])],
            storeProducts: fulfillRes.updatedProducts || auth.storeProducts,
            inventoryMovements: [...(fulfillRes.movements || []), ...(auth.inventoryMovements || [])],
            containerLedgers: fulfillRes.updatedContainers || auth.containerLedgers,
            containerTransactions: [...(fulfillRes.containerTransactions || []), ...(auth.containerTransactions || [])],
            financialPostings: fulfillRes.posting
              ? [fulfillRes.posting, ...(auth.financialPostings || [])]
              : auth.financialPostings,
          },
        };
      },
      onCommitted: ({ nextState, revision, persistedAt }) => {
        applyCommittedTransactionState(nextState, revision, persistedAt);
      },
    });

    if (!txRes.ok) {
      setFeedback({ type: "err", text: txRes.error || "Không tạo/hạch toán được đơn POS." });
      return;
    }
    if (txRes.duplicate) {
      setFeedback({ type: "err", text: `Mã yêu cầu ${posRequestId} đã xử lý — chặn tạo đơn trùng.` });
      return;
    }

    setPosCart([]);
    setPosCustomer("");
    setPosRequestId(`pos-${Date.now()}`);
    const finalMsg = `${orderSummaryMsg} (Transaction Engine V3)`;
    setFeedback({ type: "ok", text: finalMsg });
    notify(finalMsg, "success");
  };

  const handleFulfillOrder = async (orderId: string) => {
    const order = (state.retailOrders || []).find((o) => o.id === orderId);
    if (!order) return;
    const reqId = `fulfill-${orderId}-${Date.now()}`;
    const txRes = await runAppTransaction({
      requestId: reqId,
      domain: "RETAIL_FULFILL",
      account: currentAccount,
      organizationId: orgId,
      allowedRoles: ["landlord", "org_owner", "property_manager", "building_manager", "receptionist", "sales_staff", "accountant", "admin", "super_admin"],
      accountingPeriod: resolveAccountingPeriodVN() ?? undefined,
      requireResourceOwnership: true,
      resolveResourceOrgId: (auth) =>
        (auth.retailOrders || []).find((o) => o.id === orderId)?.organizationId,
      payload: { orderId },
      fallbackState: state,
      execute: (auth) => {
        const authOrder = (auth.retailOrders || []).find((o) => o.id === orderId);
        if (!authOrder) return { ok: false, error: "Không tìm thấy đơn hàng." };
        const res = MiniMartService.fulfillAndPostOrder({
          order: authOrder,
          products: auth.storeProducts || [],
          containerLedgers: auth.containerLedgers || [],
          existingPostings: auth.financialPostings || [],
          monthEndClosings: auth.monthEndClosings,
          actor: currentAccount.name,
          actorRole: currentAccount.role,
        });
        if (!res.ok || !res.updatedOrder) return { ok: false, error: res.error || "Không giao được đơn hàng." };
        return {
          ok: true,
          resultRef: orderId,
          summary: `Giao & ghi nhận doanh thu đơn ${authOrder.orderCode}`,
          nextState: {
            ...auth,
            retailOrders: (auth.retailOrders || []).map((o) => (o.id === orderId ? res.updatedOrder! : o)),
            storeProducts: res.updatedProducts || auth.storeProducts,
            inventoryMovements: [...(res.movements || []), ...(auth.inventoryMovements || [])],
            containerLedgers: res.updatedContainers || auth.containerLedgers,
            containerTransactions: [...(res.containerTransactions || []), ...(auth.containerTransactions || [])],
            financialPostings: res.posting ? [res.posting, ...(auth.financialPostings || [])] : auth.financialPostings,
          },
        };
      },
      onCommitted: ({ nextState, revision, persistedAt }) => {
        applyCommittedTransactionState(nextState, revision, persistedAt);
      },
    });
    if (!txRes.ok) {
      setFeedback({ type: "err", text: txRes.error || "Không giao được đơn hàng." });
      return;
    }
    setFeedback({ type: "ok", text: `Đã giao & ghi nhận doanh thu 1 lần cho đơn ${order.orderCode} qua Transaction Engine V3.` });
  };

  const handleReturnOrder = async (orderId: string) => {
    const order = (state.retailOrders || []).find((o) => o.id === orderId);
    if (!order) return;
    const reqId = `return-${orderId}-${Date.now()}`;
    const txRes = await runAppTransaction({
      requestId: reqId,
      domain: "RETAIL_RETURN",
      account: currentAccount,
      organizationId: orgId,
      allowedRoles: ["landlord", "org_owner", "property_manager", "accountant", "admin", "super_admin"],
      accountingPeriod: resolveAccountingPeriodVN() ?? undefined,
      requireResourceOwnership: true,
      resolveResourceOrgId: (auth) =>
        (auth.retailOrders || []).find((o) => o.id === orderId)?.organizationId,
      payload: { orderId, reason: "Khách đổi/trả hàng tại quầy" },
      fallbackState: state,
      execute: (auth) => {
        const authOrder = (auth.retailOrders || []).find((o) => o.id === orderId);
        if (!authOrder) return { ok: false, error: "Không tìm thấy đơn hàng." };
        const res = MiniMartService.returnOrder({
          order: authOrder,
          products: auth.storeProducts || [],
          containerLedgers: auth.containerLedgers || [],
          existingPostings: auth.financialPostings || [],
          monthEndClosings: auth.monthEndClosings,
          reason: "Khách đổi/trả hàng tại quầy",
          actor: currentAccount.name,
          actorRole: currentAccount.role,
        });
        if (!res.ok || !res.updatedOrder) return { ok: false, error: res.error || "Không hoàn trả được đơn hàng." };
        return {
          ok: true,
          resultRef: orderId,
          summary: `Hoàn trả & đảo bút toán đơn ${authOrder.orderCode}`,
          nextState: {
            ...auth,
            retailOrders: (auth.retailOrders || []).map((o) => (o.id === orderId ? res.updatedOrder! : o)),
            storeProducts: res.updatedProducts || auth.storeProducts,
            inventoryMovements: [...(res.movements || []), ...(auth.inventoryMovements || [])],
            containerLedgers: res.updatedContainers || auth.containerLedgers,
            containerTransactions: [...(res.containerTransactions || []), ...(auth.containerTransactions || [])],
            financialPostings: res.reversalPosting
              ? [res.reversalPosting, ...(auth.financialPostings || [])]
              : auth.financialPostings,
          },
        };
      },
      onCommitted: ({ nextState, revision, persistedAt }) => {
        applyCommittedTransactionState(nextState, revision, persistedAt);
      },
    });
    if (!txRes.ok) {
      setFeedback({ type: "err", text: txRes.error || "Không hoàn trả được đơn hàng." });
      return;
    }
    setFeedback({ type: "ok", text: `Đã hoàn kho & đảo bút toán doanh thu đơn ${order.orderCode} qua Transaction Engine V3.` });
  };

  const handleStockIn = async (p: StoreProductRecord) => {
    const qty = Math.round(Number(stockInQty[p.id] || 0));
    if (qty <= 0) {
      setFeedback({ type: "err", text: "Số lượng nhập kho phải > 0." });
      return;
    }
    const reqId = `stockin-${p.id}-${qty}-${Date.now()}`;
    const txRes = await runAppTransaction({
      requestId: reqId,
      domain: "STOCK_ADJUSTMENT",
      account: currentAccount,
      organizationId: orgId,
      allowedRoles: ["landlord", "org_owner", "property_manager", "building_manager", "receptionist", "sales_staff", "admin", "super_admin"],
      accountingPeriod: resolveAccountingPeriodVN() ?? undefined,
      requireResourceOwnership: true,
      resolveResourceOrgId: (auth) =>
        (auth.storeProducts || []).find((x) => x.id === p.id)?.organizationId,
      payload: { productId: p.id, sku: p.sku, qty },
      fallbackState: state,
      execute: (auth) => {
        const target = (auth.storeProducts || []).find((x) => x.id === p.id);
        if (!target) return { ok: false, error: "Không tìm thấy sản phẩm trong kho." };
        const now = new Date().toISOString();
        return {
          ok: true,
          resultRef: target.id,
          summary: `Nhập kho +${qty} ${target.unit} ${target.sku}`,
          nextState: {
            ...auth,
            storeProducts: (auth.storeProducts || []).map((x) =>
              x.id === p.id ? { ...x, stockQty: x.stockQty + qty } : x
            ),
            inventoryMovements: [
              {
                id: `imv-in-${Date.now()}`,
                organizationId: orgId,
                warehouseId: target.warehouseId || warehouses[0]?.id || "wh-default",
                productId: target.id,
                sku: target.sku,
                type: "STOCK_IN",
                quantity: qty,
                direction: "IN",
                unitCost: target.costPrice,
                totalCost: target.costPrice * qty,
                note: `Nhập thêm tồn kho ${target.name}`,
                actor: currentAccount.name,
                createdAt: now,
              },
              ...(auth.inventoryMovements || []),
            ],
          },
        };
      },
      onCommitted: ({ nextState, revision, persistedAt }) => {
        applyCommittedTransactionState(nextState, revision, persistedAt);
      },
    });
    if (!txRes.ok) {
      setFeedback({ type: "err", text: txRes.error || "Không nhập kho được." });
      return;
    }
    setStockInQty((prev) => ({ ...prev, [p.id]: "" }));
    setFeedback({ type: "ok", text: `Đã nhập thêm +${qty} ${p.unit} cho ${p.name} qua Transaction Engine V3.` });
  };

  const handleAddProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgId || !newName.trim() || !newSku.trim()) return;
    const prod: StoreProductRecord = {
      id: `prd-${Date.now()}`,
      organizationId: orgId,
      warehouseId: warehouses[0]?.id,
      sku: newSku.trim().toUpperCase(),
      name: newName.trim(),
      category: newCategory,
      unit: "Đơn vị",
      costPrice: Math.max(0, newCost),
      salePrice: Math.max(0, newPrice),
      stockQty: Math.max(0, newQty),
      minStockQty: 10,
      status: "ACTIVE",
      isReturnableContainer: false,
      depositAmount: 0,
    };
    mutateState((prev) => ({ ...prev, storeProducts: [prod, ...(prev.storeProducts || [])] }));
    setNewSku("");
    setNewName("");
    setFeedback({ type: "ok", text: `Đã thêm sản phẩm ${prod.sku} — ${prod.name}.` });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#102A43] dark:text-white flex items-center gap-2">
            <Store className="w-5 h-5 text-[#00A982]" />
            NESTRA Mini Mart & Kho Hàng Nội Khu
          </h1>
          <p className="text-xs text-[#64748B]">
            Quản lý tồn kho đa kho, POS ghi nợ phòng có hạn mức, giá vốn COGS, tách riêng cọc vỏ bình/gas & chống ghi trùng doanh thu hóa đơn tháng.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "dashboard", label: "Tổng quan" },
            { id: "products", label: `Sản phẩm (${products.length})` },
            { id: "pos", label: "Bán hàng POS" },
            { id: "orders", label: `Đơn hàng (${orders.length})` },
            { id: "inventory", label: `Biến động kho (${movements.length})` },
            { id: "containers", label: `Vỏ bình & Cọc (${kpis.outstandingContainers})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${
                tab === t.id
                  ? "bg-[#102A43] text-white"
                  : "bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 text-[#64748B]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-xl text-xs font-semibold ${
            feedback.type === "ok"
              ? "bg-[#E5F8F2] text-[#007F64]"
              : "bg-[#FFF1EE] text-[#FF6846]"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {tab === "dashboard" && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: "Doanh thu bán lẻ (tách cọc vỏ)", val: formatVND(kpis.revenue, false, language), sub: `${kpis.orderCount} đơn đã ghi nhận`, tone: "text-[#007F64]" },
              { label: "Giá vốn hàng bán (COGS)", val: formatVND(kpis.cogs, false, language), sub: "Xuất theo tồn kho thực" },
              { label: "Lợi nhuận gộp", val: formatVND(kpis.grossProfit, false, language), sub: `Khách mua lại: ${kpis.repeatRatePercent}%`, tone: "text-[#102A43] dark:text-white" },
              { label: "Ghi nợ phòng chưa gom HĐ", val: formatVND(kpis.unbilledRoomDebt, false, language), sub: "Chỉ tham chiếu HĐ tháng", tone: "text-amber-600" },
              { label: "Sắp hết tồn kho", val: `${kpis.lowStockCount} SKU`, sub: "≤ định mức tồn tối thiểu", tone: kpis.lowStockCount > 0 ? "text-[#FF6846]" : "" },
              { label: "Sắp hết hạn (≤30 ngày)", val: `${kpis.expiringSoonCount} SKU`, sub: "Cần ưu tiên xả kho", tone: kpis.expiringSoonCount > 0 ? "text-amber-600" : "" },
              { label: "Vỏ bình/gas chưa hoàn", val: `${kpis.outstandingContainers} vỏ`, sub: `Cọc vỏ đang giữ: ${formatVND(kpis.containerDepositHeld, false, language)}` },
              { label: "Kho hàng hoạt động", val: `${warehouses.length} kho`, sub: warehouses.map((w) => w.code).join(", ") || "Chưa thiết lập" },
            ].map((k) => (
              <div key={k.label} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
                <p className="text-xs text-[#64748B]">{k.label}</p>
                <p className={`font-mono text-lg font-bold mt-1 tabular-nums ${k.tone || "text-[#102A43] dark:text-white"}`}>{k.val}</p>
                <p className="text-[11px] text-[#64748B] mt-0.5">{k.sub}</p>
              </div>
            ))}
          </div>

          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-3">
            <h2 className="text-sm font-bold text-[#102A43] dark:text-white">Top 5 sản phẩm bán chạy</h2>
            <div className="divide-y divide-[#F1F5F9] dark:divide-slate-800 text-xs">
              {kpis.topProducts.map((tp) => (
                <div key={tp.sku} className="py-2 flex items-center justify-between">
                  <div>
                    <span className="font-mono font-semibold text-[#007F64] mr-2">{tp.sku}</span>
                    <span className="font-medium text-[#102A43] dark:text-white">{tp.name}</span>
                  </div>
                  <div className="font-mono tabular-nums">
                    <span className="mr-4 text-[#64748B]">{tp.qty} đã bán</span>
                    <strong className="text-[#007F64]">{formatVND(tp.rev, false, language)}</strong>
                  </div>
                </div>
              ))}
              {kpis.topProducts.length === 0 && <p className="py-4 text-[#64748B]">Chưa có dữ liệu đơn hàng hoàn tất.</p>}
            </div>
          </div>
        </div>
      )}

      {tab === "products" && (
        <div className="space-y-4">
          <form onSubmit={handleAddProduct} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 grid grid-cols-2 md:grid-cols-6 gap-2.5 text-xs">
            <input value={newSku} onChange={(e) => setNewSku(e.target.value)} placeholder="Mã SKU*" className="px-3 py-2 rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-transparent font-mono" />
            <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Tên sản phẩm*" className="px-3 py-2 rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-transparent md:col-span-2" />
            <input type="number" value={newCost} onChange={(e) => setNewCost(Number(e.target.value))} placeholder="Giá vốn" className="px-3 py-2 rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-transparent font-mono" />
            <input type="number" value={newPrice} onChange={(e) => setNewPrice(Number(e.target.value))} placeholder="Giá bán" className="px-3 py-2 rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-transparent font-mono" />
            <button type="submit" className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-[#00A982] text-white font-semibold">
              <Plus className="w-3.5 h-3.5" /> Thêm ({newQty} tồn)
            </button>
            <input value={newCategory} onChange={(e) => setNewCategory(e.target.value)} placeholder="Danh mục" className="px-3 py-2 rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-transparent" />
            <input type="number" value={newQty} onChange={(e) => setNewQty(Number(e.target.value))} placeholder="Tồn đầu" className="px-3 py-2 rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-transparent font-mono" />
          </form>

          <div className="flex flex-wrap gap-2">
            <input value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder="Tìm SKU / tên sản phẩm..." className="px-3 py-1.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs w-60" />
            <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="px-3 py-1.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs">
              <option value="ALL">Tất cả danh mục</option>
              {categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          <div className="overflow-x-auto rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            <table className="w-full text-xs">
              <thead className="border-b border-[#E2E8F0] dark:border-slate-800 text-[#64748B]">
                <tr>
                  <th className="text-left p-3">SKU</th>
                  <th className="text-left p-3">Sản phẩm</th>
                  <th className="text-left p-3">Danh mục</th>
                  <th className="text-right p-3">Giá vốn</th>
                  <th className="text-right p-3">Giá bán</th>
                  <th className="text-right p-3">Tồn kho</th>
                  <th className="text-left p-3">HSD</th>
                  <th className="text-right p-3">Nhập thêm</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
                {filteredProducts.map((p) => {
                  const low = p.stockQty <= (p.minStockQty ?? 10);
                  const expiring = Boolean(p.expiryDate && p.expiryDate <= soonDate);
                  return (
                    <tr key={p.id}>
                      <td className="p-3 font-mono font-semibold text-[#007F64]">{p.sku}</td>
                      <td className="p-3">
                        <span className="font-medium text-[#102A43] dark:text-white">{p.name}</span>
                        {p.isReturnableContainer && (
                          <span className="ml-1.5 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-sky-50 text-sky-700">
                            Cọc vỏ {formatVND(p.depositAmount || 0, true, language)}
                          </span>
                        )}
                      </td>
                      <td className="p-3 text-[#64748B]">{p.category}</td>
                      <td className="p-3 text-right font-mono tabular-nums">{formatVND(p.costPrice, false, language)}</td>
                      <td className="p-3 text-right font-mono font-bold tabular-nums">{formatVND(p.salePrice, false, language)}</td>
                      <td className={`p-3 text-right font-mono font-bold tabular-nums ${low ? "text-[#FF6846]" : ""}`}>
                        {p.stockQty} {low && <AlertTriangle className="inline w-3 h-3 ml-0.5" />}
                      </td>
                      <td className={`p-3 font-mono ${expiring ? "text-amber-600 font-bold" : "text-[#64748B]"}`}>
                        {p.expiryDate ? formatDateVN(p.expiryDate) : "—"}
                      </td>
                      <td className="p-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <input
                            type="number"
                            min={1}
                            placeholder="+SL"
                            value={stockInQty[p.id] ?? ""}
                            onChange={(e) => setStockInQty((prev) => ({ ...prev, [p.id]: e.target.value }))}
                            className="w-14 px-1.5 py-1 rounded border border-[#CBD5E1] dark:border-slate-700 bg-transparent font-mono"
                          />
                          <button type="button" onClick={() => handleStockIn(p)} className="px-2 py-1 rounded bg-[#102A43] text-white font-semibold">
                            <ArrowDownToLine className="w-3 h-3" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "pos" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-[540px] overflow-y-auto pr-1">
            {products.slice(0, 24).map((p) => (
              <button
                key={p.id}
                type="button"
                disabled={p.stockQty <= 0}
                onClick={() => addToPosCart(p.id)}
                className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 hover:border-[#00A982] text-left space-y-1 disabled:opacity-40"
              >
                <p className="font-mono text-[10px] text-[#007F64]">{p.sku} · Tồn: {p.stockQty}</p>
                <p className="text-xs font-semibold text-[#102A43] dark:text-white line-clamp-2">{p.name}</p>
                <p className="font-mono text-xs font-bold text-[#007F64] tabular-nums">{formatVND(p.salePrice, false, language)}</p>
              </button>
            ))}
          </div>

          <div className="lg:col-span-5 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-4">
            <h2 className="text-sm font-bold text-[#102A43] dark:text-white flex items-center gap-2">
              <ShoppingCart className="w-4 h-4 text-[#00A982]" /> Giỏ bán hàng POS (Mã: {posRequestId.slice(-6)})
            </h2>
            <div className="space-y-2 max-h-48 overflow-y-auto text-xs">
              {posCart.length === 0 ? (
                <p className="text-[#64748B] py-4 text-center">Chọn sản phẩm bên trái để thêm vào đơn.</p>
              ) : (
                posCart.map((line) => {
                  const p = products.find((x) => x.id === line.productId);
                  if (!p) return null;
                  return (
                    <div key={line.productId} className="flex items-center justify-between gap-2 border-b border-[#F1F5F9] dark:border-slate-800 pb-2">
                      <span className="font-medium truncate">{p.name}</span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <input
                          type="number"
                          min={0}
                          max={p.stockQty}
                          value={line.quantity}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value));
                            setPosCart((prev) =>
                              val === 0 ? prev.filter((x) => x.productId !== line.productId) : prev.map((x) => (x.productId === line.productId ? { ...x, quantity: val } : x))
                            );
                          }}
                          className="w-12 px-1.5 py-0.5 rounded border border-[#CBD5E1] font-mono text-center bg-transparent"
                        />
                        <span className="font-mono font-bold w-20 text-right">{formatVND(p.salePrice * line.quantity, false, language)}</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="grid grid-cols-1 gap-2 text-xs">
              <select value={posMethod} onChange={(e) => setPosMethod(e.target.value as RetailPaymentMethod)} className="px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent">
                <option value="ROOM_DEBT">Ghi nợ phòng (ROOM_DEBT — kiểm tra hạn mức)</option>
                <option value="CASH_DEMO">Tiền mặt (DEMO)</option>
                <option value="QR_DEMO">Chuyển khoản / QR (DEMO)</option>
              </select>
              <select value={posRoomId} onChange={(e) => setPosRoomId(e.target.value)} className="px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent">
                <option value="">-- Chọn phòng (bắt buộc nếu ghi nợ phòng) --</option>
                {rooms.map((r) => <option key={r.id} value={r.id}>Phòng {r.code}</option>)}
              </select>
              <input value={posCustomer} onChange={(e) => setPosCustomer(e.target.value)} placeholder="Tên khách (tùy chọn)" className="px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent" />
            </div>

            <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 space-y-1 text-xs font-mono">
              <div className="flex justify-between"><span>Doanh thu hàng:</span><strong>{formatVND(posPreview.rev, false, language)}</strong></div>
              <div className="flex justify-between text-[#64748B]"><span>Giá vốn (COGS):</span><span>{formatVND(posPreview.cogs, false, language)}</span></div>
              <div className="flex justify-between text-[#007F64]"><span>Lãi gộp:</span><strong>{formatVND(posPreview.gp, false, language)}</strong></div>
              <div className="flex justify-between text-sky-700"><span>Cọc vỏ (tách khỏi DT):</span><strong>{formatVND(posPreview.deposit, false, language)}</strong></div>
            </div>

            <button
              type="button"
              disabled={posCart.length === 0}
              onClick={handleCreatePosOrder}
              className="w-full py-2.5 rounded-xl bg-[#00A982] hover:bg-[#007F64] disabled:opacity-40 text-white text-sm font-semibold"
            >
              Xuất kho & Hạch toán đơn POS
            </button>
          </div>
        </div>
      )}

      {tab === "orders" && (
        <div className="overflow-x-auto rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
          <table className="w-full text-xs">
            <thead className="border-b border-[#E2E8F0] dark:border-slate-800 text-[#64748B]">
              <tr>
                <th className="text-left p-3">Mã đơn</th>
                <th className="text-left p-3">Khách / Kênh</th>
                <th className="text-left p-3">Thanh toán</th>
                <th className="text-right p-3">Doanh thu</th>
                <th className="text-right p-3">COGS</th>
                <th className="text-right p-3">Cọc vỏ</th>
                <th className="text-left p-3">Trạng thái</th>
                <th className="text-right p-3">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
              {orders.map((o) => (
                <tr key={o.id}>
                  <td className="p-3 font-mono font-semibold text-[#007F64]">{o.orderCode}</td>
                  <td className="p-3">
                    <p className="font-medium text-[#102A43] dark:text-white">{o.customerName}</p>
                    <p className="text-[11px] text-[#64748B]">{o.channel}</p>
                  </td>
                  <td className="p-3 font-mono">{o.paymentMethod}</td>
                  <td className="p-3 text-right font-mono font-bold tabular-nums">{formatVND(o.netRevenue, false, language)}</td>
                  <td className="p-3 text-right font-mono text-[#64748B] tabular-nums">{formatVND(o.totalCostOfGoods, false, language)}</td>
                  <td className="p-3 text-right font-mono text-sky-700 tabular-nums">{formatVND(o.containerDepositTotal, false, language)}</td>
                  <td className="p-3 font-semibold">{o.status}</td>
                  <td className="p-3 text-right">
                    <div className="inline-flex gap-1.5">
                      {!o.postedRevenue && o.status !== "CANCELLED" && o.status !== "RETURNED" && (
                        <button type="button" onClick={() => handleFulfillOrder(o.id)} className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#00A982] text-white font-semibold">
                          <Truck className="w-3 h-3" /> Giao
                        </button>
                      )}
                      {o.postedRevenue && o.status !== "RETURNED" && (
                        <button type="button" onClick={() => handleReturnOrder(o.id)} className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#FFF1EE] text-[#FF6846] font-semibold">
                          <RotateCcw className="w-3 h-3" /> Trả
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "inventory" && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {warehouses.map((w) => (
              <div key={w.id} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 text-xs">
                <p className="font-mono font-bold text-[#007F64] flex items-center gap-1.5"><Warehouse className="w-4 h-4" /> {w.code}</p>
                <p className="font-bold text-sm text-[#102A43] dark:text-white mt-1">{w.name}</p>
                <p className="text-[#64748B]">{w.locationNote}</p>
              </div>
            ))}
          </div>
          <div className="overflow-x-auto rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            <table className="w-full text-xs">
              <thead className="border-b border-[#E2E8F0] dark:border-slate-800 text-[#64748B]">
                <tr>
                  <th className="text-left p-3">Thời gian</th>
                  <th className="text-left p-3">SKU</th>
                  <th className="text-left p-3">Loại</th>
                  <th className="text-right p-3">Số lượng</th>
                  <th className="text-right p-3">Giá trị vốn</th>
                  <th className="text-left p-3">Ghi chú</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
                {movements.map((m) => (
                  <tr key={m.id}>
                    <td className="p-3 font-mono">{formatDateVN(m.createdAt)}</td>
                    <td className="p-3 font-mono font-semibold">{m.sku}</td>
                    <td className="p-3 font-semibold">{m.type}</td>
                    <td className={`p-3 text-right font-mono font-bold ${m.direction === "IN" ? "text-[#007F64]" : "text-[#FF6846]"}`}>
                      {m.direction === "IN" ? "+" : "-"}{m.quantity}
                    </td>
                    <td className="p-3 text-right font-mono">{formatVND(m.totalCost, false, language)}</td>
                    <td className="p-3 text-[#64748B]">{m.note}</td>
                  </tr>
                ))}
                {movements.length === 0 && (
                  <tr><td colSpan={6} className="p-6 text-center text-[#64748B]">Chưa phát sinh phiếu nhập/xuất mới trong phiên này.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "containers" && (
        <div className="space-y-4">
          <div className="overflow-x-auto rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            <table className="w-full text-xs">
              <thead className="border-b border-[#E2E8F0] dark:border-slate-800 text-[#64748B]">
                <tr>
                  <th className="text-left p-3">Phòng</th>
                  <th className="text-left p-3">Loại vỏ</th>
                  <th className="text-right p-3">Đã giao</th>
                  <th className="text-right p-3">Đã hoàn</th>
                  <th className="text-right p-3">Còn giữ</th>
                  <th className="text-right p-3">Tiền cọc vỏ (tách DT)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
                {containers.map((c) => (
                  <tr key={c.id}>
                    <td className="p-3 font-mono font-bold">{c.roomId}</td>
                    <td className="p-3"><Package className="inline w-3.5 h-3.5 mr-1 text-[#00A982]" />{c.containerType}</td>
                    <td className="p-3 text-right font-mono">{c.deliveredCount}</td>
                    <td className="p-3 text-right font-mono">{c.returnedCount}</td>
                    <td className="p-3 text-right font-mono font-bold text-amber-600">{Math.max(0, c.deliveredCount - c.returnedCount)}</td>
                    <td className="p-3 text-right font-mono font-bold text-sky-700">{formatVND(c.depositHeld, false, language)}</td>
                  </tr>
                ))}
                {containers.length === 0 && (
                  <tr><td colSpan={6} className="p-6 text-center text-[#64748B]">Chưa có sổ theo dõi vỏ bình/gas nào.</td></tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="p-4 rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/50 text-xs space-y-1">
            <p className="font-bold text-[#102A43] dark:text-white">Lịch sử giao/hoàn vỏ gần đây ({containerTxs.length} giao dịch)</p>
            {containerTxs.slice(0, 8).map((tx) => (
              <div key={tx.id} className="flex justify-between py-1 border-b border-[#E2E8F0] dark:border-slate-700 last:border-0">
                <span>{tx.action} · {tx.roomId} · {tx.containerType} × {tx.quantity}</span>
                <span className="font-mono font-semibold">{formatVND(tx.depositAmount, false, language)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
