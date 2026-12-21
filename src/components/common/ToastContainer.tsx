import { X, CheckCircle2, Info, AlertTriangle, AlertCircle } from "lucide-react";
import { useApp } from "@/src/contexts/AppContext";
import { localizeToastMessage } from "@/src/i18n/contentLocalizer";

export function ToastContainer() {
  const { toasts, dismissToast, language } = useApp();
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-4 right-4 z-[90] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)]"
    >
      {toasts.map((t) => {
        const Icon =
          t.tone === "success"
            ? CheckCircle2
            : t.tone === "warning"
            ? AlertTriangle
            : t.tone === "error"
            ? AlertCircle
            : Info;
        const toneClass =
          t.tone === "success"
            ? "text-[#007F64] dark:text-emerald-400"
            : t.tone === "warning"
            ? "text-amber-600 dark:text-amber-400"
            : t.tone === "error"
            ? "text-rose-600 dark:text-rose-400"
            : "text-[#102A43] dark:text-sky-400";

        return (
          <div
            key={t.id}
            className="flex items-start gap-2.5 px-4 py-3 bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 rounded-xl shadow-md text-sm text-[#0F172A] dark:text-slate-100"
          >
            <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${toneClass}`} />
            <p className="flex-1 leading-snug">{localizeToastMessage(t.text, language)}</p>
            <button
              onClick={() => dismissToast(t.id)}
              aria-label={language === "en" ? "Dismiss notification" : "Đóng thông báo"}
              className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-0.5"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
