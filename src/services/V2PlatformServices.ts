import type {
  AppStateData,
  ApprovalWorkflowRequest,
  CompanyEntity,
  InterCompanyTransaction,
  OrgSubscriptionRecord,
  SaaSPlanConfig,
  SaaSPlanTier,
  ServiceBookingRecord,
  SmartAlertItem,
} from "@/src/types/domain";
import { getTodayISO } from "@/src/utils/format";

// ======================================================
// PHASE 3: SMART ALERT ENGINE, COPILOT, PRICING, FORECAST, DOCS
// ======================================================

export const SmartAlertEngine = {
  computeAlerts(state: AppStateData, organizationId?: string): SmartAlertItem[] {
    const alerts: SmartAlertItem[] = [];
    const today = getTodayISO();
    const todayMs = new Date(today).getTime();
    const matchOrg = (id: string) => !organizationId || id === organizationId;

    const rooms = (state.rooms || []).filter((r) => matchOrg(r.organizationId));
    const vacantRooms = rooms.filter((r) => r.status === "AVAILABLE");
    const occRate = rooms.length > 0 ? Math.round(((rooms.length - vacantRooms.length) / rooms.length) * 100) : 0;

    if (rooms.length > 0 && occRate < 80) {
      alerts.push({
        id: "alt-low-occ",
        category: "LOW_OCCUPANCY",
        severity: occRate < 65 ? "CRITICAL" : "WARNING",
        title: `Tỷ lệ lấp đầy thấp (${occRate}%)`,
        cause: `${vacantRooms.length}/${rooms.length} phòng đang trống.`,
        metricValue: `${occRate}%`,
        recommendedAction: "Đẩy chiến dịch khuyến mãi & phân công môi giới cho các phòng trống lâu.",
        ownerRole: "Quản lý vận hành / Kinh doanh",
        dueDate: today,
        drilldownPath: "/host/rooms",
      });
    }

    const longVacant = vacantRooms.filter((r) => {
      const ref = r.lastConfirmedAt || r.availableFrom;
      return ref && (todayMs - new Date(ref).getTime()) / 86400_000 >= 20;
    });
    if (longVacant.length > 0) {
      alerts.push({
        id: "alt-long-vac",
        category: "LONG_VACANCY",
        severity: "WARNING",
        title: `${longVacant.length} phòng trống kéo dài ≥ 20 ngày`,
        cause: `Mã phòng: ${longVacant.slice(0, 5).map((r) => r.code).join(", ")}`,
        metricValue: `${longVacant.length} phòng`,
        recommendedAction: "Xem lại giá thuê đề xuất trong Smart Pricing hoặc thưởng nóng môi giới.",
        ownerRole: "Nhân viên kinh doanh",
        dueDate: today,
        drilldownPath: "/host/copilot",
      });
    }

    const overdueInvs = (state.invoices || []).filter(
      (i) => matchOrg(i.organizationId) && !["PAID", "CANCELLED", "DRAFT"].includes(i.status) && i.dueDate < today
    );
    if (overdueInvs.length > 0) {
      const totalDebt = overdueInvs.reduce((s, i) => s + Math.max(0, i.totalAmount - i.paidAmount), 0);
      alerts.push({
        id: "alt-overdue-debt",
        category: "OVERDUE_DEBT",
        severity: totalDebt > 15_000_000 ? "CRITICAL" : "WARNING",
        title: `${overdueInvs.length} hóa đơn quá hạn thu`,
        cause: `Tổng dư nợ trễ hạn chưa thu hồi.`,
        metricValue: `${totalDebt.toLocaleString("vi-VN")} đ`,
        recommendedAction: "Gửi nhắc thanh toán & lập cam kết trả nợ trong mục Thu hồi công nợ.",
        ownerRole: "Kế toán",
        dueDate: today,
        drilldownPath: "/host/debt-collection",
      });
    }

    const expiringContracts = (state.contracts || []).filter((c) => {
      if (!matchOrg(c.organizationId) || !["ACTIVE", "EXPIRING_SOON"].includes(c.status)) return false;
      const daysLeft = Math.floor((new Date(c.endDate).getTime() - todayMs) / 86400_000);
      return daysLeft >= 0 && daysLeft <= 45;
    });
    if (expiringContracts.length > 0) {
      alerts.push({
        id: "alt-expiring-ctr",
        category: "EXPIRING_CONTRACT",
        severity: "INFO",
        title: `${expiringContracts.length} hợp đồng sắp hết hạn (≤ 45 ngày)`,
        cause: "Cần chủ động liên hệ gia hạn để hạn chế phòng trống.",
        metricValue: `${expiringContracts.length} hợp đồng`,
        recommendedAction: "Gửi đề nghị gia hạn hoặc mở lịch xem phòng sớm.",
        ownerRole: "Quản lý tòa nhà",
        dueDate: today,
        drilldownPath: "/host/renewals",
      });
    }

    const upcomingML = (state.masterLeaseSchedules || []).filter((s) => {
      if (!matchOrg(s.organizationId) || s.remainingAmount <= 0) return false;
      const days = Math.floor((new Date(s.dueDate).getTime() - todayMs) / 86400_000);
      return days <= 14;
    });
    if (upcomingML.length > 0) {
      const mlDue = upcomingML.reduce((s, x) => s + x.remainingAmount, 0);
      alerts.push({
        id: "alt-ml-due",
        category: "MASTER_LEASE_DUE",
        severity: "WARNING",
        title: `Nghĩa vụ thuê tổng sắp đến hạn (${upcomingML.length} kỳ)`,
        cause: "Cần đảm bảo đủ quỹ tiền mặt không bao gồm tiền cọc khách.",
        metricValue: `${mlDue.toLocaleString("vi-VN")} đ`,
        recommendedAction: "Kiểm tra dự báo dòng tiền và lập lệnh thanh toán chủ nhà.",
        ownerRole: "Kế toán trưởng",
        dueDate: upcomingML[0].dueDate.slice(0, 10),
        drilldownPath: "/host/owner-settlements",
      });
    }

    const pendingComms = (state.commissionEntitlements || []).filter(
      (c) => matchOrg(c.organizationId) && ["ELIGIBLE", "PENDING_APPROVAL", "APPROVED", "PARTIALLY_PAID"].includes(c.status) && c.remainingAmount > 0
    );
    if (pendingComms.length > 0) {
      const sum = pendingComms.reduce((s, c) => s + c.remainingAmount, 0);
      alerts.push({
        id: "alt-comm-pending",
        category: "PENDING_COMMISSION",
        severity: "INFO",
        title: `${pendingComms.length} khoản hoa hồng chờ xử lý / chi trả`,
        cause: "Gồm các khoản đủ điều kiện duyệt hoặc còn dư thanh toán.",
        metricValue: `${sum.toLocaleString("vi-VN")} đ`,
        recommendedAction: "Duyệt và thanh toán từng phần theo request ID ổn định.",
        ownerRole: "Kế toán / Quản lý môi giới",
        dueDate: today,
        drilldownPath: "/host/brokers-commissions",
      });
    }

    const openTickets = (state.maintenanceTickets || []).filter(
      (t) => matchOrg(t.organizationId) && !["RESOLVED", "CLOSED", "CANCELLED"].includes(t.status)
    );
    if (openTickets.length > 0) {
      alerts.push({
        id: "alt-maint",
        category: "OVERDUE_MAINTENANCE",
        severity: openTickets.some((t) => t.priority === "high") ? "CRITICAL" : "INFO",
        title: `${openTickets.length} yêu cầu bảo trì đang xử lý`,
        cause: "Cần cập nhật tiến độ để duy trì trải nghiệm cư dân.",
        metricValue: `${openTickets.length} phiếu`,
        recommendedAction: "Phân công kỹ thuật viên và xác nhận SLA.",
        ownerRole: "Kỹ thuật bảo trì",
        dueDate: today,
        drilldownPath: "/host/maintenance",
      });
    }

    return alerts;
  },
};

