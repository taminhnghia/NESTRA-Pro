import React, { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { NestraMark } from "@/src/components/common/NestraLogo";

interface RevealProps {
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
}

/**
 * Lightweight IntersectionObserver scroll reveal (compositor-only opacity + transform).
 * Triggers once per section; gracefully shows immediately if IO is unavailable or reduced motion is preferred.
 */
export function Reveal({ children, className = "", delayMs = 0 }: RevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(() => {
    if (typeof window === "undefined") return true;
    if (typeof IntersectionObserver === "undefined") return true;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return true;
    return false;
  });

  useEffect(() => {
    if (visible) return;
    const node = ref.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.08, rootMargin: "0px 0px -32px 0px" }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [visible]);

  return (
    <div
      ref={ref}
      data-visible={visible ? "true" : "false"}
      style={delayMs > 0 ? { transitionDelay: `${delayMs}ms` } : undefined}
      className={`nestra-reveal ${className}`}
    >
      {children}
    </div>
  );
}

/**
 * Top hairline progress indicator fired on every client-side route change.
 */
export function RouteProgressBar() {
  const location = useLocation();
  const [tick, setTick] = useState(0);
  const prevPath = useRef(location.pathname);

  useEffect(() => {
    if (prevPath.current !== location.pathname) {
      prevPath.current = location.pathname;
      setTick((t) => t + 1);
    }
  }, [location.pathname]);

  if (tick === 0) return null;

  return (
    <div
      key={tick}
      aria-hidden="true"
      className="fixed top-0 inset-x-0 z-[100] h-[2px] bg-[#00A982] nestra-route-bar pointer-events-none"
    />
  );
}

/**
 * Smoothly scrolls window to top on route pathname changes.
 */
export function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, [pathname]);

  return null;
}

/**
 * Minimal shimmer skeleton shown while lazy-loaded route bundles stream in.
 */
export function PageSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading page"
      className="min-h-[70vh] bg-white dark:bg-[#0B1622] px-4 sm:px-6 py-10 max-w-[1360px] mx-auto space-y-8 animate-fade-in"
    >
      <div className="flex items-center gap-3">
        <NestraMark size={28} rounded="squircle" />
        <div className="h-4 w-36 rounded-md nestra-shimmer" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-6 space-y-4">
          <div className="h-10 w-3/4 rounded-xl nestra-shimmer" />
          <div className="h-5 w-full rounded-lg nestra-shimmer" />
          <div className="h-5 w-5/6 rounded-lg nestra-shimmer" />
          <div className="h-24 w-full rounded-2xl nestra-shimmer mt-4" />
        </div>
        <div className="lg:col-span-6 h-64 sm:h-80 rounded-3xl nestra-shimmer" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        <div className="h-64 rounded-2xl nestra-shimmer" />
        <div className="h-64 rounded-2xl nestra-shimmer" />
        <div className="h-64 rounded-2xl nestra-shimmer" />
      </div>
    </div>
  );
}

/**
 * Geometry-matched skeleton for lazy-loaded Host/Portal sub-modules.
 */
export function PortalSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading module" className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-3.5 w-28 rounded nestra-shimmer" />
          <div className="h-7 w-56 rounded-lg nestra-shimmer" />
        </div>
        <div className="h-9 w-28 rounded-xl nestra-shimmer" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="h-24 rounded-2xl nestra-shimmer" />
        <div className="h-24 rounded-2xl nestra-shimmer" />
        <div className="h-24 rounded-2xl nestra-shimmer" />
        <div className="h-24 rounded-2xl nestra-shimmer" />
      </div>
      <div className="h-72 rounded-2xl nestra-shimmer" />
    </div>
  );
}
