import type {
  AuditLog,
  ContainerLedgerRecord,
  ContainerTransactionRecord,
  Contract,
  FinancialPosting,
  InventoryMovementRecord,
  MonthEndClosingRecord,
  RetailOrderItem,
  RetailOrderRecord,
  RetailPaymentMethod,
  ReusableContainerType,
  StoreProductRecord,
  UserRole,
} from "@/src/types/domain";
import { FinancialPostingService } from "./FinancialPostingService";

const ALLOWED_FULFILL_ROLES: ReadonlySet<string> = new Set<UserRole>([
  "landlord",
  "org_owner",
  "property_manager",
  "building_manager",
  "receptionist",
  "accountant",
  "sales_staff",
  "admin",
  "super_admin",
]);

/**
 * MEGA 04 Hardened: Never guesses containerType from product name or category.
 * Returnable containers MUST carry an explicit containerType in Product Master.
 */
function resolveExplicitContainerType(
  product: Pick<StoreProductRecord, "containerType" | "isReturnableContainer">
): ReusableContainerType | undefined {
  if (!product.isReturnableContainer) return undefined;
  return product.containerType;
}

function isPeriodLockedLocal(
  closings: MonthEndClosingRecord[] | undefined,
  organizationId: string,
  period: string
): boolean {
  if (!closings) return false;
  return closings.some((c) => c.organizationId === organizationId && c.period === period && c.status === "LOCKED");
}

function containerLedgerMatches(
  ledger: ContainerLedgerRecord,
  organizationId: string,
  roomId: string,
  containerType: ReusableContainerType,
  tenantId?: string
): boolean {
  if (ledger.organizationId !== organizationId) return false;
  if (ledger.roomId !== roomId) return false;
  if (ledger.containerType !== containerType) return false;
  if (tenantId && ledger.tenantId && ledger.tenantId !== tenantId) return false;
  return true;
}