export interface CopilotAnswer {
  question: string;
  answer: string;
  source: string;
  period: string;
  formula: string;
  provider: "LOCAL_RULE_BASED";
}

export const BusinessCopilotService = {
  /**
   * Grounded Vietnamese Business Copilot — STRICTLY scoped to organizationId.
   * ZERO fabricated numbers — derives 100% from live AppStateData with formula & source citation.
   */
  answer(question: string, state: AppStateData, organizationId: string): CopilotAnswer {
    const q = question.toLowerCase();
    const period = new Date().toISOString().slice(0, 7);
    const rooms = (state.rooms || []).filter((r) => r.organizationId === organizationId);
    const invoices = (state.invoices || []).filter((i) => i.organizationId === organizationId && i.status !== "CANCELLED");
    const expenses = (state.expenses || []).filter((e) => e.organizationId === organizationId && e.status !== "CANCELLED");
    const contracts = (state.contracts || []).filter((c) => c.organizationId === organizationId);
    const mlSchedules = (state.masterLeaseSchedules || []).filter((s) => s.organizationId === organizationId);
    const deals = (state.brokerDeals || []).filter((d) => d.organizationId === organizationId);

    const revCollected = invoices.reduce((s, i) => s + i.paidAmount, 0);
    const totalExp = expenses.reduce((s, e) => s + e.amount, 0);
    const profit = revCollected - totalExp;

    if (q.includes("lời") || q.includes("lợi nhuận") || q.includes("profit")) {
      return {
        question,
        answer: `Doanh thu thực thu ghi nhận: ${revCollected.toLocaleString("vi-VN")} đ. Tổng chi phí vận hành: ${totalExp.toLocaleString("vi-VN")} đ. Lợi nhuận vận hành ròng (chưa tính tiền cọc): ${profit.toLocaleString("vi-VN")} đ.`,
        source: "Hóa đơn đã thu & Sổ chi phí thuộc phạm vi tổ chức hiện tại",
        period,
        formula: "Lợi nhuận = Thực thu hóa đơn (không tính cọc) − Tổng chi phí hợp lệ",
        provider: "LOCAL_RULE_BASED",
      };
    }

    if (q.includes("lỗ") || q.includes("đàm phán")) {
      const byBld = new Map<string, { name: string; rev: number; exp: number }>();
      for (const b of state.buildings.filter((x) => x.organizationId === organizationId)) {
        byBld.set(b.id, { name: b.name, rev: 0, exp: 0 });
      }
      for (const i of invoices) {
        if (!i.buildingId) continue;
        const b = byBld.get(i.buildingId);
        if (b) b.rev += i.paidAmount;
      }
      for (const e of expenses) {
        if (e.buildingId && byBld.has(e.buildingId)) byBld.get(e.buildingId)!.exp += e.amount;
      }
      const lossList = Array.from(byBld.values()).filter((x) => x.rev - x.exp < 0);
      return {
        question,
        answer:
          lossList.length > 0
            ? `Phát hiện ${lossList.length} tòa nhà đang âm dòng vận hành: ${lossList.map((x) => `${x.name} (${(x.rev - x.exp).toLocaleString("vi-VN")} đ)`).join(", ")}. Khuyến nghị rà soát giá thuê đầu vào.`
            : "Hiện chưa có tòa nhà nào ghi nhận lợi nhuận âm trong dữ liệu thực tế của tổ chức.",
        source: "Tòa nhà, Hóa đơn & Chi phí tổ chức",
        period,
        formula: "Lãi/Lỗ tòa nhà = Thực thu tòa nhà − Chi phí gán tòa nhà",
        provider: "LOCAL_RULE_BASED",
      };
    }

    if (q.includes("trống")) {
      const vacant = rooms.filter((r) => r.status === "AVAILABLE");
      return {
        question,
        answer:
          vacant.length > 0
            ? `Có ${vacant.length}/${rooms.length} phòng đang trống. Danh sách ưu tiên đẩy lấp đầy: ${vacant.slice(0, 6).map((r) => `${r.code} (${r.baseRent.toLocaleString("vi-VN")} đ)`).join(", ")}.`
            : "Tất cả phòng thuộc phạm vi quyền của bạn hiện đã có khách hoặc đang giữ chỗ.",
        source: "Bảng Room theo organizationId",
        period,
        formula: "Đếm phòng có status = AVAILABLE",
        provider: "LOCAL_RULE_BASED",
      };
    }

    if (q.includes("chủ nhà") || q.includes("tuần tới") || q.includes("thuê tổng")) {
      const due = mlSchedules.filter((s) => s.remainingAmount > 0).reduce((s, x) => s + x.remainingAmount, 0);
      return {
        question,
        answer: `Tổng nghĩa vụ thuê tổng còn phải trả chủ nhà theo lịch hiện hành: ${due.toLocaleString("vi-VN")} đ (${mlSchedules.filter((s) => s.remainingAmount > 0).length} kỳ).`,
        source: "MasterLeasePaymentSchedule",
        period,
        formula: "Tổng remainingAmount của các kỳ chưa thanh toán",
        provider: "LOCAL_RULE_BASED",
      };
    }

    if (q.includes("môi giới") || q.includes("broker")) {
      const map = new Map<string, number>();
      for (const d of deals) map.set(d.brokerId, (map.get(d.brokerId) || 0) + 1);
      const top = Array.from(map.entries()).sort((a, b) => b[1] - a[1])[0];
      const broker = top ? (state.brokers || []).find((b) => b.id === top[0]) : undefined;
      return {
        question,
        answer: top
          ? `Môi giới hiệu quả nhất hiện tại là ${broker?.fullName || top[0]} với ${top[1]} giao dịch (deal) trong hệ thống.`
          : "Chưa có giao dịch môi giới nào thuộc tổ chức này để xếp hạng.",
        source: "BrokerDeals & BrokerProfiles",
        period,
        formula: "Đếm số deal theo brokerId",
        provider: "LOCAL_RULE_BASED",
      };
    }

    if (q.includes("hết hợp đồng") || q.includes("gia hạn")) {
      const todayMs = Date.now();
      const soon = contracts.filter((c) => {
        if (!["ACTIVE", "EXPIRING_SOON"].includes(c.status)) return false;
        const d = (new Date(c.endDate).getTime() - todayMs) / 86400_000;
        return d >= 0 && d <= 60;
      });
      return {
        question,
        answer: `Hiện có ${soon.length} hợp đồng sắp hết hạn trong 60 ngày tới.`,
        source: "Contracts",
        period,
        formula: "Lọc ACTIVE/EXPIRING_SOON có 0 ≤ (endDate − hôm nay) ≤ 60 ngày",
        provider: "LOCAL_RULE_BASED",
      };
    }

    if (q.includes("giảm giá") || q.includes("5%")) {
      const avgRent = rooms.length > 0 ? rooms.reduce((s, r) => s + r.baseRent, 0) / rooms.length : 0;
      const discountedRent = avgRent * 0.95;
      const currentFixed = mlSchedules.slice(0, 1).reduce((s, x) => s + x.totalPayable, 0) || totalExp;
      const neededRooms = discountedRent > 0 ? Math.ceil(currentFixed / discountedRent) : 0;
      const neededOcc = rooms.length > 0 ? Math.min(100, Math.round((neededRooms / rooms.length) * 1000) / 10) : 0;
      return {
        question,
        answer: `Nếu giảm giá thuê 5% (giá trung bình từ ${Math.round(avgRent).toLocaleString("vi-VN")} đ → ${Math.round(discountedRent).toLocaleString("vi-VN")} đ/phòng), để bù chi phí cố định ước tính ${Math.round(currentFixed).toLocaleString("vi-VN")} đ/tháng cần tối thiểu ${neededRooms}/${rooms.length} phòng (${neededOcc}% lấp đầy).`,
        source: "Rooms & Chi phí thực tế tổ chức (giả định minh họa)",
        period,
        formula: "Phòng hòa vốn = Ceil(Chi phí cố định / (Giá thuê TB × 0.95))",
        provider: "LOCAL_RULE_BASED",
      };
    }

    return {
      question,
      answer: `Tóm tắt nhanh tổ chức: ${rooms.length} phòng, ${contracts.filter((c) => c.status === "ACTIVE").length} hợp đồng đang hiệu lực, thực thu ${revCollected.toLocaleString("vi-VN")} đ, chi phí ${totalExp.toLocaleString("vi-VN")} đ. Bạn có thể hỏi về: lợi nhuận, tòa nhà lỗ, phòng trống, tiền trả chủ nhà, môi giới hiệu quả, hợp đồng sắp hết hạn hoặc giảm giá 5%.`,
      source: "Tổng hợp nội bộ (Rule-based local fallback)",
      period,
      formula: "Tổng hợp trực tiếp theo organizationId",
      provider: "LOCAL_RULE_BASED",
    };
  },

  suggestRentPricing(rooms: AppStateData["rooms"], roomId?: string) {
    const target = roomId ? rooms.find((r) => r.id === roomId) : rooms[0];
    if (!target) return null;
    const peers = rooms.filter((r) => r.roomType === target.roomType && r.id !== target.id);
    const avgPeer = peers.length > 0 ? peers.reduce((s, p) => s + p.baseRent, 0) / peers.length : target.baseRent;
    return {
      roomCode: target.code,
      currentRent: target.baseRent,
      sampleSize: peers.length,
      confidence: peers.length >= 4 ? "CAO" : peers.length >= 2 ? "TRUNG BÌNH" : "THẤP (mẫu nhỏ)",
      minRent: Math.round(avgPeer * 0.92),
      targetRent: Math.round(avgPeer),
      testRent: Math.round(avgPeer * 1.05),
      promoNote: "Tặng 50% phí gửi xe tháng đầu khi ký ≥ 12 tháng.",
      autoApplyAllowed: false as const,
    };
  },

  forecastOccupancy(rooms: AppStateData["rooms"], contracts: AppStateData["contracts"]) {
    const total = rooms.length;
    const currentOccupied = rooms.filter((r) => r.status === "OCCUPIED").length;
    const renewalRateAssumed = 0.72; // Explicit assumption when historical renewals are limited
    const makePoint = (days: number) => {
      const limitMs = Date.now() + days * 86400_000;
      const expiring = contracts.filter(
        (c) => c.status === "ACTIVE" && new Date(c.endDate).getTime() <= limitMs
      ).length;
      const estChurn = Math.round(expiring * (1 - renewalRateAssumed));
      const projOcc = Math.max(0, Math.min(total, currentOccupied - estChurn));
      return {
        horizonDays: days,
        projectedOccupied: projOcc,
        projectedRatePercent: total > 0 ? Math.round((projOcc / total) * 1000) / 10 : 0,
        expiringCount: expiring,
        assumptionLabel: `Giả định tỷ lệ gia hạn ${Math.round(renewalRateAssumed * 100)}% (mẫu lịch sử demo)`,
      };
    };
    return [makePoint(30), makePoint(60), makePoint(90)];
  },

  generateDocumentDraft(kind: "RENT_NOTICE" | "PAYMENT_CONFIRM" | "RENEWAL_REMINDER" | "LISTING_COPY" | "EXECUTIVE_SUMMARY", ctx: {
    tenantName?: string;
    roomCode?: string;
    amount?: number;
    endDate?: string;
    orgName?: string;
  }) {
    const prefix = "[BẢN NHÁP — VUI LÒNG KIỂM TRA TRƯỚC KHI GỬI]\n\n";
    switch (kind) {
      case "RENT_NOTICE":
        return `${prefix}Kính gửi ${ctx.tenantName || "Quý khách thuê"},\nThông báo tiền thuê phòng ${ctx.roomCode || "—"} kỳ hiện tại với số tiền ${(ctx.amount || 0).toLocaleString("vi-VN")} đ. Vui lòng thanh toán trước ngày đến hạn.\nTrân trọng, ${ctx.orgName || "NESTRA Pro"}.`;
      case "PAYMENT_CONFIRM":
        return `${prefix}Xác nhận ${ctx.orgName || "Ban quản lý"} đã nhận ${(ctx.amount || 0).toLocaleString("vi-VN")} đ thanh toán cho phòng ${ctx.roomCode || "—"}. Cảm ơn Quý khách!`;
      case "RENEWAL_REMINDER":
        return `${prefix}Hợp đồng thuê phòng ${ctx.roomCode || "—"} của ${ctx.tenantName || "Quý khách"} sẽ hết hạn vào ${ctx.endDate || "—"}. Vui lòng phản hồi nếu Quý khách có nhu cầu gia hạn để giữ mức giá ưu đãi.`;
      case "LISTING_COPY":
        return `${prefix}Cho thuê phòng ${ctx.roomCode || "đẹp"} full nội thất, minh bạch chi phí điện nước, an ninh 24/7. Giá chỉ từ ${(ctx.amount || 0).toLocaleString("vi-VN")} đ/tháng. Liên hệ xem phòng trực tiếp ngay hôm nay!`;
      default:
        return `${prefix}Báo cáo tóm tắt điều hành ${ctx.orgName || "NESTRA Pro"}: vui lòng đối chiếu số liệu tại trang Hiệu quả tài sản & Sổ quỹ trước khi phát hành ra bên ngoài.`;
    }
  },
};

