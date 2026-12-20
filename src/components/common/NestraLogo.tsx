import { useApp } from "@/src/contexts/AppContext";

interface NestraLogoProps {
  variant?: "horizontal" | "icon" | "white";
  size?: "sm" | "md" | "lg";
}

export function NestraLogo({ variant = "horizontal", size = "md" }: NestraLogoProps) {
  const { state } = useApp();
  const brandName = state.brandConfig.brandName || "NESTRA";
  const iconSize = size === "sm" ? 26 : size === "lg" ? 36 : 30;
  const textClass =
    size === "sm"
      ? "text-[15px] font-bold tracking-[0.04em]"
      : size === "lg"
      ? "text-2xl font-bold tracking-[0.04em]"
      : "text-[17px] font-bold tracking-[0.04em]";

  const isWhite = variant === "white";

  return (
    <span className="inline-flex items-center gap-2 shrink-0 whitespace-nowrap select-none">
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect
          width="40"
          height="40"
          rx="10"
          fill={isWhite ? "#FFFFFF" : "#102A43"}
        />
        <path
          d="M8.5 20.5L20 9.5L31.5 20.5"
          stroke="#00A982"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M14 29.5V18.5L26 29.5V18.5"
          stroke={isWhite ? "#102A43" : "#FFFFFF"}
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {variant !== "icon" && (
        <span
          className={`${textClass} ${
            isWhite ? "text-white" : "text-[#102A43] dark:text-white"
          }`}
        >
          {brandName}
        </span>
      )}
    </span>
  );
}
