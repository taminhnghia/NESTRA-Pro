import { describe, expect, it } from "vitest";
import { CommissionCoordinator } from "@/src/services/CommissionCoordinator";
import { FinanceEngineService } from "@/src/services/FinanceEngineService";
import { ProfitabilityService } from "@/src/services/ProfitabilityService";
import type { CommissionEntitlement } from "@/src/types/domain";

function makeApprovedCommission(amount: number): CommissionEntitlement {
  return {
    id: "cent-acc-1",
    organizationId: "org-1",
    dealId: "deal-1",
    sourceEntityId: "ctr-1",
    brokerId: "brk-1",
    policySnapshot: {
      policyId: "pol-1",
      code: "COM-RENT-STD",
      name: "Chính sách hoa hồng chuẩn",
      version: 1,
      method: "FIRST_MONTH_PERCENTAGE",
    },
    commissionType: "RENTAL_COMMISSION",
    calculationBase: amount,
    baseCommission: amount,
    bonusAmount: 0,
    adjustmentAmount: 0,
    grossAmount: amount,
    paidAmount: 0,
    remainingAmount: amount,
    splits: [{ recipientId: "brk-1", recipientName: "Broker A", recipientRole: "BROKER", percent: 100, amount }],
    status: "APPROVED",
    explanation: "Acceptance test entitlement",
    createdAt: new Date().toISOString(),
  };
}

describe("NESTRA PRO V2.0.0 — Required Financial & Commission Acceptance Tests", () => {
  it("ACCEPTANCE 1 (Financial): 120 rooms, 108 occupied, 4M rent, 250M lease, 65M opex, 12M commission", () => {
    const kpi = ProfitabilityService.calculateKPIs({
      totalRooms: 120,
      occupiedRooms: 108,
      avgRentPerRoom: 4_000_000,
      masterLeaseCost: 250_000_000,
      operatingExpenses: 65_000_000,
      brokerCommission: 12_000_000,
      depositHeldExcluded: 432_000_000, // MUST NEVER be included in revenue!
    });

    expect(kpi.occupancyRate).toBe(90);
    expect(kpi.rentalIncome).toBe(432_000_000);
    expect(kpi.vacancyLoss).toBe(48_000_000); // Informational only — not double-deducted!
    expect(kpi.operatingProfit).toBe(105_000_000);
    expect(kpi.operatingMarginPercent).toBeCloseTo(24.31, 2);
  });

  it("ACCEPTANCE 2 (Master Lease): 30M lease, 12 rooms, 4M/room, 6M fixed opex", () => {
    const sim = FinanceEngineService.simulateRentalBusiness({
      totalRooms: 12,
      avgRent: 4_000_000,
      occupancyPercent: 100,
      masterLeaseCost: 30_000_000,
      operatingCost: 6_000_000,
      variableCostPerRoom: 0,
      initialInvestment: 0,
      ownerDeposit: 0,
    });

    expect(sim.monthlyRevenue).toBe(48_000_000);
    expect(sim.totalFixed).toBe(36_000_000);
    expect(sim.monthlyProfit).toBe(12_000_000);
    expect(sim.breakEven.breakEvenRooms).toBe(9);
    expect(sim.breakEven.breakEvenOccupancyPercent).toBe(75);
  });

  it("ACCEPTANCE 3 (Commission Atomic & Idempotency): 4M -> 1.5M + retry same requestId + 2.5M -> PAID (2 txs)", () => {
    let ent = makeApprovedCommission(4_000_000);
    const payments: Array<NonNullable<ReturnType<typeof CommissionCoordinator.executeCommissionPayment>["paymentRecord"]>> = [];
    const postings: Array<NonNullable<ReturnType<typeof CommissionCoordinator.executeCommissionPayment>["posting"]>> = [];

    // 1. Pay 1.5M
    const req1 = "req-comm-part-1";
    const pay1 = CommissionCoordinator.executeCommissionPayment({
      entitlement: ent,
      amount: 1_500_000,
      requestId: req1,
      existingPayments: payments,
      existingPostings: postings,
      actor: "Accountant",
    });
    expect(pay1.ok).toBe(true);
    expect(pay1.duplicate).toBe(false);
    ent = pay1.updatedEntitlement!;
    payments.push(pay1.paymentRecord!);
    postings.push(pay1.posting!);
    expect(ent.status).toBe("PARTIALLY_PAID");
    expect(ent.paidAmount).toBe(1_500_000);
    expect(ent.remainingAmount).toBe(2_500_000);

    // 2. Retry SAME requestId — MUST NOT duplicate payment or posting!
    const retry1 = CommissionCoordinator.executeCommissionPayment({
      entitlement: ent,
      amount: 1_500_000,
      requestId: req1,
      existingPayments: payments,
      existingPostings: postings,
      actor: "Accountant",
    });
    expect(retry1.ok).toBe(true);
    expect(retry1.duplicate).toBe(true);
    expect(payments.length).toBe(1);
    expect(postings.length).toBe(1);
    expect(ent.remainingAmount).toBe(2_500_000);

    // 3. Pay remaining 2.5M
    const req2 = "req-comm-part-2";
    const pay2 = CommissionCoordinator.executeCommissionPayment({
      entitlement: ent,
      amount: 2_500_000,
      requestId: req2,
      existingPayments: payments,
      existingPostings: postings,
      actor: "Accountant",
    });
    expect(pay2.ok).toBe(true);
    expect(pay2.duplicate).toBe(false);
    ent = pay2.updatedEntitlement!;
    payments.push(pay2.paymentRecord!);
    postings.push(pay2.posting!);
    expect(ent.status).toBe("PAID");
    expect(ent.paidAmount).toBe(4_000_000);
    expect(ent.remainingAmount).toBe(0);
    expect(payments.length).toBe(2);
    expect(postings.length).toBe(2);

    // 4. Atomic rollback check: overpay fails without changing entitlement
    const overpay = CommissionCoordinator.executeCommissionPayment({
      entitlement: ent,
      amount: 100_000,
      requestId: "req-overpay",
      existingPayments: payments,
      existingPostings: postings,
      actor: "Accountant",
    });
    expect(overpay.ok).toBe(false);
    expect(ent.paidAmount).toBe(4_000_000);

    // 5. Reversal of PAID entitlement creates OPEN clawback receivable with recoveredAmount === 0
    const rev = CommissionCoordinator.reverseWithClawback({
      entitlement: ent,
      reason: "Khách hủy hợp đồng sớm trong thời gian bảo hành",
      existingPostings: postings,
      actor: "Accountant",
    });
    expect(rev.ok).toBe(true);
    expect(rev.updatedEntitlement?.status).toBe("REVERSED");
    expect(rev.clawbackReceivable?.originalPaidAmount).toBe(4_000_000);
    expect(rev.clawbackReceivable?.recoveredAmount).toBe(0);
    expect(rev.clawbackReceivable?.status).toBe("OPEN");

    // 6. Explicit refund updates clawback receivable
    const refund = CommissionCoordinator.recordClawbackRefund({
      clawback: rev.clawbackReceivable!,
      amount: 4_000_000,
      requestId: "req-refund-1",
      actor: "Accountant",
    });
    expect(refund.ok).toBe(true);
    expect(refund.updated?.status).toBe("RECOVERED");
    expect(refund.updated?.recoveredAmount).toBe(4_000_000);
  });
});