// ======================================================
// PHASE 4: SAAS SUBSCRIPTION ENGINE & ENTITLEMENT SERVICE
// ======================================================

export const SAAS_PLANS: SaaSPlanConfig[] = [
  {
    id: "FREE",
    name: "Miễn phí (Demo)",
    monthlyPriceDemo: 0,
    annualPriceDemo: 0,
    maxProperties: 2,
    maxRooms: 15,
    maxStaff: 2,
    maxBranches: 1,
    storageMB: 100,
    monthlyAIQuota: 20,
    advancedReports: false,
    apiAccess: false,
    whiteLabel: false,
    advancedAnalytics: false,
    description: "Phù hợp chủ nhà nhỏ mới bắt đầu quản lý.",
  },
  {
    id: "STARTER",
    name: "Khởi động (Starter)",
    monthlyPriceDemo: 299_000,
    annualPriceDemo: 2_990_000,
    maxProperties: 5,
    maxRooms: 50,
    maxStaff: 5,
    maxBranches: 2,
    storageMB: 1024,
    monthlyAIQuota: 100,
    advancedReports: true,
    apiAccess: false,
    whiteLabel: false,
    advancedAnalytics: false,
    description: "Đầy đủ hợp đồng, hóa đơn, điện nước & sổ tiền cọc.",
  },
  {
    id: "PROFESSIONAL",
    name: "Chuyên nghiệp (Pro)",
    monthlyPriceDemo: 799_000,
    annualPriceDemo: 7_990_000,
    maxProperties: 20,
    maxRooms: 200,
    maxStaff: 20,
    maxBranches: 5,
    storageMB: 5120,
    monthlyAIQuota: 500,
    advancedReports: true,
    apiAccess: true,
    whiteLabel: false,
    advancedAnalytics: true,
    description: "Dành cho đơn vị thuê tổng & cho thuê lại chuyên nghiệp.",
  },
  {
    id: "BUSINESS",
    name: "Doanh nghiệp (Business)",
    monthlyPriceDemo: 1_990_000,
    annualPriceDemo: 19_900_000,
    maxProperties: 60,
    maxRooms: 800,
    maxStaff: 80,
    maxBranches: 20,
    storageMB: 20480,
    monthlyAIQuota: 2000,
    advancedReports: true,
    apiAccess: true,
    whiteLabel: true,
    advancedAnalytics: true,
    description: "Đa công ty, hợp nhất quản trị & phê duyệt đa cấp.",
  },
  {
    id: "ENTERPRISE",
    name: "Tập đoàn (Enterprise)",
    monthlyPriceDemo: 4_990_000,
    annualPriceDemo: 49_900_000,
    maxProperties: 9999,
    maxRooms: 99999,
    maxStaff: 9999,
    maxBranches: 999,
    storageMB: 102400,
    monthlyAIQuota: 99999,
    advancedReports: true,
    apiAccess: true,
    whiteLabel: true,
    advancedAnalytics: true,
    description: "Hạ tầng riêng, tích hợp API/IoT & SLA tùy chỉnh.",
  },
];

