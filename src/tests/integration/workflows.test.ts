import { describe, expect, it } from "vitest";
import { DEMO_ACCOUNTS, generateInitialDemoState as generateSeedState } from "@/src/data/seed/generateSeed";
import { AvailabilityService } from "@/src/services/AvailabilityService";
import { BookingService } from "@/src/services/BookingService";
import { ContractService } from "@/src/services/ContractService";
import { DepositService } from "@/src/services/DepositService";
import { OccupancyService } from "@/src/services/OccupancyService";
import { UtilityService } from "@/src/services/UtilityService";
import { BillingService } from "@/src/services/BillingService";
import { PaymentService } from "@/src/services/PaymentService";
import { AnalyticsService } from "@/src/services/AnalyticsService";
import { DataQualityService } from "@/src/services/DataQualityService";
import { OrganizationService } from "@/src/services/OrganizationService";
import { TenantService } from "@/src/services/TenantService";
import { PricingRule, Tenant } from "@/src/types/domain";

describe("Integration: Full End-to-End Rental Lifecycle", () => {
  it("runs Landlord -> New Room -> Booking -> Contract -> Deposit -> Move-In -> Meter -> Billing -> Payment -> Move-Out -> Refund -> Analytics -> DQ Scan", () => {
    const seed = generateSeedState();
    const host = DEMO_ACCOUNTS.find((a) => a.id === "acc-landlord")!;
    const org = OrganizationService.resolveActiveOrganization(seed, host)!;
    expect(org.id).toBe("org-1");

    // 1. Pick an available room
    const room = seed.rooms.find((r) => r.organizationId === org.id && r.status === "AVAILABLE")!;
    expect(room).toBeDefined();
    expect(AvailabilityService.isRoomAvailable(room, seed.contracts, seed.reservations)).toBe(true);

    // 2. Seeker books a viewing tomorrow
    const tomorrow = new Date(Date.now() + 86400_000).toISOString().slice(0, 10);
    const bookCheck = BookingService.validateBooking(
      { room, date: tomorrow, timeSlot: "14:00" },
      seed.bookings,
      seed.contracts,
      seed.reservations
    );
    expect(bookCheck.ok).toBe(true);

    // 3. Create tenant linked to an account
    const tenant: Tenant = {
      id: "ten-e2e",
      accountId: "acc-e2e-user",
      organizationId: org.id,
      fullName: "Nguyễn E2E",
      phoneMasked: "0909***222",
      email: "e2e@nestra-demo.vn",
      occupantsCount: 2,
      vehiclesCount: 1,
      moveInDate: "2026-12-01",
      roomId: room.id,
      status: "active",
      linkStatus: "LINKED",
    };

    // 4. Create confirmed contract starting 2026-12-01
    const ctrRes = ContractService.createContract(
      {
        organizationId: org.id,
        room,
        tenant,
        monthlyRent: room.baseRent,
        depositAmount: room.baseRent,
        startDate: "2026-12-01",
        endDate: "2027-12-01",
        mode: "confirmed",
      },
      seed.contracts,
      seed.reservations
    );
    expect(ctrRes.ok).toBe(true);
    const contract = ctrRes.contract!;
    expect(contract.code).toMatch(/^HD-\d{4}-\d{6}$/);

    // 5. Create deposit ledger -> starts at 0
    let deposit = DepositService.createPendingDeposit({
      organizationId: org.id,
      contractId: contract.id,
      roomId: room.id,
      tenantId: tenant.id,
      requiredAmount: contract.depositAmount,
    });
    expect(deposit.receivedAmount).toBe(0);
    expect(deposit.status).toBe("PENDING");

    // 6. Receive deposit in two installments
    deposit = DepositService.applyTransaction(deposit, {
      type: "RECEIPT",
      amount: 2_000_000,
      reason: "Đặt cọc giữ phòng",
      performedBy: host.name,
    }).record!;
    expect(deposit.status).toBe("PARTIALLY_RECEIVED");

    deposit = DepositService.applyTransaction(deposit, {
      type: "RECEIPT",
      amount: contract.depositAmount - 2_000_000,
      reason: "Đóng đủ cọc khi nhận phòng",
      performedBy: host.name,
    }).record!;
    expect(deposit.status).toBe("FULLY_RECEIVED");

    // 7. Perform move-in
    const moveIn = OccupancyService.performMoveIn({
      contract,
      room,
      occupantsCount: 2,
      vehiclesCount: 1,
      startElecReading: 1000,
      startWaterReading: 100,
      depositChecked: true,
      keysHandedOver: true,
      confirmedBy: host.name,
    });
    expect(moveIn.ok).toBe(true);
    expect(moveIn.updatedRoom?.occupancyState).toBe("OCCUPIED");

    // 8. Pricing rules for electricity & motorbike
    const rules: PricingRule[] = [
      {
        id: "e2e-elec",
        organizationId: org.id,
        roomId: room.id,
        feeType: "electricity",
        label: "Điện",
        calculationMethod: "METER_BASED",
        unit: "kWh",
        unitPrice: 3800,
        effectiveFrom: "2026-01-01",
        billingFrequency: "monthly",
        prorationPolicy: "none",
        includedInRent: false,
        status: "ACTIVE",
        version: 1,
      },
      {
        id: "e2e-park",
        organizationId: org.id,
        roomId: room.id,
        feeType: "motorbike_parking",
        label: "Gửi xe máy",
        calculationMethod: "FIXED_PER_VEHICLE",
        unit: "xe/tháng",
        unitPrice: 120_000,
        effectiveFrom: "2026-01-01",
        billingFrequency: "monthly",
        prorationPolicy: "none",
        includedInRent: false,
        status: "ACTIVE",
        version: 1,
      },
    ];

    // 9. Billing without meter reading => PENDING_DATA
    const missingBatch = BillingService.generateBatchInvoices({
      organizationId: org.id,
      period: "2026-12",
      contracts: [moveIn.updatedContract!],
      rooms: [moveIn.updatedRoom!],
      tenants: [tenant],
      pricingRules: rules,
      meterReadings: [],
      existingInvoices: [],
    });
    expect(missingBatch.pendingDataCount).toBe(1);
    expect(missingBatch.created[0].status).toBe("PENDING_DATA");

    // 10. Record electricity meter reading and generate ISSUED invoice
    const elec = UtilityService.createReading(
      moveIn.updatedRoom!,
      {
        type: "electricity",
        period: "2026-12",
        previousReading: 1000,
        currentReading: 1120,
        unitPrice: 3800,
        recordedBy: host.name,
      },
      []
    );
    expect(elec.ok).toBe(true);
    expect(elec.reading?.amount).toBe(456_000);

    // 10. A01 Recovery: pass EXISTING pending invoice back in (NO resetting existingInvoices!)
    const pendingInv = missingBatch.created[0];
    const recoveredBatch = BillingService.generateBatchInvoices({
      organizationId: org.id,
      period: "2026-12",
      contracts: [moveIn.updatedContract!],
      rooms: [moveIn.updatedRoom!],
      tenants: [tenant],
      pricingRules: rules,
      meterReadings: [elec.reading!],
      existingInvoices: [pendingInv],
    });
    expect(recoveredBatch.created).toHaveLength(0);
    expect(recoveredBatch.updatedPending).toHaveLength(1);
    const recalculated = recoveredBatch.updatedPending[0];
    expect(recalculated.id).toBe(pendingInv.id);
    expect(recalculated.status).toBe("PENDING_APPROVAL");
    expect(recalculated.totalAmount).toBe(room.baseRent + 456_000 + 120_000);

    const issuedRes = BillingService.issueInvoice(recalculated, host.name);
    expect(issuedRes.ok).toBe(true);
    const issuedBatch = { created: [issuedRes.invoice!] };
    expect(issuedBatch.created[0].id).toBe(pendingInv.id);
    expect(issuedBatch.created[0].status).toBe("ISSUED");
    expect(issuedBatch.created[0].totalAmount).toBe(room.baseRent + 456_000 + 120_000);

    // 11. Tenant portal strictly sees only their own invoice
    const e2eAccount = {
      id: "acc-e2e-user",
      name: "Nguyễn E2E",
      email: "e2e@nestra-demo.vn",
      role: "tenant" as const,
      roleLabel: "Người thuê",
      tenantId: tenant.id,
      defaultPath: "/tenant/dashboard",
      description: "",
    };
    const miniState = {
      ...seed,
      tenants: [...seed.tenants, tenant],
      contracts: [...seed.contracts, moveIn.updatedContract!],
      invoices: [...seed.invoices, issuedBatch.created[0]],
    };
    const matchedIds = TenantService.getMatchingTenantIds(miniState, e2eAccount);
    expect(TenantService.getTenantInvoices(miniState, matchedIds)).toHaveLength(1);

    // 12. Pay invoice in 2 parts
    const pay1 = PaymentService.recordPayment(issuedBatch.created[0], [], {
      amount: 2_000_000,
      method: "bank_transfer",
      collectedBy: host.name,
      idempotencyKey: "e2e-p1",
    });
    const pay2 = PaymentService.recordPayment(pay1.updatedInvoice!, [pay1.payment!], {
      amount: issuedBatch.created[0].totalAmount - 2_000_000,
      method: "bank_transfer",
      collectedBy: host.name,
      idempotencyKey: "e2e-p2",
    });
    expect(pay2.ok).toBe(true);
    expect(pay2.updatedInvoice?.status).toBe("PAID");

    // 13. Move out -> room becomes UNCONFIRMED, deposit untouched until explicit transaction
    const moveOut = OccupancyService.performMoveOut(
      { occupancy: moveIn.occupancy!, assetsChecked: true, completedBy: host.name, actualMoveOutDate: "2027-01-01" },
      moveIn.updatedRoom!,
      moveIn.updatedContract!
    );
    expect(moveOut.ok).toBe(true);
    expect(moveOut.updatedRoom?.status).toBe("UNCONFIRMED");
    expect(deposit.currentBalance).toBe(contract.depositAmount);

    // 14. Explicitly deduct & refund deposit
    deposit = DepositService.applyTransaction(deposit, {
      type: "DEDUCTION",
      amount: 300_000,
      reason: "Vệ sinh cuối kỳ",
      performedBy: host.name,
    }).record!;
    deposit = DepositService.applyTransaction(deposit, {
      type: "REFUND",
      amount: contract.depositAmount - 300_000,
      reason: "Hoàn trả phần cọc còn lại",
      performedBy: host.name,
    }).record!;
    expect(deposit.currentBalance).toBe(0);
    expect(deposit.status).toBe("SETTLED");

    // 15. Analytics excludes deposits from rental revenue & DQ scan reports zero CRITICAL issues
    const kpis = AnalyticsService.computeHostKPIs({
      rooms: [moveOut.updatedRoom!],
      contracts: [moveOut.updatedContract!],
      invoices: [pay2.updatedInvoice!],
      payments: [pay1.payment!, pay2.payment!],
      deposits: [deposit],
      tickets: [],
      bookings: [],
    });
    expect(kpis.billedRevenue).toBe(issuedBatch.created[0].totalAmount);
    expect(kpis.collectedRevenue).toBe(issuedBatch.created[0].totalAmount);
    expect(kpis.heldDeposits).toBe(0);

    const dq = DataQualityService.scan({
      ...miniState,
      rooms: [...seed.rooms.filter((r) => r.id !== room.id), moveOut.updatedRoom!],
      contracts: [...seed.contracts, moveOut.updatedContract!],
      deposits: [...seed.deposits, deposit],
      payments: [...seed.payments, pay1.payment!, pay2.payment!],
      invoices: [...seed.invoices, pay2.updatedInvoice!],
    });
    expect(dq.filter((i) => i.severity === "CRITICAL")).toHaveLength(0);
  });
});
