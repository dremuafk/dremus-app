"use client";

import { useEffect } from "react";

const REVEAL_SELECTOR =
  "article, .site-card, h2, h3, ul, figure, details, img[alt*='screenshot']";

function isIconAlt(alt: string): boolean {
  const value = alt.trim().toLowerCase();
  return value.endsWith("icon") || value.includes(" icon");
}

function shouldSkip(el: Element): boolean {
  return !!el.closest("[data-no-motion], .partners-marquee, nav, header");
}

/** Shared scroll reveal, icon float, and lazy images for home and app pages. */
export default function SiteMotion() {
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const seen = new WeakSet<Element>();
    const reveal = (el: Element) => {
      el.setAttribute("data-in", "");
      io?.unobserve(el);
    };

    const revealVisible = () => {
      document.querySelectorAll<HTMLElement>("[data-rv]:not([data-in])").forEach((el) => {
        const rect = el.getBoundingClientRect();
        if (rect.top < window.innerHeight * 0.92) reveal(el);
      });
    };

    const io =
      reduce || !("IntersectionObserver" in window)
        ? null
        : new IntersectionObserver(
            (entries) => {
              entries.forEach((entry) => {
                if (!entry.isIntersecting) return;
                reveal(entry.target);
              });
            },
            { threshold: 0.08, rootMargin: "0px 0px 8% 0px" },
          );

    const enhanceRoot = (root: ParentNode) => {
      root.querySelectorAll("img").forEach((img) => {
        const alt = img.getAttribute("alt") || "";
        if (isIconAlt(alt)) {
          img.classList.add("site-icon-float");
          return;
        }
        if (!img.hasAttribute("loading") && img.getAttribute("fetchpriority") !== "high") {
          img.loading = "lazy";
        }
      });

      const nodes = Array.from(root.querySelectorAll<HTMLElement>(REVEAL_SELECTOR));
      nodes.forEach((el, index) => {
        if (seen.has(el) || shouldSkip(el)) return;
        seen.add(el);
        el.setAttribute("data-rv", "");
        el.style.transitionDelay = `${(index % 4) * 80}ms`;
        if (!io) reveal(el);
        else io.observe(el);
      });
    };

    const scan = () => {
      document.querySelectorAll(".site-motion").forEach((root) => enhanceRoot(root));
      document.querySelectorAll("img").forEach((img) => {
        if (isIconAlt(img.getAttribute("alt") || "")) {
          img.classList.add("site-icon-float");
        }
      });
      revealVisible();
    };

    scan();
    const mo = new MutationObserver(scan);
    mo.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("scroll", revealVisible, { passive: true });
    window.addEventListener("resize", revealVisible);

    return () => {
      mo.disconnect();
      io?.disconnect();
      window.removeEventListener("scroll", revealVisible);
      window.removeEventListener("resize", revealVisible);
    };
  }, []);

  return null;
}
