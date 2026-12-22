import { useMemo, useState } from "react";
import { ShoppingBag, ShoppingCart, PackageCheck, Trash2 } from "lucide-react";
import { useApp } from "@/src/contexts/AppContext";
import { MiniMartService } from "@/src/services/MiniMartService";
import type { Contract, RetailPaymentMethod, Room } from "@/src/types/domain";
import { formatDateVN, formatVND } from "@/src/utils/format";

export function TenantStoreSection({
  mode,
  activeRoom,
  activeContract,
  tenantId,
}: {
  mode: "store" | "cart" | "orders";
  activeRoom: Room | null;
  activeContract: Contract | null;
  tenantId: string;
}) {
  const { state, currentAccount, mutateState, language, notify } = useApp();
  const isEn = language === "en";
  const orgId = activeContract?.organizationId || activeRoom?.organizationId || currentAccount.organizationId || "";

  const [cart, setCart] = useState<Array<{ productId: string; quantity: number }>>([]);
  const [paymentMethod, setPaymentMethod] = useState<RetailPaymentMethod>("ROOM_DEBT");
  const [deliverySlot, setDeliverySlot] = useState("17:00-19:00");
  const [catFilter, setCatFilter] = useState("ALL");
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [activeTab, setActiveTab] = useState<"store" | "cart" | "orders">(mode);

  const products = useMemo(
    () => (state.storeProducts || []).filter((p) => !orgId || p.organizationId === orgId),
    [state.storeProducts, orgId]
  );
  const categories = useMemo(() => Array.from(new Set(products.map((p) => p.category))).sort(), [products]);
  const myOrders = useMemo(
    () =>
      (state.retailOrders || []).filter(
        (o) =>
          (activeRoom && o.roomId === activeRoom.id) ||
          o.tenantId === tenantId
      ),
    [state.retailOrders, activeRoom, tenantId]
  );

  const filteredProducts = useMemo(
    () => products.filter((p) => catFilter === "ALL" || p.category === catFilter),
    [products, catFilter]
  );

  const addItem = (productId: string) => {
    setCart((prev) => {
      const ex = prev.find((i) => i.productId === productId);
      if (ex) return prev.map((i) => (i.productId === productId ? { ...i, quantity: i.quantity + 1 } : i));
      return [...prev, { productId, quantity: 1 }];
    });
    notify(isEn ? "Added to cart" : "Đã thêm vào giỏ hàng", "success");
  };

  const totals = useMemo(() => {
    let goods = 0;
    let deposit = 0;
    for (const line of cart) {
      const p = products.find((x) => x.id === line.productId);
      if (!p) continue;
      goods += p.salePrice * line.quantity;
      if (p.isReturnableContainer) deposit += (p.depositAmount || 0) * line.quantity;
    }
    return { goods, deposit, total: goods + deposit };
  }, [cart, products]);

  const handleCheckout = () => {
    if (!orgId) {
      setMsg({ type: "err", text: isEn ? "No active room/organization linked." : "Chưa liên kết phòng thuê để đặt hàng." });
      return;
    }
    const lines = cart
      .map((l) => ({ product: products.find((p) => p.id === l.productId)!, quantity: l.quantity }))
      .filter((l) => Boolean(l.product));

    const existingRoomDebt = activeRoom
      ? (state.retailOrders || [])
          .filter(
            (o) =>
              o.roomId === activeRoom.id &&
              o.paymentMethod === "ROOM_DEBT" &&
              !o.billedOnInvoiceId &&
              o.status !== "CANCELLED" &&
              o.status !== "RETURNED"
          )
          .reduce((s, o) => s + o.netRevenue + o.containerDepositTotal, 0)
      : 0;

    const wh = (state.warehouses || []).find((w) => w.organizationId === orgId);
    const res = MiniMartService.createOrder({
      requestId: `ten-ord-${Date.now()}`,
      organizationId: orgId,
      warehouseId: wh?.id || "wh-default",
      buildingId: activeRoom?.buildingId,
      roomId: activeRoom?.id,
      tenantId,
      customerName: currentAccount.name,
      channel: "TENANT_STORE",
      paymentMethod,
      deliverySlot,
      lines,
      existingOrders: state.retailOrders || [],
      activeContract,
      existingRoomDebt,
      actor: currentAccount.name,
    });

    if (!res.ok || !res.order) {
      setMsg({ type: "err", text: res.error || (isEn ? "Order failed." : "Không thể đặt đơn hàng.") });
      return;
    }

    mutateState((prev) => ({
      ...prev,
      retailOrders: [res.order!, ...(prev.retailOrders || [])],
    }));
    setCart([]);
    setActiveTab("orders");
    setMsg({
      type: "ok",
      text: isEn
        ? `Order ${res.order.orderCode} submitted successfully.`
        : `Đã đặt đơn ${res.order.orderCode} thành công — đang chờ ban quản lý giao tận phòng.`,
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#102A43] dark:text-white flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-[#00A982]" />
            {isEn ? "NESTRA Mini Mart" : "Cửa hàng nội khu NESTRA Mini Mart"}
          </h1>
          <p className="text-xs text-[#64748B]">
            {isEn
              ? "Order water, essentials, and household items to your room."
              : "Đặt nước bình, nhu yếu phẩm giao tận phòng — tách bạch tiền hàng và tiền cọc vỏ."}
          </p>
        </div>
        <div className="flex gap-1.5 text-xs">
          {[
            { id: "store", label: isEn ? "Products" : "Sản phẩm", icon: ShoppingBag },
            { id: "cart", label: `${isEn ? "Cart" : "Giỏ hàng"} (${cart.reduce((s, i) => s + i.quantity, 0)})`, icon: ShoppingCart },
            { id: "orders", label: `${isEn ? "Orders" : "Đơn của tôi"} (${myOrders.length})`, icon: PackageCheck },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id as typeof activeTab)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-semibold ${
                activeTab === t.id
                  ? "bg-[#102A43] text-white"
                  : "bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 text-[#64748B]"
              }`}
            >
              <t.icon className="w-3.5 h-3.5" /> {t.label}
            </button>
          ))}
        </div>
      </div>

      {msg && (
        <div className={`p-3 rounded-xl text-xs font-semibold ${msg.type === "ok" ? "bg-[#E5F8F2] text-[#007F64]" : "bg-[#FFF1EE] text-[#FF6846]"}`}>
          {msg.text}
        </div>
      )}

      {activeTab === "store" && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setCatFilter("ALL")}
              className={`px-3 py-1 rounded-full text-xs font-medium ${catFilter === "ALL" ? "bg-[#00A982] text-white" : "bg-[#F5F7FA] dark:bg-slate-800 text-[#64748B]"}`}
            >
              {isEn ? "All" : "Tất cả"}
            </button>
            {categories.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCatFilter(c)}
                className={`px-3 py-1 rounded-full text-xs font-medium ${catFilter === c ? "bg-[#00A982] text-white" : "bg-[#F5F7FA] dark:bg-slate-800 text-[#64748B]"}`}
              >
                {c}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
            {filteredProducts.map((p) => (
              <div key={p.id} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 flex flex-col justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-[11px] text-[#64748B]">{p.category} · {isEn ? "Stock" : "Còn"} {p.stockQty}</p>
                  <p className="text-sm font-semibold text-[#102A43] dark:text-white line-clamp-2">{p.name}</p>
                  <p className="font-mono text-sm font-bold text-[#007F64] tabular-nums">{formatVND(p.salePrice, false, language)}</p>
                  {p.isReturnableContainer && (
                    <p className="text-[10px] font-semibold text-sky-700">
                      {isEn ? "Container deposit:" : "Cọc vỏ riêng:"} {formatVND(p.depositAmount || 0, false, language)}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  disabled={p.stockQty <= 0}
                  onClick={() => addItem(p.id)}
                  className="w-full py-2 rounded-xl bg-[#E5F8F2] hover:bg-[#00A982] hover:text-white disabled:opacity-40 text-[#007F64] text-xs font-semibold transition-colors"
                >
                  {p.stockQty > 0 ? (isEn ? "+ Add to cart" : "+ Thêm vào giỏ") : (isEn ? "Out of stock" : "Tạm hết")}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === "cart" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-3">
            {cart.length === 0 ? (
              <p className="text-xs text-[#64748B] py-8 text-center">{isEn ? "Your cart is empty." : "Giỏ hàng đang trống."}</p>
            ) : (
              cart.map((line) => {
                const p = products.find((x) => x.id === line.productId);
                if (!p) return null;
                return (
                  <div key={line.productId} className="flex items-center justify-between gap-3 py-2 border-b border-[#F1F5F9] dark:border-slate-800 last:border-0 text-xs">
                    <div>
                      <p className="font-semibold text-[#102A43] dark:text-white">{p.name}</p>
                      <p className="text-[#64748B] font-mono">{formatVND(p.salePrice, false, language)} / {p.unit}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={1}
                        max={p.stockQty}
                        value={line.quantity}
                        onChange={(e) => {
                          const v = Math.max(1, Number(e.target.value));
                          setCart((prev) => prev.map((x) => (x.productId === line.productId ? { ...x, quantity: v } : x)));
                        }}
                        className="w-14 px-2 py-1 rounded border border-[#CBD5E1] font-mono text-center bg-transparent"
                      />
                      <span className="font-mono font-bold w-24 text-right">{formatVND(p.salePrice * line.quantity, false, language)}</span>
                      <button type="button" onClick={() => setCart((prev) => prev.filter((x) => x.productId !== line.productId))} className="text-[#FF6846]">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="lg:col-span-5 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-3 text-xs">
            <label className="block">
              <span className="font-semibold block mb-1">{isEn ? "Payment method" : "Phương thức thanh toán"}</span>
              <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as RetailPaymentMethod)} className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent">
                <option value="ROOM_DEBT">{isEn ? "Add to room tab (credit checked)" : "Ghi nợ phòng (kiểm tra hạn mức)"}</option>
                <option value="QR_DEMO">QR / Bank transfer (DEMO)</option>
                <option value="CASH_DEMO">{isEn ? "Cash on delivery (DEMO)" : "Tiền mặt khi nhận hàng (DEMO)"}</option>
              </select>
            </label>
            <label className="block">
              <span className="font-semibold block mb-1">{isEn ? "Delivery slot" : "Khung giờ giao"}</span>
              <select value={deliverySlot} onChange={(e) => setDeliverySlot(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-transparent">
                <option value="08:00-10:00">08:00 – 10:00</option>
                <option value="13:00-15:00">13:00 – 15:00</option>
                <option value="17:00-19:00">17:00 – 19:00</option>
                <option value="19:00-21:00">19:00 – 21:00</option>
              </select>
            </label>
            <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 space-y-1 font-mono">
              <div className="flex justify-between"><span>{isEn ? "Goods:" : "Tiền hàng:"}</span><strong>{formatVND(totals.goods, false, language)}</strong></div>
              <div className="flex justify-between text-sky-700"><span>{isEn ? "Container deposit:" : "Cọc vỏ (hoàn lại):"}</span><strong>{formatVND(totals.deposit, false, language)}</strong></div>
              <div className="flex justify-between pt-1 border-t border-[#E2E8F0] dark:border-slate-700 text-sm"><span>{isEn ? "Total:" : "Tổng cộng:"}</span><strong className="text-[#007F64]">{formatVND(totals.total, false, language)}</strong></div>
            </div>
            <button
              type="button"
              disabled={cart.length === 0}
              onClick={handleCheckout}
              className="w-full py-2.5 rounded-xl bg-[#00A982] hover:bg-[#007F64] disabled:opacity-40 text-white text-sm font-semibold"
            >
              {isEn ? "Place order" : "Xác nhận đặt hàng"}
            </button>
          </div>
        </div>
      )}

      {activeTab === "orders" && (
        <div className="space-y-3">
          {myOrders.length === 0 ? (
            <div className="p-8 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 text-center text-xs text-[#64748B]">
              {isEn ? "No orders yet." : "Bạn chưa có đơn hàng nào."}
            </div>
          ) : (
            myOrders.map((o) => (
              <div key={o.id} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 text-xs space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono font-bold text-[#007F64]">{o.orderCode}</span>
                  <span className="px-2 py-0.5 rounded bg-[#F5F7FA] dark:bg-slate-800 font-semibold">{o.status}</span>
                </div>
                <p className="text-[#64748B]">{o.items.map((i) => `${i.name} × ${i.quantity}`).join(", ")}</p>
                <div className="flex flex-wrap justify-between font-mono pt-1">
                  <span>{formatDateVN(o.createdAt)} · {o.paymentMethod}</span>
                  <strong className="text-[#102A43] dark:text-white">
                    {formatVND(o.netRevenue, false, language)}
                    {o.containerDepositTotal > 0 ? ` (+ ${formatVND(o.containerDepositTotal, false, language)} cọc vỏ)` : ""}
                  </strong>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
