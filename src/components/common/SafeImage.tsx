import { useState } from "react";
import { Home } from "lucide-react";

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
}

export function SafeImage({ src, alt, className = "" }: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#F5F7FA] dark:bg-slate-800 text-slate-400 dark:text-slate-500 ${className}`}
        role="img"
        aria-label={alt}
      >
        <Home className="w-8 h-8 mb-1.5 opacity-60" strokeWidth={1.5} />
        <span className="text-xs px-3 text-center line-clamp-1">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
