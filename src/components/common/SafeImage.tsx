import { useEffect, useRef, useState } from "react";
import { Home } from "lucide-react";

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  priority?: boolean;
}

/**
 * Resilient image component with native lazy loading, shimmer placeholder,
 * cached-image instant display, and smooth compositor fade-in on decode.
 */
export function SafeImage({ src, alt, className = "", priority = false }: SafeImageProps) {
  const imgRef = useRef<HTMLImageElement>(null);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setFailed(false);
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      setLoaded(true);
    } else {
      setLoaded(false);
    }
  }, [src]);

  if (failed || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#F1F5F9] dark:bg-slate-800 text-slate-400 dark:text-slate-500 ${className}`}
        role="img"
        aria-label={alt}
      >
        <Home className="w-8 h-8 mb-1.5 opacity-60" strokeWidth={1.5} />
        <span className="text-xs px-3 text-center line-clamp-1">{alt}</span>
      </div>
    );
  }

  const hasFixedWidth = /(^|\s)(?:sm:|md:|lg:|xl:)?w-(?!full\b|auto\b)[^\s]+/.test(className);
  const wrapperClass = hasFixedWidth
    ? `relative block overflow-hidden shrink-0 ${className
        .split(/\s+/)
        .filter((c) => /^(?:(?:sm:|md:|lg:|xl:)?(?:w|h)-|rounded|shrink|flex-none|aspect-)/.test(c))
        .join(" ")}`
    : "relative block w-full h-full overflow-hidden";
  const imgClass = hasFixedWidth
    ? `${className
        .split(/\s+/)
        .filter((c) => !/^(?:(?:sm:|md:|lg:|xl:)?(?:w|h)-|rounded|shrink|flex-none|aspect-)/.test(c))
        .join(" ")} w-full h-full`
    : className;

  return (
    <span className={wrapperClass}>
      {!loaded && (
        <span
          aria-hidden="true"
          className="absolute inset-0 nestra-shimmer pointer-events-none"
        />
      )}
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        loading={priority ? "eager" : "lazy"}
        decoding={priority ? "sync" : "async"}
        fetchPriority={priority ? "high" : "auto"}
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
        className={`${imgClass} transition-opacity duration-300 ease-out ${
          loaded ? "opacity-100" : "opacity-0"
        }`}
      />
    </span>
  );
}
