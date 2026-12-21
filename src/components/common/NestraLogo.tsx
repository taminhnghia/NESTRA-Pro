import { useApp } from "@/src/contexts/AppContext";

interface NestraLogoProps {
  variant?: "horizontal" | "icon" | "white";
  size?: "sm" | "md" | "lg";
}

interface NestraMarkProps {
  size: number;
  inverted?: boolean;
  rounded?: "squircle" | "circle" | "none";
}

/**
 * Balanced NESTRA architectural monogram (64x64 optical grid, flat colors, zero gradients).
 * Exact horizontal symmetry around x=32 and generous inner clearance at 16px–512px scales.
 */
export function NestraMark({ size, inverted = false, rounded = "squircle" }: NestraMarkProps) {
  const rx = rounded === "circle" ? 32 : rounded === "none" ? 0 : 15;
  const bg = inverted ? "#FFFFFF" : "#102A43";
  const pillarColor = inverted ? "#102A43" : "#FFFFFF";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="64" height="64" rx={rx} fill={bg} />
      {/* Balanced architectural roof chevron */}
      <path
        d="M14 28.5L32 14.5L50 28.5"
        stroke="#00A982"
        strokeWidth="5.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Symmetrical geometric N mark centered beneath the apex */}
      <path
        d="M22.5 49V33L41.5 49V33"
        stroke={pillarColor}
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function NestraAvatar({
  size = 40,
  shape = "circle",
  inverted = false,
  className = "",
}: {
  size?: number;
  shape?: "circle" | "squircle";
  inverted?: boolean;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 overflow-hidden ${
        shape === "circle" ? "rounded-full" : "rounded-2xl"
      } ${className}`}
      style={{ width: size, height: size }}
    >
      <NestraMark size={size} inverted={inverted} rounded={shape} />
    </span>
  );
}

export function NestraLogo({ variant = "horizontal", size = "md" }: NestraLogoProps) {
  const { state } = useApp();
  const brandName = state.brandConfig.brandName || "NESTRA";
  const iconSize = size === "sm" ? 28 : size === "lg" ? 40 : 32;
  const gapClass = size === "sm" ? "gap-2" : size === "lg" ? "gap-3" : "gap-2.5";
  const textClass =
    size === "sm"
      ? "text-[15px] font-bold tracking-[0.07em] leading-none"
      : size === "lg"
      ? "text-2xl font-bold tracking-[0.07em] leading-none"
      : "text-[17px] font-bold tracking-[0.07em] leading-none";
  const proClass =
    size === "sm"
      ? "text-[14px] font-semibold tracking-[0.02em] leading-none"
      : size === "lg"
      ? "text-[22px] font-semibold tracking-[0.02em] leading-none"
      : "text-[16px] font-semibold tracking-[0.02em] leading-none";

  const isWhite = variant === "white";

  return (
    <span className={`inline-flex items-center ${gapClass} shrink-0 whitespace-nowrap select-none`}>
      <NestraMark size={iconSize} inverted={isWhite} rounded="squircle" />
      {variant !== "icon" && (
        <span className="inline-flex items-baseline gap-1.5 leading-none">
          <span
            className={`${textClass} ${
              isWhite ? "text-white" : "text-[#102A43] dark:text-white"
            }`}
          >
            {brandName}
          </span>
          <span
            className={`${proClass} ${
              isWhite ? "text-emerald-300" : "text-[#00A982]"
            }`}
          >
            Pro
          </span>
        </span>
      )}
    </span>
  );
}

