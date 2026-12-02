"use client";

import { useEffect, useState } from "react";
import { Icon } from "@iconify/react";

function pageScrollHeight() {
  const doc = document.documentElement;
  const body = document.body;
  const extent = document.querySelector<HTMLElement>("[data-scroll-extent]");
  const measured = extent
    ? extent.getBoundingClientRect().bottom + window.scrollY
    : 0;
  return Math.max(doc.scrollHeight, body.scrollHeight, measured, window.innerHeight);
}

/** Shows near the page bottom; scrolls back to the top on click. */
export default function ScrollToTop() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const update = () => {
      const viewport = window.innerHeight;
      const scrollTop = window.scrollY || document.documentElement.scrollTop;
      const fullHeight = pageScrollHeight();
      const distanceFromBottom = fullHeight - (scrollTop + viewport);
      const canScroll = fullHeight > viewport + 120;
      setVisible(canScroll && distanceFromBottom < 420);
    };

    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    const interval = window.setInterval(update, 700);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      window.clearInterval(interval);
    };
  }, []);

  function goTop() {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
  }

  return (
    <button
      type="button"
      aria-label="Back to top"
      onClick={goTop}
      className={`fixed bottom-6 right-6 z-[60] flex items-center gap-2 px-4 h-11 border border-[#2f4563] bg-[#0f1a2a] text-[#f4f7fb] text-[11px] tracking-[0.18em] uppercase shadow-lg transition-all duration-300 hover:bg-[#1a2d45] hover:border-[#3d7ea6] ${
        visible ? "opacity-100 translate-y-0 pointer-events-auto" : "opacity-0 translate-y-3 pointer-events-none"
      }`}
    >
      <Icon icon="solar:arrow-up-linear" className="w-4 h-4" aria-hidden />
      Top
    </button>
  );
}