export const FeatureEntitlementService = {
  getPlan(planId: SaaSPlanTier): SaaSPlanConfig {
    return SAAS_PLANS.find((p) => p.id === planId) || SAAS_PLANS[0];
  },

  checkQuota(
    subscription: OrgSubscriptionRecord | undefined,
    metric: "PROPERTIES" | "ROOMS" | "STAFF" | "BRANCHES" | "AI_CALLS",
    currentCount: number
  ): { allowed: boolean; limit: number; readOnly?: boolean; reason?: string } {
    const plan = this.getPlan(subscription?.planId || "FREE");
    if (subscription && ["SUSPENDED", "EXPIRED", "CANCELLED"].includes(subscription.status)) {
      return {
        allowed: false,
        limit: 0,
        readOnly: true,
        reason: `Gói thuê bao đang ở trạng thái ${subscription.status}. Dữ liệu được giữ nguyên ở chế độ chỉ đọc và vẫn xuất được.`,
      };
    }
    const limit =
      metric === "PROPERTIES"
        ? plan.maxProperties
        : metric === "ROOMS"
          ? plan.maxRooms
          : metric === "STAFF"
            ? plan.maxStaff
            : metric === "BRANCHES"
              ? plan.maxBranches
              : plan.monthlyAIQuota;
    if (currentCount >= limit) {
      return {
        allowed: false,
        limit,
        reason: `Đã đạt hạn mức ${limit} (${metric}) của gói ${plan.name}. Vui lòng nâng cấp gói (dữ liệu hiện hữu vẫn bảo toàn).`,
      };
    }
    return { allowed: true, limit };
  },

  /**
   * Computes live Super Admin SaaS KPIs strictly from actual subscription records (ZERO hardcode!).
   */
  computeSaaSKPIs(subscriptions: OrgSubscriptionRecord[], totalOrgs: number) {
    const activePaid = subscriptions.filter((s) => s.status === "ACTIVE" && s.planId !== "FREE");
    const trials = subscriptions.filter((s) => s.status === "TRIAL");
    const churned = subscriptions.filter((s) => ["CANCELLED", "EXPIRED"].includes(s.status));
    const mrr = activePaid.reduce((s, x) => s + x.monthlyRecurringAmount, 0);
    const arr = mrr * 12;
    const arpu = activePaid.length > 0 ? Math.round(mrr / activePaid.length) : 0;
    const denom = Math.max(1, activePaid.length + churned.length);
    const churnRatePercent = Math.round((churned.length / denom) * 1000) / 10;
    const convDenom = Math.max(1, activePaid.length + trials.length);
    const conversionRatePercent = Math.round((activePaid.length / convDenom) * 1000) / 10;
    return {
      totalOrgs,
      activeOrgs: subscriptions.filter((s) => ["ACTIVE", "TRIAL"].includes(s.status)).length,
      trialCount: trials.length,
      paidCount: activePaid.length,
      mrr: Math.round(mrr),
      arr: Math.round(arr),
      arpu,
      churnRatePercent,
      conversionRatePercent,
    };
  },
};

