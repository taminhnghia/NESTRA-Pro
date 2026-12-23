import { useApp } from "@/src/contexts/AppContext";
import { Language } from "@/src/types/domain";
import { TRANSLATIONS } from "@/src/i18n/translations";

interface LanguageToggleProps {
  compact?: boolean;
  className?: string;
}

export function LanguageToggle({ compact = false, className = "" }: LanguageToggleProps) {
  const { language, setLanguage } = useApp();
  const t = TRANSLATIONS[language];

  const options: Language[] = ["vi", "en"];

  return (
    <div
      role="group"
      aria-label={t.nav.switchLangAria}
      className={`${/\bhidden\b/.test(className) ? "" : "inline-flex"} items-center rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 p-0.5 shrink-0 ${className}`}
    >
      {options.map((code) => {
        const active = language === code;
        return (
          <button
            key={code}
            type="button"
            onClick={() => setLanguage(code)}
            aria-pressed={active}
            className={`${compact ? "px-2 py-1 text-[11px]" : "px-2.5 py-1 text-xs"} font-semibold rounded-md transition-colors whitespace-nowrap ${
              active
                ? "bg-[#102A43] text-white dark:bg-[#00A982] dark:text-[#0B1622]"
                : "text-[#64748B] dark:text-slate-400 hover:text-[#102A43] dark:hover:text-white"
            }`}
          >
            {code.toUpperCase()}
          </button>
        );
      })}
    </div>
  );
}
