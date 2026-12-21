import { useEffect, useMemo, useRef } from "react";
import { Link, useParams } from "react-router-dom";
import { AlertTriangle, ArrowRight, CheckCircle2, Lock, QrCode, ShieldAlert } from "lucide-react";
import { PublicLayout } from "@/src/components/layout/PublicLayout";
import { useApp } from "@/src/contexts/AppContext";
import { QR_TYPE_LABELS_VI, QRService } from "@/src/services/QRService";
import { formatVND } from "@/src/utils/format";
import type { QRCodeType } from "@/src/types/domain";

const QR_TYPE_LABELS_EN: Record<QRCodeType, string> = {
  BUILDING: "Building QR",
  ROOM: "Room QR (Public)",
  TENANT_INVITE: "Tenant Invite QR",
  CONTRACT: "Contract QR (Private)",
  INVOICE: "Invoice QR (Private)",
  METER: "Utility Meter QR",
  ASSET: "Asset QR",
  MAINTENANCE: "Maintenance Request QR",
  BOOKING: "Viewing Booking QR",
  HANDOVER: "Handover Record QR",
  BROKER_REFERRAL: "Broker Referral QR",
  PRODUCT: "Product / NESTRA Mart QR",
};

export function QRResolverPage() {
  const { token = "" } = useParams<{ token: string }>();
  const { state, currentAccount, recordQRScanEvent, switchAccount, language } = useApp();
  const isEn = language === "en";
  const loggedRef = useRef<string>("");

  const result = useMemo(
    () => QRService.resolveToken(token, state, currentAccount),
    [token, state, currentAccount]
  );

  useEffect(() => {
    const key = `${token}:${result.outcome}:${currentAccount.id}`;
    if (token && loggedRef.current !== key) {
      loggedRef.current = key;
      recordQRScanEvent(QRService.recordScan(result, `/qr/${token}`, currentAccount.id));
    }
  }, [token, result, currentAccount.id, recordQRScanEvent]);

  const typeLabel = result.record
    ? isEn
      ? QR_TYPE_LABELS_EN[result.record.type]
      : QR_TYPE_LABELS_VI[result.record.type]
    : "";

  return (
    <PublicLayout>
      <div className="max-w-xl mx-auto px-4 py-16 space-y-6">
        <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-[#E5F8F2] dark:bg-emerald-950/50 text-[#007F64] flex items-center justify-center shrink-0">
              <QrCode className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#007F64]">
                {isEn ? "NESTRA QR Resolver" : "Bộ giải mã QR NESTRA"}
              </p>
              <h1 className="text-xl font-bold text-[#102A43] dark:text-white">
                {isEn ? "QR Token Verification" : "Xác thực mã QR điều hướng"}
              </h1>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-slate-800 font-mono text-xs text-[#64748B] break-all">
            {isEn ? "Token:" : "Mã xác thực:"} {token || "—"}
          </div>

          {result.ok && result.record && result.targetSummary ? (
            <div className="space-y-4">
              <div className="flex items-start gap-3 p-4 rounded-2xl bg-[#E5F8F2]/70 dark:bg-emerald-950/30 border border-[#00A982]/20">
                <CheckCircle2 className="w-5 h-5 text-[#007F64] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-[#007F64]">
                    {typeLabel} ·{" "}
                    {result.record.isPublic
                      ? isEn ? "Public" : "Công khai"
                      : isEn ? "Private (Authenticated)" : "Riêng tư (Đã xác thực)"}
                  </p>
                  <p className="text-base font-bold text-[#102A43] dark:text-white">
                    {result.targetSummary.title}
                  </p>
                  <p className="text-sm text-[#64748B]">
                    {isEn ? typeLabel : result.targetSummary.subtitle}
                  </p>
                  {typeof result.targetSummary.amount === "number" && (
                    <p className="font-mono text-sm font-bold text-[#007F64] tabular-nums">
                      {formatVND(result.targetSummary.amount, false, language)}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <Link
                  to={result.targetPath || "/"}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#102A43] hover:bg-[#1a3d5f] text-white text-sm font-semibold transition-colors"
                >
                  {isEn ? "Open target page" : "Mở trang đích"}
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/tim-kiem"
                  className="px-5 py-2.5 rounded-xl border border-[#CBD5E1] dark:border-slate-700 text-sm font-semibold text-[#102A43] dark:text-white"
                >
                  {isEn ? "Browse rooms" : "Xem kho phòng"}
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-start gap-3 p-4 rounded-2xl bg-[#FFF1EE] dark:bg-rose-950/30 border border-[#FF6846]/30">
                {result.outcome === "DENIED_AUTH" ? (
                  <Lock className="w-5 h-5 text-[#FF6846] shrink-0 mt-0.5" />
                ) : result.outcome === "DENIED_REVOKED" || result.outcome === "DENIED_EXPIRED" ? (
                  <ShieldAlert className="w-5 h-5 text-[#FF6846] shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-5 h-5 text-[#FF6846] shrink-0 mt-0.5" />
                )}
                <div className="space-y-1">
                  <p className="text-sm font-bold text-[#102A43] dark:text-white">
                    {result.outcome === "DENIED_AUTH"
                      ? isEn ? "Access permission required" : "Yêu cầu quyền truy cập"
                      : result.outcome === "DENIED_REVOKED"
                        ? isEn ? "QR code revoked" : "Mã QR đã bị thu hồi"
                        : result.outcome === "DENIED_EXPIRED"
                          ? isEn ? "QR code expired" : "Mã QR đã hết hạn"
                          : isEn ? "QR code not found" : "Không tìm thấy mã QR"}
                  </p>
                  <p className="text-sm text-[#64748B]">
                    {result.outcome === "DENIED_AUTH"
                      ? isEn
                        ? "This QR record is private. Please switch to an authorized account to view it."
                        : result.error
                      : result.outcome === "DENIED_REVOKED"
                        ? isEn ? "This QR token has been revoked by its administrator." : result.error
                        : result.outcome === "DENIED_EXPIRED"
                          ? isEn ? "This QR token is past its expiration date." : result.error
                          : isEn ? "No matching QR record was found for this token." : result.error}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                {result.outcome === "DENIED_AUTH" && (
                  <button
                    type="button"
                    onClick={() => switchAccount("acc-landlord")}
                    className="px-4 py-2.5 rounded-xl bg-[#00A982] hover:bg-[#007F64] text-white text-sm font-semibold"
                  >
                    {isEn ? "Switch to Host (Demo) to inspect" : "Chuyển sang Chủ nhà (Thử nghiệm) để kiểm tra"}
                  </button>
                )}
                <Link
                  to="/"
                  className="px-4 py-2.5 rounded-xl border border-[#CBD5E1] dark:border-slate-700 text-sm font-semibold text-[#102A43] dark:text-white"
                >
                  {isEn ? "Back to home" : "Về trang chủ"}
                </Link>
              </div>
            </div>
          )}

          <p className="text-xs text-[#64748B] pt-2 border-t border-[#E2E8F0] dark:border-slate-800">
            {isEn
              ? "Security notice: NESTRA QR codes carry only cryptographically random opaque tokens — balances, personal data, and contract terms are never embedded in the URL."
              : "Bảo mật A04: Mã QR NESTRA chỉ chứa chuỗi mã ngẫu nhiên bảo mật mờ — tuyệt đối không nhúng số dư, thông tin cá nhân hay nội dung hợp đồng trực tiếp trong đường dẫn."}
          </p>
        </div>
      </div>
    </PublicLayout>
  );
}