// ======================================================
// PHASE 5: ENTERPRISE CONSOLIDATION & MAKER-CHECKER APPROVALS
// ======================================================

export const EnterpriseService = {
  consolidateCompanies(
    companies: CompanyEntity[],
    companyMetrics: Record<string, { revenue: number; expense: number }>,
    interCompanyTxs: InterCompanyTransaction[]
  ) {
    const grossRevenue = companies.reduce((s, c) => s + (companyMetrics[c.id]?.revenue || 0), 0);
    const grossExpense = companies.reduce((s, c) => s + (companyMetrics[c.id]?.expense || 0), 0);
    const eliminatedAmount = interCompanyTxs
      .filter((t) => t.reconciled)
      .reduce((s, t) => s + Math.max(0, t.amount), 0);
    const consolidatedRevenue = Math.max(0, grossRevenue - eliminatedAmount);
    const consolidatedExpense = Math.max(0, grossExpense - eliminatedAmount);
    return {
      grossRevenue: Math.round(grossRevenue),
      grossExpense: Math.round(grossExpense),
      eliminatedAmount: Math.round(eliminatedAmount),
      consolidatedRevenue: Math.round(consolidatedRevenue),
      consolidatedExpense: Math.round(consolidatedExpense),
      consolidatedProfit: Math.round(consolidatedRevenue - consolidatedExpense),
      unreconciledCount: interCompanyTxs.filter((t) => !t.reconciled).length,
      isManagementReportOnly: true as const,
    };
  },

  approveRequest(
    req: ApprovalWorkflowRequest,
    actor: string,
    decision: "APPROVED" | "REJECTED",
    note?: string
  ): { ok: boolean; updated?: ApprovalWorkflowRequest; error?: string } {
    if (req.status !== "PENDING") {
      return { ok: false, error: `Yêu cầu phê duyệt đã ở trạng thái ${req.status}.` };
    }
    if (req.requireSeparationOfDuties && req.requestedBy.trim().toLowerCase() === actor.trim().toLowerCase()) {
      return {
        ok: false,
        error: "Vi phạm nguyên tắc kiểm soát chéo (Maker-Checker): người tạo yêu cầu không được tự phê duyệt.",
      };
    }
    const now = new Date().toISOString();
    const nextApprovals = [
      ...req.approvals,
      { level: req.currentLevel, actor, decision, note, at: now },
    ];
    if (decision === "REJECTED") {
      return {
        ok: true,
        updated: { ...req, approvals: nextApprovals, status: "REJECTED" },
      };
    }
    if (req.currentLevel < req.requiredLevel) {
      return {
        ok: true,
        updated: { ...req, approvals: nextApprovals, currentLevel: req.currentLevel + 1 },
      };
    }
    return {
      ok: true,
      updated: { ...req, approvals: nextApprovals, status: "APPROVED" },
    };
  },
};

