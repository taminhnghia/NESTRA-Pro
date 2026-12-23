import { lazy, Suspense, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  BedDouble,
  FileText,
  Receipt,
  Calendar,
  Wrench,
  Sparkles,
  CheckCircle2,
  Plus,
  Send,
  Shield,
  Tag,
  Building2,
  LayoutGrid,
  List,
  Layers,
  Clock,
  Download,
  ArrowRightLeft,
  RefreshCw,
  ClipboardCheck,
  TrendingUp,
  Zap,
  Wallet,
  AlertTriangle,
  Package,
  Users,
  QrCode,
  FileSpreadsheet,
  CalendarRange,
  Boxes,
  ArrowUpRight,
} from "lucide-react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import { PortalLayout, PortalNavItem } from "@/src/components/layout/PortalLayout";
import { PortalSkeleton } from "@/src/components/common/Motion";
import { useApp } from "@/src/contexts/AppContext";
import { AnalyticsService } from "@/src/services/AnalyticsService";
import { DepositService } from "@/src/services/DepositService";
import { OrganizationService } from "@/src/services/OrganizationService";
import { ROLE_LABELS_VI } from "@/src/services/PermissionService";
import { UtilityService } from "@/src/services/UtilityService";
import { BillingService } from "@/src/services/BillingService";
import {
  formatDateVN,
  formatRelativeTimeVi,
  formatVND,
  getCurrentPeriod,
  getStatusLabelVi,
  getStatusToneClass,
  hoursSince,
} from "@/src/utils/format";
import { DepositTransactionType, FeeCalculationMethod, FeeType, Room } from "@/src/types/domain";
import { ROLE_LABELS_EN, TRANSLATIONS } from "@/src/i18n/translations";

const SmartBuildingPage = lazy(() => import("@/src/features/host/SmartBuildingPage").then((m) => ({ default: m.SmartBuildingPage })));
const PropertiesPage = lazy(() => import("@/src/features/host/PropertyOpsPages").then((m) => ({ default: m.PropertiesPage })));
const FloorsPage = lazy(() => import("@/src/features/host/PropertyOpsPages").then((m) => ({ default: m.FloorsPage })));
const RoomTypesPage = lazy(() => import("@/src/features/host/PropertyOpsPages").then((m) => ({ default: m.RoomTypesPage })));
const BedsPage = lazy(() => import("@/src/features/host/PropertyOpsPages").then((m) => ({ default: m.BedsPage })));
const BulkRoomsPage = lazy(() => import("@/src/features/host/PropertyOpsPages").then((m) => ({ default: m.BulkRoomsPage })));
const OccupancyTimelinePage = lazy(() => import("@/src/features/host/PropertyOpsPages").then((m) => ({ default: m.OccupancyTimelinePage })));
const RoomTransferPage = lazy(() => import("@/src/features/host/OperationsWorkflowPages").then((m) => ({ default: m.RoomTransferPage })));
const RenewalsPage = lazy(() => import("@/src/features/host/OperationsWorkflowPages").then((m) => ({ default: m.RenewalsPage })));
const HandoversPage = lazy(() => import("@/src/features/host/OperationsWorkflowPages").then((m) => ({ default: m.HandoversPage })));
const RentAdjustmentsPage = lazy(() => import("@/src/features/host/OperationsWorkflowPages").then((m) => ({ default: m.RentAdjustmentsPage })));
const UtilityQuickEntryPage = lazy(() => import("@/src/features/host/OperationsWorkflowPages").then((m) => ({ default: m.UtilityQuickEntryPage })));
const CashbookPage = lazy(() => import("@/src/features/host/FinanceOpsPages").then((m) => ({ default: m.CashbookPage })));
const ExpensesPage = lazy(() => import("@/src/features/host/FinanceOpsPages").then((m) => ({ default: m.ExpensesPage })));
const DebtCollectionPage = lazy(() => import("@/src/features/host/FinanceOpsPages").then((m) => ({ default: m.DebtCollectionPage })));
const MaintenanceCalendarPage = lazy(() => import("@/src/features/host/FinanceOpsPages").then((m) => ({ default: m.MaintenanceCalendarPage })));
const AssetsPage = lazy(() => import("@/src/features/host/ManagementToolsPages").then((m) => ({ default: m.AssetsPage })));
const StaffPage = lazy(() => import("@/src/features/host/ManagementToolsPages").then((m) => ({ default: m.StaffPage })));
const QRManagementPage = lazy(() => import("@/src/features/host/ManagementToolsPages").then((m) => ({ default: m.QRManagementPage })));
const ImportExportPage = lazy(() => import("@/src/features/host/ManagementToolsPages").then((m) => ({ default: m.ImportExportPage })));
const DocumentsCenterPage = lazy(() => import("@/src/features/host/ManagementToolsPages").then((m) => ({ default: m.DocumentsCenterPage })));
const RentalBusinessHubPage = lazy(() => import("@/src/features/host/RentalBusinessPages").then((m) => ({ default: m.RentalBusinessHubPage })));
const BrokerCommissionHubPage = lazy(() => import("@/src/features/host/BrokerCommissionPages").then((m) => ({ default: m.BrokerCommissionHubPage })));
const FinancialEngineHubPage = lazy(() => import("@/src/features/host/FinancialEnginePages").then((m) => ({ default: m.FinancialEngineHubPage })));
const FutureFoundationHubPage = lazy(() => import("@/src/features/host/FinancialEnginePages").then((m) => ({ default: m.FutureFoundationHubPage })));
const OwnerSettlementsPage = lazy(() => import("@/src/features/host/V2BusinessPages").then((m) => ({ default: m.OwnerSettlementsPage })));
const ProfitabilityPage = lazy(() => import("@/src/features/host/V2BusinessPages").then((m) => ({ default: m.ProfitabilityPage })));
const CashFlowPages = lazy(() => import("@/src/features/host/V2BusinessPages").then((m) => ({ default: m.CashFlowPages })));
const CopilotAndAlertsPage = lazy(() => import("@/src/features/host/V2PlatformPages").then((m) => ({ default: m.CopilotAndAlertsPage })));
const SmartReportCenterPage = lazy(() => import("@/src/features/host/V2PlatformPages").then((m) => ({ default: m.SmartReportCenterPage })));
const SaaSBillingPages = lazy(() => import("@/src/features/host/V2PlatformPages").then((m) => ({ default: m.SaaSBillingPages })));
const EnterpriseHubPage = lazy(() => import("@/src/features/host/V2PlatformPages").then((m) => ({ default: m.EnterpriseHubPage })));
const BackupAndMasterDemoPage = lazy(() => import("@/src/features/host/V2PlatformPages").then((m) => ({ default: m.BackupAndMasterDemoPage })));
const MiniMartHubPage = lazy(() => import("@/src/features/host/MiniMartPages").then((m) => ({ default: m.MiniMartHubPage })));
const SmartAccessHubPage = lazy(() => import("@/src/features/host/SmartAccessPages").then((m) => ({ default: m.SmartAccessHubPage })));
const EnterpriseOpsHubPage = lazy(() => import("@/src/features/host/EnterpriseOpsPages").then((m) => ({ default: m.EnterpriseOpsHubPage })));
const ReconciliationCenterPage = lazy(() => import("@/src/features/host/ReconciliationCenterPage").then((m) => ({ default: m.ReconciliationCenterPage })));
const NestraConnectPage = lazy(() => import("@/src/features/host/NestraConnectPage").then((m) => ({ default: m.NestraConnectPage })));
const RevenueManagementPage = lazy(() => import("@/src/features/host/RevenueManagementPage").then((m) => ({ default: m.RevenueManagementPage })));
const AutomationStudioPage = lazy(() => import("@/src/features/host/AutomationStudioPage").then((m) => ({ default: m.AutomationStudioPage })));
const AIIntelligencePage = lazy(() => import("@/src/features/host/AIIntelligencePage").then((m) => ({ default: m.AIIntelligencePage })));
const DataIntegrityCenterPage = lazy(() => import("@/src/features/host/DataIntegrityCenterPage").then((m) => ({ default: m.DataIntegrityCenterPage })));
const Room360WorkspacePage = lazy(() => import("@/src/features/host/Room360WorkspacePage").then((m) => ({ default: m.Room360WorkspacePage })));
const ExecutiveCommandCenterPage = lazy(() => import("@/src/features/host/ExecutiveCommandCenterPage").then((m) => ({ default: m.ExecutiveCommandCenterPage })));
const EcosystemIntegrationHubPage = lazy(() => import("@/src/features/host/EcosystemIntegrationHubPage").then((m) => ({ default: m.EcosystemIntegrationHubPage })));

