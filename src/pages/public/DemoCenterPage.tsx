import { useNavigate } from "react-router-dom";
import { ShieldAlert, Sparkles, UserCheck } from "lucide-react";
import { PublicLayout } from "@/src/components/layout/PublicLayout";
import { useApp } from "@/src/contexts/AppContext";
import { DEMO_ACCOUNTS } from "@/src/data/seed/generateSeed";

const ENABLE_DEMO_MODE = (import.meta.env.VITE_ENABLE_DEMO_MODE ?? "true") !== "false";

const ROLE_CARDS = [
  { id: "acc-tenant", roleLabel: "1. Người tìm trọ / Khách thuê", email: "tenant@nestra-demo.vn", target: "/tenant/dashboard", desc: "Xem hóa đơn, cửa hàng Mini Mart, hợp đồng, đặt lịch xem & phản ánh bảo trì." },
  { id: "acc-host", roleLabel: "2. Chủ trọ / Nhà vận hành (Host)", email: "host@nestra-demo.vn", target: "/host/dashboard", desc: "Quản trị toàn bộ tòa nhà, phòng, P&L thực tế, Mini Mart, Smart Access & Enterprise OS." },
  { id: "acc-owner", roleLabel: "3. Chủ sở hữu BĐS (Owner)", email: "owner@nestra-demo.vn", target: "/owner/dashboard", desc: "Theo dõi riêng tài sản sở hữu, đối soát chủ nhà và lịch sử chi trả nguyên tử." },
  { id: "acc-manager", roleLabel: "4. Quản lý tòa nhà (Property Manager)", email: "manager@nestra-demo.vn", target: "/host/smart-building", desc: "Sơ đồ tòa nhà, ghi điện nước, bàn giao phòng, bảo trì & kiểm soát thiết bị." },
  { id: "acc-accountant", roleLabel: "5. Kế toán (Accountant)", email: "accountant@nestra-demo.vn", target: "/host/profitability", desc: "Kiểm tra P&L thực tế, chi trả chủ nhà, khóa sổ cuối tháng, chuyển quỹ nội bộ." },
  { id: "acc-broker", roleLabel: "6. Môi giới / CTV (Broker)", email: "broker@nestra-demo.vn", target: "/broker/dashboard", desc: "Đăng ký lead bảo hộ, mô phỏng hoa hồng và theo dõi deal thuê thành công." },
  { id: "acc-partner", roleLabel: "7. NCC Dịch vụ A — Saigon Move", email: "partner@nestra-demo.vn", target: "/provider/dashboard", desc: "Cô lập dữ liệu chỉ thấy đơn thuộc prv-1 / org-2." },
  { id: "acc-provider-2", roleLabel: "8. NCC Dịch vụ B — An Tâm HomeCare", email: "homecare@nestra-demo.vn", target: "/provider/dashboard", desc: "Cô lập dữ liệu chỉ thấy đơn thuộc prv-2 / org-1." },
  { id: "acc-maintenance", roleLabel: "9. Kỹ thuật / Bảo trì", email: "maintenance@nestra-demo.vn", target: "/host/maintenance/calendar", desc: "Lịch bảo trì, ticket sự cố phòng, bàn giao thiết bị & khóa thông minh mô phỏng." },
  { id: "acc-admin", roleLabel: "10. Super Admin", email: "admin@nestra-demo.vn", target: "/admin/dashboard", desc: "Quản trị toàn nền tảng, kiểm duyệt, xác minh tin & chọn xem nhà cung cấp cụ thể." },
];

export function DemoCenterPage() {
  const { state, switchAccount, notify } = useApp();
  const navigate = useNavigate();
  const demoAllowed = ENABLE_DEMO_MODE && state.featureFlags.ENABLE_DEMO_MODE;

  const handleEnterRole = (accId: string, fallbackPath: string) => {
    if (!demoAllowed) {
      notify("Chế độ chuyển vai trò demo đã bị vô hiệu hóa trong môi trường Production.", "warning");
      return;
    }
    const found = DEMO_ACCOUNTS.find((a) => a.id === accId);
    if (!found) {
      notify("Tài khoản demo chưa được kích hoạt — vui lòng nạp lại dữ liệu demo.", "warning");
      return;
    }
    switchAccount(found.id);
    navigate(found.defaultPath || fallbackPath);
  };

  return (
    <PublicLayout>
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex items-start gap-3 text-xs text-amber-900 dark:text-amber-200">
          <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5 text-amber-600" />
          <div>
            <p className="font-bold text-sm">TRUNG TÂM TRẢI NGHIỆM — FUNCTIONAL DEMO (IndexedDB Local)</p>
            <p className="mt-1">
              Mọi tài khoản dưới đây dùng dữ liệu mô phỏng nội bộ để kiểm thử nghiệp vụ xuyên suốt giữa 10 vai trò. Không kết nối thanh toán thật, thiết bị khóa thật hay camera thật.
              {!ENABLE_DEMO_MODE && " Chuyển vai trò đang bị khóa do ENABLE_DEMO_MODE=false."}
            </p>
          </div>
        </div>

        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-[#102A43] dark:text-white flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#00A982]" />
            NESTRA Pro — Demo Experience Center
          </h1>
          <p className="text-sm text-[#64748B]">
            Chọn vai trò bên dưới để chuyển ngay sang cổng nghiệp vụ tương ứng với phạm vi dữ liệu cô lập theo tài khoản.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {ROLE_CARDS.map((card) => {
            const exists = DEMO_ACCOUNTS.some((a) => a.id === card.id);
            return (
              <div
                key={card.id}
                className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 flex flex-col justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <p className="font-bold text-sm text-[#102A43] dark:text-white">{card.roleLabel}</p>
                  <p className="font-mono text-[11px] text-[#007F64]">{card.email}</p>
                  <p className="text-xs text-[#64748B] leading-relaxed">{card.desc}</p>
                </div>
                <button
                  type="button"
                  disabled={!demoAllowed || !exists}
                  onClick={() => handleEnterRole(card.id, card.target)}
                  className="inline-flex items-center justify-center gap-1.5 w-full py-2.5 rounded-xl bg-[#102A43] hover:bg-[#00A982] disabled:opacity-40 text-white text-xs font-semibold transition-colors"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  {exists ? "Chuyển sang vai trò này" : "Chưa có tài khoản trong DB"}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </PublicLayout>
  );
}
