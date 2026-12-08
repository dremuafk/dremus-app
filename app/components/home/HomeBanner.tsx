"use client";

import dynamic from "next/dynamic";

/** Client-only carousel Banner — keeps framer-motion out of the SSR path. */
const Banner = dynamic(() => import("./Banner"), {
  ssr: false,
  loading: () => null,
});

export default function HomeBanner() {
  return <Banner />;
}
