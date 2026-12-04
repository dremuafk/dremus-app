"use client";

import dynamic from "next/dynamic";

const SmoothScroll = dynamic(() => import("./SmoothScroll"), {
  ssr: false,
});

/** Client wrapper so Lenis can load after first paint. */
export default function DeferredSmoothScroll() {
  return <SmoothScroll />;
}
