import { AppStateData } from "@/src/types/domain";
import { hoursSince, halfOpenRangesOverlap } from "@/src/utils/format";
import { DepositService } from "./DepositService";

export type DataQualitySeverity = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";

export interface DataQualityIssue {
  id: string;
  code: string;
  severity: DataQualitySeverity;
  category: string;
  title: string;
  description: string;
  affectedIds: string[];
  suggestedAction: string;
}

export const DataQualityService = {
  /**
   * Scans entire AppStateData for structural, relational, and financial anomalies.
   * Never silently mutates financial data.
   */
  scan(state: AppStateData): DataQualityIssue[] {
    const issues: DataQualityIssue[] = [];
    const orgIds = new Set(state.organizations.map((o) => o.id));
    const bldIds = new Set(state.buildings.map((b) => b.id));
    const roomIds = new Set(state.rooms.map((r) => r.id));
    const tenantIds = new Set(state.tenants.map((t) => t.id));
    const contractIds = new Set(state.contracts.map((c) => c.id));
    const invoiceIds = new Set(state.invoices.map((i) => i.id));

    // 1. Rooms missing building or org link
    const orphanRooms = state.rooms.filter((r) => !bldIds.has(r.buildingId) || !orgIds.has(r.organizationId));
    if (orphanRooms.length > 0) {
      issues.push({
        id: "dq-orphan-rooms",
        code: "RM_ORPHAN",
        severity: "CRITICAL",
        category: "Cấu trúc",
        title: "Phòng không liên kết tòa nhà hoặc tổ chức hợp lệ",
        description: `${orphanRooms.length} phòng thiếu liên kết tòa nhà/tổ chức.`,
        affectedIds: orphanRooms.map((r) => r.id),
        suggestedAction: "Kiểm tra và gắn lại buildingId/organizationId.",
      });
    }

    // 2. Overlapping contracts on the same room
    const overlapPairs: string[] = [];
    const liveContracts = state.contracts.filter((c) =>
      ["ACTIVE", "EXPIRING_SOON", "SCHEDULED", "SIGNED"].includes(c.status)
    );
    for (let i = 0; i < liveContracts.length; i++) {
      for (let j = i + 1; j < liveContracts.length; j++) {
        const a = liveContracts[i];
        const b = liveContracts[j];
        if (a.roomId === b.roomId && halfOpenRangesOverlap(a.startDate, a.endDate, b.startDate, b.endDate)) {
          overlapPairs.push(`${a.code} ↔ ${b.code}`);
        }
      }
    }
    if (overlapPairs.length > 0) {
      issues.push({
        id: "dq-overlap-contracts",
        code: "CTR_OVERLAP",
        severity: "CRITICAL",
        category: "Hợp đồng",
        title: "Hợp đồng trùng thời gian trên cùng phòng",
        description: `${overlapPairs.length} cặp hợp đồng giao nhau theo chuẩn [startDate, endDate).`,
        affectedIds: overlapPairs,
        suggestedAction: "Đối chiếu ngày hiệu lực và thanh lý/điều chỉnh hợp đồng trùng.",
      });
    }

    // 3. Contracts missing tenant
    const missingTenantCtrs = state.contracts.filter((c) => !tenantIds.has(c.tenantId));
    if (missingTenantCtrs.length > 0) {
      issues.push({
        id: "dq-ctr-missing-tenant",
        code: "CTR_NO_TENANT",
        severity: "HIGH",
        category: "Hợp đồng",
        title: "Hợp đồng thiếu hồ sơ người thuê",
        description: `${missingTenantCtrs.length} hợp đồng trỏ tới tenantId không tồn tại.`,
        affectedIds: missingTenantCtrs.map((c) => c.code),
        suggestedAction: "Khôi phục hoặc liên kết đúng hồ sơ khách thuê.",
      });
    }

    // 4. Invoices missing contract
    const orphanInvoices = state.invoices.filter((i) => !contractIds.has(i.contractId));
    if (orphanInvoices.length > 0) {
      issues.push({
        id: "dq-orphan-invoices",
        code: "INV_NO_CTR",
        severity: "HIGH",
        category: "Hóa đơn",
        title: "Hóa đơn thiếu liên kết hợp đồng",
        description: `${orphanInvoices.length} hóa đơn không khớp hợp đồng nào.`,
        affectedIds: orphanInvoices.map((i) => i.code),
        suggestedAction: "Kiểm tra lại contractId của hóa đơn.",
      });
    }

    // 5. Overpaid invoices
    const overpaidInvoices = state.invoices.filter((i) => i.paidAmount > i.totalAmount);
    if (overpaidInvoices.length > 0) {
      issues.push({
        id: "dq-overpaid-invoices",
        code: "INV_OVERPAID",
        severity: "CRITICAL",
        category: "Tài chính",
        title: "Hóa đơn có số đã thu vượt tổng phải thu",
        description: `${overpaidInvoices.length} hóa đơn có paidAmount > totalAmount.`,
        affectedIds: overpaidInvoices.map((i) => i.code),
        suggestedAction: "Đối soát lại PaymentRecord và thực hiện hoàn/điều chỉnh.",
      });
    }

    // 6. Unallocated or orphan payments
    const orphanPayments = state.payments.filter((p) => !invoiceIds.has(p.invoiceId));
    if (orphanPayments.length > 0) {
      issues.push({
        id: "dq-orphan-payments",
        code: "PAY_ORPHAN",
        severity: "HIGH",
        category: "Thanh toán",
        title: "Giao dịch thanh toán chưa liên kết hóa đơn hợp lệ",
        description: `${orphanPayments.length} giao dịch không khớp hóa đơn.`,
        affectedIds: orphanPayments.map((p) => p.reference),
        suggestedAction: "Phân bổ lại thanh toán cho hóa đơn tương ứng.",
      });
    }

    // 7. Negative deposit balance
    const negativeDeposits = state.deposits.filter((d) => {
      const sum = DepositService.computeLedger(d);
      return sum.totalReceipts - sum.totalRefunds - sum.totalDeductions + sum.netAdjustments < 0;
    });
    if (negativeDeposits.length > 0) {
      issues.push({
        id: "dq-neg-deposits",
        code: "DEP_NEGATIVE",
        severity: "CRITICAL",
        category: "Tiền cọc",
        title: "Hồ sơ tiền cọc có số dư âm",
        description: `${negativeDeposits.length} khoản cọc có tổng hoàn/khấu trừ vượt tổng thu.`,
        affectedIds: negativeDeposits.map((d) => d.id),
        suggestedAction: "Kiểm tra lại sổ giao dịch tiền cọc.",
      });
    }

    // 8. Abnormal meter readings
    const badMeters = state.meterReadings.filter(
      (m) => (!m.meterReplaced && m.currentReading < m.previousReading) || m.anomalyFlag
    );
    if (badMeters.length > 0) {
      issues.push({
        id: "dq-bad-meters",
        code: "MTR_ANOMALY",
        severity: "MEDIUM",
        category: "Điện nước",
        title: "Chỉ số công tơ bất thường hoặc giảm ngược",
        description: `${badMeters.length} bản ghi cần đối chiếu ảnh công tơ.`,
        affectedIds: badMeters.map((m) => `${m.roomId}:${m.period}`),
        suggestedAction: "Mở mục Điện nước để xác minh và lập biên bản điều chỉnh nếu cần.",
      });
    }

    // 9. Listings without valid room or stale confirmation
    const orphanListings = state.listings.filter((l) => !roomIds.has(l.roomId));
    if (orphanListings.length > 0) {
      issues.push({
        id: "dq-orphan-listings",
        code: "LST_NO_ROOM",
        severity: "HIGH",
        category: "Marketplace",
        title: "Tin đăng không liên kết phòng thực tế",
        description: `${orphanListings.length} tin đăng thiếu roomId hợp lệ.`,
        affectedIds: orphanListings.map((l) => l.id),
        suggestedAction: "Gắn roomId hoặc tạm ẩn tin đăng.",
      });
    }

    const staleListings = state.listings.filter(
      (l) => l.status === "AVAILABLE" && hoursSince(l.lastConfirmedAt) > 168
    );
    if (staleListings.length > 0) {
      issues.push({
        id: "dq-stale-listings",
        code: "LST_STALE",
        severity: "MEDIUM",
        category: "Marketplace",
        title: "Tin đăng quá 7 ngày chưa xác nhận lại",
        description: `${staleListings.length} tin đăng còn trống nhưng quá hạn 168 giờ chưa xác nhận.`,
        affectedIds: staleListings.map((l) => l.id),
        suggestedAction: "Gửi nhắc xác nhận 1 chạm cho chủ nhà.",
      });
    }

    // 10. Unlinked tenant profiles
    const unlinkedTenants = state.tenants.filter((t) => !t.accountId);
    if (unlinkedTenants.length > 0) {
      issues.push({
        id: "dq-unlinked-tenants",
        code: "TEN_UNLINKED",
        severity: "LOW",
        category: "Tài khoản",
        title: "Hồ sơ người thuê chưa liên kết tài khoản đăng nhập",
        description: `${unlinkedTenants.length} người thuê chưa gắn accountId.`,
        affectedIds: unlinkedTenants.map((t) => t.fullName),
        suggestedAction: "Gửi hướng dẫn liên kết bằng mã hợp đồng.",
      });
    }

    // 11. Duplicate contract codes
    const ctrCodeCounts = new Map<string, number>();
    state.contracts.forEach((c) => ctrCodeCounts.set(c.code, (ctrCodeCounts.get(c.code) || 0) + 1));
    const dupCtrCodes = Array.from(ctrCodeCounts.entries()).filter(([, n]) => n > 1).map(([k]) => k);
    if (dupCtrCodes.length > 0) {
      issues.push({
        id: "dq-dup-ctr-codes",
        code: "CTR_DUP_CODE",
        severity: "HIGH",
        category: "Hợp đồng",
        title: "Mã hợp đồng bị trùng",
        description: `Phát hiện ${dupCtrCodes.length} mã hợp đồng xuất hiện nhiều lần.`,
        affectedIds: dupCtrCodes,
        suggestedAction: "Cấp lại mã duy nhất theo chuẩn HD-YYYY-NNNNNN.",
      });
    }

    // 12. Room status contradiction (room marked AVAILABLE while active contract exists)
    const today = new Date().toISOString().slice(0, 10);
    const conflictRooms = state.rooms.filter((r) => {
      if (r.status !== "AVAILABLE" || r.rentalMode === "per_bed") return false;
      return state.contracts.some(
        (c) =>
          c.roomId === r.id &&
          ["ACTIVE", "EXPIRING_SOON"].includes(c.status) &&
          c.startDate <= today &&
          today < c.endDate
      );
    });
    if (conflictRooms.length > 0) {
      issues.push({
        id: "dq-room-status-conflict",
        code: "RM_CONFLICT",
        severity: "HIGH",
        category: "Trạng thái",
        title: "Phòng đánh dấu Còn trống nhưng đang có hợp đồng hiệu lực",
        description: `${conflictRooms.length} phòng có mâu thuẫn trạng thái.`,
        affectedIds: conflictRooms.map((r) => r.code),
        suggestedAction: "Đồng bộ lại qua AvailabilityService.",
      });
    }

    return issues;
  },
};
