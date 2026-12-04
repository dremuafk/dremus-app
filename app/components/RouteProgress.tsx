"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * Thin top progress bar during client navigations.
 * Keeps the existing look; only a brief accent line while the next page loads.
 */
export default function RouteProgress() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [active, setActive] = useState(false);
  const [width, setWidth] = useState(0);
  const first = useRef(true);
  const hideTimer = useRef<number | null>(null);
  const key = `${pathname}?${searchParams?.toString() || ""}`;

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (hideTimer.current) window.clearTimeout(hideTimer.current);
    setActive(true);
    setWidth(12);
    const t1 = window.setTimeout(() => setWidth(55), 40);
    const t2 = window.setTimeout(() => setWidth(78), 220);
    const t3 = window.setTimeout(() => {
      setWidth(100);
      hideTimer.current = window.setTimeout(() => {
        setActive(false);
        setWidth(0);
      }, 220);
    }, 480);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      if (hideTimer.current) window.clearTimeout(hideTimer.current);
    };
  }, [key]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      const anchor = target?.closest?.("a");
      if (!anchor) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const href = anchor.getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) {
        return;
      }
      try {
        const url = new URL(href, window.location.href);
        if (url.origin !== window.location.origin) return;
        const nextKey = `${url.pathname}?${url.searchParams.toString()}`;
        const curKey = `${window.location.pathname}?${window.location.search.replace(/^\?/, "")}`;
        if (nextKey === curKey) return;
        setActive(true);
        setWidth(18);
      } catch {
        /* ignore */
      }
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  if (!active) return null;

  return (
    <div
      className="fixed top-0 left-0 right-0 z-[13000] pointer-events-none h-[2px]"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(width)}
      aria-label="Loading page"
    >
      <div
        className="h-full bg-[#4a90c8] shadow-[0_0_8px_rgba(74,144,200,0.55)] transition-[width] duration-300 ease-out"
        style={{ width: `${width}%` }}
      />
    </div>
  );
}