const HOST_NAV: PortalNavItem[] = [
  { group: "Tổng quan", to: "/host/dashboard", label: "Tổng quan", icon: LayoutDashboard },
  { group: "Tổng quan", to: "/host/executive", label: "Executive Command", icon: TrendingUp },
  { group: "Bất động sản", to: "/host/smart-building", label: "Smart Building", icon: Building2 },
  { group: "Bất động sản", to: "/host/properties", label: "Bất động sản", icon: Building2 },
  { group: "Bất động sản", to: "/host/floors", label: "Tầng & Nhân bản", icon: Layers },
  { group: "Phòng & Giường", to: "/host/rooms", label: "Tòa nhà & Phòng", icon: BedDouble },
  { group: "Phòng & Giường", to: "/host/room-360", label: "Room 360 Workspace", icon: Layers },
  { group: "Phòng & Giường", to: "/host/beds", label: "Giường / KTX", icon: BedDouble },
  { group: "Phòng & Giường", to: "/host/room-types", label: "Loại phòng mẫu", icon: LayoutGrid },
  { group: "Phòng & Giường", to: "/host/bulk", label: "Tạo phòng hàng loạt", icon: Boxes },
  { group: "Phòng & Giường", to: "/host/occupancy", label: "Lịch lấp đầy", icon: CalendarRange },
  { group: "Khách thuê & Hợp đồng", to: "/host/contracts", label: "Hợp đồng & Bàn giao", icon: FileText },
  { group: "Khách thuê & Hợp đồng", to: "/host/room-transfer", label: "Chuyển phòng", icon: ArrowRightLeft },
  { group: "Khách thuê & Hợp đồng", to: "/host/renewals", label: "Gia hạn & Phụ lục", icon: RefreshCw },
  { group: "Khách thuê & Hợp đồng", to: "/host/handovers", label: "Biên bản bàn giao", icon: ClipboardCheck },
  { group: "Khách thuê & Hợp đồng", to: "/host/rent-adjustments", label: "Điều chỉnh giá", icon: TrendingUp },
  { group: "Khách thuê & Hợp đồng", to: "/host/deposits", label: "Sổ tiền cọc", icon: Shield },
  { group: "Vận hành", to: "/host/pricing", label: "Bảng phí & Gói DV", icon: Tag },
  { group: "Vận hành", to: "/host/utilities/quick-entry", label: "Ghi nhanh điện nước", icon: Zap },
  { group: "Vận hành", to: "/host/bookings", label: "Lịch xem & CRM", icon: Calendar },
  { group: "Vận hành", to: "/host/qr", label: "NESTRA QR", icon: QrCode },
  { group: "Tài chính", to: "/host/invoices", label: "Điện nước & Hóa đơn", icon: Receipt },
  { group: "Tài chính", to: "/host/cashbook", label: "Sổ quỹ thu chi", icon: Wallet },
  { group: "Tài chính", to: "/host/expenses", label: "Chi phí vận hành", icon: Receipt },
  { group: "Tài chính", to: "/host/debt-collection", label: "Thu hồi công nợ", icon: AlertTriangle },
  { group: "Tài chính", to: "/host/accounts-payable", label: "Công nợ & Đối soát", icon: Wallet },
  { group: "Tài chính", to: "/host/profitability", label: "Lợi nhuận BĐS (P&L)", icon: TrendingUp },
  { group: "Tài chính", to: "/host/cash-flow", label: "Dự báo dòng tiền", icon: Wallet },
  { group: "Tài chính", to: "/host/financial-calendar", label: "Lịch tài chính", icon: Calendar },
  { group: "Tài chính", to: "/host/reconciliation", label: "Đối soát 9 cặp", icon: ClipboardCheck },
  { group: "Tài chính", to: "/host/data-integrity", label: "Toàn vẹn dữ liệu", icon: Shield },
  { group: "Thuê tổng & Chủ nhà", to: "/host/rental-business", label: "Thuê tổng & Chủ nhà", icon: Building2 },
  { group: "Thuê tổng & Chủ nhà", to: "/host/owner-settlements", label: "Đối soát chủ nhà", icon: FileSpreadsheet },
  { group: "Môi giới & Hoa hồng", to: "/host/brokers-commissions", label: "Môi giới & Hoa hồng", icon: Users },
  { group: "Bảo trì & Tài sản", to: "/host/maintenance", label: "Bảo trì", icon: Wrench },
  { group: "Bảo trì & Tài sản", to: "/host/maintenance/calendar", label: "Lịch bảo trì", icon: Calendar },
  { group: "Bảo trì & Tài sản", to: "/host/assets", label: "Tài sản & Nội thất", icon: Package },
  { group: "Dịch vụ & Hệ sinh thái", to: "/host/mini-mart", label: "NESTRA Mini Mart & Kho", icon: Package },
  { group: "Dịch vụ & Hệ sinh thái", to: "/host/connect", label: "NESTRA Connect", icon: ArrowRightLeft },
  { group: "Dịch vụ & Hệ sinh thái", to: "/host/integrations", label: "Ecosystem Hub", icon: Boxes },
  { group: "Dịch vụ & Hệ sinh thái", to: "/host/smart-access", label: "Khóa thông minh & Bãi xe", icon: Shield },
  { group: "Dịch vụ & Hệ sinh thái", to: "/provider/dashboard", label: "Cổng NCC dịch vụ", icon: Wrench },
  { group: "Báo cáo & AI", to: "/host/revenue", label: "Revenue Management", icon: TrendingUp },
  { group: "Báo cáo & AI", to: "/host/automation", label: "Automation Studio", icon: Zap },
  { group: "Báo cáo & AI", to: "/host/ai-intelligence", label: "AI Intelligence", icon: Sparkles },
  { group: "Báo cáo & AI", to: "/host/copilot", label: "Business Copilot", icon: Sparkles },
  { group: "Báo cáo & AI", to: "/host/ai", label: "Trợ lý Host AI", icon: Sparkles },
  { group: "Báo cáo & AI", to: "/host/reports", label: "Trung tâm báo cáo", icon: FileSpreadsheet },
  { group: "Doanh nghiệp", to: "/host/enterprise", label: "Hợp nhất & Phê duyệt", icon: Layers },
  { group: "Doanh nghiệp", to: "/host/enterprise-ops", label: "Mua sắm, Quỹ & Khóa sổ", icon: Wallet },
  { group: "Doanh nghiệp", to: "/host/staff", label: "Nhân sự & Quyền", icon: Users },
  { group: "Gói SaaS", to: "/host/subscription", label: "Gói thuê bao SaaS", icon: Tag },
  { group: "Gói SaaS", to: "/host/billing", label: "Hóa đơn nền tảng", icon: Receipt },
  { group: "Gói SaaS", to: "/host/usage", label: "Hạn mức sử dụng", icon: Layers },
  { group: "Tài liệu & Biểu mẫu", to: "/host/documents", label: "Biểu mẫu in A4", icon: FileText },
  { group: "Tài liệu & Biểu mẫu", to: "/host/import", label: "Import / Export Excel", icon: FileSpreadsheet },
  { group: "Cấu hình & Dữ liệu", to: "/host/foundation", label: "Hạ tầng IoT & MART", icon: Boxes },
  { group: "Cấu hình & Dữ liệu", to: "/host/backup", label: "Sao lưu & Master Demo", icon: Boxes },
];