// ======================================================
// PHASE 6: SERVICE BOOKING ENGINE (ANTI DOUBLE-BOOKING + COMMISSION SPLIT)
// ======================================================

export const ServiceBookingEngine = {
  checkStaffConflict(
    existing: ServiceBookingRecord[],
    assignedStaffName: string | undefined,
    scheduledDate: string,
    scheduledSlot: string
  ): boolean {
    if (!assignedStaffName) return false;
    return existing.some(
      (b) =>
        b.assignedStaffName === assignedStaffName &&
        b.scheduledDate === scheduledDate &&
        b.scheduledSlot === scheduledSlot &&
        !["CANCELLED", "COMPLETED", "CONFIRMED"].includes(b.status)
    );
  },

  computeSplit(totalAmount: number, platformFeePercent: number, referralPercent = 0) {
    const clean = Math.round(Math.max(0, totalAmount));
    const platformFeeAmount = Math.round((clean * Math.max(0, platformFeePercent)) / 100);
    const referralCommissionAmount = Math.round((clean * Math.max(0, referralPercent)) / 100);
    const partnerPayoutAmount = Math.max(0, clean - platformFeeAmount - referralCommissionAmount);
    return { platformFeeAmount, referralCommissionAmount, partnerPayoutAmount };
  },
};
