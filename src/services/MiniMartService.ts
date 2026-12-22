import type {
  ContainerLedgerRecord,
  ContainerTransactionRecord,
  Contract,
  FinancialPosting,
  InventoryMovementRecord,
  RetailOrderItem,
  RetailOrderRecord,
  RetailPaymentMethod,
  StoreProductRecord,
} from "@/src/types/domain";
import { FinancialPostingService } from "./FinancialPostingService";

export const MiniMartService = {
  /**
   * Creates a RetailOrder (POS or Tenant Store) with strict credit limit & stock validation.
   * Container deposits are separated into `containerDepositTotal` and NEVER added to revenue!
   */
  createOrder(input: {
    requestId: string;
    organizationId: string;
    warehouseId: string;
    buildingId?: string;
    roomId?: string;
    tenantId?: string;
    customerName: string;
    channel: "POS" | "TENANT_STORE";
    paymentMethod: RetailPaymentMethod;
    deliverySlot?: string;
    discountAmount?: number;
    lines: Array<{ product: StoreProductRecord; quantity: number }>;
    existingOrders: RetailOrderRecord[];
    activeContract?: Contract | null;
    existingRoomDebt?: number;
    actor: string;
  }): { ok: boolean; duplicate?: boolean; order?: RetailOrderRecord; error?: string } {
    const dup = input.existingOrders.find((o) => o.requestId === input.requestId);
    if (dup) return { ok: true, duplicate: true, order: dup };

    if (!input.lines.length) {
      return { ok: false, error: "Đơn hàng phải có ít nhất 1 sản phẩm." };
    }

    const items: RetailOrderItem[] = [];
    let subtotalRevenue = 0;
    let totalCostOfGoods = 0;
    let containerDepositTotal = 0;

    for (const line of input.lines) {
      const qty = Math.round(line.quantity);
      if (qty <= 0) return { ok: false, error: `Số lượng sản phẩm "${line.product.name}" phải > 0.` };
      if (line.product.stockQty < qty) {
        return {
          ok: false,
          error: `Sản phẩm "${line.product.name}" không đủ tồn kho (còn ${line.product.stockQty}, cần ${qty}).`,
        };
      }
      const lineTotal = Math.round(line.product.salePrice * qty);
      const lineCost = Math.round(line.product.costPrice * qty);
      const containerDep = line.product.isReturnableContainer
        ? Math.round((line.product.depositAmount || 0) * qty)
        : 0;

      subtotalRevenue += lineTotal;
      totalCostOfGoods += lineCost;
      containerDepositTotal += containerDep;

      items.push({
        productId: line.product.id,
        sku: line.product.sku,
        name: line.product.name,
        quantity: qty,
        unitCost: line.product.costPrice,
        unitPrice: line.product.salePrice,
        lineTotal,
        lineCost,
        isReturnableContainer: line.product.isReturnableContainer,
        containerDepositPerUnit: line.product.depositAmount || 0,
      });
    }

    const discountAmount = Math.max(0, Math.min(subtotalRevenue, Math.round(input.discountAmount || 0)));
    const netRevenue = subtotalRevenue - discountAmount;
    const grossProfit = netRevenue - totalCostOfGoods;

    // Enforce ROOM_DEBT guard
    if (input.paymentMethod === "ROOM_DEBT") {
      if (!input.roomId) {
        return { ok: false, error: "Ghi nợ phòng bắt buộc phải chọn phòng cụ thể." };
      }
      if (input.activeContract && input.activeContract.allowRetailCredit === false) {
        return { ok: false, error: "Hợp đồng của phòng này không cho phép ghi nợ cửa hàng nội khu." };
      }
      const limit = input.activeContract?.debtLimitAmount ?? 2_000_000;
      const projected = (input.existingRoomDebt || 0) + netRevenue + containerDepositTotal;
      if (projected > limit) {
        return {
          ok: false,
          error: `Vượt hạn mức ghi nợ phòng (${projected.toLocaleString("vi-VN")} đ > hạn mức ${limit.toLocaleString("vi-VN")} đ).`,
        };
      }
    }

    const now = new Date().toISOString();
    const order: RetailOrderRecord = {
      id: `rord-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      orderCode: `MM-${now.slice(2, 7).replace("-", "")}-${String(Date.now()).slice(-4)}`,
      requestId: input.requestId,
      organizationId: input.organizationId,
      warehouseId: input.warehouseId,
      buildingId: input.buildingId,
      roomId: input.roomId,
      tenantId: input.tenantId,
      customerName: input.customerName.trim() || "Khách lẻ",
      channel: input.channel,
      paymentMethod: input.paymentMethod,
      deliverySlot: input.deliverySlot,
      items,
      subtotalRevenue,
      discountAmount,
      netRevenue,
      totalCostOfGoods,
      grossProfit,
      containerDepositTotal,
      status: input.channel === "POS" ? "CONFIRMED" : "NEW",
      postedRevenue: false,
      createdBy: input.actor,
      createdAt: now,
    };

    return { ok: true, order };
  },

  /**
   * Executes atomic delivery + stock-out + COGS + revenue posting + reusable container ledger.
   * When paymentMethod === "ROOM_DEBT", revenue is recognized ONCE here;
   * monthly invoices ONLY reference `billedOnInvoiceId` (NEVER double-count revenue!).
   */
  fulfillAndPostOrder(input: {
    order: RetailOrderRecord;
    products: StoreProductRecord[];
    containerLedgers: ContainerLedgerRecord[];
    existingPostings: FinancialPosting[];
    actor: string;
  }): {
    ok: boolean;
    error?: string;
    updatedOrder?: RetailOrderRecord;
    updatedProducts?: StoreProductRecord[];
    movements?: InventoryMovementRecord[];
    updatedContainers?: ContainerLedgerRecord[];
    containerTransactions?: ContainerTransactionRecord[];
    posting?: FinancialPosting;
  } {
    const { order, products, containerLedgers, existingPostings, actor } = input;
    if (order.postedRevenue) {
      return { ok: true, updatedOrder: order, updatedProducts: products, updatedContainers: containerLedgers, movements: [], containerTransactions: [] };
    }
    if (order.status === "CANCELLED" || order.status === "RETURNED") {
      return { ok: false, error: "Không thể giao đơn hàng đã hủy hoặc đã trả." };
    }

    // Validate stock before mutating
    const prodMap = new Map(products.map((p) => [p.id, { ...p }]));
    for (const item of order.items) {
      const p = prodMap.get(item.productId);
      if (!p || p.stockQty < item.quantity) {
        return { ok: false, error: `Tồn kho không đủ cho sản phẩm ${item.name}.` };
      }
    }

    const now = new Date().toISOString();
    const movements: InventoryMovementRecord[] = [];
    const nextContainers = [...containerLedgers];
    const containerTransactions: ContainerTransactionRecord[] = [];

    for (const item of order.items) {
      const p = prodMap.get(item.productId)!;
      p.stockQty -= item.quantity;
      prodMap.set(item.productId, p);

      movements.push({
        id: `imv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        organizationId: order.organizationId,
        warehouseId: order.warehouseId,
        productId: item.productId,
        sku: item.sku,
        type: "STOCK_OUT",
        quantity: item.quantity,
        direction: "OUT",
        unitCost: item.unitCost,
        totalCost: item.lineCost,
        referenceId: order.id,
        note: `Xuất bán đơn ${order.orderCode}`,
        actor,
        createdAt: now,
      });

      if (item.isReturnableContainer && order.roomId) {
        const depAmt = (item.containerDepositPerUnit || 0) * item.quantity;
        const idx = nextContainers.findIndex(
          (c) => c.organizationId === order.organizationId && c.roomId === order.roomId
        );
        if (idx >= 0) {
          nextContainers[idx] = {
            ...nextContainers[idx],
            deliveredCount: nextContainers[idx].deliveredCount + item.quantity,
            depositHeld: nextContainers[idx].depositHeld + depAmt,
            updatedAt: now,
          };
        } else {
          nextContainers.push({
            id: `cl-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            organizationId: order.organizationId,
            roomId: order.roomId,
            containerType: "WATER_19L",
            deliveredCount: item.quantity,
            returnedCount: 0,
            depositHeld: depAmt,
            updatedAt: now,
          });
        }
        containerTransactions.push({
          id: `ctx-c-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          organizationId: order.organizationId,
          roomId: order.roomId,
          orderId: order.id,
          containerType: "WATER_19L",
          action: "DELIVERED",
          quantity: item.quantity,
          depositAmount: depAmt,
          actor,
          createdAt: now,
        });
      }
    }

    // Revenue posting (strictly excludes container deposits!)
    const postingRes = FinancialPostingService.postTransaction(existingPostings, {
      organizationId: order.organizationId,
      buildingId: order.buildingId,
      roomId: order.roomId,
      type: "PRODUCT_RECEIPT",
      sourceModule: "MiniMart",
      sourceEntity: "RetailOrderRecord",
      sourceId: order.id,
      referenceCode: order.orderCode,
      amount: order.netRevenue,
      transactionDate: now.slice(0, 10),
      idempotencyKey: `minimart:rev:${order.requestId}`,
      createdBy: actor,
      note:
        order.paymentMethod === "ROOM_DEBT"
          ? `Doanh thu Mini Mart ghi nợ phòng (${order.orderCode}) — cọc vỏ ${order.containerDepositTotal.toLocaleString("vi-VN")} đ tách riêng`
          : `Doanh thu bán lẻ Mini Mart (${order.orderCode})`,
    });

    if (!postingRes.ok || !postingRes.posting) {
      return { ok: false, error: postingRes.error || "Không tạo được bút toán doanh thu Mini Mart." };
    }

    return {
      ok: true,
      updatedOrder: {
        ...order,
        status: "DELIVERED",
        postedRevenue: true,
        deliveredAt: now,
      },
      updatedProducts: Array.from(prodMap.values()),
      movements,
      updatedContainers: nextContainers,
      containerTransactions,
      posting: postingRes.posting,
    };
  },

  /**
   * Reverses a delivered order (customer return) restoring stock and creating REVERSAL posting.
   */
  returnOrder(input: {
    order: RetailOrderRecord;
    products: StoreProductRecord[];
    existingPostings: FinancialPosting[];
    reason: string;
    actor: string;
  }): {
    ok: boolean;
    error?: string;
    updatedOrder?: RetailOrderRecord;
    updatedProducts?: StoreProductRecord[];
    movements?: InventoryMovementRecord[];
    reversalPosting?: FinancialPosting;
  } {
    const { order, products, existingPostings, actor } = input;
    if (order.status === "RETURNED" || order.status === "CANCELLED") {
      return { ok: false, error: "Đơn hàng đã ở trạng thái hủy/trả." };
    }
    const now = new Date().toISOString();
    const prodMap = new Map(products.map((p) => [p.id, { ...p }]));
    const movements: InventoryMovementRecord[] = [];

    if (order.postedRevenue) {
      for (const item of order.items) {
        const p = prodMap.get(item.productId);
        if (p) {
          p.stockQty += item.quantity;
          prodMap.set(item.productId, p);
        }
        movements.push({
          id: `imv-ret-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          organizationId: order.organizationId,
          warehouseId: order.warehouseId,
          productId: item.productId,
          sku: item.sku,
          type: "CUSTOMER_RETURN",
          quantity: item.quantity,
          direction: "IN",
          unitCost: item.unitCost,
          totalCost: item.lineCost,
          referenceId: order.id,
          note: `Khách trả hàng: ${input.reason}`,
          actor,
          createdAt: now,
        });
      }
    }

    let reversalPosting: FinancialPosting | undefined;
    if (order.postedRevenue) {
      const revRes = FinancialPostingService.postTransaction(existingPostings, {
        organizationId: order.organizationId,
        buildingId: order.buildingId,
        roomId: order.roomId,
        type: "REVERSAL",
        sourceModule: "MiniMart",
        sourceEntity: "RetailOrderRecord",
        sourceId: `ret:${order.id}`,
        referenceCode: `TH-${order.orderCode}`,
        amount: order.netRevenue,
        transactionDate: now.slice(0, 10),
        idempotencyKey: `minimart:ret:${order.id}`,
        createdBy: actor,
        note: `Đảo doanh thu trả hàng ${order.orderCode}: ${input.reason}`,
      });
      if (revRes.ok) reversalPosting = revRes.posting;
    }

    return {
      ok: true,
      updatedOrder: { ...order, status: "RETURNED" },
      updatedProducts: Array.from(prodMap.values()),
      movements,
      reversalPosting,
    };
  },

  /**
   * Computes Mini Mart dashboard KPIs (revenue excludes container deposits).
   */
  summarizeRetailKPIs(
    orders: RetailOrderRecord[],
    products: StoreProductRecord[],
    containers: ContainerLedgerRecord[]
  ) {
    const realized = orders.filter((o) => o.postedRevenue && o.status !== "RETURNED" && o.status !== "CANCELLED");
    const revenue = realized.reduce((s, o) => s + o.netRevenue, 0);
    const cogs = realized.reduce((s, o) => s + o.totalCostOfGoods, 0);
    const grossProfit = revenue - cogs;
    const roomDebtOrders = realized.filter((o) => o.paymentMethod === "ROOM_DEBT" && !o.billedOnInvoiceId);
    const unbilledRoomDebt = roomDebtOrders.reduce((s, o) => s + o.netRevenue, 0);
    const lowStockProducts = products.filter((p) => p.stockQty <= (p.minStockQty ?? 10));
    const today = new Date();
    const soonThreshold = new Date(today.getTime() + 30 * 86_400_000).toISOString().slice(0, 10);
    const expiringSoon = products.filter((p) => p.expiryDate && p.expiryDate <= soonThreshold);
    const outstandingContainers = containers.reduce(
      (s, c) => s + Math.max(0, c.deliveredCount - c.returnedCount),
      0
    );
    const containerDepositHeld = containers.reduce((s, c) => s + Math.max(0, c.depositHeld || 0), 0);

    const qtyBySku = new Map<string, { sku: string; name: string; qty: number; rev: number }>();
    for (const o of realized) {
      for (const it of o.items) {
        const cur = qtyBySku.get(it.sku) || { sku: it.sku, name: it.name, qty: 0, rev: 0 };
        cur.qty += it.quantity;
        cur.rev += it.lineTotal;
        qtyBySku.set(it.sku, cur);
      }
    }
    const topProducts = Array.from(qtyBySku.values()).sort((a, b) => b.qty - a.qty).slice(0, 5);

    const customerCounts = new Map<string, number>();
    for (const o of realized) {
      const k = o.roomId || o.customerName;
      customerCounts.set(k, (customerCounts.get(k) || 0) + 1);
    }
    const repeatCustomers = Array.from(customerCounts.values()).filter((n) => n > 1).length;
    const repeatRatePercent =
      customerCounts.size > 0 ? Math.round((repeatCustomers / customerCounts.size) * 100) : 0;

    return {
      revenue,
      cogs,
      grossProfit,
      orderCount: realized.length,
      unbilledRoomDebt,
      lowStockCount: lowStockProducts.length,
      expiringSoonCount: expiringSoon.length,
      outstandingContainers,
      containerDepositHeld,
      topProducts,
      repeatRatePercent,
    };
  },
};
