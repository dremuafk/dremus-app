"use client";

import { useEffect } from "react";
import { installAdOpenPatch } from "@/lib/landplot-web/ad-click";

/** Keep house and network ad taps on a new focused tab. */
export default function AdClickGuard() {
  useEffect(() => installAdOpenPatch(), []);
  return null;
}