export function HostPortal() {
  const { pathname } = useLocation();
  const {
    state,
    language,
    currentAccount,
    activeOrganization,
    accessibleOrganizations,
    switchOrganization,
    createOrganization,
    confirmRoomAvailable,
    updateRoomStatus,
    updateRoomRent,
    addRoom,
    createContract,
    updateContractStatus,
    performMoveIn,
    performMoveOut,
    recordDepositTransaction,
    upsertPricingRule,
    togglePricingRuleStatus,
    copyPricingRulesToBuilding,
    addTenant,
    recordMeterReading,
    generateMonthlyInvoices,
    recalculateInvoice,
    recalculatePendingBatch,
    issueInvoice,
    cancelInvoice,
    recordInvoicePayment,
    reversePayment,
    updateBookingStatus,
    updateMaintenanceStatus,
    createMaintenanceTicket,
    resolveTenantLinkRequest,
    updateLeadStage,
    addLead,
    notify,
  } = useApp();

  // Onboarding form when user has NO authorized organization (ZERO org-1 fallback!)
  const [newOrgName, setNewOrgName] = useState("");
  const [newOrgCity, setNewOrgCity] = useState("TP.HCM");

  // Room view modes & drawer
  const [roomViewMode, setRoomViewMode] = useState<"grid" | "list" | "floor" | "timeline">("grid");
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);

  // Forms local state
  const [newRoomCode, setNewRoomCode] = useState("");
  const [newRoomFloor, setNewRoomFloor] = useState(4);
  const [newRoomRent, setNewRoomRent] = useState(4200000);
  const [editingRentId, setEditingRentId] = useState<string | null>(null);
  const [editingRentVal, setEditingRentVal] = useState(0);

  const [ctrRoomId, setCtrRoomId] = useState("");
  const [ctrTenantName, setCtrTenantName] = useState("");
  const [ctrMode, setCtrMode] = useState<"draft" | "confirmed">("confirmed");
  const [ctrStart, setCtrStart] = useState(() => new Date().toISOString().slice(0, 10));
  const [ctrEnd, setCtrEnd] = useState(() => {
    const d = new Date();
    d.setFullYear(d.getFullYear() + 1);
    return d.toISOString().slice(0, 10);
  });

  // Deposit tx modal state
  const [depModalId, setDepModalId] = useState<string | null>(null);
  const [depTxType, setDepTxType] = useState<DepositTransactionType>("RECEIPT");
  const [depTxAmount, setDepTxAmount] = useState(0);
  const [depTxReason, setDepTxReason] = useState("");

  // Pricing rule form
  const [prLabel, setPrLabel] = useState("");
  const [prFeeType, setPrFeeType] = useState<FeeType>("cleaning");
  const [prMethod, setPrMethod] = useState<FeeCalculationMethod>("FIXED_PER_ROOM");
  const [prAmount, setPrAmount] = useState(100000);

  // Meter form
  const [mtrRoomId, setMtrRoomId] = useState("");
  const [mtrType, setMtrType] = useState<"electricity" | "water">("electricity");
  const [mtrPrev, setMtrPrev] = useState(1250);
  const [mtrCurr, setMtrCurr] = useState(1345);
  const [mtrPrice, setMtrPrice] = useState(3800);
  const [mtrPeriod, setMtrPeriod] = useState(() => getCurrentPeriod());
  const [mtrReplaced, setMtrReplaced] = useState(false);

  const [payInvoiceId, setPayInvoiceId] = useState<string | null>(null);
  const [payAmount, setPayAmount] = useState(0);
  const [payRequestId, setPayRequestId] = useState<string>("");
  const [txPending, setTxPending] = useState(false);
  const [txModalError, setTxModalError] = useState<string | null>(null);

  const [leadName, setLeadName] = useState("");
  const [leadArea, setLeadArea] = useState("Quận 3");
  const [ticketTitle, setTicketTitle] = useState("");
  const [ticketRoomId, setTicketRoomId] = useState("");

  const [aiPrompt, setAiPrompt] = useState("Tháng này tôi đã thu được bao nhiêu tiền, công nợ thế nào và phòng nào cần xác nhận lại?");
  const [aiReply, setAiReply] = useState("");
  const [aiLoading, setAiLoading] = useState(false);

  const org = activeOrganization;

  // Strict organization scoping
  const rooms = useMemo(() => (org ? state.rooms.filter((r) => r.organizationId === org.id) : []), [state.rooms, org]);
  const buildings = useMemo(() => (org ? state.buildings.filter((b) => b.organizationId === org.id) : []), [state.buildings, org]);
  const contracts = useMemo(() => (org ? state.contracts.filter((c) => c.organizationId === org.id) : []), [state.contracts, org]);
  const invoices = useMemo(() => (org ? state.invoices.filter((i) => i.organizationId === org.id) : []), [state.invoices, org]);
  const payments = useMemo(() => (org ? state.payments.filter((p) => p.organizationId === org.id) : []), [state.payments, org]);
  const deposits = useMemo(() => (org ? state.deposits.filter((d) => d.organizationId === org.id) : []), [state.deposits, org]);
  const expenses = useMemo(() => (org ? (state.expenses || []).filter((e) => e.organizationId === org.id) : []), [state.expenses, org]);
  const pricingRules = useMemo(() => (org ? (state.pricingRules || []).filter((p) => p.organizationId === org.id) : []), [state.pricingRules, org]);
  const bookings = useMemo(() => (org ? state.bookings.filter((b) => b.organizationId === org.id) : []), [state.bookings, org]);
  const tickets = useMemo(() => (org ? state.maintenanceTickets.filter((t) => t.organizationId === org.id) : []), [state.maintenanceTickets, org]);
  const leads = useMemo(() => (org ? state.leads.filter((l) => l.organizationId === org.id) : []), [state.leads, org]);
  const tenants = useMemo(() => (org ? state.tenants.filter((t) => t.organizationId === org.id) : []), [state.tenants, org]);
  const linkRequests = useMemo(
    () => (org ? (state.tenantLinkRequests || []).filter((r) => r.organizationId === org.id && r.status === "PENDING") : []),
    [state.tenantLinkRequests, org]
  );

  const kpis = useMemo(
    () => AnalyticsService.computeHostKPIs({ rooms, contracts, invoices, payments, deposits, expenses, tickets, bookings }),
    [rooms, contracts, invoices, payments, deposits, expenses, tickets, bookings]
  );

  const depositSummary = useMemo(() => DepositService.summarizePortfolio(deposits), [deposits]);

  const monthlyChart = useMemo(() => {
    const periods = Array.from(new Set(invoices.filter((i) => i.status !== "CANCELLED").map((i) => i.period))).sort();
    return periods.map((p) => {
      const items = invoices.filter((i) => i.period === p && i.status !== "CANCELLED");
      return {
        period: p,
        billed: items.reduce((s, i) => s + i.totalAmount, 0),
        collected: items.reduce((s, i) => s + i.paidAmount, 0),
      };
    });
  }, [invoices]);

  const floorGroups = useMemo(() => {
    const map = new Map<number, Room[]>();
    rooms.forEach((r) => {
      const arr = map.get(r.floor) || [];
      arr.push(r);
      map.set(r.floor, arr);
    });
    return Array.from(map.entries()).sort((a, b) => b[0] - a[0]);
  }, [rooms]);

  const t = TRANSLATIONS[language];
  const localizedHostNav = useMemo(
    () => HOST_NAV.map((item) => ({ ...item, label: t.hostNav[item.to] || item.label })),
    [t]
  );
  const roleLabel = (role: keyof typeof ROLE_LABELS_VI) =>
    language === "en" ? ROLE_LABELS_EN[role] : ROLE_LABELS_VI[role];

  const cleanRoute = pathname.replace(/^\/host\/?/, "").replace(/\/+$/, "") || "dashboard";
  const section = cleanRoute.split("/")[0] || "dashboard";

  // Onboarding screen when user has NO authorized organization!
  if (!org) {
    return (
      <PortalLayout portalName={t.portal.hostSetupTitle} sectionLabel={t.portal.hostSection} navItems={localizedHostNav}>
        <div className="max-w-xl mx-auto p-8 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-5">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-[#E5F8F2] text-[#007F64]">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-[#102A43] dark:text-white">
                Bạn chưa thuộc tổ chức quản lý nào
              </h1>
              <p className="text-xs text-[#64748B] mt-1 leading-relaxed">
                Hệ thống bảo mật không tự động gán tổ chức mặc định. Hãy tạo nhà trọ / tổ chức đầu tiên của bạn để bắt đầu quản lý.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <label className="block">
              <span className="text-xs font-medium text-[#64748B] block mb-1">Tên tổ chức / Nhà trọ</span>
              <input
                value={newOrgName}
                onChange={(e) => setNewOrgName(e.target.value)}
                placeholder="Vd: Nhà trọ Hòa Bình"
                className="w-full px-3 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#64748B] block mb-1">Tỉnh / Thành phố</span>
              <input
                value={newOrgCity}
                onChange={(e) => setNewOrgCity(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
            </label>
            <button
              onClick={() => {
                if (!newOrgName.trim()) return;
                createOrganization({
                  name: newOrgName.trim(),
                  type: "landlord",
                  city: newOrgCity.trim() || "TP.HCM",
                  phonePublic: "0900 000 000 (DEMO)",
                  emailPublic: currentAccount.email,
                });
                setNewOrgName("");
              }}
              className="w-full py-2.5 rounded-xl bg-[#00A982] text-white text-sm font-semibold hover:bg-[#007F64]"
            >
              Tạo tổ chức đầu tiên
            </button>
          </div>
        </div>
      </PortalLayout>
    );
  }

  const activeOrgRole = OrganizationService.getMembershipRole(state, currentAccount.id, org.id) || currentAccount.role;

  const askHostAI = async (task: "qa" | "listing_copy") => {
    setAiLoading(true);
    try {
      const res = await fetch("/api/ai/host-assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: aiPrompt, metrics: kpis, task }),
      });
      const json = await res.json();
      if (json?.success && json.data) setAiReply(json.data.reply);
    } finally {
      setAiLoading(false);
    }
  };

  const selectedRoom: Room | null = selectedRoomId ? rooms.find((r) => r.id === selectedRoomId) || null : null;

  const exportReadings = () => {
    const csv = UtilityService.exportReadingsCSV(
      state.meterReadings.filter((m) => m.organizationId === org.id),
      rooms
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `chi-so-dien-nuoc-${org.slug}-${mtrPeriod}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify("Đã xuất file CSV chỉ số điện nước.");
  };

  return (
    <PortalLayout
      portalName={org.name}
      sectionLabel={`${t.portal.hostSection} · ${roleLabel(activeOrgRole)}`}
      navItems={localizedHostNav}
    >
      {/* Multi-Organization Switcher */}
      {accessibleOrganizations.length > 1 && (
        <div className="mb-5 p-3 rounded-xl bg-[#F5F7FA] dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#00A982]" />
            <span className="font-semibold text-[#102A43] dark:text-white">
              {language === "en" ? "Active organization:" : "Tổ chức đang quản lý:"}
            </span>
            <select
              value={org.id}
              onChange={(e) => switchOrganization(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold"
            >
              {accessibleOrganizations.map((o) => {
                const r = OrganizationService.getMembershipRole(state, currentAccount.id, o.id) || currentAccount.role;
                return (
                  <option key={o.id} value={o.id}>
                    {o.name} ({roleLabel(r)})
                  </option>
                );
              })}
            </select>
          </div>
          <span className="text-[#64748B]">Vai trò tại tổ chức này: <strong className="text-[#007F64]">{ROLE_LABELS_VI[activeOrgRole]}</strong></span>
        </div>
      )}

      {/* DASHBOARD V3 — Executive Overview */}
      {section === "dashboard" && (
        <div className="space-y-6 animate-fade-up">
          {/* Executive Header Strip */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-2 border-b border-[#E2E8F0] dark:border-slate-800">
            <div>
              <p className="text-xs font-semibold text-[#007F64] dark:text-[#00A982]">
                {org.name} · {roleLabel(activeOrgRole)}
              </p>
              <h2 className="text-2xl font-bold tracking-[-0.02em] text-[#102A43] dark:text-white mt-0.5">
                {language === "en" ? "Operations overview" : "Tổng quan vận hành"}
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to="/host/smart-building"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-[#0F1B2A] text-xs font-semibold text-[#102A43] dark:text-white hover:border-[#00A982] transition-colors"
              >
                <Building2 className="w-3.5 h-3.5 text-[#00A982]" />
                {language === "en" ? "Smart Building" : "Sơ đồ tòa nhà"}
              </Link>
              <Link
                to="/host/reports"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#102A43] dark:bg-[#00A982] text-white dark:text-[#0B1622] text-xs font-semibold hover:bg-[#007F64] transition-colors"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                {language === "en" ? "Report Center" : "Trung tâm báo cáo"}
              </Link>
            </div>
          </div>

          {/* Today's Priority Action Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            {[
              { label: "Hóa đơn chờ dữ liệu", value: invoices.filter((i) => i.status === "PENDING_DATA").length, to: "/host/invoices", tone: "text-amber-600 dark:text-amber-400" },
              { label: "Phòng có nợ", value: new Set(invoices.filter((i) => ["ISSUED", "PARTIALLY_PAID", "OVERDUE"].includes(i.status) && i.totalAmount > i.paidAmount).map((i) => i.roomId)).size, to: "/host/debt-collection", tone: "text-rose-600 dark:text-rose-400" },
              { label: "HĐ sắp hết hạn", value: kpis.expiringContracts, to: "/host/renewals", tone: "text-sky-600 dark:text-sky-400" },
              { label: "Bảo trì đang mở", value: tickets.filter((t) => !["RESOLVED", "CLOSED"].includes(t.status)).length, to: "/host/maintenance/calendar", tone: "text-orange-600 dark:text-orange-400" },
              { label: "Mở Smart Building", value: `${rooms.length} phòng`, to: "/host/smart-building", tone: "text-[#007F64] dark:text-[#00A982]" },
            ].map((action) => (
              <Link
                key={action.label}
                to={action.to}
                className="group nestra-card-lift p-4 rounded-2xl bg-white dark:bg-[#0F1B2A] border border-[#E2E8F0] dark:border-slate-800 hover:border-[#00A982]/60 flex flex-col justify-between"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-[11px] font-medium text-[#64748B] dark:text-slate-400">{action.label}</p>
                  <ArrowUpRight className="w-3.5 h-3.5 text-[#CBD5E1] dark:text-slate-600 group-hover:text-[#00A982] transition-all shrink-0 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </div>
                <p className={`font-mono text-xl font-bold mt-2 tabular-nums tracking-tight ${action.tone}`}>
                  {action.value}
                </p>
              </Link>
            ))}
          </div>

          {/* Core Financial KPI Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: "Tỷ lệ lấp đầy", value: `${kpis.occupancyRate}%`, sub: `${kpis.occupiedRooms}/${kpis.activeOperationalRooms} phòng khai thác` },
              { label: "Tiền thực thu", value: formatVND(kpis.collectedRevenue), sub: `Tỷ lệ thu ${kpis.collectionRate}% / phát hành ${formatVND(kpis.issuedInvoiceValue, true)}`, tone: "text-[#007F64] dark:text-[#00A982]" },
              { label: "Công nợ chưa thu", value: formatVND(kpis.outstandingDebt), sub: `Quá hạn: ${formatVND(kpis.debtAging.overdueTotal, true)}`, tone: "text-amber-600 dark:text-amber-400" },
              { label: "Tiền cọc đang giữ (riêng)", value: formatVND(kpis.heldDeposits), sub: `Còn thiếu cọc: ${formatVND(depositSummary.outstanding, true)}` },
              { label: "Dòng tiền thuần", value: formatVND(kpis.netCashFlow), sub: `Chi phí vận hành: ${formatVND(kpis.totalExpenses, true)}` },
              { label: "Kết quả vận hành", value: formatVND(kpis.operatingResult), sub: `Phát sinh trừ chi phí (không gồm cọc)` },
              { label: "Doanh thu TB/phòng", value: formatVND(kpis.avgRevenuePerRoom), sub: `Tính trên ${kpis.occupiedRooms} phòng đang thuê` },
              { label: "HĐ sắp hết hạn", value: `${kpis.expiringContracts}`, sub: `Bảo trì mở: ${tickets.filter((t) => !["RESOLVED", "CLOSED"].includes(t.status)).length}` },
            ].map((k) => (
              <div
                key={k.label}
                className="p-5 rounded-2xl bg-white dark:bg-[#0F1B2A] border border-[#E2E8F0] dark:border-slate-800 hover:border-[#CBD5E1] dark:hover:border-slate-700 transition-colors"
              >
                <p className="text-xs font-medium text-[#64748B] dark:text-slate-400">{k.label}</p>
                <p className={`font-mono text-xl sm:text-[22px] font-bold mt-2 tabular-nums tracking-tight ${k.tone || "text-[#102A43] dark:text-white"}`}>
                  {k.value}
                </p>
                <p className="text-[11px] text-[#64748B] dark:text-slate-400 mt-1.5 leading-snug">{k.sub}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 p-6 rounded-2xl bg-white dark:bg-[#0F1B2A] border border-[#E2E8F0] dark:border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
                <div>
                  <h3 className="text-base font-semibold text-[#102A43] dark:text-white">
                    Doanh thu lập phiếu vs. Tiền thực thu theo kỳ
                  </h3>
                  <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                    Đã tự động loại trừ hóa đơn hủy và tiền cọc
                  </p>
                </div>
                <div className="flex items-center gap-4 text-xs text-[#64748B] dark:text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#102A43] dark:bg-slate-400" />
                    Lập hóa đơn
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#00A982]" />
                    Thực thu
                  </span>
                </div>
              </div>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlyChart} barGap={6}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" strokeOpacity={0.6} />
                    <XAxis dataKey="period" tick={{ fontSize: 12, fill: "#64748B" }} axisLine={false} tickLine={false} />
                    <YAxis tickFormatter={(v) => `${(v / 1_000_000).toFixed(0)}tr`} tick={{ fontSize: 12, fill: "#64748B" }} width={48} axisLine={false} tickLine={false} />
                    <Tooltip
                      cursor={{ fill: "rgba(0,169,130,0.06)" }}
                      contentStyle={{
                        borderRadius: "12px",
                        border: "1px solid #E2E8F0",
                        boxShadow: "0 12px 32px -12px rgba(16,42,67,0.2)",
                        fontSize: "12px",
                      }}
                      formatter={(val) => formatVND(Number(val))}
                    />
                    <Bar dataKey="billed" name="Lập hóa đơn" fill="#102A43" radius={[6, 6, 0, 0]} maxBarSize={32} />
                    <Bar dataKey="collected" name="Thực thu" fill="#00A982" radius={[6, 6, 0, 0]} maxBarSize={32} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-4 p-6 rounded-2xl bg-white dark:bg-[#0F1B2A] border border-[#E2E8F0] dark:border-slate-800 flex flex-col">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-semibold text-[#102A43] dark:text-white">Tuổi nợ</h3>
                <Link to="/host/debt-collection" className="text-xs font-semibold text-[#007F64] dark:text-[#00A982] hover:underline">
                  Xử lý
                </Link>
              </div>
              <div className="space-y-4 text-xs flex-1">
                {(() => {
                  const agingRows = [
                    { label: "Đến hạn hôm nay", val: kpis.debtAging.dueToday, bar: "bg-[#00A982]" },
                    { label: "Quá hạn 1–7 ngày", val: kpis.debtAging.days1To7, bar: "bg-amber-400" },
                    { label: "Quá hạn 8–30 ngày", val: kpis.debtAging.days8To30, bar: "bg-amber-500" },
                    { label: "Quá hạn 31–60 ngày", val: kpis.debtAging.days31To60, bar: "bg-orange-500" },
                    { label: "Quá hạn trên 60 ngày", val: kpis.debtAging.over60Days, bar: "bg-rose-500" },
                  ];
                  const maxVal = Math.max(1, ...agingRows.map((r) => r.val));
                  return agingRows.map((row) => {
                    const pct = row.val > 0 ? Math.max(4, Math.round((row.val / maxVal) * 100)) : 0;
                    return (
                      <div key={row.label} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#475569] dark:text-slate-400">{row.label}</span>
                          <span className="font-mono font-semibold text-[#102A43] dark:text-white tabular-nums">
                            {formatVND(row.val)}
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-[#F1F5F9] dark:bg-slate-800 overflow-hidden">
                          <div className={`h-full rounded-full transition-all duration-300 ${row.bar}`} style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  });
                })()}
              </div>
              <div className="mt-5 pt-4 border-t border-[#E2E8F0] dark:border-slate-800 flex items-center justify-between text-xs">
                <span className="font-medium text-[#64748B] dark:text-slate-400">Tổng quá hạn</span>
                <span className="font-mono text-sm font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                  {formatVND(kpis.debtAging.overdueTotal)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ROOMS & BUILDINGS (4 Views + Detail Drawer) */}
      {section === "rooms" && (
        <div className="space-y-6">
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-wrap items-end gap-3">
              <label className="block">
                <span className="text-xs font-medium text-[#64748B] block mb-1">Mã phòng</span>
                <input value={newRoomCode} onChange={(e) => setNewRoomCode(e.target.value)} placeholder="Vd: P401" className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm w-28" />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#64748B] block mb-1">Tầng</span>
                <input type="number" min={1} value={newRoomFloor} onChange={(e) => setNewRoomFloor(Number(e.target.value))} className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm w-20 font-mono" />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#64748B] block mb-1">Giá thuê (đ)</span>
                <input type="number" step={100000} value={newRoomRent} onChange={(e) => setNewRoomRent(Number(e.target.value))} className="px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-mono w-36" />
              </label>
              <button
                onClick={() => {
                  if (!newRoomCode.trim() || !buildings[0]) return;
                  addRoom({
                    buildingId: buildings[0].id,
                    organizationId: org.id,
                    code: newRoomCode.trim().toUpperCase(),
                    floor: newRoomFloor,
                    roomType: "studio",
                    area: 28,
                    maxOccupants: 2,
                    baseRent: newRoomRent,
                    depositAmount: newRoomRent,
                    status: "AVAILABLE",
                    availableFrom: new Date().toISOString().slice(0, 10),
                  });
                  setNewRoomCode("");
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#102A43] text-white text-sm font-semibold hover:bg-[#007F64]"
              >
                <Plus className="w-4 h-4" /> Thêm phòng
              </button>
            </div>

            <div className="inline-flex rounded-xl border border-[#E2E8F0] dark:border-slate-700 p-1 bg-[#F5F7FA] dark:bg-slate-800 text-xs">
              {[
                { key: "grid", label: "Lưới", icon: LayoutGrid },
                { key: "list", label: "Danh sách", icon: List },
                { key: "floor", label: "Sơ đồ tầng", icon: Layers },
                { key: "timeline", label: "Timeline", icon: Clock },
              ].map((m) => (
                <button
                  key={m.key}
                  onClick={() => setRoomViewMode(m.key as typeof roomViewMode)}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg font-medium ${roomViewMode === m.key ? "bg-white dark:bg-slate-900 text-[#102A43] dark:text-white shadow-xs" : "text-[#64748B]"}`}
                >
                  <m.icon className="w-3.5 h-3.5" /> {m.label}
                </button>
              ))}
            </div>
          </div>

          {roomViewMode === "grid" && (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {rooms.map((rm) => {
                const bld = buildings.find((b) => b.id === rm.buildingId);
                const isStale = hoursSince(rm.lastConfirmedAt) > 168;
                return (
                  <div key={rm.id} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <button onClick={() => setSelectedRoomId(rm.id)} className="text-left">
                        <h3 className="font-mono font-bold text-base text-[#102A43] dark:text-white hover:text-[#00A982]">{rm.code}</h3>
                        <p className="text-xs text-[#64748B]">{bld?.name} · Tầng {rm.floor} · {rm.area} m²</p>
                      </button>
                      <span className={`text-xs font-semibold ${getStatusToneClass(rm.status)}`}>
                        {getStatusLabelVi(rm.status)}
                      </span>
                    </div>

                    {editingRentId === rm.id ? (
                      <div className="flex items-center gap-2">
                        <input type="number" step={100000} value={editingRentVal} onChange={(e) => setEditingRentVal(Number(e.target.value))} className="flex-1 px-2.5 py-1.5 rounded-lg border text-sm font-mono bg-white dark:bg-slate-800" />
                        <button onClick={() => { updateRoomRent(rm.id, editingRentVal); setEditingRentId(null); }} className="px-3 py-1.5 rounded-lg bg-[#00A982] text-white text-xs font-semibold">Lưu</button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-mono font-bold tabular-nums">{formatVND(rm.baseRent)}/tháng</span>
                        <button onClick={() => { setEditingRentId(rm.id); setEditingRentVal(rm.baseRent); }} className="text-xs text-[#007F64] hover:underline">Sửa giá</button>
                      </div>
                    )}

                    <p className={`text-xs ${isStale ? "text-amber-600 font-medium" : "text-[#64748B]"}`}>
                      Xác nhận: {formatRelativeTimeVi(rm.lastConfirmedAt)}
                    </p>

                    <div className="pt-2 border-t border-[#F1F5F9] dark:border-slate-800 flex flex-wrap items-center gap-2">
                      <button onClick={() => confirmRoomAvailable(rm.id)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#E5F8F2] text-[#007F64] text-xs font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Xác nhận 1 chạm
                      </button>
                      <select
                        value={rm.status}
                        onChange={(e) => updateRoomStatus(rm.id, e.target.value as typeof rm.status)}
                        className="px-2 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                      >
                        <option value="AVAILABLE">Còn trống</option>
                        <option value="AVAILABLE_SOON">Sắp trống</option>
                        <option value="RESERVED">Giữ chỗ</option>
                        <option value="OCCUPIED">Đang thuê</option>
                        <option value="MAINTENANCE">Bảo trì</option>
                        <option value="INACTIVE">Ngừng khai thác</option>
                      </select>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {roomViewMode === "floor" && (
            <div className="space-y-4">
              {floorGroups.map(([floor, list]) => (
                <div key={floor} className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-3">
                  <h3 className="text-sm font-bold text-[#102A43] dark:text-white">Tầng {floor}</h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                    {list.map((rm) => {
                      const hasDebt = invoices.some((i) => i.roomId === rm.id && !["PAID", "CANCELLED", "DRAFT"].includes(i.status));
                      const boxColor = hasDebt
                        ? "border-rose-400 bg-rose-50/50 dark:bg-rose-950/20"
                        : rm.status === "AVAILABLE"
                          ? "border-emerald-400 bg-[#E5F8F2]/60 dark:bg-emerald-950/20"
                          : rm.status === "OCCUPIED"
                            ? "border-[#102A43]/30 bg-[#F5F7FA] dark:bg-slate-800"
                            : rm.status === "AVAILABLE_SOON"
                              ? "border-amber-400 bg-amber-50/60"
                              : "border-slate-300 bg-slate-100 dark:bg-slate-800/50";
                      return (
                        <button
                          key={rm.id}
                          onClick={() => setSelectedRoomId(rm.id)}
                          className={`p-3 rounded-xl border text-left transition ${boxColor}`}
                        >
                          <p className="font-mono font-bold text-sm">{rm.code}</p>
                          <p className={`text-[11px] font-semibold mt-0.5 ${getStatusToneClass(rm.status)}`}>{getStatusLabelVi(rm.status)}</p>
                          <p className="font-mono text-[11px] text-[#64748B] mt-1">{formatVND(rm.baseRent, true)}</p>
                          {hasDebt && <p className="text-[10px] font-semibold text-rose-600 mt-0.5">Còn công nợ</p>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          {(roomViewMode === "list" || roomViewMode === "timeline") && (
            <div className="overflow-x-auto rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
              <table className="w-full text-sm">
                <thead className="border-b border-[#E2E8F0] dark:border-slate-800 text-xs text-[#64748B]">
                  <tr>
                    <th className="text-left p-4">Phòng</th>
                    <th className="text-left p-4">Trạng thái</th>
                    <th className="text-right p-4">Giá thuê</th>
                    <th className="text-left p-4">{roomViewMode === "timeline" ? "Hợp đồng hiệu lực" : "Khách thuê"}</th>
                    <th className="text-right p-4">Chi tiết</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
                  {rooms.map((rm) => {
                    const ten = tenants.find((t) => t.id === rm.currentTenantId);
                    const ctr = contracts.find((c) => c.roomId === rm.id && ["ACTIVE", "EXPIRING_SOON", "SCHEDULED"].includes(c.status));
                    return (
                      <tr key={rm.id}>
                        <td className="p-4 font-mono font-bold">{rm.code} <span className="text-xs font-normal text-[#64748B]">· T{rm.floor}</span></td>
                        <td className={`p-4 text-xs font-semibold ${getStatusToneClass(rm.status)}`}>{getStatusLabelVi(rm.status)}</td>
                        <td className="p-4 text-right font-mono">{formatVND(rm.baseRent)}</td>
                        <td className="p-4 text-xs">
                          {roomViewMode === "timeline"
                            ? ctr ? `${ctr.code}: ${formatDateVN(ctr.startDate)} → ${formatDateVN(ctr.endDate)}` : "Trống"
                            : ten?.fullName || "—"}
                        </td>
                        <td className="p-4 text-right">
                          <button onClick={() => setSelectedRoomId(rm.id)} className="text-xs font-semibold text-[#007F64] hover:underline">Mở</button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Room Detail Drawer */}
          {selectedRoom && (
            <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={() => setSelectedRoomId(null)}>
              <div className="w-full max-w-md bg-white dark:bg-slate-900 h-full p-6 overflow-y-auto space-y-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-mono text-xl font-bold text-[#102A43] dark:text-white">Phòng {selectedRoom.code}</h3>
                    <p className="text-xs text-[#64748B]">Tầng {selectedRoom.floor} · {selectedRoom.area} m² · Tối đa {selectedRoom.maxOccupants} người</p>
                  </div>
                  <button onClick={() => setSelectedRoomId(null)} className="text-xs px-2.5 py-1 rounded-lg border">Đóng</button>
                </div>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-slate-800">
                    <p className="text-[#64748B]">Vận hành</p>
                    <p className="font-semibold mt-0.5">{getStatusLabelVi(selectedRoom.operationalStatus || "ACTIVE")}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-slate-800">
                    <p className="text-[#64748B]">Tình trạng ở</p>
                    <p className="font-semibold mt-0.5">{getStatusLabelVi(selectedRoom.occupancyState || selectedRoom.status)}</p>
                  </div>
                </div>
                <div className="space-y-2 text-xs">
                  <p className="font-semibold">Lịch sử thay đổi trạng thái</p>
                  {(selectedRoom.statusHistory || []).length === 0 ? (
                    <p className="text-[#64748B]">Chưa có thay đổi mới.</p>
                  ) : (
                    (selectedRoom.statusHistory || []).slice(0, 5).map((h) => (
                      <div key={h.id} className="p-2.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700">
                        <p className="font-medium">{h.previousValue} → {h.newValue}</p>
                        <p className="text-[#64748B]">{h.actor} · {formatRelativeTimeVi(h.timestamp)}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* CONTRACTS & MOVE-IN/OUT */}
      {section === "contracts" && (
        <div className="space-y-6">
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-3">
            <h2 className="text-base font-semibold text-[#102A43] dark:text-white">
              Tạo hợp đồng mới (Cọc mặc định chưa thu = 0 đ · Chuẩn khoảng [startDate, endDate))
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-6 gap-3 items-end">
              <label className="block">
                <span className="text-xs text-[#64748B] block mb-1">Phòng</span>
                <select value={ctrRoomId} onChange={(e) => setCtrRoomId(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm">
                  <option value="">Chọn phòng...</option>
                  {rooms.filter((r) => r.operationalStatus !== "MAINTENANCE" && r.operationalStatus !== "INACTIVE").map((r) => (
                    <option key={r.id} value={r.id}>{r.code} ({formatVND(r.baseRent, true)})</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-xs text-[#64748B] block mb-1">Tên khách thuê</span>
                <input value={ctrTenantName} onChange={(e) => setCtrTenantName(e.target.value)} placeholder="Nguyễn Văn A" className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
              </label>
              <label className="block">
                <span className="text-xs text-[#64748B] block mb-1">Ngày bắt đầu</span>
                <input type="date" value={ctrStart} onChange={(e) => setCtrStart(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
              </label>
              <label className="block">
                <span className="text-xs text-[#64748B] block mb-1">Ngày kết thúc</span>
                <input type="date" value={ctrEnd} onChange={(e) => setCtrEnd(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
              </label>
              <label className="block">
                <span className="text-xs text-[#64748B] block mb-1">Trạng thái khởi tạo</span>
                <select value={ctrMode} onChange={(e) => setCtrMode(e.target.value as "draft" | "confirmed")} className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm">
                  <option value="draft">Bản nháp (DRAFT)</option>
                  <option value="confirmed">Xác nhận (SCHEDULED/ACTIVE)</option>
                </select>
              </label>
              <button
                onClick={() => {
                  const rm = rooms.find((r) => r.id === ctrRoomId);
                  if (!rm || !ctrTenantName.trim()) return;
                  const newTen = addTenant({
                    organizationId: org.id,
                    fullName: ctrTenantName.trim(),
                    phoneMasked: "090• ••• 000",
                    email: "demo@nestra-demo.vn",
                    roomId: rm.id,
                    moveInDate: ctrStart,
                    vehiclesCount: 1,
                    occupantsCount: 1,
                    status: "active",
                  });
                  createContract({
                    organizationId: org.id,
                    roomId: rm.id,
                    tenantId: newTen.id,
                    monthlyRent: rm.baseRent,
                    depositAmount: rm.depositAmount,
                    startDate: ctrStart,
                    endDate: ctrEnd,
                    mode: ctrMode,
                  });
                  setCtrTenantName("");
                  setCtrRoomId("");
                }}
                className="py-2 px-4 rounded-xl bg-[#102A43] text-white text-sm font-semibold hover:bg-[#007F64]"
              >
                Tạo HĐ
              </button>
            </div>
          </div>

          {linkRequests.length > 0 && (
            <div className="p-5 rounded-2xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 space-y-3">
              <h3 className="text-sm font-semibold">Yêu cầu liên kết tài khoản người thuê ({linkRequests.length})</h3>
              {linkRequests.map((req) => (
                <div key={req.id} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span><strong>{req.tenantName}</strong> yêu cầu gắn HĐ <strong className="font-mono">{req.contractCode}</strong> (SĐT cuối: {req.phoneLast4})</span>
                  <div className="flex gap-2">
                    <button onClick={() => resolveTenantLinkRequest(req.id, "APPROVED")} className="px-3 py-1 rounded-lg bg-[#00A982] text-white font-semibold">Duyệt</button>
                    <button onClick={() => resolveTenantLinkRequest(req.id, "REJECTED")} className="px-3 py-1 rounded-lg border font-semibold">Từ chối</button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="overflow-x-auto rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            <table className="w-full text-sm">
              <thead className="border-b border-[#E2E8F0] dark:border-slate-800 text-xs text-[#64748B]">
                <tr>
                  <th className="text-left p-4">Mã HĐ</th>
                  <th className="text-left p-4">Phòng</th>
                  <th className="text-left p-4">Khách thuê</th>
                  <th className="text-right p-4">Tiền thuê</th>
                  <th className="text-left p-4">Hiệu lực</th>
                  <th className="text-left p-4">Trạng thái</th>
                  <th className="text-right p-4">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
                {contracts.map((c) => {
                  const rm = rooms.find((r) => r.id === c.roomId);
                  const ten = tenants.find((t) => t.id === c.tenantId);
                  return (
                    <tr key={c.id}>
                      <td className="p-4 font-mono font-semibold">{c.code}</td>
                      <td className="p-4 font-mono">{rm?.code || c.roomId}</td>
                      <td className="p-4">{ten?.fullName || "—"}</td>
                      <td className="p-4 text-right font-mono tabular-nums">{formatVND(c.monthlyRent)}</td>
                      <td className="p-4 text-xs tabular-nums">{formatDateVN(c.startDate)} → {formatDateVN(c.endDate)}</td>
                      <td className={`p-4 text-xs font-semibold ${getStatusToneClass(c.status)}`}>{getStatusLabelVi(c.status)}</td>
                      <td className="p-4 text-right space-x-2 whitespace-nowrap">
                        {c.status === "DRAFT" && (
                          <button onClick={() => updateContractStatus(c.id, "ACTIVE")} className="text-xs font-semibold text-[#007F64] hover:underline">Kích hoạt</button>
                        )}
                        {["SCHEDULED", "SIGNED", "DRAFT"].includes(c.status) && (
                          <button
                            onClick={() => performMoveIn({ contractId: c.id, occupantsCount: 1, vehiclesCount: 1, depositChecked: false, keysHandedOver: true })}
                            className="text-xs font-semibold text-[#102A43] dark:text-slate-200 hover:underline"
                          >
                            Nhận phòng
                          </button>
                        )}
                        {["ACTIVE", "EXPIRING_SOON"].includes(c.status) && (
                          <button
                            onClick={() => performMoveOut({ contractId: c.id, assetsChecked: true })}
                            className="text-xs font-semibold text-rose-600 hover:underline"
                          >
                            Trả phòng
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* DEPOSIT LEDGER */}
      {section === "deposits" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: "Tổng cọc yêu cầu", value: formatVND(depositSummary.required) },
              { label: "Tổng cọc đã nhận", value: formatVND(depositSummary.received) },
              { label: "Cọc còn thiếu", value: formatVND(depositSummary.outstanding), tone: "text-amber-600" },
              { label: "Cọc đang giữ (số dư)", value: formatVND(depositSummary.heldBalance), tone: "text-[#007F64]" },
            ].map((k) => (
              <div key={k.label} className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
                <p className="text-xs text-[#64748B]">{k.label}</p>
                <p className={`font-mono text-xl font-bold mt-1 tabular-nums ${k.tone || ""}`}>{k.value}</p>
              </div>
            ))}
          </div>

          <div className="overflow-x-auto rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            <table className="w-full text-sm">
              <thead className="border-b border-[#E2E8F0] dark:border-slate-800 text-xs text-[#64748B]">
                <tr>
                  <th className="text-left p-4">Phòng · Khách</th>
                  <th className="text-right p-4">Yêu cầu</th>
                  <th className="text-right p-4">Đã thu</th>
                  <th className="text-right p-4">Hoàn/Khấu trừ</th>
                  <th className="text-right p-4">Số dư giữ</th>
                  <th className="text-left p-4">Trạng thái</th>
                  <th className="text-right p-4">Giao dịch</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
                {deposits.map((d) => {
                  const rm = rooms.find((r) => r.id === d.roomId);
                  const ten = tenants.find((t) => t.id === d.tenantId);
                  const ledger = DepositService.computeLedger(d);
                  return (
                    <tr key={d.id}>
                      <td className="p-4"><span className="font-mono font-semibold">{rm?.code}</span> · {ten?.fullName}</td>
                      <td className="p-4 text-right font-mono">{formatVND(d.requiredAmount)}</td>
                      <td className="p-4 text-right font-mono text-[#007F64]">{formatVND(ledger.totalReceipts)}</td>
                      <td className="p-4 text-right font-mono text-[#64748B]">{formatVND(ledger.totalRefunds + ledger.totalDeductions)}</td>
                      <td className="p-4 text-right font-mono font-bold">{formatVND(ledger.currentBalance)}</td>
                      <td className={`p-4 text-xs font-semibold ${getStatusToneClass(ledger.derivedStatus)}`}>{getStatusLabelVi(ledger.derivedStatus)}</td>
                      <td className="p-4 text-right">
                        <button
                          onClick={() => {
                            setDepModalId(d.id);
                            setDepTxType(ledger.outstandingAmount > 0 ? "RECEIPT" : "REFUND");
                            setDepTxAmount(ledger.outstandingAmount > 0 ? ledger.outstandingAmount : ledger.currentBalance);
                            setDepTxReason("");
                            setTxModalError(null);
                          }}
                          className="text-xs font-semibold text-[#007F64] hover:underline"
                        >
                          Ghi nhận
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {depModalId && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
              <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-sm w-full p-6 border space-y-3">
                <h3 className="font-bold text-base">Giao dịch Sổ tiền cọc</h3>
                <select value={depTxType} onChange={(e) => setDepTxType(e.target.value as DepositTransactionType)} className="w-full px-3 py-2 rounded-xl border text-sm bg-white dark:bg-slate-800">
                  <option value="RECEIPT">Thu cọc (RECEIPT)</option>
                  <option value="REFUND">Hoàn cọc (REFUND)</option>
                  <option value="DEDUCTION">Khấu trừ (DEDUCTION)</option>
                </select>
                <input type="number" value={depTxAmount} onChange={(e) => setDepTxAmount(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border font-mono text-sm bg-white dark:bg-slate-800" />
                <input value={depTxReason} onChange={(e) => setDepTxReason(e.target.value)} placeholder="Lý do / chứng từ..." className="w-full px-3 py-2 rounded-xl border text-sm bg-white dark:bg-slate-800" />
                {txModalError && <p className="text-xs text-rose-600">{txModalError}</p>}
                <div className="flex justify-end gap-2 pt-2">
                  <button disabled={txPending} onClick={() => { setDepModalId(null); setTxModalError(null); }} className="px-4 py-2 rounded-xl border text-xs disabled:opacity-50">Hủy</button>
                  <button
                    disabled={txPending}
                    onClick={async () => {
                      if (txPending) return;
                      setTxPending(true);
                      setTxModalError(null);
                      try {
                        const res = await recordDepositTransaction(depModalId, { type: depTxType, amount: depTxAmount, reason: depTxReason || "Giao dịch cọc Demo" });
                        if (res.ok) {
                          setDepModalId(null);
                        } else {
                          setTxModalError(res.error || "Không thể ghi nhận giao dịch cọc.");
                        }
                      } finally {
                        setTxPending(false);
                      }
                    }}
                    className="px-4 py-2 rounded-xl bg-[#00A982] text-white text-xs font-semibold disabled:opacity-50"
                  >
                    {txPending ? "Đang lưu..." : "Xác nhận"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* PRICING & FEE RULES */}
      {section === "pricing" && (
        <div className="space-y-6">
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-3">
            <h2 className="text-base font-semibold">Cấu hình biểu phí (Pricing Engine — Ưu tiên: HĐ &gt; Phòng &gt; Loại &gt; Tòa nhà &gt; Tổ chức)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 items-end">
              <input value={prLabel} onChange={(e) => setPrLabel(e.target.value)} placeholder="Tên phí (vd: Phí vệ sinh)" className="px-3 py-2 rounded-xl border text-sm bg-white dark:bg-slate-800" />
              <select value={prFeeType} onChange={(e) => setPrFeeType(e.target.value as FeeType)} className="px-3 py-2 rounded-xl border text-sm bg-white dark:bg-slate-800">
                <option value="cleaning">Vệ sinh</option>
                <option value="management">Quản lý</option>
                <option value="trash">Rác</option>
                <option value="elevator">Thang máy</option>
                <option value="motorbike_parking">Gửi xe máy</option>
                <option value="car_parking">Gửi ô tô</option>
                <option value="ev_charging">Sạc xe điện</option>
                <option value="pet">Thú cưng</option>
                <option value="other">Phí khác</option>
              </select>
              <select value={prMethod} onChange={(e) => setPrMethod(e.target.value as FeeCalculationMethod)} className="px-3 py-2 rounded-xl border text-sm bg-white dark:bg-slate-800">
                <option value="FIXED_PER_ROOM">Cố định / phòng</option>
                <option value="FIXED_PER_PERSON">Theo đầu người</option>
                <option value="FIXED_PER_VEHICLE">Theo số xe</option>
                <option value="METER_BASED">Theo chỉ số</option>
                <option value="INCLUDED">Đã gồm trong giá</option>
                <option value="FREE">Miễn phí</option>
              </select>
              <input type="number" value={prAmount} onChange={(e) => setPrAmount(Number(e.target.value))} className="px-3 py-2 rounded-xl border font-mono text-sm bg-white dark:bg-slate-800" />
              <button
                onClick={() => {
                  if (!prLabel.trim()) return;
                  upsertPricingRule({
                    organizationId: org.id,
                    feeType: prFeeType,
                    label: prLabel.trim(),
                    calculationMethod: prMethod,
                    unit: prMethod === "FIXED_PER_PERSON" ? "người" : prMethod === "FIXED_PER_VEHICLE" ? "xe" : "phòng",
                    unitPrice: prMethod === "FREE" || prMethod === "INCLUDED" ? 0 : prAmount,
                    effectiveFrom: new Date().toISOString().slice(0, 10),
                    billingFrequency: "monthly",
                    prorationPolicy: "none",
                    includedInRent: prMethod === "INCLUDED",
                    status: "ACTIVE",
                  });
                  setPrLabel("");
                }}
                className="py-2 px-4 rounded-xl bg-[#102A43] text-white text-sm font-semibold"
              >
                Thêm quy tắc
              </button>
            </div>
            {buildings.length > 1 && (
              <button
                onClick={() => copyPricingRulesToBuilding(org.id, undefined, buildings[1].id)}
                className="text-xs font-semibold text-[#007F64] hover:underline"
              >
                Sao chép bảng phí tổ chức sang tòa nhà: {buildings[1].name}
              </button>
            )}
          </div>

          <div className="overflow-x-auto rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            <table className="w-full text-sm">
              <thead className="border-b border-[#E2E8F0] dark:border-slate-800 text-xs text-[#64748B]">
                <tr>
                  <th className="text-left p-4">Tên khoản phí</th>
                  <th className="text-left p-4">Phương pháp</th>
                  <th className="text-right p-4">Đơn giá</th>
                  <th className="text-left p-4">Phạm vi</th>
                  <th className="text-right p-4">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
                {pricingRules.map((pr) => (
                  <tr key={pr.id}>
                    <td className="p-4 font-semibold">{pr.label} <span className="text-xs text-[#64748B]">v{pr.version}</span></td>
                    <td className="p-4 text-xs font-mono">{pr.calculationMethod}</td>
                    <td className="p-4 text-right font-mono">{pr.unitPrice === null ? "Chưa rõ" : formatVND(pr.unitPrice)}</td>
                    <td className="p-4 text-xs text-[#64748B]">{pr.buildingId ? `Tòa nhà ${pr.buildingId}` : "Toàn tổ chức"}</td>
                    <td className="p-4 text-right">
                      <button
                        onClick={() => togglePricingRuleStatus(pr.id)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${pr.status === "ACTIVE" ? "bg-[#E5F8F2] text-[#007F64]" : "bg-slate-100 text-slate-600"}`}
                      >
                        {pr.status === "ACTIVE" ? "Đang áp dụng" : "Tạm ngưng"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* UTILITIES & INVOICES */}
      {section === "invoices" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold">Ghi chỉ số công tơ (chống trùng kỳ & số âm)</h2>
                <button onClick={exportReadings} className="inline-flex items-center gap-1 text-xs font-semibold text-[#007F64] hover:underline">
                  <Download className="w-3.5 h-3.5" /> Xuất CSV
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 items-end">
                <select value={mtrRoomId || rooms[0]?.id || ""} onChange={(e) => setMtrRoomId(e.target.value)} className="px-2 py-2 rounded-xl border text-xs bg-white dark:bg-slate-800">
                  {rooms.map((r) => <option key={r.id} value={r.id}>{r.code}</option>)}
                </select>
                <select value={mtrType} onChange={(e) => { const t = e.target.value as "electricity" | "water"; setMtrType(t); setMtrPrice(t === "electricity" ? 3800 : 25000); }} className="px-2 py-2 rounded-xl border text-xs bg-white dark:bg-slate-800">
                  <option value="electricity">Điện (kWh)</option>
                  <option value="water">Nước (m³)</option>
                </select>
                <input type="number" value={mtrPrev} onChange={(e) => setMtrPrev(Number(e.target.value))} placeholder="Cũ" className="px-2 py-2 rounded-xl border text-xs font-mono bg-white dark:bg-slate-800" />
                <input type="number" value={mtrCurr} onChange={(e) => setMtrCurr(Number(e.target.value))} placeholder="Mới" className="px-2 py-2 rounded-xl border text-xs font-mono bg-white dark:bg-slate-800" />
                <button
                  onClick={() => recordMeterReading({ roomId: mtrRoomId || rooms[0]?.id || "", type: mtrType, previousReading: mtrPrev, currentReading: mtrCurr, unitPrice: mtrPrice, period: mtrPeriod, meterReplaced: mtrReplaced, replacementReason: mtrReplaced ? "Thay công tơ mới" : undefined })}
                  className="py-2 px-3 rounded-xl bg-[#102A43] text-white text-xs font-semibold hover:bg-[#007F64]"
                >
                  Lưu chỉ số
                </button>
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-[#64748B]">
                <input type="checkbox" checked={mtrReplaced} onChange={(e) => setMtrReplaced(e.target.checked)} />
                Đánh dấu đã thay công tơ (cho phép chỉ số mới thấp hơn cũ)
              </label>
            </div>

            <div className="lg:col-span-5 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-3">
              <h2 className="text-sm font-semibold">Lập & phục hồi hóa đơn (Billing Engine V1.2)</h2>
              <div className="flex flex-wrap gap-2">
                <input type="month" value={mtrPeriod} onChange={(e) => setMtrPeriod(e.target.value)} className="flex-1 min-w-[130px] px-3 py-2 rounded-xl border text-xs font-mono bg-white dark:bg-slate-800" />
                <button onClick={() => generateMonthlyInvoices(org.id, mtrPeriod)} className="px-4 py-2 rounded-xl bg-[#00A982] text-white text-xs font-semibold whitespace-nowrap">
                  Lập / Cập nhật {mtrPeriod}
                </button>
                <button onClick={() => recalculatePendingBatch(org.id, mtrPeriod)} className="px-3.5 py-2 rounded-xl border border-[#00A982] text-[#007F64] text-xs font-semibold whitespace-nowrap">
                  Tính lại chờ dữ liệu
                </button>
              </div>
              {(() => {
                const st = BillingService.getInvoiceStatusStats(invoices);
                return (
                  <p className="text-[11px] text-[#64748B]">
                    Chờ dữ liệu: <strong>{st.pendingData}</strong> · Sẵn sàng phát hành: <strong>{st.readyToIssue}</strong> · Đã phát hành: <strong>{st.issued}</strong> · Đã thu đủ: <strong>{st.paid}</strong>
                  </p>
                );
              })()}
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            <table className="w-full text-sm">
              <thead className="border-b border-[#E2E8F0] dark:border-slate-800 text-xs text-[#64748B]">
                <tr>
                  <th className="text-left p-4">Mã phiếu</th>
                  <th className="text-left p-4">Phòng · Kỳ</th>
                  <th className="text-right p-4">Tổng phải thu</th>
                  <th className="text-right p-4">Đã thu</th>
                  <th className="text-right p-4">Còn nợ</th>
                  <th className="text-left p-4">Trạng thái</th>
                  <th className="text-right p-4">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
                {invoices.map((inv) => {
                  const rm = rooms.find((r) => r.id === inv.roomId);
                  const remain = Math.max(0, inv.totalAmount - inv.paidAmount);
                  return (
                    <tr key={inv.id}>
                      <td className="p-4 font-mono font-semibold">{inv.code}</td>
                      <td className="p-4 font-mono text-xs">{rm?.code} · {inv.period}</td>
                      <td className="p-4 text-right font-mono tabular-nums">{formatVND(inv.totalAmount)}</td>
                      <td className="p-4 text-right font-mono tabular-nums text-[#007F64]">{formatVND(inv.paidAmount)}</td>
                      <td className="p-4 text-right font-mono tabular-nums font-semibold">{formatVND(remain)}</td>
                      <td className={`p-4 text-xs font-semibold ${getStatusToneClass(inv.status)}`}>{getStatusLabelVi(inv.status)}</td>
                      <td className="p-4 text-right space-x-2 whitespace-nowrap">
                        {["PENDING_DATA", "DRAFT"].includes(inv.status) && (
                          <>
                            <button onClick={() => recalculateInvoice(inv.id)} className="text-xs font-semibold text-sky-600 hover:underline">Tính lại</button>
                            <button onClick={() => issueInvoice(inv.id)} className="text-xs font-semibold text-[#007F64] hover:underline">Phát hành</button>
                          </>
                        )}
                        {remain > 0 && !["CANCELLED", "DRAFT", "PENDING_DATA"].includes(inv.status) && (
                          <button onClick={() => { setPayInvoiceId(inv.id); setPayAmount(remain); setPayRequestId(`pay-${inv.id}-${Date.now()}`); setTxModalError(null); }} className="text-xs font-semibold text-[#007F64] hover:underline">Thu tiền</button>
                        )}
                        {inv.paidAmount === 0 && inv.status !== "CANCELLED" && (
                          <button onClick={() => cancelInvoice(inv.id, "Hủy điều chỉnh từ cổng Chủ nhà")} className="text-xs text-rose-600 hover:underline">Hủy</button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {payments.length > 0 && (
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-2">
              <h3 className="text-sm font-semibold">Sổ giao dịch thanh toán gần đây</h3>
              <div className="divide-y divide-[#F1F5F9] dark:divide-slate-800 text-xs">
                {payments.slice(0, 8).map((p) => (
                  <div key={p.id} className="py-2 flex items-center justify-between gap-2">
                    <span><strong className="font-mono">{p.reference}</strong> · {formatDateVN(p.paidAt)} · {p.method}</span>
                    <div className="flex items-center gap-3">
                      <span className={`font-mono font-semibold ${p.status === "REVERSED" ? "line-through text-[#64748B]" : "text-[#007F64]"}`}>{formatVND(p.amount)}</span>
                      {p.status !== "REVERSED" && (
                        <button onClick={() => reversePayment(p.id, "Đảo giao dịch do nhập sai")} className="text-rose-600 hover:underline">Đảo GD</button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {payInvoiceId && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
              <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-sm w-full p-6 border space-y-4">
                <h3 className="font-bold text-base">Ghi nhận thanh toán (Demo)</h3>
                <input type="number" value={payAmount} onChange={(e) => setPayAmount(Number(e.target.value))} className="w-full px-3 py-2.5 rounded-xl border font-mono text-sm bg-white dark:bg-slate-800" />
                {txModalError && <p className="text-xs text-rose-600">{txModalError}</p>}
                <div className="flex justify-end gap-2">
                  <button disabled={txPending} onClick={() => { setPayInvoiceId(null); setTxModalError(null); }} className="px-4 py-2 rounded-xl border text-xs disabled:opacity-50">Hủy</button>
                  <button
                    disabled={txPending}
                    onClick={async () => {
                      if (txPending) return;
                      setTxPending(true);
                      setTxModalError(null);
                      try {
                        const res = await recordInvoicePayment(payInvoiceId, payAmount, "bank_transfer", {
                          requestId: payRequestId || undefined,
                        });
                        if (res.ok) {
                          setPayInvoiceId(null);
                          setPayRequestId("");
                        } else {
                          setTxModalError(res.error || "Không thể ghi nhận thanh toán.");
                        }
                      } finally {
                        setTxPending(false);
                      }
                    }}
                    className="px-4 py-2 rounded-xl bg-[#00A982] text-white text-xs font-semibold disabled:opacity-50"
                  >
                    {txPending ? "Đang lưu..." : "Xác nhận thu"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* BOOKINGS & CRM */}
      {section === "bookings" && (
        <div className="space-y-6">
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            <h2 className="text-base font-semibold mb-4">Lịch xem phòng ({bookings.length})</h2>
            <div className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
              {bookings.map((bk) => (
                <div key={bk.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
                  <div>
                    <p className="font-semibold">{bk.visitorName} · {bk.visitorPhone}</p>
                    <p className="text-xs text-[#64748B]">{formatDateVN(bk.date)} lúc {bk.timeSlot} · {bk.mode === "online" ? "Xem online" : "Trực tiếp"}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`text-xs font-semibold ${getStatusToneClass(bk.status)}`}>{getStatusLabelVi(bk.status)}</span>
                    {bk.status === "PENDING" && (
                      <>
                        <button onClick={() => updateBookingStatus(bk.id, "CONFIRMED")} className="px-3 py-1 rounded-lg bg-[#E5F8F2] text-[#007F64] text-xs font-semibold">Xác nhận</button>
                        <button onClick={() => updateBookingStatus(bk.id, "DECLINED")} className="px-3 py-1 rounded-lg border text-xs">Từ chối</button>
                      </>
                    )}
                    {bk.status === "CONFIRMED" && (
                      <button onClick={() => updateBookingStatus(bk.id, "COMPLETED")} className="px-3 py-1 rounded-lg bg-[#102A43] text-white text-xs font-semibold">Hoàn tất</button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-semibold flex items-center gap-2">
                <Users className="w-4 h-4 text-[#00A982]" /> Khách hàng tiềm năng (CRM)
              </h2>
              <div className="flex gap-2">
                <input value={leadName} onChange={(e) => setLeadName(e.target.value)} placeholder="Tên khách..." className="px-3 py-1.5 rounded-lg border text-xs bg-white dark:bg-slate-800" />
                <input value={leadArea} onChange={(e) => setLeadArea(e.target.value)} placeholder="Khu vực" className="px-3 py-1.5 rounded-lg border text-xs w-28 bg-white dark:bg-slate-800" />
                <button
                  onClick={() => {
                    if (!leadName.trim()) return;
                    addLead({ organizationId: org.id, fullName: leadName.trim(), contact: "090• ••• 999", source: "Direct Call", budgetMax: 5000000, preferredArea: leadArea, stage: "NEW", assignedStaff: currentAccount.name, note: "Tạo nhanh từ CRM" });
                    setLeadName("");
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#102A43] text-white text-xs font-semibold"
                >
                  Thêm Lead
                </button>
              </div>
            </div>
            <div className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
              {leads.map((ld) => (
                <div key={ld.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm">
                  <div>
                    <p className="font-semibold">{ld.fullName} · <span className="font-normal text-[#64748B] text-xs">{ld.source} · {ld.preferredArea}</span></p>
                    <p className="text-xs text-[#64748B]">Ngân sách ≤ {formatVND(ld.budgetMax, true)} · {ld.note}</p>
                  </div>
                  <select value={ld.stage} onChange={(e) => updateLeadStage(ld.id, e.target.value as typeof ld.stage)} className="px-2.5 py-1.5 rounded-lg border text-xs bg-white dark:bg-slate-800">
                    <option value="NEW">Mới</option>
                    <option value="CONTACTED">Đã liên hệ</option>
                    <option value="QUALIFIED">Đủ điều kiện</option>
                    <option value="VIEWING_BOOKED">Đã đặt xem</option>
                    <option value="NEGOTIATING">Thương lượng</option>
                    <option value="WON">Thành công</option>
                    <option value="LOST">Hủy</option>
                  </select>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MAINTENANCE */}
      {section === "maintenance" && (
        <div className="space-y-6">
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 flex flex-wrap gap-2.5">
            <select value={ticketRoomId || rooms[0]?.id || ""} onChange={(e) => setTicketRoomId(e.target.value)} className="px-3 py-2 rounded-xl border text-sm bg-white dark:bg-slate-800">
              {rooms.map((r) => <option key={r.id} value={r.id}>{r.code}</option>)}
            </select>
            <input value={ticketTitle} onChange={(e) => setTicketTitle(e.target.value)} placeholder="Nội dung sự cố..." className="flex-1 min-w-[200px] px-3 py-2 rounded-xl border text-sm bg-white dark:bg-slate-800" />
            <button
              onClick={() => {
                if (!ticketTitle.trim()) return;
                createMaintenanceTicket({
                  organizationId: org.id,
                  roomId: ticketRoomId || rooms[0]?.id || "",
                  reporterName: currentAccount.name,
                  category: "Khác",
                  priority: "medium",
                  title: ticketTitle.trim(),
                  description: ticketTitle.trim(),
                  assignedTo: "KTV Tuấn Anh",
                  estimatedCost: 200000,
                });
                setTicketTitle("");
              }}
              className="px-4 py-2 rounded-xl bg-[#102A43] text-white text-sm font-semibold"
            >
              Tạo phiếu bảo trì
            </button>
          </div>
          <div className="divide-y divide-[#E2E8F0] dark:divide-slate-800 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800">
            {tickets.map((tk) => (
              <div key={tk.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
                <div>
                  <p className="font-semibold"><span className="font-mono text-xs text-[#64748B] mr-2">{tk.code}</span>{tk.title}</p>
                  <p className="text-xs text-[#64748B] mt-0.5">{tk.category} · {tk.assignedTo} · Dự kiến {formatVND(tk.estimatedCost)} · Thực tế {formatVND(tk.actualCost)}</p>
                </div>
                <select value={tk.status} onChange={(e) => updateMaintenanceStatus(tk.id, e.target.value as typeof tk.status)} className="px-3 py-1.5 rounded-lg border text-xs bg-white dark:bg-slate-800">
                  <option value="OPEN">Mới mở</option>
                  <option value="ASSIGNED">Đã phân công</option>
                  <option value="IN_PROGRESS">Đang xử lý</option>
                  <option value="RESOLVED">Đã xử lý</option>
                  <option value="CLOSED">Đã đóng</option>
                </select>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* HOST AI */}
      {section === "ai" && (
        <div className="max-w-3xl space-y-5">
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-4">
            <h2 className="text-lg font-bold text-[#102A43] dark:text-white">Trợ lý NESTRA AI cho Chủ nhà</h2>
            <p className="text-xs text-[#64748B]">Chỉ diễn giải từ số liệu thật đang tính trong danh mục của {org.name}.</p>
            <textarea rows={3} value={aiPrompt} onChange={(e) => setAiPrompt(e.target.value)} className="w-full p-3.5 rounded-xl border bg-[#F5F7FA] dark:bg-slate-800 text-sm" />
            <div className="flex flex-wrap gap-2">
              <button onClick={() => askHostAI("qa")} disabled={aiLoading} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#102A43] text-white text-sm font-semibold">
                <Send className="w-4 h-4" /> Phân tích số liệu
              </button>
              <button onClick={() => askHostAI("listing_copy")} disabled={aiLoading} className="px-4 py-2 rounded-xl border border-[#00A982] text-[#007F64] text-sm font-semibold">
                Gợi ý nội dung tin đăng
              </button>
            </div>
            {aiReply && (
              <div className="p-4 rounded-xl bg-[#F5F7FA] dark:bg-slate-800 text-sm whitespace-pre-line leading-relaxed border">
                {aiReply}
              </div>
            )}
          </div>
        </div>
      )}

      {/* V1.2 Lazy-loaded Modular Host Features */}
      <Suspense fallback={<PortalSkeleton />}>
        {cleanRoute === "smart-building" && <SmartBuildingPage />}
        {cleanRoute === "properties" && <PropertiesPage />}
        {cleanRoute === "floors" && <FloorsPage />}
        {cleanRoute === "room-types" && <RoomTypesPage />}
        {cleanRoute === "beds" && <BedsPage />}
        {cleanRoute === "bulk" && <BulkRoomsPage />}
        {cleanRoute === "occupancy" && <OccupancyTimelinePage />}
        {cleanRoute === "room-transfer" && <RoomTransferPage />}
        {cleanRoute === "renewals" && <RenewalsPage />}
        {cleanRoute === "handovers" && <HandoversPage />}
        {cleanRoute === "rent-adjustments" && <RentAdjustmentsPage />}
        {cleanRoute === "utilities/quick-entry" && <UtilityQuickEntryPage />}
        {cleanRoute === "cashbook" && <CashbookPage />}
        {cleanRoute === "expenses" && <ExpensesPage />}
        {cleanRoute === "debt-collection" && <DebtCollectionPage />}
        {cleanRoute === "maintenance/calendar" && <MaintenanceCalendarPage />}
        {cleanRoute === "assets" && <AssetsPage />}
        {cleanRoute === "staff" && <StaffPage />}
        {cleanRoute === "qr" && <QRManagementPage />}
        {(cleanRoute === "import" || cleanRoute === "export") && <ImportExportPage />}
        {cleanRoute === "documents" && <DocumentsCenterPage />}
        {cleanRoute === "rental-business" && <RentalBusinessHubPage />}
        {cleanRoute === "brokers-commissions" && <BrokerCommissionHubPage />}
        {(cleanRoute === "accounts-payable" || cleanRoute === "cashflow") && <FinancialEngineHubPage />}
        {cleanRoute === "reconciliation" && <ReconciliationCenterPage />}
        {cleanRoute === "data-integrity" && <DataIntegrityCenterPage />}
        {cleanRoute === "room-360" && <Room360WorkspacePage />}
        {cleanRoute === "executive" && <ExecutiveCommandCenterPage />}
        {cleanRoute === "integrations" && <EcosystemIntegrationHubPage />}
        {cleanRoute === "connect" && <NestraConnectPage />}
        {cleanRoute === "revenue" && <RevenueManagementPage />}
        {cleanRoute === "automation" && <AutomationStudioPage />}
        {cleanRoute === "ai-intelligence" && <AIIntelligencePage />}
        {cleanRoute === "foundation" && <FutureFoundationHubPage />}
        {/* V2.0 Mega Release Modular Features */}
        {cleanRoute === "owner-settlements" && <OwnerSettlementsPage />}
        {cleanRoute === "profitability" && <ProfitabilityPage />}
        {cleanRoute === "cash-flow" && <CashFlowPages mode="forecast" />}
        {cleanRoute === "financial-calendar" && <CashFlowPages mode="calendar" />}
        {cleanRoute === "copilot" && <CopilotAndAlertsPage />}
        {cleanRoute === "reports" && <SmartReportCenterPage />}
        {cleanRoute === "subscription" && <SaaSBillingPages tab="subscription" />}
        {cleanRoute === "billing" && <SaaSBillingPages tab="billing" />}
        {cleanRoute === "usage" && <SaaSBillingPages tab="usage" />}
        {cleanRoute === "upgrade" && <SaaSBillingPages tab="upgrade" />}
        {cleanRoute === "enterprise" && <EnterpriseHubPage />}
        {cleanRoute === "enterprise-ops" && <EnterpriseOpsHubPage />}
        {cleanRoute === "mini-mart" && <MiniMartHubPage />}
        {cleanRoute === "smart-access" && <SmartAccessHubPage />}
        {cleanRoute === "backup" && <BackupAndMasterDemoPage />}
      </Suspense>
    </PortalLayout>
  );
}
