import { AppStateData } from "@/src/types/domain";
import { hoursSince, halfOpenRangesOverlap } from "@/src/utils/format";
import { DepositService } from "./DepositService";
import { BillingService } from "./BillingService";
import { MapProviderService } from "./MapProviderService";

export type DataQualitySeverity = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | "INFO";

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
   * V1.2 Data Quality Center V2 — 20+ structural, relational, occupancy, and financial checks.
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
    const today = new Date().toISOString().slice(0, 10);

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

    // 2. Floors missing building
    const orphanFloors = (state.floors || []).filter((f) => !bldIds.has(f.buildingId));
    if (orphanFloors.length > 0) {
      issues.push({
        id: "dq-orphan-floors",
        code: "FLR_ORPHAN",
        severity: "HIGH",
        category: "Cấu trúc",
        title: "Tầng không thuộc tòa nhà hợp lệ",
        description: `${orphanFloors.length} tầng trỏ tới buildingId không tồn tại.`,
        affectedIds: orphanFloors.map((f) => f.id),
        suggestedAction: "Gắn lại buildingId đúng hoặc xóa tầng rác.",
      });
    }

    // 3. Beds missing room
    const orphanBeds = (state.beds || []).filter((b) => !roomIds.has(b.roomId));
    if (orphanBeds.length > 0) {
      issues.push({
        id: "dq-orphan-beds",
        code: "BED_ORPHAN",
        severity: "HIGH",
        category: "Giường",
        title: "Giường không thuộc phòng hợp lệ",
        description: `${orphanBeds.length} giường thiếu liên kết phòng.`,
        affectedIds: orphanBeds.map((b) => b.code),
        suggestedAction: "Gắn lại roomId hoặc dọn giường mồ côi.",
      });
    }

    // 4. Duplicate room codes in same building
    const roomCodeKeys = new Map<string, number>();
    state.rooms.forEach((r) => {
      const k = `${r.buildingId}:${r.code.toUpperCase()}`;
      roomCodeKeys.set(k, (roomCodeKeys.get(k) || 0) + 1);
    });
    const dupRooms = Array.from(roomCodeKeys.entries()).filter(([, n]) => n > 1).map(([k]) => k);
    if (dupRooms.length > 0) {
      issues.push({
        id: "dq-dup-room-codes",
        code: "RM_DUP_CODE",
        severity: "HIGH",
        category: "Cấu trúc",
        title: "Trùng mã phòng trong cùng tòa nhà",
        description: `Phát hiện ${dupRooms.length} mã phòng bị trùng.`,
        affectedIds: dupRooms,
        suggestedAction: "Đổi mã phòng để đảm bảo duy nhất trong từng tòa.",
      });
    }

    // 5. Overlapping contracts on the same room/bed
    const overlapPairs: string[] = [];
    const liveContracts = state.contracts.filter((c) =>
      ["ACTIVE", "EXPIRING_SOON", "SCHEDULED", "SIGNED"].includes(c.status)
    );
    for (let i = 0; i < liveContracts.length; i++) {
      for (let j = i + 1; j < liveContracts.length; j++) {
        const a = liveContracts[i];
        const b = liveContracts[j];
        if (a.roomId !== b.roomId) continue;
        // Different beds in same dorm room are allowed
        if (a.bedId && b.bedId && a.bedId !== b.bedId) continue;
        if (halfOpenRangesOverlap(a.startDate, a.endDate, b.startDate, b.endDate)) {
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
        title: "Hợp đồng trùng thời gian trên cùng phòng/giường",
        description: `${overlapPairs.length} cặp hợp đồng giao nhau theo chuẩn [startDate, endDate).`,
        affectedIds: overlapPairs,
        suggestedAction: "Đối chiếu ngày hiệu lực và thanh lý/điều chỉnh hợp đồng trùng.",
      });
    }

    // 6. Contracts missing tenant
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

    // 7. Invoices missing contract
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

    // 8. Overpaid invoices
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

    // 9. V1.2 A01 — PENDING_DATA invoices that may now be ready to recalculate
    const pendingInvs = state.invoices.filter((i) => i.status === "PENDING_DATA");
    if (pendingInvs.length > 0) {
      const readyNow = pendingInvs.filter((inv) => {
        const res = BillingService.recalculateInvoice(
          inv,
          {
            contracts: state.contracts,
            rooms: state.rooms,
            tenants: state.tenants,
            pricingRules: state.pricingRules || [],
            meterReadings: state.meterReadings,
            existingInvoices: state.invoices,
          },
          "DQ Scan"
        );
        return res.ok && res.invoice?.status === "PENDING_APPROVAL";
      });
      if (readyNow.length > 0) {
        issues.push({
          id: "dq-pending-ready",
          code: "INV_PENDING_READY",
          severity: "MEDIUM",
          category: "Hóa đơn",
          title: "Hóa đơn PENDING_DATA đã đủ dữ liệu nhưng chưa tính lại",
          description: `${readyNow.length} hóa đơn có thể tính lại và chuyển sang chờ phát hành.`,
          affectedIds: readyNow.map((i) => i.code),
          suggestedAction: "Vào Điện nước & Hóa đơn → bấm Tính lại hóa đơn chờ.",
        });
      } else {
        issues.push({
          id: "dq-pending-missing",
          code: "INV_PENDING_DATA",
          severity: "LOW",
          category: "Hóa đơn",
          title: "Hóa đơn đang chờ bổ sung chỉ số/phí",
          description: `${pendingInvs.length} hóa đơn chưa đủ dữ liệu để phát hành.`,
          affectedIds: pendingInvs.map((i) => i.code),
          suggestedAction: "Nhập chỉ số công tơ kỳ tương ứng rồi tính lại.",
        });
      }
    }

    // 10. Duplicate active invoices for same contract & period
    const invKeys = new Map<string, number>();
    state.invoices
      .filter((i) => i.status !== "CANCELLED" && (i.invoiceType || "MONTHLY") === "MONTHLY")
      .forEach((i) => {
        const k = `${i.contractId}:${i.period}`;
        invKeys.set(k, (invKeys.get(k) || 0) + 1);
      });
    const dupInvs = Array.from(invKeys.entries()).filter(([, n]) => n > 1).map(([k]) => k);
    if (dupInvs.length > 0) {
      issues.push({
        id: "dq-dup-invoices",
        code: "INV_DUPLICATE",
        severity: "CRITICAL",
        category: "Hóa đơn",
        title: "Hóa đơn trùng kỳ trên cùng hợp đồng",
        description: `${dupInvs.length} hợp đồng bị tạo nhiều hơn 1 hóa đơn trong cùng kỳ.`,
        affectedIds: dupInvs,
        suggestedAction: "Kiểm tra và hủy hóa đơn trùng có lý do.",
      });
    }

    // 11. Orphan payments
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

    // 12. Negative deposit balance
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

    // 13. Abnormal meter readings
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
        suggestedAction: "Mở mục Điện nước để xác minh.",
      });
    }

    // 14. Maintenance room still publicly listed AVAILABLE
    const maintListed = state.listings.filter((l) => {
      const r = state.rooms.find((x) => x.id === l.roomId);
      return r && r.status === "MAINTENANCE" && l.status === "AVAILABLE" && l.listingStatus !== "PAUSED";
    });
    if (maintListed.length > 0) {
      issues.push({
        id: "dq-maint-listed",
        code: "LST_MAINT_CONFLICT",
        severity: "HIGH",
        category: "Marketplace",
        title: "Phòng đang bảo trì nhưng tin đăng ghi còn trống",
        description: `${maintListed.length} tin đăng lệch trạng thái với phòng.`,
        affectedIds: maintListed.map((l) => l.title),
        suggestedAction: "Đồng bộ qua MarketplaceQueryService / tạm dừng tin đăng.",
      });
    }

    // 15. Stale listings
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
        description: `${staleListings.length} tin đăng quá hạn 168 giờ.`,
        affectedIds: staleListings.map((l) => l.id),
        suggestedAction: "Nhắc chủ nhà xác nhận một chạm.",
      });
    }

    // 16. Staff belonging to invalid org
    const badStaff = (state.staffMembers || []).filter((s) => !orgIds.has(s.organizationId));
    if (badStaff.length > 0) {
      issues.push({
        id: "dq-bad-staff",
        code: "STAFF_BAD_ORG",
        severity: "HIGH",
        category: "Nhân sự",
        title: "Nhân viên không thuộc tổ chức hợp lệ",
        description: `${badStaff.length} nhân viên có organizationId không tồn tại.`,
        affectedIds: badStaff.map((s) => s.employeeCode),
        suggestedAction: "Gắn lại tổ chức hoặc thu hồi quyền.",
      });
    }

    // 17. Unlinked tenant profiles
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

    // 18. Duplicate contract codes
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

    // 19. Room marked AVAILABLE while active contract exists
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

    // 20. Occupants exceeding room capacity
    const overCap = state.tenants.filter((t) => {
      if (t.status !== "active") return false;
      const room = state.rooms.find((r) => r.id === t.roomId);
      return room && t.occupantsCount > room.maxOccupants;
    });
    if (overCap.length > 0) {
      issues.push({
        id: "dq-over-capacity",
        code: "CAP_EXCEEDED",
        severity: "MEDIUM",
        category: "Sức chứa",
        title: "Số người ở vượt quá sức chứa cấu hình",
        description: `${overCap.length} phòng có số người vượt maxOccupants.`,
        affectedIds: overCap.map((t) => t.fullName),
        suggestedAction: "Kiểm tra lại đăng ký tạm trú hoặc điều chỉnh sức chứa phòng.",
      });
    }

    // 21. Invalid building coordinates (MEGA 10 — Phase 03)
    const badBuildings = state.buildings.filter(
      (b) => !MapProviderService.isValidCoordinate(b.lat, b.lng)
    );
    if (badBuildings.length > 0) {
      issues.push({
        id: "dq-bad-building-coords",
        code: "BLD_INVALID_COORD",
        severity: "CRITICAL",
        category: "Vị trí / Bản đồ",
        title: "Tòa nhà có tọa độ không hợp lệ",
        description: `${badBuildings.length} tòa nhà có lat/lng thiếu, NaN hoặc ngoài phạm vi.`,
        affectedIds: badBuildings.map((b) => b.name),
        suggestedAction: "Mở Bất động sản → Chọn vị trí trên bản đồ để xác nhận tọa độ đúng.",
      });
    }

    // 22. Invalid listing coordinates
    const badListings = state.listings.filter(
      (l) => !MapProviderService.isValidCoordinate(l.lat, l.lng)
    );
    if (badListings.length > 0) {
      issues.push({
        id: "dq-bad-listing-coords",
        code: "LST_INVALID_COORD",
        severity: "HIGH",
        category: "Vị trí / Bản đồ",
        title: "Tin đăng có tọa độ không hợp lệ",
        description: `${badListings.length} tin đăng không hiển thị được trên bản đồ.`,
        affectedIds: badListings.map((l) => l.id),
        suggestedAction: "Cập nhật tọa độ tòa nhà và đồng bộ tin đăng cùng tổ chức.",
      });
    }

    // 23. Cross-organization building↔listing reference
    const bldOrgMap = new Map(state.buildings.map((b) => [b.id, b.organizationId]));
    const crossOrgListings = state.listings.filter((l) => {
      const bOrg = bldOrgMap.get(l.buildingId);
      return Boolean(bOrg && bOrg !== l.organizationId);
    });
    if (crossOrgListings.length > 0) {
      issues.push({
        id: "dq-cross-org-listing",
        code: "LST_CROSS_ORG",
        severity: "CRITICAL",
        category: "Bảo mật tổ chức",
        title: "Tin đăng tham chiếu tòa nhà thuộc tổ chức khác",
        description: `${crossOrgListings.length} tin đăng có sai lệch organizationId so với buildingId.`,
        affectedIds: crossOrgListings.map((l) => l.id),
        suggestedAction: "Kiểm tra phân tách dữ liệu tổ chức trước khi đồng bộ Connect.",
      });
    }

    return issues;
  },
};