export const MiniMartService = {
  /**
   * Resolves containerType strictly from Product Master metadata (never guesses from name or defaults to WATER_19L).
   */
  resolveContainerType: resolveExplicitContainerType,

  /**
   * Creates a RetailOrder (POS or Tenant Store) with:
   * - Aggregated stock check by (productId/SKU, warehouseId) across duplicate lines
   * - Strict organization & warehouse isolation
   * - Price / discount / quantity validation
   * - Dynamic containerType from Product Master
   * - Credit limit check for ROOM_DEBT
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
    actorRole?: UserRole;
  }): { ok: boolean; duplicate?: boolean; order?: RetailOrderRecord; error?: string } {
    const dup = input.existingOrders.find((o) => o.requestId === input.requestId);
    if (dup) return { ok: true, duplicate: true, order: dup };

    if (!input.lines.length) {
      return { ok: false, error: "Đơn hàng phải có ít nhất 1 sản phẩm." };
    }

    if (input.actorRole && input.channel === "POS" && !ALLOWED_FULFILL_ROLES.has(input.actorRole)) {
      return { ok: false, error: `Vai trò "${input.actorRole}" không có quyền tạo đơn POS Mini Mart.` };
    }

    // Aggregate requested quantities by (productId, warehouseId) BEFORE checking stock
    const aggregatedQty = new Map<string, { product: StoreProductRecord; totalQty: number }>();
    for (const line of input.lines) {
      if (!Number.isFinite(line.quantity) || line.quantity <= 0 || !Number.isInteger(line.quantity)) {
        return { ok: false, error: `Số lượng sản phẩm "${line.product.name}" phải là số nguyên dương.` };
      }
      if (!Number.isFinite(line.product.salePrice) || line.product.salePrice < 0) {
        return { ok: false, error: `Giá bán sản phẩm "${line.product.name}" không hợp lệ.` };
      }
      if (line.product.organizationId !== input.organizationId) {
        return { ok: false, error: `Sản phẩm "${line.product.name}" không thuộc tổ chức hiện tại.` };
      }
      if (line.product.warehouseId && line.product.warehouseId !== input.warehouseId) {
        return {
          ok: false,
          error: `Sản phẩm "${line.product.name}" thuộc kho ${line.product.warehouseId}, không thể xuất từ kho ${input.warehouseId}.`,
        };
      }
      if (line.product.status === "INACTIVE") {
        return { ok: false, error: `Sản phẩm "${line.product.name}" đang ngừng kinh doanh.` };
      }
      const key = `${line.product.id}::${input.warehouseId}`;
      const existing = aggregatedQty.get(key);
      if (existing) {
        existing.totalQty += line.quantity;
      } else {
        aggregatedQty.set(key, { product: line.product, totalQty: line.quantity });
      }
    }

    for (const entry of aggregatedQty.values()) {
      if (entry.product.stockQty < entry.totalQty) {
        return {
          ok: false,
          error: `Sản phẩm "${entry.product.name}" không đủ tồn kho tổng hợp (còn ${entry.product.stockQty}, tổng cần ${entry.totalQty}).`,
        };
      }
    }

    const items: RetailOrderItem[] = [];
    let subtotalRevenue = 0;
    let totalCostOfGoods = 0;
    let containerDepositTotal = 0;

    for (const line of input.lines) {
      const qty = line.quantity;
      const lineTotal = Math.round(line.product.salePrice * qty);
      const lineCost = Math.round(line.product.costPrice * qty);
      if (line.product.isReturnableContainer && !line.product.containerType) {
        return {
          ok: false,
          error: `Sản phẩm có vỏ hoàn trả "${line.product.name}" thiếu containerType rõ ràng trong Product Master — từ chối tự suy đoán từ tên.`,
        };
      }
      const cType = resolveExplicitContainerType(line.product);
      const depPerUnit = line.product.isReturnableContainer ? Math.max(0, Math.round(line.product.depositAmount || 0)) : 0;
      const containerDep = depPerUnit * qty;

      subtotalRevenue += lineTotal;
      totalCostOfGoods += lineCost;
      containerDepositTotal += containerDep;

      items.push({
        productId: line.product.id,
        sku: line.product.sku,
        name: line.product.name,
        quantity: qty,
        returnedQty: 0,
        unitCost: line.product.costPrice,
        unitPrice: line.product.salePrice,
        lineTotal,
        lineCost,
        isReturnableContainer: line.product.isReturnableContainer,
        containerType: cType,
        containerDepositPerUnit: depPerUnit,
      });
    }

    const rawDiscount = input.discountAmount ?? 0;
    if (!Number.isFinite(rawDiscount) || rawDiscount < 0) {
      return { ok: false, error: "Chiết khấu không được là số âm." };
    }
    if (rawDiscount > subtotalRevenue) {
      return { ok: false, error: "Chiết khấu không được lớn hơn tổng tiền hàng." };
    }
    const discountAmount = Math.round(rawDiscount);
    const netRevenue = subtotalRevenue - discountAmount;
    const grossProfit = netRevenue - totalCostOfGoods;

    // Enforce strict ROOM_DEBT guard (MEGA 04: NO default credit limit, MUST have matching active contract)
    if (input.paymentMethod === "ROOM_DEBT") {
      if (!input.roomId) {
        return { ok: false, error: "Ghi nợ phòng bắt buộc phải chọn phòng cụ thể." };
      }
      if (!input.activeContract) {
        return {
          ok: false,
          error: "Không có hợp đồng đang hiệu lực — từ chối ghi nợ phòng (ROOM_DEBT).",
        };
      }
      if (input.activeContract.organizationId !== input.organizationId) {
        return { ok: false, error: "Hợp đồng không thuộc tổ chức hiện tại." };
      }
      if (input.activeContract.roomId !== input.roomId) {
        return { ok: false, error: "Hợp đồng không khớp với phòng được chọn." };
      }
      if (input.tenantId && input.activeContract.tenantId !== input.tenantId) {
        return { ok: false, error: "Hợp đồng không khớp với khách thuê hiện tại." };
      }
      if (
        input.activeContract.status !== "ACTIVE" &&
        input.activeContract.status !== "EXPIRING_SOON"
      ) {
        return {
          ok: false,
          error: `Hợp đồng ở trạng thái "${input.activeContract.status}" không được phép ghi nợ phòng.`,
        };
      }
      if (input.activeContract.allowRetailCredit === false) {
        return { ok: false, error: "Hợp đồng của phòng này không cho phép ghi nợ cửa hàng nội khu." };
      }
      const limit = input.activeContract.debtLimitAmount;
      if (limit === undefined || !Number.isFinite(limit) || limit <= 0) {
        return {
          ok: false,
          error: "Hợp đồng chưa được cấp hạn mức ghi nợ Mini Mart (debtLimitAmount) — từ chối tự cấp hạn mức mặc định.",
        };
      }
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
      returnedRevenue: 0,
      returnedCostOfGoods: 0,
      returnedContainerDeposit: 0,
      status: input.channel === "POS" ? "CONFIRMED" : "NEW",
      postedRevenue: false,
      createdBy: input.actor,
      createdAt: now,
    };

    return { ok: true, order };
  },

  /**
   * Executes atomic delivery + aggregated stock-out + COGS + revenue posting + dynamic reusable container ledger.
   * Container deposits are ALWAYS kept separate from revenue and keyed by (org, room, tenant?, containerType).
   */
  fulfillAndPostOrder(input: {
    order: RetailOrderRecord;
    products: StoreProductRecord[];
    containerLedgers: ContainerLedgerRecord[];
    existingPostings: FinancialPosting[];
    monthEndClosings?: MonthEndClosingRecord[];
    transactionDate?: string;
    actor: string;
    actorRole?: UserRole;
  }): {
    ok: boolean;
    error?: string;
    updatedOrder?: RetailOrderRecord;
    updatedProducts?: StoreProductRecord[];
    movements?: InventoryMovementRecord[];
    updatedContainers?: ContainerLedgerRecord[];
    containerTransactions?: ContainerTransactionRecord[];
    posting?: FinancialPosting;
    auditLog?: AuditLog;
  } {
    const { order, products, containerLedgers, existingPostings, actor } = input;
    if (order.postedRevenue) {
      return {
        ok: true,
        updatedOrder: order,
        updatedProducts: products,
        updatedContainers: containerLedgers,
        movements: [],
        containerTransactions: [],
      };
    }
    if (order.status === "CANCELLED" || order.status === "RETURNED") {
      return { ok: false, error: "Không thể giao đơn hàng đã hủy hoặc đã trả." };
    }
    if (input.actorRole && !ALLOWED_FULFILL_ROLES.has(input.actorRole)) {
      return { ok: false, error: `Vai trò "${input.actorRole}" không có quyền xuất kho / giao hàng.` };
    }

    const now = new Date().toISOString();
    const txDate = input.transactionDate || now.slice(0, 10);
    const txPeriod = txDate.slice(0, 7);

    if (isPeriodLockedLocal(input.monthEndClosings, order.organizationId, txPeriod)) {
      return { ok: false, error: `Kỳ kế toán ${txPeriod} đã bị khóa — không thể xuất bán và ghi nhận doanh thu.` };
    }

    // Aggregate quantities by (productId, warehouseId) BEFORE mutating any stock
    const prodMap = new Map(products.map((p) => [p.id, { ...p }]));
    const totalNeedByProduct = new Map<string, number>();

    for (const item of order.items) {
      if (!Number.isFinite(item.quantity) || item.quantity <= 0 || !Number.isInteger(item.quantity)) {
        return { ok: false, error: `Số lượng dòng hàng "${item.name}" không hợp lệ.` };
      }
      const p = prodMap.get(item.productId);
      if (!p) {
        return { ok: false, error: `Không tìm thấy sản phẩm ${item.name} trong kho.` };
      }
      if (p.organizationId !== order.organizationId) {
        return { ok: false, error: `Sản phẩm ${item.name} không thuộc tổ chức ${order.organizationId}.` };
      }
      if (p.warehouseId && p.warehouseId !== order.warehouseId) {
        return { ok: false, error: `Sản phẩm ${item.name} không thuộc kho ${order.warehouseId}.` };
      }
      totalNeedByProduct.set(item.productId, (totalNeedByProduct.get(item.productId) || 0) + item.quantity);
    }

    for (const [productId, needed] of totalNeedByProduct.entries()) {
      const p = prodMap.get(productId)!;
      if (p.stockQty < needed) {
        return {
          ok: false,
          error: `Tồn kho không đủ cho sản phẩm "${p.name}" (còn ${p.stockQty}, tổng đơn cần ${needed}).`,
        };
      }
    }

    // Revenue posting FIRST (never mutate stock before posting succeeds!)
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
      transactionDate: txDate,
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

    // Now apply inventory movements and dynamic reusable container ledgers atomically
    const movements: InventoryMovementRecord[] = [];
    const nextContainers = containerLedgers.map((c) => ({ ...c }));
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
        const containerType = item.containerType || p.containerType;
        if (!containerType) {
          return {
            ok: false,
            error: `Sản phẩm có vỏ hoàn trả "${item.name}" thiếu containerType — không thể ghi sổ vỏ bình.`,
          };
        }
        const depUnit = item.containerDepositPerUnit ?? p.depositAmount ?? 0;
        const depAmt = Math.round(depUnit * item.quantity);

        const idx = nextContainers.findIndex((c) =>
          containerLedgerMatches(c, order.organizationId, order.roomId!, containerType, order.tenantId)
        );
        if (idx >= 0) {
          nextContainers[idx] = {
            ...nextContainers[idx],
            tenantId: nextContainers[idx].tenantId || order.tenantId,
            deliveredCount: nextContainers[idx].deliveredCount + item.quantity,
            depositHeld: nextContainers[idx].depositHeld + depAmt,
            updatedAt: now,
          };
        } else {
          nextContainers.push({
            id: `cl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            organizationId: order.organizationId,
            roomId: order.roomId,
            tenantId: order.tenantId,
            containerType,
            deliveredCount: item.quantity,
            returnedCount: 0,
            depositHeld: depAmt,
            updatedAt: now,
          });
        }
        containerTransactions.push({
          id: `ctx-c-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          organizationId: order.organizationId,
          roomId: order.roomId,
          tenantId: order.tenantId,
          orderId: order.id,
          containerType,
          action: "DELIVERED",
          quantity: item.quantity,
          depositAmount: depAmt,
          actor,
          createdAt: now,
        });
      }
    }

    const auditLog: AuditLog = {
      id: `aud-mm-ful-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      actor,
      role: input.actorRole || "staff",
      organizationId: order.organizationId,
      action: "MINIMART_ORDER_FULFILLED",
      entityType: "RetailOrderRecord",
      entityId: order.id,
      target: order.orderCode,
      newValue: `DELIVERED | DT=${order.netRevenue} | Cọc vỏ=${order.containerDepositTotal}`,
      source: "SERVICE",
      timestamp: now,
    };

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
      auditLog,
    };
  },

  /**
   * Reverses a delivered order (FULL or PARTIAL return) atomically:
   * - If reversal posting fails, ZERO state changes (stock, status, containers, debt, audit) are returned!
   * - Restores inventory, reverses container ledger & deposit held, records refund & COGS delta.
   */
  returnOrder(input: {
    order: RetailOrderRecord;
    products: StoreProductRecord[];
    containerLedgers?: ContainerLedgerRecord[];
    existingPostings: FinancialPosting[];
    monthEndClosings?: MonthEndClosingRecord[];
    returnLines?: Array<{ productId: string; quantity: number }>;
    reason: string;
    transactionDate?: string;
    actor: string;
    actorRole?: UserRole;
    postingExecutor?: typeof FinancialPostingService.postTransaction;
  }): {
    ok: boolean;
    error?: string;
    updatedOrder?: RetailOrderRecord;
    updatedProducts?: StoreProductRecord[];
    movements?: InventoryMovementRecord[];
    updatedContainers?: ContainerLedgerRecord[];
    containerTransactions?: ContainerTransactionRecord[];
    reversalPosting?: FinancialPosting;
    refundAmount?: number;
    auditLog?: AuditLog;
  } {
    const { order, products, existingPostings, actor } = input;
    if (order.status === "RETURNED" || order.status === "CANCELLED") {
      return { ok: false, error: "Đơn hàng đã ở trạng thái hủy/trả toàn bộ." };
    }
    if (!input.reason || !input.reason.trim()) {
      return { ok: false, error: "Bắt buộc nhập lý do trả hàng." };
    }
    if (input.actorRole && !ALLOWED_FULFILL_ROLES.has(input.actorRole)) {
      return { ok: false, error: `Vai trò "${input.actorRole}" không có quyền hoàn trả đơn hàng.` };
    }

    const now = new Date().toISOString();
    const txDate = input.transactionDate || now.slice(0, 10);
    const txPeriod = txDate.slice(0, 7);

    if (isPeriodLockedLocal(input.monthEndClosings, order.organizationId, txPeriod)) {
      return { ok: false, error: `Kỳ kế toán ${txPeriod} đã bị khóa — không thể trả hàng/đảo bút toán.` };
    }

    // Build effective return quantities per order item (supports partial or full return)
    const remainingByProduct = new Map<string, { item: RetailOrderItem; maxReturn: number }>();
    for (const item of order.items) {
      const rem = item.quantity - (item.returnedQty || 0);
      const prev = remainingByProduct.get(item.productId);
      if (prev) {
        prev.maxReturn += rem;
      } else {
        remainingByProduct.set(item.productId, { item, maxReturn: rem });
      }
    }

    const requestedMap = new Map<string, number>();
    if (input.returnLines && input.returnLines.length > 0) {
      for (const rl of input.returnLines) {
        if (!Number.isInteger(rl.quantity) || rl.quantity <= 0) {
          return { ok: false, error: "Số lượng trả hàng phải là số nguyên dương." };
        }
        requestedMap.set(rl.productId, (requestedMap.get(rl.productId) || 0) + rl.quantity);
      }
      for (const [pid, qty] of requestedMap.entries()) {
        const meta = remainingByProduct.get(pid);
        if (!meta) return { ok: false, error: `Sản phẩm ${pid} không nằm trong đơn hàng ${order.orderCode}.` };
        if (qty > meta.maxReturn) {
          return {
            ok: false,
            error: `Số lượng trả vượt quá số còn lại cho phép (${qty} > ${meta.maxReturn}) của "${meta.item.name}".`,
          };
        }
      }
    } else {
      for (const [pid, meta] of remainingByProduct.entries()) {
        if (meta.maxReturn > 0) requestedMap.set(pid, meta.maxReturn);
      }
    }

    if (requestedMap.size === 0) {
      return { ok: false, error: "Không còn sản phẩm nào đủ điều kiện trả hàng." };
    }

    // Calculate proportional revenue, COGS, and container deposit refund
    let returnSubtotal = 0;
    let returnCogs = 0;
    let returnContainerDeposit = 0;

    const remainingAlloc = new Map(requestedMap);
    const updatedItems = order.items.map((item) => {
      const avail = item.quantity - (item.returnedQty || 0);
      const need = remainingAlloc.get(item.productId) || 0;
      const take = Math.min(avail, need);
      if (take > 0) {
        remainingAlloc.set(item.productId, need - take);
        returnSubtotal += Math.round(item.unitPrice * take);
        returnCogs += Math.round(item.unitCost * take);
        if (item.isReturnableContainer) {
          returnContainerDeposit += Math.round((item.containerDepositPerUnit || 0) * take);
        }
      }
      return {
        ...item,
        returnedQty: (item.returnedQty || 0) + take,
      };
    });

    const discountRatio = order.subtotalRevenue > 0 ? order.netRevenue / order.subtotalRevenue : 1;
    const returnNetRevenue = Math.round(returnSubtotal * discountRatio);
    const isFullReturn = updatedItems.every((it) => (it.returnedQty || 0) >= it.quantity);

    // Step 1: Execute reversal posting FIRST — abort atomically if it fails!
    let reversalPosting: FinancialPosting | undefined;
    if (order.postedRevenue && returnNetRevenue > 0) {
      const postFn = input.postingExecutor || FinancialPostingService.postTransaction;
      const revRes = postFn(existingPostings, {
        organizationId: order.organizationId,
        buildingId: order.buildingId,
        roomId: order.roomId,
        type: "REVERSAL",
        sourceModule: "MiniMart",
        sourceEntity: "RetailOrderRecord",
        sourceId: `ret:${order.id}:${Date.now()}`,
        referenceCode: `TH-${order.orderCode}`,
        amount: returnNetRevenue,
        transactionDate: txDate,
        idempotencyKey: `minimart:ret:${order.id}:${isFullReturn ? "full" : updatedItems.map((i) => i.returnedQty || 0).join("-")}`,
        createdBy: actor,
        note: `Đảo doanh thu ${isFullReturn ? "toàn bộ" : "một phần"} ${order.orderCode}: ${input.reason}`,
      });
      if (!revRes.ok || !revRes.posting) {
        return {
          ok: false,
          error: revRes.error || "Không tạo được bút toán đảo doanh thu — đã hủy hoàn toàn thao tác trả hàng.",
        };
      }
      reversalPosting = revRes.posting;
    }

    // Step 2: Posting succeeded → update inventory, container ledgers, order status, and audit log
    const prodMap = new Map(products.map((p) => [p.id, { ...p }]));
    const movements: InventoryMovementRecord[] = [];
    const nextContainers = (input.containerLedgers || []).map((c) => ({ ...c }));
    const containerTransactions: ContainerTransactionRecord[] = [];

    if (order.postedRevenue) {
      for (const item of order.items) {
        const beforeReturned = item.returnedQty || 0;
        const afterItem = updatedItems.find(
          (ui) => ui.productId === item.productId && ui.unitPrice === item.unitPrice && (ui.returnedQty || 0) >= beforeReturned
        );
        const qtyReturnedNow = afterItem ? (afterItem.returnedQty || 0) - beforeReturned : 0;
        if (qtyReturnedNow <= 0) continue;

        const p = prodMap.get(item.productId);
        if (p) {
          p.stockQty += qtyReturnedNow;
          prodMap.set(item.productId, p);
        }
        movements.push({
          id: `imv-ret-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          organizationId: order.organizationId,
          warehouseId: order.warehouseId,
          productId: item.productId,
          sku: item.sku,
          type: "CUSTOMER_RETURN",
          quantity: qtyReturnedNow,
          direction: "IN",
          unitCost: item.unitCost,
          totalCost: Math.round(item.unitCost * qtyReturnedNow),
          referenceId: order.id,
          note: `Khách trả hàng (${isFullReturn ? "toàn bộ" : "một phần"}): ${input.reason}`,
          actor,
          createdAt: now,
        });

        if (item.isReturnableContainer && order.roomId && nextContainers.length > 0) {
          const cType = item.containerType || p?.containerType;
          if (!cType) continue;
          const depAmt = Math.round((item.containerDepositPerUnit || 0) * qtyReturnedNow);
          const idx = nextContainers.findIndex((c) =>
            containerLedgerMatches(c, order.organizationId, order.roomId!, cType, order.tenantId)
          );
          if (idx >= 0) {
            nextContainers[idx] = {
              ...nextContainers[idx],
              returnedCount: nextContainers[idx].returnedCount + qtyReturnedNow,
              depositHeld: Math.max(0, nextContainers[idx].depositHeld - depAmt),
              updatedAt: now,
            };
          }
          containerTransactions.push({
            id: `ctx-ret-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            organizationId: order.organizationId,
            roomId: order.roomId,
            tenantId: order.tenantId,
            orderId: order.id,
            containerType: cType,
            action: "RETURNED",
            quantity: qtyReturnedNow,
            depositAmount: depAmt,
            actor,
            createdAt: now,
          });
        }
      }
    }

    const totalRefund = returnNetRevenue + returnContainerDeposit;
    const auditLog: AuditLog = {
      id: `aud-mm-ret-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      actor,
      role: input.actorRole || "staff",
      organizationId: order.organizationId,
      action: isFullReturn ? "MINIMART_ORDER_RETURNED" : "MINIMART_ORDER_PARTIALLY_RETURNED",
      entityType: "RetailOrderRecord",
      entityId: order.id,
      target: order.orderCode,
      previousValue: order.status,
      newValue: `${isFullReturn ? "RETURNED" : "PARTIALLY_RETURNED"} | Hoàn DT=${returnNetRevenue} | Hoàn cọc vỏ=${returnContainerDeposit}`,
      reason: input.reason,
      source: "SERVICE",
      timestamp: now,
    };

    return {
      ok: true,
      updatedOrder: {
        ...order,
        items: updatedItems,
        returnedRevenue: (order.returnedRevenue || 0) + returnNetRevenue,
        returnedCostOfGoods: (order.returnedCostOfGoods || 0) + returnCogs,
        returnedContainerDeposit: (order.returnedContainerDeposit || 0) + returnContainerDeposit,
        status: isFullReturn ? "RETURNED" : "PARTIALLY_RETURNED",
      },
      updatedProducts: Array.from(prodMap.values()),
      movements,
      updatedContainers: nextContainers,
      containerTransactions,
      reversalPosting,
      refundAmount: totalRefund,
      auditLog,
    };
  },

  /**
   * Computes Mini Mart dashboard KPIs (revenue strictly excludes container deposits & subtracts partial returns).
   */
  summarizeRetailKPIs(
    orders: RetailOrderRecord[],
    products: StoreProductRecord[],
    containers: ContainerLedgerRecord[]
  ) {
    const realized = orders.filter((o) => o.postedRevenue && o.status !== "RETURNED" && o.status !== "CANCELLED");
    const revenue = realized.reduce((s, o) => s + Math.max(0, o.netRevenue - (o.returnedRevenue || 0)), 0);
    const cogs = realized.reduce((s, o) => s + Math.max(0, o.totalCostOfGoods - (o.returnedCostOfGoods || 0)), 0);
    const grossProfit = revenue - cogs;
    const roomDebtOrders = realized.filter((o) => o.paymentMethod === "ROOM_DEBT" && !o.billedOnInvoiceId);
    const unbilledRoomDebt = roomDebtOrders.reduce((s, o) => s + Math.max(0, o.netRevenue - (o.returnedRevenue || 0)), 0);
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
        const netQty = Math.max(0, it.quantity - (it.returnedQty || 0));
        if (netQty === 0) continue;
        const cur = qtyBySku.get(it.sku) || { sku: it.sku, name: it.name, qty: 0, rev: 0 };
        cur.qty += netQty;
        cur.rev += Math.round(it.unitPrice * netQty);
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
