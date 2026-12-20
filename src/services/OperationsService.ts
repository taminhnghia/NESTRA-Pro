import {
  CashAccount,
  CashTransaction,
  Contract,
  ContractAppendix,
  Room,
} from "@/src/types/domain";
import { getTodayISO, halfOpenRangesOverlap } from "@/src/utils/format";
import { ContractService } from "./ContractService";

export const OperationsService = {
  /**
   * C03 — Validates & executes an atomic Room Transfer plan.
   * Preserves old contract history, prevents duplicate occupancy/rent/deposit, checks same organization.
   */
  executeRoomTransfer(input: {
    contract: Contract;
    fromRoom: Room;
    toRoom: Room;
    transferDate: string;
    newMonthlyRent: number;
    existingContracts: Contract[];
    actor: string;
    reason?: string;
  }): {
    ok: boolean;
    closedContract?: Contract;
    newContract?: Contract;
    updatedFromRoom?: Room;
    updatedToRoom?: Room;
    error?: string;
  } {
    if (input.fromRoom.id === input.toRoom.id) {
      return { ok: false, error: "Phòng chuyển đến phải khác phòng hiện tại." };
    }
    if (input.fromRoom.organizationId !== input.toRoom.organizationId) {
      return { ok: false, error: "Không được chuyển phòng sang tổ chức khác." };
    }
    if (input.toRoom.status === "MAINTENANCE" || input.toRoom.status === "INACTIVE") {
      return { ok: false, error: "Phòng mới đang bảo trì hoặc ngừng khai thác." };
    }
    if (!input.transferDate || input.transferDate >= input.contract.endDate) {
      return { ok: false, error: "Ngày chuyển phòng phải nhỏ hơn ngày kết thúc hợp đồng hiện tại." };
    }

    const blocking = input.existingContracts.some(
      (c) =>
        c.id !== input.contract.id &&
        c.roomId === input.toRoom.id &&
        ["ACTIVE", "EXPIRING_SOON", "SCHEDULED", "SIGNED"].includes(c.status) &&
        halfOpenRangesOverlap(input.transferDate, input.contract.endDate, c.startDate, c.endDate)
    );
    if (blocking) {
      return { ok: false, error: "Phòng mới đã có hợp đồng trùng khoảng thời gian." };
    }

    const now = new Date().toISOString();
    const closedContract: Contract = {
      ...input.contract,
      status: "TERMINATED",
      actualEndDate: input.transferDate,
      terminationReason: input.reason || `Chuyển sang phòng ${input.toRoom.code}`,
    };

    const newContract: Contract = {
      id: `ctr-trf-${Date.now()}-${Math.random().toString(36).slice(2, 4)}`,
      code: ContractService.generateContractCode(input.existingContracts),
      organizationId: input.contract.organizationId,
      buildingId: input.toRoom.buildingId,
      roomId: input.toRoom.id,
      tenantId: input.contract.tenantId,
      monthlyRent: Math.round(input.newMonthlyRent),
      depositAmount: input.contract.depositAmount, // Mapped from existing deposit — NO duplicate deposit!
      startDate: input.transferDate,
      endDate: input.contract.endDate,
      paymentDay: input.contract.paymentDay,
      billingCycle: input.contract.billingCycle,
      status: input.transferDate > getTodayISO() ? "SCHEDULED" : "ACTIVE",
      version: 1,
      signatureType: "demo_simulated",
      createdAt: getTodayISO(),
      previousContractId: input.contract.id,
      notes: `Chuyển phòng từ ${input.fromRoom.code} sang ${input.toRoom.code} bởi ${input.actor}`,
    };
    closedContract.renewedContractId = newContract.id;

    const updatedFromRoom: Room = {
      ...input.fromRoom,
      status: "UNCONFIRMED",
      occupancyState: "VACANT",
      currentTenantId: undefined,
      availableFrom: input.transferDate,
      statusHistory: [
        {
          id: `rsh-${Date.now()}-f`,
          timestamp: now,
          actor: input.actor,
          field: "occupancyState",
          previousValue: input.fromRoom.occupancyState || input.fromRoom.status,
          newValue: "VACANT",
          reason: `Khách chuyển sang ${input.toRoom.code} — chờ xác nhận`,
        },
        ...(input.fromRoom.statusHistory || []),
      ],
    };

    const updatedToRoom: Room = {
      ...input.toRoom,
      status: input.transferDate > getTodayISO() ? "RESERVED" : "OCCUPIED",
      occupancyState: input.transferDate > getTodayISO() ? "VACANT" : "OCCUPIED",
      currentTenantId: input.transferDate > getTodayISO() ? undefined : input.contract.tenantId,
      lastConfirmedAt: now,
    };

    return { ok: true, closedContract, newContract, updatedFromRoom, updatedToRoom };
  },

  /**
   * C04 — Renews a contract without modifying historical terms of the previous contract.
   * Links previousContractId / renewedContractId / renewalSequence and blocks overlapping renewals.
   */
  renewContract(input: {
    contract: Contract;
    newEndDate: string;
    newMonthlyRent: number;
    existingContracts: Contract[];
    actor: string;
  }): { ok: boolean; previousContract?: Contract; renewedContract?: Contract; error?: string } {
    if (input.newEndDate <= input.contract.endDate) {
      return { ok: false, error: "Ngày kết thúc gia hạn phải lớn hơn ngày kết thúc hợp đồng cũ." };
    }
    if (input.contract.renewedContractId) {
      return { ok: false, error: "Hợp đồng này đã được gia hạn trước đó (chống gia hạn chồng lấn)." };
    }

    const newStart = input.contract.endDate;
    const overlap = input.existingContracts.some(
      (c) =>
        c.id !== input.contract.id &&
        c.roomId === input.contract.roomId &&
        ["SIGNED", "SCHEDULED", "ACTIVE", "EXPIRING_SOON"].includes(c.status) &&
        halfOpenRangesOverlap(newStart, input.newEndDate, c.startDate, c.endDate)
    );
    if (overlap) {
      return { ok: false, error: "Khoảng gia hạn trùng với một hợp đồng khác trên cùng phòng." };
    }

    const newCode = ContractService.generateContractCode(input.existingContracts);
    const renewedContract: Contract = {
      id: `ctr-ren-${Date.now()}-${Math.random().toString(36).slice(2, 4)}`,
      code: newCode,
      organizationId: input.contract.organizationId,
      buildingId: input.contract.buildingId,
      roomId: input.contract.roomId,
      bedId: input.contract.bedId,
      tenantId: input.contract.tenantId,
      monthlyRent: Math.round(input.newMonthlyRent),
      depositAmount: input.contract.depositAmount,
      startDate: newStart,
      endDate: input.newEndDate,
      paymentDay: input.contract.paymentDay,
      billingCycle: input.contract.billingCycle,
      status: newStart > getTodayISO() ? "SCHEDULED" : "ACTIVE",
      version: 1,
      signatureType: "demo_simulated",
      createdAt: getTodayISO(),
      previousContractId: input.contract.id,
      renewalSequence: (input.contract.renewalSequence ?? 0) + 1,
      notes: `Gia hạn từ HĐ ${input.contract.code} bởi ${input.actor}`,
    };

    const previousContract: Contract = {
      ...input.contract,
      renewedContractId: renewedContract.id,
    };

    return { ok: true, previousContract, renewedContract };
  },

  /**
   * C05 — Creates a Contract Appendix without mutating historical issued invoices.
   */
  addAppendix(
    contract: Contract,
    input: {
      title: string;
      effectiveDate: string;
      changesSummary: string;
      monthlyRentOverride?: number;
      createdBy: string;
    }
  ): { contract: Contract; appendix: ContractAppendix } {
    const version = (contract.appendices?.length ?? 0) + 1;
    const appendix: ContractAppendix = {
      id: `app-${Date.now()}-${version}`,
      version,
      title: input.title,
      effectiveDate: input.effectiveDate,
      changesSummary: input.changesSummary,
      monthlyRentOverride: input.monthlyRentOverride,
      createdAt: new Date().toISOString(),
      createdBy: input.createdBy,
    };
    return {
      appendix,
      contract: {
        ...contract,
        appendices: [appendix, ...(contract.appendices || [])],
        version: (contract.version || 1) + 1,
      },
    };
  },

  /**
   * C07 — Simulates rental adjustment impact (clearly marked as forecast/assumption).
   */
  simulateRentAdjustment(rooms: Room[], percentChange: number) {
    const affected = rooms.filter((r) => r.status !== "INACTIVE");
    const currentMonthly = affected.reduce((s, r) => s + r.baseRent, 0);
    const projectedMonthly = affected.reduce(
      (s, r) => s + Math.round(r.baseRent * (1 + percentChange / 100)),
      0
    );
    const diffMonthly = projectedMonthly - currentMonthly;
    return {
      affectedCount: affected.length,
      vacantAffected: affected.filter((r) => r.status === "AVAILABLE").length,
      occupiedAffected: affected.filter((r) => r.status === "OCCUPIED").length,
      currentMonthly,
      projectedMonthly,
      diffMonthly,
      diffYearly: diffMonthly * 12,
      isSimulatedForecast: true as const,
    };
  },

  /**
   * C09 — Computes exact Cashbook balances.
   * Formula: ClosingBalance = Opening + ConfirmedReceipts - ConfirmedPayments + TransfersIn - TransfersOut
   * Transfers NEVER count as operating revenue or expense.
   */
  computeCashbookSummary(accounts: CashAccount[], transactions: CashTransaction[]) {
    const openingBalance = accounts.reduce((s, a) => s + (a.openingBalance || 0), 0);
    let confirmedReceipts = 0;
    let confirmedPayments = 0;
    let transfersIn = 0;
    let transfersOut = 0;
    const byAccount = new Map<string, number>();
    accounts.forEach((a) => byAccount.set(a.id, a.openingBalance || 0));

    for (const tx of transactions) {
      if (tx.status !== "CONFIRMED") continue;
      if (tx.type === "RECEIPT") {
        confirmedReceipts += tx.amount;
        byAccount.set(tx.accountId, (byAccount.get(tx.accountId) || 0) + tx.amount);
      } else if (tx.type === "PAYMENT") {
        confirmedPayments += tx.amount;
        byAccount.set(tx.accountId, (byAccount.get(tx.accountId) || 0) - tx.amount);
      } else if (tx.type === "TRANSFER") {
        transfersOut += tx.amount;
        transfersIn += tx.amount;
        byAccount.set(tx.accountId, (byAccount.get(tx.accountId) || 0) - tx.amount);
        if (tx.toAccountId) {
          byAccount.set(tx.toAccountId, (byAccount.get(tx.toAccountId) || 0) + tx.amount);
        }
      }
    }

    const closingBalance = openingBalance + confirmedReceipts - confirmedPayments + transfersIn - transfersOut;
    return {
      openingBalance: Math.round(openingBalance),
      confirmedReceipts: Math.round(confirmedReceipts),
      confirmedPayments: Math.round(confirmedPayments),
      transfersIn: Math.round(transfersIn),
      transfersOut: Math.round(transfersOut),
      closingBalance: Math.round(closingBalance),
      balancesByAccount: Object.fromEntries(byAccount.entries()),
    };
  },
};
