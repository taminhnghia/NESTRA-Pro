import React from "react";
import { Link } from "react-router-dom";

export interface MobileNavTab {
  key: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  to?: string;
  active?: boolean;
  count?: number;
  isPrimaryAction?: boolean;
  ariaLabel?: string;
  onClick?: () => void;
}

interface MobileBottomNavProps {
  items: MobileNavTab[];
  ariaLabel: string;
  breakpoint?: "md" | "lg";
}

export function MobileBottomNav({
  items,
  ariaLabel,
  breakpoint = "lg",
}: MobileBottomNavProps) {
  const hideClass = breakpoint === "md" ? "md:hidden" : "lg:hidden";

  return (
    <nav
      aria-label={ariaLabel}
      className={`fixed bottom-0 inset-x-0 z-40 ${hideClass} bg-white/95 dark:bg-[#0F1B2A]/95 backdrop-blur-md border-t border-[#E2E8F0] dark:border-slate-800 pb-safe print:hidden`}
    >
      <div
        className="grid h-[60px] px-1"
        style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
      >
        {items.map((item) => {
          const Icon = item.icon;

          if (item.isPrimaryAction) {
            return (
              <button
                key={item.key}
                type="button"
                onClick={item.onClick}
                aria-label={item.ariaLabel || item.label}
                className="flex flex-col items-center justify-center min-h-[44px] min-w-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#00A982] rounded-lg transition-transform duration-150 active:scale-95"
              >
                <span className="w-11 h-11 rounded-full bg-[#102A43] dark:bg-[#00A982] text-white dark:text-[#0B1622] flex items-center justify-center shadow-sm">
                  <Icon className="w-5 h-5" />
                </span>
              </button>
            );
          }

          const content = (
            <>
              <span
                aria-hidden="true"
                className={`absolute top-0 inset-x-4 h-[2px] rounded-b-full transition-opacity duration-150 ${
                  item.active ? "bg-[#00A982] opacity-100" : "opacity-0"
                }`}
              />
              <span className="relative flex items-center justify-center">
                <Icon
                  className={`w-5 h-5 transition-transform duration-150 ${
                    item.active ? "scale-105" : ""
                  }`}
                />
                {typeof item.count === "number" && item.count > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 text-[10px] font-mono font-bold tabular-nums leading-none px-1 py-0.5 rounded-full bg-[#102A43] dark:bg-[#00A982] text-white dark:text-[#0B1622]">
                    {item.count > 99 ? "99+" : item.count}
                  </span>
                )}
              </span>
              <span className="text-[10px] leading-tight tracking-tight truncate max-w-full px-1">
                {item.label}
              </span>
            </>
          );

          const baseClass = `relative flex flex-col items-center justify-center gap-1 min-h-[44px] min-w-[44px] px-0.5 rounded-lg transition-all duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#00A982] ${
            item.active
              ? "text-[#007F64] dark:text-[#00A982] font-semibold"
              : "text-[#64748B] dark:text-slate-400 font-medium hover:text-[#102A43] dark:hover:text-slate-200"
          }`;

          if (item.to && !item.onClick) {
            return (
              <Link
                key={item.key}
                to={item.to}
                aria-current={item.active ? "page" : undefined}
                aria-label={item.ariaLabel}
                className={baseClass}
              >
                {content}
              </Link>
            );
          }

          return (
            <button
              key={item.key}
              type="button"
              onClick={item.onClick}
              aria-label={item.ariaLabel || item.label}
              aria-expanded={item.active ? true : undefined}
              className={baseClass}
            >
              {content}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
